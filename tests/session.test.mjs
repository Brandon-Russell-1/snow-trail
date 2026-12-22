import test from 'node:test';
import assert from 'node:assert/strict';
import { adjustLevel, MAX_LEVEL } from '../js/level.js';
import { pickSession, ROUNDS, WARMUP_ROUNDS } from '../js/session.js';
import { newState } from '../js/store.js';
import { mulberry32 } from '../js/questions.js';

const sk = (level, trues, total = 8) =>
  ({ level, recent: Array.from({ length: total }, (_, i) => i < trues), seen: 20, correct: 10 });

test('levels up at 7 of 8 and clears recent', () => {
  assert.deepEqual(adjustLevel(sk(1, 7), 3), { level: 2, recent: [], seen: 20, correct: 10 });
  assert.equal(adjustLevel(sk(2, 8), 3).level, 3);
});
test('levels down at 3 of 8 and clears recent', () => {
  assert.deepEqual(adjustLevel(sk(2, 3), 3), { level: 1, recent: [], seen: 20, correct: 10 });
});
test('no change in the middle or before 8 answers', () => {
  assert.deepEqual(adjustLevel(sk(2, 5), 3), sk(2, 5));
  assert.deepEqual(adjustLevel(sk(2, 6), 3), sk(2, 6));
  assert.deepEqual(adjustLevel(sk(2, 4), 3), sk(2, 4));
  assert.deepEqual(adjustLevel(sk(1, 7, 7), 3), sk(1, 7, 7));
});
test('caps at max and floors at 1, still clearing recent', () => {
  assert.deepEqual(adjustLevel(sk(3, 8), 3), { level: 3, recent: [], seen: 20, correct: 10 });
  assert.equal(adjustLevel(sk(1, 0), 3).level, 1);
  assert.equal(adjustLevel(sk(1, 8), 1).level, 1);
});
test('every skill has a max level', () => {
  assert.deepEqual(Object.keys(MAX_LEVEL).sort(), ['blend', 'caseMatch', 'count', 'earth', 'final',
    'letterSound', 'living', 'numLetter', 'onset', 'rhyme', 'sight', 'warmup']);
});

const PHONICS = ['rhyme', 'onset', 'final', 'blend', 'letterSound', 'sight'];

test('session is warmup plus four distinct games with the required mix', () => {
  for (let i = 0; i < 300; i++) {
    const s = pickSession(newState(), mulberry32(i));
    assert.equal(s.length, 5);
    assert.equal(s[0], 'warmup');
    assert.equal(new Set(s).size, 5);
    assert.ok(s.every(id => id in MAX_LEVEL));
    assert.ok(s.includes('count') || s.includes('numLetter'), s.join());
    assert.ok(s.filter(id => PHONICS.includes(id)).length >= 2, s.join());
  }
});

test('a weak skill is picked more often than a strong one', () => {
  const state = acc => ({ ...newState(), skills: { rhyme: { level: 1, recent: [], seen: 100, correct: acc } } });
  const count = st => {
    let n = 0;
    for (let i = 0; i < 2000; i++) if (pickSession(st, mulberry32(i)).includes('rhyme')) n++;
    return n;
  };
  assert.ok(count(state(20)) > count(state(100)) + 100);
});

test('round counts', () => { assert.equal(ROUNDS, 6); assert.equal(WARMUP_ROUNDS, 3); });
