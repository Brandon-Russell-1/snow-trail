// Mitten Match rules: pair each capital letter with its lowercase letter.
import { shuffle } from '../questions.js';

const EASY = 'cosvwxzkpumtyfji'.split('');          // capital and lowercase look alike, or are very distinct
const HARD = 'bdpqgaenhriljt'.split('');            // lowercase look-alikes and capitals that change shape
const ALL = 'abcdefghijklmnopqrstuvwxyz'.split('');

export function mittenDeal(level, rng) {
  const size = [3, 4, 5][Math.min(3, Math.max(1, level)) - 1];
  let letters;
  if (level <= 1) letters = shuffle(EASY, rng).slice(0, size);
  else if (level === 2) letters = shuffle(ALL, rng).slice(0, size);
  else letters = [...shuffle(HARD, rng).slice(0, 4), shuffle(ALL.filter(c => !HARD.includes(c)), rng)[0]];
  return {
    upper: shuffle(letters, rng).map(c => c.toUpperCase()),
    lower: shuffle(letters, rng),
  };
}

// onAnswer({ firstTry }) is called once per matched pair.
export function createMitten(deal, onAnswer) {
  const matched = new Set();      // lowercase letters already paired
  const missed = new Set();       // letters involved in a wrong pairing
  let selected = null;            // { side, letter }
  const key = letter => letter.toLowerCase();
  return {
    get selected() { return selected; },
    get done() { return matched.size === deal.upper.length; },
    isMatched: letter => matched.has(key(letter)),
    tap(side, letter) {
      if (matched.has(key(letter))) return 'ignored';
      if (!selected || selected.side === side) {
        selected = { side, letter };
        return 'select';
      }
      const first = selected;
      selected = null;
      if (key(first.letter) === key(letter)) {
        matched.add(key(letter));
        onAnswer({ firstTry: !missed.has(key(letter)) });
        return 'match';
      }
      missed.add(key(first.letter));
      missed.add(key(letter));
      return 'miss';
    },
  };
}
