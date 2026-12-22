// Chooses the five games of "Today's Adventure".
import { shuffle } from './questions.js';

export const ROUNDS = 6;
export const WARMUP_ROUNDS = 3;

const PHONICS = ['rhyme', 'onset', 'final', 'blend', 'letterSound', 'sight'];
const NUMBERS = ['count', 'numLetter'];
const BASE = {
  rhyme: 3, onset: 3, final: 3, blend: 3, letterSound: 3, sight: 3, count: 3,
  // These three can only land in the one open slot, so they get extra weight there.
  caseMatch: 6, living: 2, earth: 2,
  numLetter: 1,
};

function weight(state, id) {
  const sk = state.skills[id];
  const accuracy = sk && sk.seen > 0 ? sk.correct / sk.seen : 0.5;
  return BASE[id] * (2 - accuracy);
}

function weightedPick(ids, state, rng) {
  const weights = ids.map(id => weight(state, id));
  let r = rng() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < ids.length; i++) {
    r -= weights[i];
    if (r < 0) return ids[i];
  }
  return ids[ids.length - 1];
}

export function pickSession(state, rng) {
  const chosen = [];
  const take = pool => {
    const id = weightedPick(pool.filter(x => !chosen.includes(x)), state, rng);
    chosen.push(id);
  };
  take(NUMBERS);
  take(PHONICS);
  take(PHONICS);
  take(Object.keys(BASE));
  return ['warmup', ...shuffle(chosen, rng)];
}
