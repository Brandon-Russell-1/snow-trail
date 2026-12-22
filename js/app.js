// Screens: home, today's adventure, sticker reward, grown-up page.
import { load, save, recordAnswer, finishAdventure, streak, localDate, skillState, newState } from './store.js';
import { adjustLevel, MAX_LEVEL } from './level.js';
import { pickSession, ROUNDS, WARMUP_ROUNDS } from './session.js';
import { mulberry32 } from './questions.js';
import { STICKERS } from './content.js';
import { browserPlayer } from './audio.js';
import { runGame as runChoiceGame } from './round.js';
import { runGame as runMittenGame } from './games/mitten.js';
import { renderParent } from './parent.js';
import { el, pic, foxSvg, sleep, swap } from './ui.js';

const params = new URLSearchParams(location.search);
const TEST = params.has('test');
const app = document.getElementById('app');
const rng = TEST ? mulberry32(Number(params.get('seed')) || 7) : Math.random;
const silent = { play: async () => {}, stop() {}, preload() {} };

let state = load();
let player = silent;
let holdTimer = null;                 // the grown-up gear's press-and-hold timer
let nav = 0;                          // bumps on every screen change; stale async work checks it

const INTRO_ICON = {
  warmup: '2744.svg', rhyme: '1f431.svg', onset: '1f41d.svg', final: '1f41f.svg', blend: '26c4.svg',
  letterSound: '1f524.svg', caseMatch: '1f9e4.svg', sight: '2b50.svg', count: '1f98a.svg',
  numLetter: '1f522.svg', living: '1f333.svg', earth: '1f30d.svg',
};

function go(screen) {
  nav++;
  clearTimeout(holdTimer);
  player.stop();
  window.__test = null;
  screen();
}

// ---------- home ----------
function home() {
  const n = streak(state, localDate(new Date()));
  const gear = el('button', { class: 'gear', 'aria-label': 'Grown-ups: press and hold' }, pic('2699.svg'));
  const startHold = () => {
    gear.classList.add('holding');
    clearTimeout(holdTimer);
    holdTimer = setTimeout(() => go(parent), 2000);
  };
  const endHold = () => { gear.classList.remove('holding'); clearTimeout(holdTimer); };
  gear.addEventListener('pointerdown', startHold);
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(e => gear.addEventListener(e, endHold));
  gear.addEventListener('contextmenu', e => e.preventDefault());

  swap(app, el('div', { class: 'home' },
    el('h1', { class: 'title', text: 'Snow Trail' }),
    el('button', { class: 'fox-btn', id: 'start', 'aria-label': "Start today's adventure", onclick: () => go(adventure) }, foxSvg()),
    el('div', { class: 'home-row' },
      el('button', { class: 'pill', id: 'globe-btn', 'aria-label': 'My stickers', onclick: () => go(() => reward(false)) },
        pic('1f52e.svg'), el('span', { text: String(state.stickers) })),
      n > 0 ? el('div', { class: 'pill', 'aria-label': `${n} days in a row` }, pic('2b50.svg'), el('span', { text: String(n) })) : null),
    gear));
  player.play(['ui.home']);           // silent until the first tap on some tablets; that is fine
}

// ---------- adventure ----------
async function adventure() {
  const my = nav;
  const alive = () => my === nav;
  // Test pages can ask for particular games: ?test=1&games=caseMatch,count
  const forced = TEST && params.get('games');
  const games = forced ? forced.split(',').filter(g => g in MAX_LEVEL) : pickSession(state, rng);
  const dots = games.map(() => el('div', { class: 'dot' }));
  const pips = el('div', { class: 'pips' });
  const stage = el('div', { class: 'stage' });
  let replay = () => {};
  swap(app, 
    el('div', { class: 'top' },
      el('button', { class: 'icon-btn', id: 'home-btn', 'aria-label': 'Home', onclick: () => go(home) }, pic('1f3e0.svg')),
      el('div', { class: 'dots' }, dots),
      el('button', { class: 'icon-btn', id: 'replay-btn', 'aria-label': 'Say it again', onclick: () => replay() }, pic('1f50a.svg'))),
    pips, stage);

  const ctx = {
    stage, player, rng, alive,
    pause: ms => (TEST ? Promise.resolve() : sleep(ms)),
    setReplay: fn => { replay = fn; },
    setPips: (done, total) => swap(pips, 
      ...Array.from({ length: total }, (_, i) => el('div', { class: 'pip' + (i < done ? ' done' : '') }))),
    onAnswer: (skill, firstTry) => { state = recordAnswer(state, skill, firstTry); save(state); },
  };

  player.preload(games.map(g => `intro.${g}`));
  for (let g = 0; g < games.length; g++) {
    const skill = games[g];
    dots.forEach((d, i) => { d.className = 'dot' + (i < g ? ' done' : i === g ? ' now' : ''); });
    swap(pips);
    replay = () => player.play([`intro.${skill}`]);
    swap(stage, el('div', { class: 'intro' },
      el('div', { class: 'intro-card' }, pic(INTRO_ICON[skill]))));
    await player.play([`intro.${skill}`]);
    await ctx.pause(500);
    if (!alive()) return;

    const level = Math.min(skillState(state, skill).level, MAX_LEVEL[skill]);
    if (skill === 'caseMatch') await runMittenGame(ctx, skill, level);
    else await runChoiceGame(ctx, skill, level, skill === 'warmup' ? WARMUP_ROUNDS : ROUNDS);
    if (!alive()) return;

    state = { ...state, skills: { ...state.skills, [skill]: adjustLevel(skillState(state, skill), MAX_LEVEL[skill]) } };
    save(state);
  }
  state = finishAdventure(state, localDate(new Date()));
  save(state);
  go(() => reward(true));
}

// ---------- sticker globe ----------
function reward(justEarned) {
  const shown = Math.min(state.stickers, STICKERS.length);
  const first = state.stickers - shown;
  const globe = el('div', { class: 'globe', id: 'globe' });
  for (let i = 0; i < shown; i++) {
    const idx = first + i;
    // Sunflower spiral: fills the globe evenly however many stickers there are.
    const r = 40 * Math.sqrt((i + 0.6) / STICKERS.length);
    const a = i * 2.399963;
    const s = pic(STICKERS[idx % STICKERS.length], justEarned && i === shown - 1 ? 'new' : '');
    s.style.left = `${50 + r * Math.cos(a)}%`;
    s.style.top = `${50 + r * Math.sin(a)}%`;
    globe.append(s);
  }
  const n = streak(state, localDate(new Date()));
  swap(app, 
    el('div', { class: 'top' },
      el('button', { class: 'icon-btn', id: 'home-btn', 'aria-label': 'Home', onclick: () => go(home) }, pic('1f3e0.svg')),
      el('div', { class: 'streak', id: 'streak' }, ...Array.from({ length: Math.min(n, 7) }, () => pic('2b50.svg')),
        n > 7 ? el('span', { text: String(n) }) : null),
      el('button', { class: 'icon-btn', id: 'again-btn', 'aria-label': 'Play again', onclick: () => go(adventure) }, pic('1f501.svg'))),
    el('div', { class: 'reward' }, globe,
      el('div', { class: 'pill', id: 'sticker-count' }, pic('2b50.svg'), el('span', { text: String(state.stickers) }))));
  if (justEarned) player.play(['ui.done']);
}

// ---------- grown-ups ----------
function parent() {
  renderParent(app, {
    state, player,
    onBack: () => go(home),
    onReset: () => { state = newState(); save(state); go(parent); },
  });
}

// ---------- start ----------
async function start() {
  if (!TEST) {
    try { player = await browserPlayer(); } catch { player = silent; }
  }
  go(params.has('parent') ? parent : home);
}
start();
