// Number or Letter: one big symbol at a time; tap the number sled or the letter sled.
import { shuffle, pick } from '../questions.js';

const DIGITS = '0123456789'.split('');
// O, o, l and I are left out: on screen they can be identical to 0 and 1.
const CAPITALS = 'ABCDEFGHJKMNPQRSTUVWXYZ'.split('');
// Pairs he is likely to mix up (the report card noted 9 read as "P").
const LOOKALIKE_NUMBERS = ['9', '6', '5', '2', '7', '3', '8'];
const LOOKALIKE_LETTERS = ['P', 'b', 'd', 'q', 'S', 'Z', 'L', 'E', 'B', 'g'];

export function sortDeal(level, rng) {
  const nums = level >= 2 ? LOOKALIKE_NUMBERS : DIGITS;
  const lets = level >= 2 ? LOOKALIKE_LETTERS : CAPITALS;
  const items = [
    ...shuffle(nums, rng).slice(0, 3).map(item => ({ item, kind: 'number' })),
    ...shuffle(lets, rng).slice(0, 3).map(item => ({ item, kind: 'letter' })),
  ];
  if (level >= 2 && rng() < 0.7) {                 // usually include the 9 / P pair itself
    items[0] = { item: '9', kind: 'number' };
    items[3] = { item: 'P', kind: 'letter' };
  }
  return shuffle(items, rng);
}

const SLEDS = [
  { key: 'number', img: '1f522.svg' },             // "1234" sign
  { key: 'letter', img: '1f524.svg' },             // "abc" sign
];

export function sortQuestion({ item, kind }) {
  const name = kind === 'number' ? `n.${item}` : `ln.${item.toLowerCase()}`;
  return {
    skill: 'numLetter',
    prompt: ['q.sort'],
    choices: SLEDS,
    answer: kind === 'number' ? 0 : 1,
    show: { big: item },
    after: [`fx.${kind}`, name],
    quietPraise: true,                             // "Number. Nine." is the feedback
  };
}

export function sortSource(level, rng) {
  let deal = [];
  return () => {
    if (!deal.length) deal = sortDeal(level, rng);
    return sortQuestion(deal.shift());
  };
}
export { pick };
