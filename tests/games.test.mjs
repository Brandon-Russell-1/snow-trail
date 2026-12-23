import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { mittenDeal, createMitten } from '../js/games/mitten-core.js';
import { countTrail, countQuestion, countSource } from '../js/games/count.js';
import { sortDeal, sortQuestion } from '../js/games/sort.js';
import { mulberry32 } from '../js/questions.js';
import { CLIPS } from '../tools/clips.mjs';

const clipIds = new Set(CLIPS.map(c => c.id));
const N = 400;

test('mitten deals have 3, 4, 5 pairs and every capital has its lowercase once', () => {
  for (const [level, size] of [[1, 3], [2, 4], [3, 5]]) for (let i = 0; i < N; i++) {
    const d = mittenDeal(level, mulberry32(i));
    assert.equal(d.upper.length, size);
    assert.equal(new Set(d.upper).size, size);
    assert.deepEqual([...d.lower].sort(), d.upper.map(u => u.toLowerCase()).sort());
    assert.ok(d.upper.every(u => /^[A-Z]$/.test(u)));
  }
});

test('mitten level 1 avoids the look-alike letters, level 3 leans on them', () => {
  const hard = new Set('bdpqgaenhriljt');
  let l1 = 0, l3 = 0;
  for (let i = 0; i < N; i++) {
    l1 += mittenDeal(1, mulberry32(i)).lower.filter(c => 'bdqg'.includes(c)).length;
    l3 += mittenDeal(3, mulberry32(i)).lower.filter(c => hard.has(c)).length;
  }
  assert.equal(l1, 0);
  assert.ok(l3 / (N * 5) > 0.7);
});

test('mitten matching: select, match, miss, and first-try tracking', () => {
  const answers = [];
  const m = createMitten({ upper: ['A', 'B', 'C'], lower: ['c', 'a', 'b'] }, x => answers.push(x));
  assert.equal(m.tap('upper', 'A'), 'select');
  assert.equal(m.tap('lower', 'b'), 'miss');
  assert.equal(m.tap('upper', 'A'), 'select');
  assert.equal(m.tap('lower', 'a'), 'match');
  assert.deepEqual(answers, [{ firstTry: false }]);
  assert.equal(m.tap('lower', 'a'), 'ignored');            // already matched
  assert.equal(m.tap('lower', 'c'), 'select');             // either row can go first
  assert.equal(m.tap('upper', 'C'), 'match');
  assert.equal(m.tap('upper', 'B'), 'select');
  assert.equal(m.tap('upper', 'B'), 'select');             // same card again: still selected, no penalty
  assert.equal(m.done, false);
  assert.equal(m.tap('lower', 'b'), 'match');
  assert.deepEqual(answers, [{ firstTry: false }, { firstTry: true }, { firstTry: false }]);
  assert.equal(m.done, true);
});

test('mitten: picking another card in the same row just moves the selection', () => {
  const answers = [];
  const m = createMitten({ upper: ['A', 'B'], lower: ['a', 'b'] }, x => answers.push(x));
  m.tap('upper', 'A');
  assert.equal(m.tap('upper', 'B'), 'select');
  assert.equal(m.tap('lower', 'b'), 'match');
  assert.deepEqual(answers, [{ firstTry: true }]);
});

test('count trails stay in range for the level', () => {
  for (let i = 0; i < N; i++) {
    const a = countTrail(1, mulberry32(i), 6);
    assert.ok(a.start >= 1 && a.start + 5 <= 20, JSON.stringify(a));
    const b = countTrail(2, mulberry32(i), 6);
    assert.ok(b.start >= 1 && b.start + 5 <= 50);
    const c = countTrail(3, mulberry32(i), 6);
    assert.ok(c.start >= 1 && c.start + 5 <= 100);
  }
});

test('at levels 1 and 2 at least half of the trails run through the teens', () => {
  for (const level of [1, 2]) {
    let teen = 0;
    for (let i = 0; i < N; i++) {
      const t = countTrail(level, mulberry32(i), 6);
      if (t.start + 5 >= 13 && t.start <= 19) teen++;
    }
    assert.ok(teen >= N / 2, `level ${level}: ${teen}`);
  }
});

test('count question for 17 offers 70; choices are unique, speakable and exclude the lead-in', () => {
  for (let i = 0; i < N; i++) {
    const q = countQuestion(17, mulberry32(i));
    const keys = q.choices.map(c => c.key);
    assert.ok(keys.includes('70'));
    assert.equal(q.choices[q.answer].key, '17');
    assert.deepEqual(q.prompt, ['n.14', 'n.15', 'n.16', 'q.trail']);
    assert.deepEqual(q.after, ['n.17']);
  }
  for (let n = 1; n <= 100; n++) for (let i = 0; i < 20; i++) {
    const q = countQuestion(n, mulberry32(i));
    const keys = q.choices.map(c => c.key);
    assert.equal(keys.length, 3);
    assert.equal(new Set(keys).size, 3);
    assert.ok(keys.every(k => +k >= 1 && +k <= 109 && ![n - 1, n - 2, n - 3].includes(+k)), `${n}: ${keys}`);
    assert.equal(q.choices[q.answer].key, String(n));
    assert.ok([...q.prompt, ...q.after].every(id => clipIds.has(id)), `${n}`);
    assert.deepEqual(q.show.trail, [n - 3, n - 2, n - 1].filter(x => x >= 1));
  }
});

test('count source walks six numbers in a row', () => {
  const next = countSource(1, mulberry32(5), 6);
  const targets = Array.from({ length: 6 }, () => +next().after[0].slice(2));
  for (let i = 1; i < 6; i++) assert.equal(targets[i], targets[i - 1] + 1);
});

test('sort deals six items of the right kind', () => {
  for (const level of [1, 2]) for (let i = 0; i < N; i++) {
    const deal = sortDeal(level, mulberry32(i));
    assert.equal(deal.length, 6);
    for (const it of deal) {
      assert.equal(it.kind, /^[0-9]$/.test(it.item) ? 'number' : 'letter');
      assert.ok(/^[0-9A-Za-z]$/.test(it.item));
      assert.ok(!'OolI'.includes(it.item), 'no glyphs that look identical to a digit');
    }
    assert.ok(deal.some(d => d.kind === 'number') && deal.some(d => d.kind === 'letter'));
  }
});

test('sort question has fixed number/letter choices and names the item afterwards', () => {
  const q9 = sortQuestion({ item: '9', kind: 'number' });
  assert.deepEqual(q9.choices.map(c => c.key), ['number', 'letter']);
  assert.equal(q9.answer, 0);
  assert.deepEqual(q9.after, ['fx.number', 'n.9']);
  const qp = sortQuestion({ item: 'P', kind: 'letter' });
  assert.equal(qp.answer, 1);
  assert.deepEqual(qp.after, ['fx.letter', 'ln.p']);
  assert.equal(qp.show.big, 'P');
  for (const d of '0123456789') assert.ok(clipIds.has(sortQuestion({ item: d, kind: 'number' }).after[1]), d);
});

test('older tablets: snowball targets have a real width, and state animations are not overridden by the entrance animation', () => {
  const css = fs.readFileSync(new URL('../css/app.css', import.meta.url), 'utf8');
  const rule = css.match(/\.skin-throw \.card \{[^}]*\}/)[0];
  assert.ok(!/width: auto/.test(rule), rule);
  assert.ok(css.indexOf('.round .card { animation: rise') < css.indexOf('.card.wrong {'), 'entrance animation must come before the wrong/right/glow rules');
});
