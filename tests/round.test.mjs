import test from 'node:test';
import assert from 'node:assert/strict';
import { createRound } from '../js/round-core.js';

const q = { skill: 'rhyme', prompt: ['q.rhyme'], choices: [{ key: 'a' }, { key: 'b' }, { key: 'c' }], answer: 1 };

test('right first tap reports firstTry and finishes once', () => {
  const done = [];
  const r = createRound({ question: q, onDone: x => done.push(x) });
  assert.equal(r.tap(1), 'right');
  assert.deepEqual(done, [{ firstTry: true }]);
  assert.equal(r.locked, true);
});

test('wrong then right is not firstTry', () => {
  const done = [];
  const r = createRound({ question: q, onDone: x => done.push(x) });
  assert.equal(r.tap(0), 'wrong');
  assert.equal(r.misses, 1);
  assert.equal(r.tap(1), 'right');
  assert.deepEqual(done, [{ firstTry: false }]);
});

test('double tap on the right answer counts once', () => {
  const done = [];
  const r = createRound({ question: q, onDone: x => done.push(x) });
  r.tap(1);
  assert.equal(r.tap(1), 'ignored');
  assert.equal(r.tap(0), 'ignored');
  assert.equal(done.length, 1);
  assert.equal(r.misses, 0);
});

test('tapping the same wrong card twice is one miss', () => {
  const r = createRound({ question: q, onDone: () => {} });
  assert.equal(r.tap(0), 'wrong');
  assert.equal(r.tap(0), 'ignored');
  assert.equal(r.misses, 1);
  assert.equal(r.shouldReveal, false);
});

test('two different misses reveal the answer', () => {
  const r = createRound({ question: q, onDone: () => {} });
  r.tap(0); r.tap(2);
  assert.equal(r.shouldReveal, true);
});

test('a two-choice round reveals after its only possible miss', () => {
  const two = { ...q, choices: [{ key: 'a' }, { key: 'b' }], answer: 0 };
  const r = createRound({ question: two, onDone: () => {} });
  r.tap(1);
  assert.equal(r.shouldReveal, true);
});

test('out of range taps are ignored', () => {
  const r = createRound({ question: q, onDone: () => {} });
  assert.equal(r.tap(7), 'ignored');
  assert.equal(r.tap(-1), 'ignored');
  assert.equal(r.misses, 0);
});
