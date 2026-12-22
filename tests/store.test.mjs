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

import { finishGame } from '../js/store.js';

test('every third picked game earns a sticker, and any game counts the day', () => {
  let s = newState(), r;
  r = finishGame(s, '2026-12-23'); s = r.state;
  assert.equal(r.earned, false); assert.equal(s.balls, 1); assert.equal(s.stickers, 0);
  assert.deepEqual(s.days, ['2026-12-23']);
  r = finishGame(s, '2026-12-23'); s = r.state;
  assert.equal(r.earned, false); assert.equal(s.balls, 2);
  r = finishGame(s, '2026-12-24'); s = r.state;
  assert.equal(r.earned, true); assert.equal(s.balls, 0); assert.equal(s.stickers, 1);
  assert.deepEqual(s.days, ['2026-12-23', '2026-12-24']);
});

test('saved data from before snowballs existed still loads, and bad snowball counts reset', () => {
  const old = JSON.stringify({ v: 1, skills: {}, stickers: 4, days: ['2026-12-23'] });
  assert.equal(parseState(old).stickers, 4);
  assert.equal(parseState(old).balls, 0);
  assert.deepEqual(parseState(JSON.stringify({ v: 1, skills: {}, stickers: 4, days: [], balls: 9 })), newState());
  assert.equal(parseState(JSON.stringify({ v: 1, skills: {}, stickers: 4, days: [], balls: 2 })).balls, 2);
});
