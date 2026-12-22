import test from 'node:test';
import assert from 'node:assert/strict';
import { AREAS, areaStars } from '../js/path-core.js';
import { MAX_LEVEL } from '../js/level.js';
import { newState } from '../js/store.js';
import { CLIPS } from '../tools/clips.mjs';

test('the five stops cover every game exactly once', () => {
  assert.deepEqual(AREAS.map(a => a.id), ['sounds', 'letters', 'words', 'numbers', 'world']);
  const all = AREAS.flatMap(a => a.skills);
  assert.equal(new Set(all).size, all.length);
  assert.deepEqual([...all].sort(), Object.keys(MAX_LEVEL).sort());
  const ids = new Set(CLIPS.map(c => c.id));
  assert.deepEqual(AREAS.filter(a => !ids.has(`area.${a.id}`)).map(a => a.id), []);
});

const sk = (level, seen, correct) => ({ level, recent: [], seen, correct });

test('stars: none before playing, three when every game is at its top level and accurate', () => {
  const words = AREAS.find(a => a.id === 'words');
  assert.equal(areaStars(newState(), words), 0);
  const top = { ...newState(), skills: { blend: sk(3, 20, 20), sight: sk(3, 20, 19) } };
  assert.equal(areaStars(top, words), 3);
  const half = { ...newState(), skills: { blend: sk(2, 20, 16), sight: sk(1, 20, 20) } };
  assert.equal(areaStars(half, words), 1);
  const started = { ...newState(), skills: { blend: sk(1, 6, 1) } };
  assert.equal(areaStars(started, words), 0);
});

test('stars never exceed three or go below zero', () => {
  for (const a of AREAS) {
    const skills = Object.fromEntries(a.skills.map(s => [s, sk(3, 10, 10)]));
    const n = areaStars({ ...newState(), skills }, a);
    assert.ok(n >= 0 && n <= 3);
  }
});
