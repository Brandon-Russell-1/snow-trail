// Screens: trail home, a stop's games, playing games, sticker reward, grown-up page.
import { load, save, recordAnswer, finishAdventure, finishGame, streak, localDate, skillState, newState } from './store.js';
import { adjustLevel, MAX_LEVEL } from './level.js';
import { pickSession, ROUNDS, WARMUP_ROUNDS } from './session.js';
import { mulberry32 } from './questions.js';
import { STICKERS } from './content.js';
import { AREAS, areaStars } from './path-core.js';
import { browserPlayer } from './audio.js';
import { runGame as runChoiceGame } from './round.js';
import { runGame as runMittenGame } from './games/mitten.js';
import { renderParent } from './parent.js';
import { el, pic, guideSvg, sleep, swap } from './ui.js';

const params = new URLSearchParams(location.search);
const TEST = params.has('test');
const app = document.getElementById('app');
const rng = TEST ? mulberry32(Number(params.get('seed')) || 7) : Math.random;
const silent = { play: async () => {}, stop() {}, preload() {} };

let state = load();
let player = silent;
let holdTimer = null;                 // the grown-up gear's press-and-hold timer
let nav = 0;                          // bumps on every screen change; stale async work checks it
let greeted = false;                  // Juniper introduces herself once per visit

const GAME_ICON = {
  warmup: '2744.svg', rhyme: '1f431.svg', onset: '1f41d.svg', final: '1f41f.svg', blend: '26c4.svg',
  letterSound: '1f524.svg', caseMatch: '1f9e4.svg', sight: '2b50.svg', count: '1f98a.svg',
  numLetter: '1f522.svg', living: '1f333.svg', earth: '1f30d.svg',
};

// Where Juniper and the five stops sit on the trail, in percent of the screen.
const TRAIL = {
  wide: { guide: [16, 56], stops: [[37, 74], [49, 36], [62, 72], [75, 34], [88, 66]] },
  tall: { guide: [30, 20], stops: [[72, 27], [30, 43], [70, 57], [30, 72], [68, 87]] },
};

function go(screen) {
  nav++;
  clearTimeout(holdTimer);
  player.stop();
  window.__test = null;
  screen();
}

const today = () => localDate(new Date());
const stars = n => el('div', { class: 'stars' },
  [0, 1, 2].map(i => pic('2b50.svg', i < n ? '' : 'dim')));
const snowballs = () => el('div', { class: 'balls', id: 'balls', 'aria-label': `${state.balls || 0} of 3 snowballs` },
  [0, 1, 2].map(i => el('div', { class: 'ball' + (i < (state.balls || 0) ? ' on' : '') })));

// ---------- trail home ----------
function home() {
  const tall = window.innerHeight > window.innerWidth;
  const spots = tall ? TRAIL.tall : TRAIL.wide;
  const n = streak(state, today());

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

  // The dotted trail runs from Juniper through every stop.
  const pts = [spots.guide, ...spots.stops];
  const trail = el('div', { class: 'trail-line' });
  trail.innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    <polyline points="${pts.map(p => p.join(',')).join(' ')}" fill="none" stroke="#fff" stroke-width="7"
      stroke-dasharray="1 16" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" opacity=".85"/></svg>`;

  const at = ([x, y]) => `left:${x}%;top:${y}%`;
  const stops = AREAS.map((area, i) => el('button',
    { class: 'stop', id: `stop-${area.id}`, style: at(spots.stops[i]), 'aria-label': area.label,
      onclick: () => go(() => areaScreen(area)) },
    el('div', { class: 'stop-disc' }, pic(area.icon)),
    el('div', { class: 'stop-label', text: area.label }),
    stars(areaStars(state, area))));

  swap(app, el('div', { class: 'home' + (tall ? ' tall' : '') },
    trail,
    el('div', { class: 'home-top' },
      el('h1', { class: 'title', text: 'Snow Trail' }),
      el('div', { class: 'home-row' },
        n > 0 ? el('div', { class: 'pill', 'aria-label': `${n} days in a row` }, pic('2b50.svg'), el('span', { text: String(n) })) : null,
        el('button', { class: 'pill', id: 'globe-btn', 'aria-label': 'My stickers', onclick: () => go(() => reward(false)) },
          pic('1f52e.svg'), el('span', { text: String(state.stickers) })))),
    el('button', { class: 'guide-btn big', id: 'start', style: at(spots.guide), 'aria-label': "Juniper: start today's adventure",
      onclick: () => go(() => play(pickSession(state, rng), { adventure: true })) }, guideSvg()),
    stops, gear));
  player.play([greeted ? 'guide.where' : 'guide.hello']);   // silent until the first tap on some tablets
  greeted = true;
}

let wasTall = window.innerHeight > window.innerWidth;
window.addEventListener('resize', () => {
  const tall = window.innerHeight > window.innerWidth;
  if (tall !== wasTall && document.querySelector('.home')) go(home);   // tablet was turned
  wasTall = tall;
});

// ---------- one stop: pick a game ----------
function areaScreen(area, quiet = false) {
  const cards = area.skills.map(skill => {
    const sk = skillState(state, skill);
    return el('button', { class: 'card game-card', id: `game-${skill}`, 'aria-label': skill,
      onclick: () => go(() => play([skill], { area })) },
      pic(GAME_ICON[skill]),
      el('div', { class: 'levels' }, Array.from({ length: MAX_LEVEL[skill] }, (_, i) =>
        el('div', { class: 'lv' + (i < Math.min(sk.level, MAX_LEVEL[skill]) && sk.seen > 0 ? ' on' : '') }))));
  });
  const say = () => player.play([`area.${area.id}`, 'guide.game']);
  swap(app,
    el('div', { class: 'top' },
      el('button', { class: 'icon-btn', id: 'home-btn', 'aria-label': 'Back to the trail', onclick: () => go(home) }, pic('1f3e0.svg')),
      snowballs(),
      el('button', { class: 'guide-btn', id: 'replay-btn', 'aria-label': 'Juniper: say it again', onclick: say }, guideSvg())),
    el('div', { class: 'stage', id: 'area' },
      el('div', { class: 'area-head' }, pic(area.icon), el('span', { text: area.label })),
      el('div', { class: `choices n${cards.length}`, style: `--cols:${cards.length}` }, cards)));
  player.preload(area.skills.map(s => `intro.${s}`));
  if (!quiet) say();
}

// ---------- playing one or more games ----------
async function play(games, { adventure = false, area = null } = {}) {
  const my = nav;
  const alive = () => my === nav;
  // Test pages can ask for particular games: ?test=1&games=caseMatch,count
  const forced = TEST && adventure && params.get('games');
  if (forced) games = forced.split(',').filter(g => g in MAX_LEVEL);

  const dots = games.length > 1 ? games.map(() => el('div', { class: 'dot' })) : [];
  const pips = el('div', { class: 'pips' });
  const stage = el('div', { class: 'stage' });
  const guide = el('button', { class: 'guide-btn', id: 'replay-btn', 'aria-label': 'Juniper: say it again' }, guideSvg());
  let replay = () => {};
  guide.addEventListener('click', () => replay());
  const back = () => go(area ? () => areaScreen(area) : home);
  swap(app,
    el('div', { class: 'top' },
      el('button', { class: 'icon-btn', id: 'home-btn', 'aria-label': 'Back', onclick: back }, pic('1f3e0.svg')),
      el('div', { class: 'dots' }, dots),
      guide),
    pips, stage);

  const ctx = {
    stage, player, rng, alive,
    pause: ms => (TEST ? Promise.resolve() : sleep(ms)),
    setReplay: fn => { replay = fn; },
    setPips: (done, total) => swap(pips,
      Array.from({ length: total }, (_, i) => el('div', { class: 'pip' + (i < done ? ' done' : '') }))),
    onAnswer: (skill, firstTry) => {
      state = recordAnswer(state, skill, firstTry);
      save(state);
      if (firstTry) {                                   // Juniper hops when he gets it first try
        guide.classList.remove('cheer');
        void guide.offsetWidth;
        guide.classList.add('cheer');
      }
    },
  };

  player.preload(games.map(g => `intro.${g}`));
  for (let g = 0; g < games.length; g++) {
    const skill = games[g];
    dots.forEach((d, i) => { d.className = 'dot' + (i < g ? ' done' : i === g ? ' now' : ''); });
    swap(pips);
    replay = () => player.play([`intro.${skill}`]);
    swap(stage, el('div', { class: 'intro' }, el('div', { class: 'intro-card' }, pic(GAME_ICON[skill]))));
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

  if (adventure) {
    state = finishAdventure(state, today());
    save(state);
    go(() => reward(true));
    return;
  }
  const result = finishGame(state, today());
  state = result.state;
  save(state);
  if (result.earned) { go(() => reward(true)); return; }
  go(() => { areaScreen(area, true); player.play(['guide.nice']); });   // back at the stop, with a new snowball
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
  const n = streak(state, today());
  swap(app,
    el('div', { class: 'top' },
      el('button', { class: 'icon-btn', id: 'home-btn', 'aria-label': 'Back to the trail', onclick: () => go(home) }, pic('1f3e0.svg')),
      el('div', { class: 'streak', id: 'streak' }, Array.from({ length: Math.min(n, 7) }, () => pic('2b50.svg')),
        n > 7 ? el('span', { text: String(n) }) : null),
      el('div', { class: 'guide-btn still' }, guideSvg())),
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
    try { player = await browserPlayer(on => document.body.classList.toggle('talking', on)); } catch { player = silent; }
  }
  go(params.has('parent') ? parent : home);
}
start();
