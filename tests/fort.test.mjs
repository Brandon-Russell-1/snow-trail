import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { newState, parseState, recordAnswer, earn, buy, wear, claimGift, eggTick, openBonus } from '../js/store.js';
import { ITEMS, PETS, BONUS, COIN, hatchNeed, totalStars, newlyOpen, mixedSource, skinFor } from '../js/fort-core.js';
import { mulberry32 } from '../js/questions.js';
import { MAX_LEVEL } from '../js/level.js';

const item = id => ITEMS.find(i => i.id === id);

test('old saves without the new fields still load, with nothing lost', () => {
  const old = { v: 1, skills: { rhyme: { level: 2, recent: [true], seen: 4, correct: 3 } }, stickers: 5, days: ['2026-12-20'], balls: 1 };
  const s = parseState(JSON.stringify(old));
  assert.equal(s.stickers, 5);
  assert.equal(s.skills.rhyme.level, 2);
  assert.deepEqual([s.coins, s.owned, s.hat, s.pets, s.egg, s.gift, s.open], [0, [], null, [], 0, null, []]);
});

test('damaged new fields are repaired without wiping his levels', () => {
  const bad = { ...newState(), stickers: 3, coins: -4, owned: 'x', hat: 7, pets: [1], egg: 'a', gift: 'yesterday', open: {} };
  const s = parseState(JSON.stringify(bad));
  assert.equal(s.stickers, 3);
  assert.deepEqual([s.coins, s.owned, s.hat, s.pets, s.egg, s.gift, s.open], [0, [], null, [], 0, null, []]);
});

test('a full state round-trips', () => {
  let s = earn(newState(), 500);
  s = buy(s, item('walls')).state;
  s = buy(s, ITEMS.find(i => i.kind === 'hat')).state;
  s = eggTick(eggTick(eggTick(eggTick(s).state).state).state).state;
  s = claimGift(s, '2026-12-23', () => 0.5).state;
  s = openBonus(s, ['peak']);
  assert.deepEqual(parseState(JSON.stringify(s)), s);
});

test('earn adds coins and never goes below zero', () => {
  assert.equal(earn(newState(), 7).coins, 7);
  assert.equal(earn(earn(newState(), 3), -10).coins, 0);
});

test('buy needs enough coins, takes the price, and cannot buy twice', () => {
  const walls = item('walls');
  assert.equal(buy(earn(newState(), walls.price - 1), walls).ok, false);
  const r = buy(earn(newState(), walls.price + 2), walls);
  assert.equal(r.ok, true);
  assert.equal(r.state.coins, 2);
  assert.deepEqual(r.state.owned, ['walls']);
  const again = buy(earn(r.state, 100), walls);
  assert.equal(again.ok, false);
  assert.equal(again.state.coins, 102);
});

test('buying a hat puts it on; hats can be swapped and taken off, but only owned ones', () => {
  const [h1, h2] = ITEMS.filter(i => i.kind === 'hat');
  let s = buy(earn(newState(), 500), h1).state;
  assert.equal(s.hat, h1.id);
  assert.equal(wear(s, h2.id).hat, h1.id);          // not owned
  s = buy(s, h2).state;
  assert.equal(s.hat, h2.id);
  assert.equal(wear(s, h1.id).hat, h1.id);
  assert.equal(wear(s, null).hat, null);
  assert.equal(wear(s, 'walls').hat, h2.id);        // not a hat
});

test('the daily gift pays once per day', () => {
  const a = claimGift(newState(), '2026-12-23', () => 0);
  const b = claimGift(newState(), '2026-12-23', () => 0.999);
  assert.equal(a.coins, 10);
  assert.equal(b.coins, 19);
  assert.equal(claimGift(a.state, '2026-12-23', () => 0).coins, 0);
  assert.equal(claimGift(a.state, '2026-12-24', () => 0).coins, 10);
  assert.equal(claimGift(a.state, '2026-12-24', () => 0).state.coins, 20);
});

test('the egg hatches after 4 games, then needs two more each time, until every pet is home', () => {
  assert.deepEqual([0, 1, 2].map(hatchNeed), [4, 6, 8]);
  let s = newState();
  const hatched = [];
  for (let i = 0; i < 200; i++) {
    const r = eggTick(s);
    s = r.state;
    if (r.hatched) hatched.push([i + 1, r.hatched]);
  }
  assert.deepEqual(hatched.map(h => h[0]).slice(0, 3), [4, 10, 18]);
  assert.deepEqual(hatched.map(h => h[1]), PETS);
  assert.deepEqual(s.pets, PETS);
  assert.equal(s.egg, 0);
});

test('catalog: unique ids, sensible prices, every picture exists', () => {
  assert.equal(new Set(ITEMS.map(i => i.id)).size, ITEMS.length);
  assert.ok(ITEMS.every(i => ['fort', 'decor', 'hat'].includes(i.kind) && Number.isInteger(i.price) && i.price >= 5 && i.price <= 90));
  assert.ok(ITEMS.filter(i => i.kind === 'hat').length >= 4);
  assert.ok(ITEMS.filter(i => i.kind !== 'hat').length >= 12);
  assert.ok(Math.min(...ITEMS.map(i => i.price)) <= COIN.game + 6, 'something is affordable after one game');
  const files = [...ITEMS.map(i => i.img), ...PETS, ...BONUS.map(b => b.icon)];
  assert.deepEqual(files.filter(f => !fs.existsSync(new URL(`../img/${f}`, import.meta.url))), []);
});

const leveled = level => {
  let s = newState();
  for (const id of Object.keys(MAX_LEVEL)) s = { ...recordAnswer(s, id, true), skills: { ...s.skills, [id]: { level: Math.min(level, MAX_LEVEL[id]), recent: [], seen: 10, correct: 10 } } };
  return s;
};

test('bonus stops open at their star counts and stay open', () => {
  assert.equal(totalStars(newState()), 0);
  assert.deepEqual(newlyOpen(newState()), []);
  const top = leveled(3);
  assert.equal(totalStars(top), 15);
  assert.deepEqual(newlyOpen(top), BONUS.map(b => b.id));
  const opened = openBonus(top, ['peak']);
  assert.deepEqual(newlyOpen(opened), ['pond']);
  assert.deepEqual(openBonus(opened, ['peak', 'pond']).open, ['peak', 'pond']);
  assert.deepEqual(BONUS.map(b => b.stars), [3, 7]);
});

test('the mixed challenge asks real questions from several games, at his level', () => {
  const next = mixedSource(leveled(2), mulberry32(4));
  const skills = new Set();
  for (let i = 0; i < 40; i++) {
    const q = next();
    skills.add(q.skill);
    assert.ok(q.choices.length >= 2 && q.answer >= 0 && q.answer < q.choices.length);
  }
  assert.ok(skills.size >= 5);
});

test('skins: snowballs for letters and sounds, the ice hop for counting, cards for the rest', () => {
  assert.equal(skinFor('count'), 'hop');
  for (const s of ['letterSound', 'onset', 'final', 'sight', 'numLetter']) assert.equal(skinFor(s), 'throw');
  for (const s of ['rhyme', 'blend', 'living', 'earth', 'warmup']) assert.equal(skinFor(s), 'cards');
});
