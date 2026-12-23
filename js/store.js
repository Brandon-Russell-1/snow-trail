// Progress state: pure updates plus load/save.
import { ITEMS, PETS, hatchNeed } from './fort-core.js';

export const KEY = 'snowtrail.v1';
const RECENT_MAX = 8;

export function newState() {
  return { v: 1, skills: {}, stickers: 0, days: [], balls: 0, ...extras({}) };
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const strings = x => (Array.isArray(x) && x.every(v => typeof v === 'string') ? [...new Set(x)] : []);

// Coins, fort, hat, pets, egg, daily gift, opened bonus stops. Anything missing
// or damaged falls back to empty, so an older save keeps its levels.
function extras(s) {
  return {
    coins: Number.isInteger(s.coins) && s.coins > 0 ? s.coins : 0,
    owned: strings(s.owned),
    hat: typeof s.hat === 'string' ? s.hat : null,
    pets: strings(s.pets),
    egg: Number.isInteger(s.egg) && s.egg > 0 ? s.egg : 0,
    gift: typeof s.gift === 'string' && DAY.test(s.gift) ? s.gift : null,
    open: strings(s.open),
  };
}

function isObj(x) { return x !== null && typeof x === 'object' && !Array.isArray(x); }

function validSkill(s) {
  return isObj(s) && [1, 2, 3].includes(s.level) && Array.isArray(s.recent) &&
    s.recent.every(b => typeof b === 'boolean') &&
    Number.isInteger(s.seen) && Number.isInteger(s.correct);
}

export function parseState(raw) {
  try {
    const s = JSON.parse(raw);
    if (!isObj(s) || s.v !== 1 || !isObj(s.skills)) return newState();
    if (!Number.isInteger(s.stickers) || s.stickers < 0) return newState();
    if (!Array.isArray(s.days) || !s.days.every(d => /^\d{4}-\d{2}-\d{2}$/.test(d))) return newState();
    if (!Object.values(s.skills).every(validSkill)) return newState();
    const balls = s.balls === undefined ? 0 : s.balls;           // older saves have no snowballs
    if (![0, 1, 2].includes(balls)) return newState();
    return { v: 1, skills: s.skills, stickers: s.stickers, days: [...new Set(s.days)].sort(), balls, ...extras(s) };
  } catch {
    return newState();
  }
}

export function skillState(state, skillId) {
  return state.skills[skillId] || { level: 1, recent: [], seen: 0, correct: 0 };
}

export function recordAnswer(state, skillId, firstTry) {
  const sk = skillState(state, skillId);
  const next = {
    level: sk.level,
    recent: [...sk.recent, !!firstTry].slice(-RECENT_MAX),
    seen: sk.seen + 1,
    correct: sk.correct + (firstTry ? 1 : 0),
  };
  return { ...state, skills: { ...state.skills, [skillId]: next } };
}

export function finishAdventure(state, today) {
  const days = state.days.includes(today) ? state.days : [...state.days, today].sort();
  return { ...state, stickers: state.stickers + 1, days };
}

// A game picked from the trail earns a snowball; three snowballs make a sticker.
export function finishGame(state, today) {
  const days = state.days.includes(today) ? state.days : [...state.days, today].sort();
  const balls = (state.balls || 0) + 1;
  const earned = balls >= 3;
  return { earned, state: { ...state, days, balls: earned ? 0 : balls, stickers: state.stickers + (earned ? 1 : 0) } };
}

export function earn(state, n) {
  return { ...state, coins: Math.max(0, state.coins + n) };
}

export function buy(state, item) {
  if (state.owned.includes(item.id) || state.coins < item.price) return { ok: false, state };
  const next = { ...state, coins: state.coins - item.price, owned: [...state.owned, item.id] };
  return { ok: true, state: item.kind === 'hat' ? { ...next, hat: item.id } : next };
}

// Put on a hat he owns, or take it off with null.
export function wear(state, hatId) {
  if (hatId === null) return { ...state, hat: null };
  const item = ITEMS.find(i => i.id === hatId);
  if (!item || item.kind !== 'hat' || !state.owned.includes(hatId)) return state;
  return { ...state, hat: hatId };
}

export function claimGift(state, today, rng) {
  if (state.gift === today) return { coins: 0, state };
  const coins = 10 + Math.floor(rng() * 10);
  return { coins, state: { ...state, gift: today, coins: state.coins + coins } };
}

// Every finished game warms the egg; when it is ready the next pet hatches.
export function eggTick(state) {
  if (state.pets.length >= PETS.length) return { hatched: null, state };
  const egg = state.egg + 1;
  if (egg < hatchNeed(state.pets.length)) return { hatched: null, state: { ...state, egg } };
  const pet = PETS.find(p => !state.pets.includes(p));
  return { hatched: pet, state: { ...state, egg: 0, pets: [...state.pets, pet] } };
}

export function openBonus(state, ids) {
  return { ...state, open: [...new Set([...state.open, ...ids])] };
}

function prevDay(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return localDate(new Date(y, m - 1, d - 1));
}

export function streak(state, today) {
  const days = new Set(state.days);
  let cur = days.has(today) ? today : prevDay(today);
  let n = 0;
  while (days.has(cur)) { n++; cur = prevDay(cur); }
  return n;
}

export function localDate(d) {
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function load() {
  try { return parseState(localStorage.getItem(KEY)); } catch { return newState(); }
}

export function save(state) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode: play on without saving */ }
}
