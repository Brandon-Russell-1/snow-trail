// The grown-up page: progress, things to practise away from the screen, and a
// way to listen to every voice clip.
import { summarize } from './parent-core.js';
import { streak, localDate } from './store.js';
import { el } from './ui.js';

const FLAG_TEXT = { stuck: 'Needs help', ok: 'Coming along', strong: 'Strong', new: 'Not enough yet' };

const TOGETHER = [
  'Letter sounds: point at a letter on a cereal box or sign and ask "what sound does it make?" The app can check which letter he taps, but it cannot hear him say the sound.',
  'Counting past 16: count stairs, toys or steps to the car out loud together. Slow down at 13 to 19 and stress the "teen" (seven-TEEN, not seventy).',
  'Rhyming: say two words ("cat, hat") and ask "do they rhyme?", then take turns making up a rhyme, silly words allowed.',
  'Blending: say a word in slow motion ("sss...un") and have him say it fast.',
  'Sight words: when you read together, let him hunt for "the", "and", "I" and "see" on the page.',
  'Hail Mary: say one line a night and have him echo it; add a line when the last one sticks.',
  'Genuflecting: practise at home, right knee to the floor, before Mass.',
  'Globe: spin a globe or look at a world map and find the blue water and the green land.',
  'Listening and following directions: give two-step jobs ("put on your socks, then bring me your shoes") and praise finishing both.',
];

const GROUPS = [
  ['Letter sounds (please check these first)', id => id.startsWith('s.')],
  ['Word endings used for blending', id => id.startsWith('r.')],
  ['Key words for sounds', id => id.startsWith('kw.')],
  ['Letter names', id => id.startsWith('ln.')],
  ['Picture words', id => id.startsWith('w.')],
  ['Sight words', id => id.startsWith('sw.')],
  ['Questions and facts', id => /^(q|lv|ea|sh)\./.test(id)],
  ['Praise, game names and screens', id => /^(fx|intro|ui)\./.test(id)],
  ['Numbers', id => id.startsWith('n.')],
];

export async function renderParent(app, { state, player, onBack, onReset }) {
  const rows = summarize(state);
  const days = streak(state, localDate(new Date()));
  const clipsBox = el('div', { text: 'Loading the clip list...' });

  const page = el('div', { class: 'parent', id: 'parent' },
    el('div', { class: 'bar' },
      el('h1', { text: 'For grown-ups' }),
      el('button', { class: 'btn', id: 'parent-back', text: 'Back to the game', onclick: onBack })),
    el('p', { text: `Adventures finished: ${state.stickers}. Days played: ${state.days.length}. Days in a row: ${days}. Progress is saved on this device only.` }),

    el('h2', { text: 'How each skill is going' }),
    el('table', {},
      el('thead', {}, el('tr', {}, ...['Skill', 'Level', 'Right first try', 'Status'].map(t => el('th', { text: t })))),
      el('tbody', {}, rows.map(r => el('tr', {},
        el('td', { text: r.label }),
        el('td', { class: 'num', text: `${r.level} of ${r.max}` }),
        el('td', { class: 'num', text: r.accuracy === null ? 'none yet' : `${Math.round(r.accuracy * 100)}%` }),
        el('td', {}, el('span', { class: `tag ${r.flag}`, text: FLAG_TEXT[r.flag] })))))),
    el('p', { text: 'A game gets harder after 7 of the last 8 answers were right on the first try, and easier after 3 or fewer. "Needs help" means under 60% right first try: a good one to sit with him for.' }),

    el('h2', { text: 'Try these together, away from the screen' }),
    el('ul', {}, TOGETHER.map(t => el('li', { text: t }))),

    el('h2', { text: 'Sound check' }),
    el('p', { text: 'Tap any clip to hear it. Single letter sounds are the hardest thing for a computer voice to say well, so please listen to those and note any that sound wrong. Clips with a dashed border have no recording and use this device\'s own voice.' }),
    clipsBox,

    el('h2', { text: 'Start over' }),
    el('p', { text: 'This clears stickers, streak and levels on this device.' }),
    el('button', { class: 'btn danger', id: 'reset', text: 'Reset progress',
      onclick: () => { if (confirm('Clear all progress on this device?')) onReset(); } }),

    el('h2', { text: 'Credits' }),
    el('p', { text: 'Voice generated with ElevenLabs. Pictures: Twemoji by Twitter and contributors, CC-BY 4.0. Font: Andika by SIL International, Open Font License.' }));
  app.replaceChildren(page);

  const get = async (url, fallback) => {
    try { const r = await fetch(url); return r.ok ? await r.json() : fallback; } catch { return fallback; }
  };
  const [texts, manifest] = await Promise.all([get('audio/texts.json', {}), get('audio/manifest.json', [])]);
  const recorded = new Set(manifest);
  const ids = Object.keys(texts);
  clipsBox.replaceChildren(...GROUPS.flatMap(([title, match]) => {
    const mine = ids.filter(match);
    if (!mine.length) return [];
    return [
      el('h3', { text: `${title} (${mine.length})` }),
      el('div', { class: 'clips' }, mine.map(id => el('button',
        { class: 'clip' + (recorded.has(id) ? '' : ' device'), onclick: () => player.play([id]) },
        el('span', { text: texts[id] }), el('small', { text: id })))),
    ];
  }));
}
