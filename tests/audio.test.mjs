import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlayer } from '../js/audio.js';

// A fake <audio> element: records what was played; the test decides how each clip ends.
function rig({ manifest = ['a', 'b', 'c'], outcome = () => 'ended' } = {}) {
  const log = [];
  const timers = [];
  const audio = {
    src: '', onended: null, onerror: null,
    play() {
      log.push('play ' + this.src);
      const how = outcome(this.src);
      if (how === 'ended') queueMicrotask(() => this.onended && this.onended());
      if (how === 'error') queueMicrotask(() => this.onerror && this.onerror());
      if (how === 'reject') return Promise.reject(new Error('blocked'));
      return Promise.resolve();
    },
    pause() { log.push('pause'); },
  };
  const player = createPlayer({
    manifest: new Set(manifest),
    texts: { a: 'Ay', b: 'Bee', c: 'See', x: 'Ex' },
    audio,
    speak: async text => { log.push('speak ' + text); },
    cancelSpeech: () => {},
    wait: ms => new Promise(resolve => timers.push({ ms, resolve })),
  });
  return { player, log, timers, audio };
}
const tick = () => new Promise(r => setImmediate(r));

test('plays ids in order', async () => {
  const { player, log } = rig();
  await player.play(['a', 'b']);
  assert.deepEqual(log, ['play audio/a.mp3', 'play audio/b.mp3']);
});

test('pause waits 450ms and plays nothing', async () => {
  const { player, log, timers } = rig();
  const done = player.play(['a', 'pause', 'b']);
  await tick();
  const pause = timers.find(t => t.ms === 450);
  assert.ok(pause);
  assert.deepEqual(log, ['play audio/a.mp3']);
  pause.resolve();
  await done;
  assert.deepEqual(log, ['play audio/a.mp3', 'play audio/b.mp3']);
});

test('an id missing from the manifest is spoken by the device voice', async () => {
  const { player, log } = rig();
  await player.play(['x', 'a']);
  assert.deepEqual(log, ['speak Ex', 'play audio/a.mp3']);
});

test('an unknown id with no text is skipped without failing', async () => {
  const { player, log } = rig();
  await player.play(['nope', 'a']);
  assert.deepEqual(log, ['play audio/a.mp3']);
});

test('a clip that fails to load falls back to the device voice and the queue goes on', async () => {
  const { player, log } = rig({ outcome: src => (src.includes('/a.') ? 'error' : 'ended') });
  await player.play(['a', 'b']);
  assert.deepEqual(log, ['play audio/a.mp3', 'speak Ay', 'play audio/b.mp3']);
});

test('blocked playback (play() rejects) still lets the queue finish', async () => {
  const { player, log } = rig({ outcome: () => 'reject' });
  await player.play(['a', 'b']);
  assert.deepEqual(log, ['play audio/a.mp3', 'play audio/b.mp3']);
});

test('a clip that never ends is given up on after 8 seconds', async () => {
  const { player, log, timers } = rig({ outcome: () => 'hang' });
  let finished = false;
  const done = player.play(['a', 'b']).then(() => { finished = true; });
  await tick();
  assert.equal(finished, false);
  timers.find(t => t.ms === 8000).resolve();
  await tick();
  timers.filter(t => t.ms === 8000)[1].resolve();
  await done;
  assert.deepEqual(log.filter(l => l.startsWith('play')), ['play audio/a.mp3', 'play audio/b.mp3']);
});

test('a second play stops the first queue', async () => {
  const { player, log, timers } = rig({ outcome: src => (src.includes('/a.') ? 'hang' : 'ended') });
  const first = player.play(['a', 'b']);
  await tick();
  await player.play(['c']);
  await first;
  assert.deepEqual(log, ['play audio/a.mp3', 'pause', 'play audio/c.mp3']);
  timers.forEach(t => t.resolve());
  await tick();
  assert.ok(!log.includes('play audio/b.mp3'));
});

test('stop ends a hanging queue', async () => {
  const { player, log } = rig({ outcome: () => 'hang' });
  const done = player.play(['a', 'b']);
  await tick();
  player.stop();
  await done;
  assert.deepEqual(log, ['play audio/a.mp3', 'pause']);
});

test('preload fetches each recorded clip once and survives a failing network', () => {
  const { player } = rig();
  const fetched = [];
  const fetcher = url => { fetched.push(url); return Promise.reject(new Error('offline')); };
  player.preload(['a', 'x', 'pause', 'b'], fetcher);
  player.preload(['a', 'c'], fetcher);
  assert.deepEqual(fetched, ['audio/a.mp3', 'audio/b.mp3', 'audio/c.mp3']);
  player.preload(['a'], () => { throw new Error('no fetch here'); });
});

test('reports when the voice starts and stops talking', async () => {
  const talk = [];
  const { player } = rigTalk(talk);
  await player.play(['a', 'b']);
  assert.deepEqual(talk, [true, false]);
  const p = player.play(['a']);
  player.stop();
  await p;
  assert.equal(talk[talk.length - 1], false);
  assert.equal(talk.filter(Boolean).length, 2);
});

function rigTalk(talk) {
  const audio = { src: '', onended: null, onerror: null, pause() {},
    play() { queueMicrotask(() => this.onended && this.onended()); return Promise.resolve(); } };
  return { player: createPlayer({ manifest: new Set(['a', 'b']), texts: {}, audio, speak: async () => {},
    cancelSpeech: () => {}, wait: () => new Promise(() => {}), onTalk: on => talk.push(on) }) };
}
