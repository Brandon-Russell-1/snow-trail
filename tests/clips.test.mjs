import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CLIPS, staticClipIds } from '../tools/clips.mjs';
import { makeQuestion, mulberry32, CHOICE_SKILLS } from '../js/questions.js';

const ids = new Set(CLIPS.map(c => c.id));

test('clip ids are unique and every clip has text', () => {
  assert.equal(ids.size, CLIPS.length);
  assert.ok(CLIPS.every(c => /^[a-zA-Z0-9.]+$/.test(c.id) && c.text.trim().length > 0));
});

test('every clip a question can ask for exists', () => {
  const missing = new Set();
  for (const skill of CHOICE_SKILLS) for (const level of [1, 2, 3]) for (let i = 0; i < 700; i++) {
    const q = makeQuestion(skill, level, mulberry32(i));
    const wanted = [...q.prompt, ...(q.after || []), ...q.choices.map(c => c.say).filter(Boolean)];
    wanted.filter(id => id !== 'pause' && !ids.has(id)).forEach(id => missing.add(id));
  }
  assert.deepEqual([...missing], []);
});

test('every clip the screens and special games ask for exists', () => {
  assert.deepEqual(staticClipIds().filter(id => !ids.has(id)), []);
});

test('the script fits the voice budget', () => {
  const chars = CLIPS.reduce((n, c) => n + c.text.length, 0);
  assert.ok(chars <= 6000, `script is ${chars} characters`);
});

test('texts.json matches the clip list and every recorded clip is a known id', () => {
  const texts = JSON.parse(fs.readFileSync(new URL('../audio/texts.json', import.meta.url), 'utf8'));
  assert.deepEqual(texts, Object.fromEntries(CLIPS.map(c => [c.id, c.text])));
  const manifest = JSON.parse(fs.readFileSync(new URL('../audio/manifest.json', import.meta.url), 'utf8'));
  assert.deepEqual(manifest.filter(id => !ids.has(id)), []);
  assert.deepEqual(manifest.filter(id => !fs.existsSync(new URL(`../audio/${id}.mp3`, import.meta.url))), []);
});
