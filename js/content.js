// All teaching content. Pictures are Twemoji SVG files in img/ (name = codepoint).

// id, picture, first sound, last sound (null = not used for "last sound"), rime, simple 3-sound word?
const W = (id, img, onset, final, rime, cvc = false) => ({ id, img: img + '.svg', onset, final, rime, cvc });

export const WORDS = [
  W('cat', '1f431', 'k', 't', 'at', true), W('hat', '1f3a9', 'h', 't', 'at', true),
  W('bat', '1f987', 'b', 't', 'at', true), W('rat', '1f400', 'r', 't', 'at', true),
  W('van', '1f690', 'v', 'n', 'an', true), W('pan', '1f373', 'p', 'n', 'an', true),
  W('man', '1f468', 'm', 'n', 'an', true), W('can', '1f96b', 'k', 'n', 'an', true),
  W('dog', '1f436', 'd', 'g', 'og', true), W('frog', '1f438', 'f', 'g', 'og'),
  W('hen', '1f414', 'h', 'n', 'en', true), W('pen', '1f58a', 'p', 'n', 'en', true),
  W('ten', '1f51f', 't', 'n', 'en', true),
  W('box', '1f4e6', 'b', null, 'ox', true), W('fox', '1f98a', 'f', null, 'ox', true),
  W('bee', '1f41d', 'b', null, 'ee'), W('tree', '1f333', 't', null, 'ee'), W('key', '1f511', 'k', null, 'ee'),
  W('car', '1f697', 'k', null, 'ar'), W('star', '2b50', 's', null, 'ar'),
  W('boat', '26f5', 'b', 't', 'oat'), W('goat', '1f410', 'g', 't', 'oat'), W('coat', '1f9e5', 'k', 't', 'oat'),
  W('ring', '1f48d', 'r', null, 'ing'), W('king', '1f934', 'k', null, 'ing'),
  W('sock', '1f9e6', 's', 'k', 'ock'), W('rock', '1faa8', 'r', 'k', 'ock'),
  W('clock', '23f0', 'k', 'k', 'ock'), W('lock', '1f512', 'l', 'k', 'ock'),
  W('moon', '1f319', 'm', 'n', 'oon'), W('spoon', '1f944', 's', 'n', 'oon'),
  W('house', '1f3e0', 'h', 's', 'ouse'), W('mouse', '1f42d', 'm', 's', 'ouse'),
  W('bed', '1f6cf', 'b', 'd', 'ed', true), W('sled', '1f6f7', 's', 'd', 'ed'),
  W('sun', '2600', 's', 'n', 'un', true), W('bug', '1f41b', 'b', 'g', 'ug', true),
  W('pig', '1f437', 'p', 'g', 'ig', true), W('bus', '1f68c', 'b', 's', 'us', true),
  W('fish', '1f41f', 'f', 'sh', 'ish'), W('ship', '1f6a2', 'sh', 'p', 'ip'),
  W('map', '1f5fa', 'm', 'p', 'ap', true), W('cap', '1f9e2', 'k', 'p', 'ap', true),
  W('leg', '1f9b5', 'l', 'g', 'eg', true),
  W('net', '1f945', 'n', 't', 'et', true), W('jet', '2708', 'j', 't', 'et', true),
];

const L = (lower, sound) => ({ lower, upper: lower.toUpperCase(), sound });
export const LETTERS = [
  L('a', 'a'), L('b', 'b'), L('c', 'k'), L('d', 'd'), L('e', 'e'), L('f', 'f'), L('g', 'g'),
  L('h', 'h'), L('i', 'i'), L('j', 'j'), L('k', 'k'), L('l', 'l'), L('m', 'm'), L('n', 'n'),
  L('o', 'o'), L('p', 'p'), L('q', 'kw'), L('r', 'r'), L('s', 's'), L('t', 't'), L('u', 'u'),
  L('v', 'v'), L('w', 'w'), L('x', 'ks'), L('y', 'y'), L('z', 'z'),
];
export const VOWELS = ['a', 'e', 'i', 'o', 'u'];

// Letters practised in the "letter sounds" game, by level (q and x are left out:
// their sounds are two sounds stuck together).
export const SOUND_LETTERS = [
  ['m', 's', 't', 'p', 'a', 'n'],
  ['m', 's', 't', 'p', 'a', 'n', 'c', 'f', 'b', 'i', 'h', 'd', 'g', 'o', 'r'],
  'abcdefghijklmnoprstuvwyz'.split(''),
];

export const SIGHT = [
  ['I', 'a', 'the', 'see', 'and', 'go', 'to', 'me'],
  ['I', 'a', 'the', 'see', 'and', 'go', 'to', 'me', 'we', 'my', 'like', 'is', 'it', 'in', 'can', 'you'],
  ['I', 'a', 'the', 'see', 'and', 'go', 'to', 'me', 'we', 'my', 'like', 'is', 'it', 'in', 'can', 'you',
    'he', 'she', 'at', 'on', 'up', 'look', 'said', 'have'],
];

const F = (id, text, right, wrong) => ({ id, text, right: right + '.svg', wrong: wrong.map(w => w + '.svg') });

export const LIVING = [
  F('lv.1', 'What does a thirsty plant need to drink?', '1f4a7', ['1f9e6', '1f511']),
  F('lv.2', 'What does a plant need to grow big and green?', '2600', ['1f9e2', '1f68c']),
  F('lv.3', 'What does a hungry dog need?', '1f9b4', ['1faa8', '1f48d']),
  F('lv.4', 'Where does a fish live?', '1f30a', ['1f333', '1f6cf']),
  F('lv.5', 'Which one is alive?', '1f436', ['1faa8', '1f9e6']),
  F('lv.6', 'Which one is alive and growing?', '1f333', ['1f697', '23f0']),
  F('lv.7', 'What food helps your body grow strong?', '1f34e', ['1faa8', '1f511']),
  F('lv.8', 'Where does a bird keep its babies safe?', '1faba', ['1f697', '26f5']),
  F('lv.9', 'Which one needs food and water to live?', '1f431', ['1faa8', '1f512']),
];

export const EARTH = [
  F('ea.1', 'A globe is a model of our world. Which one is a globe?', '1f30d', ['26bd', '1f388']),
  F('ea.2', 'We live on planet Earth. Tap the Earth.', '1f30e', ['1f319', '2b50']),
  F('ea.3', 'On a globe, the blue part is water. Tap the water.', '1f30a', ['1f333', '1f525']),
  F('ea.4', 'On a globe, the green part is land. Tap the land.', '26f0', ['1f30a', '2601']),
  F('ea.5', 'The Earth is round like a ball. Which one is round like the Earth?', '26bd', ['1f4e6', '1f53a']),
  F('ea.6', 'A map is flat. A globe is round. Tap the flat map.', '1f5fa', ['1f30d', '26bd']),
];

export const SHAPES = ['circle', 'square', 'triangle', 'rectangle'];
export const COUNT_IMG = '2744.svg';                     // snowflake to count
export const PATTERN_IMGS = ['1f534.svg', '1f535.svg', '2b50.svg', '1f49a.svg'];
export const STICKERS = ['26c4', '1f98a', '1f427', '2744', '1f384', '1f381', '2b50', '1f9e4', '1f6f7', '1f43b',
  '1f407', '1f989', '1f3bf', '1f514', '1f36a', '1f56f', '1f31f', '1f9e3', '1f98c', '1f9ca', '26f8', '1f3d4',
  '1f43f', '1f308'].map(s => s + '.svg');

// Pictures used by buttons and screens.
export const UI_IMAGES = ['1f50a', '2699', '1f522', '1f524', '1f3e0', '1f501', '1f9e4', '1f52e', '1f442', '1f4d6', '2b50', '26c4', '1f98a', '1f30d']
  .map(s => s + '.svg');

export function allImages() {
  const set = new Set();
  WORDS.forEach(w => set.add(w.img));
  [...LIVING, ...EARTH].forEach(f => { set.add(f.right); f.wrong.forEach(x => set.add(x)); });
  SHAPES.forEach(s => set.add(`shape-${s}.svg`));
  set.add(COUNT_IMG);
  PATTERN_IMGS.forEach(p => set.add(p));
  STICKERS.forEach(p => set.add(p));
  UI_IMAGES.forEach(p => set.add(p));
  return [...set];
}
