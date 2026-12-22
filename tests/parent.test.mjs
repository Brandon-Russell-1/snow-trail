import test from 'node:test';
import assert from 'node:assert/strict';
import { summarize } from '../js/parent-core.js';
import { newState } from '../js/store.js';
import { MAX_LEVEL } from '../js/level.js';

const withSkill = (id, sk) => ({ ...newState(), skills: { [id]: { recent: [], ...sk } } });
const row = (state, id) => summarize(state).find(r => r.skill === id);

test('lists every skill except the warm-up, each with a readable label', () => {
  const rows = summarize(newState());
  assert.deepEqual(rows.map(r => r.skill).sort(), Object.keys(MAX_LEVEL).filter(k => k !== 'warmup').sort());
  assert.ok(rows.every(r => r.label.length > 3 && r.flag === 'new' && r.accuracy === null && r.level === 1));
});

test('new until six answers', () => {
  assert.equal(row(withSkill('rhyme', { level: 1, seen: 5, correct: 0 }), 'rhyme').flag, 'new');
  assert.equal(row(withSkill('rhyme', { level: 1, seen: 6, correct: 0 }), 'rhyme').flag, 'stuck');
});

test('stuck below 60 percent', () => {
  assert.equal(row(withSkill('rhyme', { level: 1, seen: 100, correct: 59 }), 'rhyme').flag, 'stuck');
  assert.equal(row(withSkill('rhyme', { level: 1, seen: 100, correct: 60 }), 'rhyme').flag, 'ok');
});

test('strong needs 90 percent at the top level', () => {
  assert.equal(row(withSkill('rhyme', { level: 3, seen: 100, correct: 90 }), 'rhyme').flag, 'strong');
  assert.equal(row(withSkill('rhyme', { level: 2, seen: 100, correct: 95 }), 'rhyme').flag, 'ok');
  assert.equal(row(withSkill('rhyme', { level: 3, seen: 100, correct: 89 }), 'rhyme').flag, 'ok');
  assert.equal(row(withSkill('living', { level: 1, seen: 10, correct: 10 }), 'living').flag, 'strong');
});

test('reports accuracy and max level', () => {
  const r = row(withSkill('count', { level: 2, seen: 8, correct: 6 }), 'count');
  assert.equal(r.accuracy, 0.75);
  assert.equal(r.max, 3);
  assert.equal(r.level, 2);
});
