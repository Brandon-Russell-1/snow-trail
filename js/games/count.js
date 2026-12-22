// Count the Trail: the voice counts the last few stones, the child taps the next number.
import { shuffle } from '../questions.js';

const LIMIT = [20, 50, 100];

// Where a run of `rounds` consecutive numbers starts. Until level 3, at least
// half of the runs pass through the teens (the numbers that need the most work).
export function countTrail(level, rng, rounds = 6) {
  const lv = Math.min(3, Math.max(1, level));
  const max = LIMIT[lv - 1] - rounds + 1;
  const between = (lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
  let start;
  if (lv === 1) start = rng() < 0.6 ? between(10, max) : between(1, max);
  else if (lv === 2) start = rng() < 0.55 ? between(11, 17) : between(18, max);
  else {
    // Prefer runs that cross a new ten (28, 29, 30, 31...).
    const decade = 10 * between(3, 9);
    start = rng() < 0.6 ? Math.min(max, decade - 3) : between(20, max);
  }
  return { start, end: start + rounds - 1 };
}

export function countQuestion(n, rng) {
  const lead = [n - 3, n - 2, n - 1].filter(x => x >= 1);
  const ones = n % 10, tens = Math.floor(n / 10);
  const candidates = [];
  if (n >= 13 && n <= 19) candidates.push((n - 10) * 10);          // 17 heard as "seventy"
  if (n >= 20 && ones !== 0 && tens !== ones) candidates.push(ones * 10 + tens);   // 21 / 12
  if (n >= 20 && ones === 0 && n <= 90) candidates.push(tens + 10);                // 30 / 13
  candidates.push(...shuffle([n + 1, n + 2, n + 10, n + 9], rng));
  const wrong = [];
  for (const c of candidates) {
    if (wrong.length === 2) break;
    if (c !== n && c >= 1 && c <= 109 && !lead.includes(c) && !wrong.includes(c)) wrong.push(c);
  }
  const show = x => ({ key: String(x), text: String(x) });
  const choices = shuffle([n, ...wrong], rng).map(show);
  return {
    skill: 'count',
    prompt: [...lead.map(x => `n.${x}`), 'q.trail'],
    choices,
    answer: choices.findIndex(c => c.key === String(n)),
    show: { trail: lead },
    after: [`n.${n}`],
  };
}

export function countSource(level, rng, rounds = 6) {
  let { start } = countTrail(level, rng, rounds);
  return () => countQuestion(start++, rng);
}
