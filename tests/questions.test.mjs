import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeQuestion, mulberry32, CHOICE_SKILLS } from '../js/questions.js';
import { WORDS, LETTERS, SIGHT, SOUND_LETTERS, allImages } from '../js/content.js';

const by = Object.fromEntries(WORDS.map(w => [w.id, w]));
const N = 500;

for (const skill of CHOICE_SKILLS)
  for (const level of [1, 2, 3])
    test(`${skill} L${level} is well formed`, () => {
      for (let i = 0; i < N; i++) {
        const q = makeQuestion(skill, level, mulberry32(i));
        assert.equal(q.skill, skill);
        assert.ok(q.prompt.length > 0);
        assert.ok(q.prompt.every(p => typeof p === 'string' && p.length > 0));
        assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.choices.length);
        assert.ok(q.choices.length >= 2 && q.choices.length <= 4);
        assert.equal(new Set(q.choices.map(c => c.key)).size, q.choices.length);
        assert.ok(q.choices.every(c => c.img || c.text));
      }
    });

test('choice skills are the nine in the plan', () => {
  assert.deepEqual([...CHOICE_SKILLS].sort(),
    ['blend', 'earth', 'final', 'letterSound', 'living', 'onset', 'rhyme', 'sight', 'warmup']);
});

test('rhyme has exactly one rhyming choice and never offers the prompt word', () => {
  for (const level of [1, 2, 3]) for (let i = 0; i < N; i++) {
    const q = makeQuestion('rhyme', level, mulberry32(i));
    const word = q.prompt[q.prompt.length - 1].replace('w.', '');
    assert.ok(by[word], word);
    assert.ok(!q.choices.some(c => c.key === word));
    assert.equal(q.choices.filter(c => by[c.key].rime === by[word].rime).length, 1);
    assert.equal(by[q.choices[q.answer].key].rime, by[word].rime);
  }
});

test('onset has exactly one choice with the asked sound', () => {
  for (const level of [1, 2, 3]) for (let i = 0; i < N; i++) {
    const q = makeQuestion('onset', level, mulberry32(i));
    const sound = q.prompt[q.prompt.length - 1].replace('s.', '');
    assert.equal(q.choices.filter(c => by[c.key].onset === sound).length, 1);
    assert.equal(by[q.choices[q.answer].key].onset, sound);
  }
});

test('final has exactly one choice with the asked sound', () => {
  for (const level of [1, 2, 3]) for (let i = 0; i < N; i++) {
    const q = makeQuestion('final', level, mulberry32(i));
    const sound = q.prompt[q.prompt.length - 1].replace('s.', '');
    assert.equal(q.choices.filter(c => by[c.key].final === sound).length, 1);
    assert.equal(by[q.choices[q.answer].key].final, sound);
  }
});

test('blend asks onset then rime of a simple word; level 3 shows written words', () => {
  for (const level of [1, 2, 3]) for (let i = 0; i < N; i++) {
    const q = makeQuestion('blend', level, mulberry32(i));
    const w = by[q.choices[q.answer].key];
    assert.ok(w.cvc);
    assert.deepEqual(q.prompt.slice(-3), [`s.${w.onset}`, 'pause', `r.${w.rime}`]);
    assert.ok(q.choices.every(c => by[c.key].cvc));
    assert.ok(q.choices.every(c => (level === 3 ? c.text === c.key && !c.img : !!c.img)));
  }
});

test('letterSound never offers two letters that make the asked sound', () => {
  for (const level of [1, 2, 3]) for (let i = 0; i < N; i++) {
    const q = makeQuestion('letterSound', level, mulberry32(i));
    const sound = q.prompt[q.prompt.length - 1].replace('s.', '');
    const snd = k => LETTERS.find(l => l.lower === k).sound;
    assert.equal(q.choices.filter(c => snd(c.key) === sound).length, 1);
    assert.ok(q.choices.every(c => SOUND_LETTERS[level - 1].includes(c.key)));
  }
});

test('sight words come from the level list', () => {
  for (const level of [1, 2, 3]) for (let i = 0; i < N; i++) {
    const q = makeQuestion('sight', level, mulberry32(i));
    assert.equal(q.choices.length, 3);
    assert.ok(q.choices.every(c => SIGHT[level - 1].includes(c.text)));
    assert.equal(q.prompt[q.prompt.length - 1], `sw.${q.choices[q.answer].text}`);
  }
});

test('warmup count shows as many things as the answer says', () => {
  let seen = 0;
  for (let i = 0; i < N; i++) {
    const q = makeQuestion('warmup', 1, mulberry32(i));
    if (q.prompt[0] !== 'q.count') continue;
    seen++;
    assert.equal(String(q.show.imgs.length), q.choices[q.answer].text);
    assert.ok(q.show.imgs.length >= 1 && q.show.imgs.length <= 10);
  }
  assert.ok(seen > 50);
});

test('warmup pattern continues the AB pattern', () => {
  let seen = 0;
  for (let i = 0; i < N; i++) {
    const q = makeQuestion('warmup', 1, mulberry32(i));
    if (q.prompt[0] !== 'q.pattern') continue;
    seen++;
    const s = q.show.imgs;
    assert.equal(q.choices[q.answer].img, s[s.length - 2]);
    assert.notEqual(s[0], s[1]);
  }
  assert.ok(seen > 50);
});

test('answer position varies', () => {
  for (const skill of CHOICE_SKILLS) {
    const used = new Set();
    let max = 0;
    for (let i = 0; i < 300; i++) {
      const q = makeQuestion(skill, 2, mulberry32(i));
      used.add(q.answer); max = Math.max(max, q.choices.length);
    }
    assert.equal(used.size, max, skill);
  }
});

test('questions vary', () => {
  for (const skill of CHOICE_SKILLS) {
    const keys = new Set();
    for (let i = 0; i < 100; i++) keys.add(JSON.stringify(makeQuestion(skill, 2, mulberry32(i)).prompt));
    assert.ok(keys.size >= 4, skill);
  }
});

test('every img file exists', () => {
  const missing = allImages().filter(f => !fs.existsSync(new URL('../img/' + f, import.meta.url)));
  assert.deepEqual(missing, []);
});

test('last-sound questions only show words whose last sound is unambiguous', () => {
  for (const level of [1, 2, 3]) for (let i = 0; i < 2000; i++) {
    const q = makeQuestion('final', level, mulberry32(i));
    assert.deepEqual(q.choices.filter(c => by[c.key].final === null).map(c => c.key), []);
  }
});

test('blend names its pictures whenever it shows pictures', () => {
  for (let i = 0; i < 50; i++) {
    assert.equal(makeQuestion('blend', 1, mulberry32(i)).nameChoices, true);
    assert.equal(makeQuestion('blend', 2, mulberry32(i)).nameChoices, true);
    assert.equal(makeQuestion('blend', 3, mulberry32(i)).nameChoices, false);
  }
});

test('code avoids features that older tablets lack', () => {
  const read = dir => fs.readdirSync(new URL(dir, import.meta.url), { recursive: true })
    .filter(f => /\.(js|css)$/.test(f)).map(f => [f, fs.readFileSync(new URL(dir + f, import.meta.url), 'utf8')]);
  const bad = [];
  for (const [f, src] of [...read('../js/'), ...read('../css/')]) {
    if (/\|\|=|\?\?=|&&=/.test(src)) bad.push(f + ': logical assignment');
    if (/\.replaceChildren\(/.test(src)) bad.push(f + ': replaceChildren');
    if (/\binset\s*:/.test(src)) bad.push(f + ': inset');
  }
  assert.deepEqual(bad, []);
});
