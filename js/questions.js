// Pure question generators. A Question is:
// { skill, prompt: clipId[], choices: {key, img?, text?, say?}[], answer: index,
//   nameChoices?: boolean  (speak each picture's word after the prompt),
//   show?: { imgs: string[], next?: boolean }  (things displayed above the choices),
//   after?: clipId[]  (spoken once the right answer is tapped) }
import { WORDS, LETTERS, SIGHT, SOUND_LETTERS, LIVING, EARTH, SHAPES, COUNT_IMG, PATTERN_IMGS } from './content.js';

export const CHOICE_SKILLS = ['rhyme', 'onset', 'final', 'blend', 'letterSound', 'sight', 'living', 'earth', 'warmup'];

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const pick = (arr, rng) => arr[Math.floor(rng() * arr.length)];

export function shuffle(arr, rng) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const clampLevel = level => Math.min(3, Math.max(1, level | 0 || 1));

// Put the right choice at a random position among the distractors.
function assemble(skill, prompt, right, wrong, rng, extra = {}) {
  const choices = shuffle([right, ...wrong], rng);
  return { skill, prompt, choices, answer: choices.indexOf(right), ...extra };
}

const pic = w => ({ key: w.id, img: w.img, say: `w.${w.id}` });

// Pick n words matching `ok`, no two sharing the value of `distinct` (so
// distractors do not all look like the same family).
function distractors(n, ok, rng, prefer = () => false) {
  const pool = shuffle(WORDS.filter(ok), rng);
  pool.sort((a, b) => Number(prefer(b)) - Number(prefer(a)));
  return pool.slice(0, n);
}

function rhyme(level, rng) {
  const families = {};
  WORDS.forEach(w => { (families[w.rime] = families[w.rime] || []).push(w); });
  const fam = pick(Object.values(families).filter(f => f.length >= 2), rng);
  const [word, right] = shuffle(fam, rng);
  const n = level === 1 ? 1 : 2;
  const wrong = distractors(n, w => w.rime !== word.rime, rng,
    level === 3 ? w => w.onset === right.onset : undefined);
  return assemble('rhyme', ['q.rhyme', `w.${word.id}`], pic(right), wrong.map(pic), rng, { nameChoices: true });
}

function soundPosition(skill, field, level, rng) {
  const sounds = [...new Set(WORDS.map(w => w[field]).filter(Boolean))];
  const sound = pick(sounds, rng);
  const right = pick(WORDS.filter(w => w[field] === sound), rng);
  const wrong = distractors(level, w => w[field] && w[field] !== sound && w.id !== right.id, rng);
  const prompt = skill === 'onset' ? ['q.onset', `kw.${sound}`, `s.${sound}`] : [`q.${skill}`, `s.${sound}`];
  return assemble(skill, prompt, pic(right), wrong.map(pic), rng, { nameChoices: true });
}

function blend(level, rng) {
  const cvc = WORDS.filter(w => w.cvc);
  const right = pick(cvc, rng);
  const n = level === 1 ? 1 : 2;
  // At level 3 the child reads, so prefer look-alike words (same first letter or same ending).
  const wrong = shuffle(cvc.filter(w => w.id !== right.id), rng)
    .sort((a, b) => (level === 3 ? near(b, right) - near(a, right) : 0))
    .slice(0, n);
  const show = level === 3 ? w => ({ key: w.id, text: w.id }) : pic;
  return assemble('blend', ['q.blend', `s.${right.onset}`, 'pause', `r.${right.rime}`],
    show(right), wrong.map(show), rng, { nameChoices: level < 3, after: [`w.${right.id}`] });
}
const near = (w, target) => Number(w.id[0] === target.id[0]) + Number(w.rime === target.rime);

function letterSound(level, rng) {
  const letters = SOUND_LETTERS[level - 1].map(l => LETTERS.find(x => x.lower === l));
  const right = pick(letters, rng);
  const wrong = shuffle(letters.filter(l => l.sound !== right.sound), rng).slice(0, level === 1 ? 2 : 3);
  const show = l => ({ key: l.lower, text: l.lower });
  return assemble('letterSound', ['q.letterSound', `kw.${right.lower === 'c' ? 'c' : right.sound}`, `s.${right.sound}`], show(right), wrong.map(show), rng);
}

function sight(level, rng) {
  const [right, ...rest] = shuffle(SIGHT[level - 1], rng);
  const show = w => ({ key: w, text: w });
  return assemble('sight', ['q.sight', `sw.${right}`], show(right), rest.slice(0, 2).map(show), rng);
}

function fact(skill, items, rng) {
  const item = pick(items, rng);
  const show = img => ({ key: img, img });
  return assemble(skill, [item.id], show(item.right), item.wrong.map(show), rng);
}

function warmup(rng) {
  const kind = pick(['count', 'shape', 'pattern'], rng);
  if (kind === 'count') {
    const n = 1 + Math.floor(rng() * 10);
    const others = shuffle([n - 2, n - 1, n + 1, n + 2].filter(x => x >= 1 && x <= 12), rng).slice(0, 2);
    const show = x => ({ key: String(x), text: String(x) });
    return assemble('warmup', ['q.count'], show(n), others.map(show), rng,
      { show: { imgs: Array(n).fill(COUNT_IMG) }, after: [`n.${n}`] });
  }
  if (kind === 'shape') {
    const [right, ...rest] = shuffle(SHAPES, rng);
    const show = s => ({ key: s, img: `shape-${s}.svg` });
    return assemble('warmup', ['q.shape', `sh.${right}`], show(right), rest.slice(0, 2).map(show), rng);
  }
  const [a, b] = shuffle(PATTERN_IMGS, rng);
  const len = 4 + Math.floor(rng() * 2);                 // 4 or 5 shown, then "what comes next?"
  const imgs = Array.from({ length: len }, (_, i) => (i % 2 ? b : a));
  const next = len % 2 ? b : a;
  const other = next === a ? b : a;
  const show = img => ({ key: img, img });
  return assemble('warmup', ['q.pattern'], show(next), [show(other)], rng, { show: { imgs, next: true } });
}

export function makeQuestion(skill, level, rng) {
  const lv = clampLevel(level);
  switch (skill) {
    case 'rhyme': return rhyme(lv, rng);
    case 'onset': return soundPosition('onset', 'onset', lv, rng);
    case 'final': return soundPosition('final', 'final', lv, rng);
    case 'blend': return blend(lv, rng);
    case 'letterSound': return letterSound(lv, rng);
    case 'sight': return sight(lv, rng);
    case 'living': return fact('living', LIVING, rng);
    case 'earth': return fact('earth', EARTH, rng);
    case 'warmup': return warmup(rng);
    default: throw new Error(`no choice questions for skill "${skill}"`);
  }
}
