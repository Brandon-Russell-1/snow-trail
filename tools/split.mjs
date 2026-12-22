// Split one batch recording into one mp3 per clip, cutting at silences.
// usage: node tools/split.mjs <batch.mp3> <id1,id2,...> [silenceSeconds] [noiseDb]
// Writes nothing and exits 1 if the number of spoken segments differs from the ids.
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import ffmpeg from 'ffmpeg-static';

const [file, idList, gap = '0.1', noise = '-38', hintList = ''] = process.argv.slice(2);
const hints = hintList ? hintList.split(',').map(Number) : null;   // start time of items 2..N, from the word timings
const ids = idList.split(',');

const probe = spawnSync(ffmpeg, ['-hide_banner', '-i', file, '-af', `silencedetect=noise=${noise}dB:d=${gap}`,
  '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
const dur = (() => {
  const m = probe.match(/Duration: (\d+):(\d+):([\d.]+)/);
  return m ? m[1] * 3600 + m[2] * 60 + parseFloat(m[3]) : 0;
})();
const starts = [...probe.matchAll(/silence_start: ([\d.-]+)/g)].map(m => Math.max(0, parseFloat(m[1])));
const ends = [...probe.matchAll(/silence_end: ([\d.-]+)/g)].map(m => parseFloat(m[1]));

// Inner silences, longest first: the pauses between items are longer than the
// pauses inside a sentence, so the (ids - 1) longest silences are the cut points.
const sil = starts.map((st, i) => ({ st, en: ends[i] ?? dur })).filter(x => x.st > 0.08 && x.en < dur - 0.08);
let cuts, smallestKept = 9, biggestDropped = 0;
if (hints) {
  if (hints.length !== ids.length - 1) { console.error(`MISMATCH: ${hints.length} hints for ${ids.length} ids`); process.exit(1); }
  // For each item start, use the silence that ends closest to it; if the words run together, cut at the hint.
  cuts = hints.map(h => {
    const near = sil.filter(x => Math.abs(x.en - h) <= 0.35).sort((p, q) => Math.abs(p.en - h) - Math.abs(q.en - h))[0];
    return near || { st: h - 0.04, en: h - 0.04, forced: true };
  });
  for (let i = 1; i < cuts.length; i++) if (cuts[i].st <= cuts[i - 1].st) { console.error(`MISMATCH: cut ${i} not after cut ${i - 1}`); process.exit(1); }
  console.log(`hinted: ${cuts.filter(c => c.forced).length} forced cuts`);
} else {
  const ranked = [...sil].sort((p, q) => (q.en - q.st) - (p.en - p.st));
  if (ranked.length < ids.length - 1) {
    console.error(`MISMATCH: only ${ranked.length} silences for ${ids.length} ids (duration ${dur}s)`);
    process.exit(1);
  }
  cuts = ranked.slice(0, ids.length - 1).sort((p, q) => p.st - q.st);
  smallestKept = ids.length > 1 ? Math.min(...cuts.map(c => c.en - c.st)) : 9;
  biggestDropped = ranked[ids.length - 1] ? ranked[ids.length - 1].en - ranked[ids.length - 1].st : 0;
}
const lead = starts.length && starts[0] <= 0.08 ? ends[0] : 0;
const tail = sil.length < starts.length && (ends[starts.length - 1] ?? dur) >= dur - 0.08 && starts[starts.length - 1] > 0.08
  ? starts[starts.length - 1] : dur;
const segs = [];
let cursor = lead;
for (const c of cuts) { segs.push([cursor, c.st]); cursor = c.en; }
segs.push([cursor, tail]);
console.log(`margin: smallest cut pause ${smallestKept.toFixed(2)}s, biggest inner pause ${biggestDropped.toFixed(2)}s`);
fs.mkdirSync('audio', { recursive: true });
segs.forEach(([a, b], i) => {
  const from = Math.max(0, a - 0.05), to = Math.min(dur, b + 0.12);
  execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', '-i', file, '-ss', String(from), '-to', String(to),
    '-af', 'afade=t=in:d=0.02', '-ac', '1', '-ar', '44100', '-b:a', '64k',
    `audio/${ids[i]}.mp3`]);
});
console.log(`ok ${ids.length}: ` + segs.map((s, i) => `${ids[i]}=${(s[1] - s[0]).toFixed(2)}s`).join(' '));
