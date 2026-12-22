import test from 'node:test';
import assert from 'node:assert/strict';
import { newState, parseState, recordAnswer, finishAdventure, streak, localDate } from '../js/store.js';

test('parseState survives garbage', () => {
  for (const raw of [null, '', '{', '{"v":0}', '{"v":1,"skills":7}', '[]', '{"v":1,"skills":{},"stickers":"x","days":[]}'])
    assert.deepEqual(parseState(raw), newState());
});

test('parseState keeps a good state', () => {
  let s = recordAnswer(newState(), 'rhyme', true);
  s = finishAdventure(s, '2026-12-23');
  assert.deepEqual(parseState(JSON.stringify(s)), s);
});

test('recordAnswer caps recent at 8 and counts', () => {
  let s = newState();
  for (let i = 0; i < 10; i++) s = recordAnswer(s, 'rhyme', i % 2 === 0);
  assert.equal(s.skills.rhyme.recent.length, 8);
  assert.equal(s.skills.rhyme.seen, 10);
  assert.equal(s.skills.rhyme.correct, 5);
  assert.equal(s.skills.rhyme.level, 1);
});

test('recordAnswer does not mutate its input', () => {
  const s = newState();
  recordAnswer(s, 'rhyme', true);
  assert.deepEqual(s, newState());
});

test('two adventures in one day count one day, two stickers', () => {
  const s = finishAdventure(finishAdventure(newState(), '2026-12-23'), '2026-12-23');
  assert.deepEqual(s.days, ['2026-12-23']);
  assert.equal(s.stickers, 2);
});

test('streak', () => {
  const s = { ...newState(), days: ['2026-12-20', '2026-12-22', '2026-12-23'] };
  assert.equal(streak(s, '2026-12-23'), 2);
  assert.equal(streak(s, '2026-12-24'), 2);
  assert.equal(streak(s, '2026-12-25'), 0);
  assert.equal(streak({ ...s, days: ['2026-12-31', '2027-01-01'] }, '2027-01-01'), 2);
  assert.equal(streak(newState(), '2026-12-23'), 0);
});

test('localDate uses local calendar', () => {
  assert.equal(localDate(new Date(2026, 11, 23, 23, 59)), '2026-12-23');
  assert.equal(localDate(new Date(2027, 0, 1, 0, 1)), '2027-01-01');
});
