// Every voice clip: id -> the exact text the voice reads.
import { WORDS, LETTERS, SIGHT, LIVING, EARTH, SHAPES } from '../js/content.js';

export const VOICE_ID = 'gPyVBJsWqfJ2ebvj7Pse';   // ElevenLabs "Odette", model eleven_v4   // filled in when the clips are generated

// Best-effort spellings of single sounds. Each sound is also anchored to a key
// word (KEYWORD) so the child is never relying on the bare sound alone.
export const SOUND_TEXT = {
  a: 'aa', e: 'eh', i: 'ih', o: 'ah', u: 'uh',
  b: 'buh', d: 'duh', f: 'fff', g: 'guh', h: 'huh', j: 'juh', k: 'kuh', l: 'lll', m: 'mmm',
  n: 'nnn', p: 'puh', r: 'rrr', s: 'sss', t: 'tuh', v: 'vvv', w: 'wuh', y: 'yuh', z: 'zzz', sh: 'shh',
};
// Key words are deliberately NOT pictures in the games, so they never give an answer away.
export const KEYWORD = {
  a: 'apple', e: 'elephant', i: 'igloo', o: 'octopus', u: 'umbrella',
  b: 'ball', d: 'duck', f: 'feather', g: 'gate', h: 'hand', j: 'jam', k: 'kite', l: 'lion', m: 'milk',
  n: 'nose', p: 'pizza', r: 'rain', s: 'snake', t: 'tiger', v: 'violin', w: 'water', y: 'yellow',
  z: 'zebra', sh: 'sheep',
};
const RIME_TEXT = { at: 'at', an: 'an', og: 'ogg', en: 'enn', ox: 'ox', ed: 'ed', un: 'un', ug: 'ugg',
  ig: 'igg', us: 'us', ap: 'app', eg: 'egg', et: 'ett' };

export const INTRO = {
  warmup: 'Warm up!', rhyme: 'Rhyme Time!', onset: 'First Sound!', final: 'Last Sound!',
  blend: 'Snowball Blend!', letterSound: 'Letter Sounds!', caseMatch: 'Mitten Match!',
  sight: 'Snowflake Words!', count: 'Count the Trail!', numLetter: 'Number or Letter!',
  living: 'Living Things!', earth: 'Our Earth!',
};

const FIXED = {
  'q.rhyme': 'Which one rhymes with',
  'q.onset': 'Which one starts with the same sound as',
  'q.final': 'Which one ends with the sound',
  'q.blend': 'Put the sounds together. What word is it?',
  'q.letterSound': 'Which letter makes the first sound in',
  'q.sight': 'Find the word',
  'q.count': 'How many snowflakes?',
  'q.shape': 'Find the',
  'q.pattern': 'What comes next?',
  'q.mitten': 'Tap a big letter, then its little letter.',
  'q.trail': 'What number comes next?',
  'q.sort': 'Is it a number or a letter?',
  'fx.yes.1': 'Yes!', 'fx.yes.2': 'Great job!', 'fx.yes.3': 'You got it!', 'fx.yes.4': 'Awesome!',
  'fx.yes.5': 'Nice work!',
  'fx.again': 'Try again.', 'fx.look': 'Here it is.',
  'fx.number': 'Number.', 'fx.letter': 'Letter.',
  'ui.home': "Tap the fox to start today's adventure!",
  'guide.hello': "Hi! I'm Juniper! Pick a place on the trail, or tap me and I'll pick for you!",
  'guide.where': 'Where do you want to go?',
  'guide.game': 'Pick a game!',
  'guide.nice': 'Nice! You earned a snowball.',
  'area.sounds': 'Sounds', 'area.letters': 'Letters', 'area.words': 'Words', 'area.numbers': 'Numbers',
  'area.world': 'Our World',
  'kw.c': 'cup',
  // Not recorded yet (the tablet's own voice reads these until they are).
  'guide.fort': 'This is your snow fort! Win coins in the games, then tap something to buy it.',
  'guide.locked': 'Earn more stars to open this place!',
  'guide.hatch': 'Your egg hatched! A new friend lives in your fort.',
  'guide.gift': 'A present for you!',
  'intro.peak': 'Star Peak!', 'intro.pond': 'Ice Pond!',
  'ui.done': 'You finished the adventure! Here is a new sticker.',
};

export const CLIPS = [
  ...Object.entries(FIXED).map(([id, text]) => ({ id, text })),
  ...Object.entries(INTRO).map(([k, text]) => ({ id: `intro.${k}`, text })),
  ...WORDS.map(w => ({ id: `w.${w.id}`, text: w.id })),
  ...Object.entries(RIME_TEXT).map(([k, text]) => ({ id: `r.${k}`, text })),
  ...Object.entries(SOUND_TEXT).map(([k, text]) => ({ id: `s.${k}`, text })),
  ...Object.entries(KEYWORD).map(([k, text]) => ({ id: `kw.${k}`, text })),
  ...LETTERS.map(l => ({ id: `ln.${l.lower}`, text: l.upper })),
  ...SIGHT[2].map(w => ({ id: `sw.${w}`, text: w })),
  ...Array.from({ length: 100 }, (_, i) => ({ id: `n.${i + 1}`, text: String(i + 1) })),
  { id: 'n.0', text: 'zero' },
  ...SHAPES.map(s => ({ id: `sh.${s}`, text: s })),
  ...[...LIVING, ...EARTH].map(f => ({ id: f.id, text: f.text })),
];

// Clip ids used by screens and by the three non-choice games.
export function staticClipIds() {
  return [
    ...Object.keys(FIXED), ...Object.keys(INTRO).map(k => `intro.${k}`),
    ...LETTERS.map(l => `ln.${l.lower}`), ...Array.from({ length: 101 }, (_, i) => `n.${i}`),
  ];
}
