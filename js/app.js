// Screens: trail home, a stop's games, playing games, the fort and its shop, sticker reward, grown-up page.
import { load, save, recordAnswer, finishAdventure, finishGame, streak, localDate, skillState, newState,
  earn, buy, wear, claimGift, eggTick, openBonus } from './store.js';
import { adjustLevel, MAX_LEVEL } from './level.js';
import { pickSession, ROUNDS, WARMUP_ROUNDS } from './session.js';
import { mulberry32 } from './questions.js';
import { STICKERS } from './content.js';
import { AREAS, areaStars } from './path-core.js';
import { ITEMS, BONUS, COIN, newlyOpen, mixedSource, skinFor, totalStars } from './fort-core.js';
import { browserPlayer } from './audio.js';
import { createSound } from './sfx.js';
import { runGame as runChoiceGame } from './round.js';
import { runGame as runMittenGame } from './games/mitten.js';
import { renderParent } from './parent.js';
import { fortScene } from './fort.js';
import { el, pic, guideSvg, sleep, swap, coinFly, confetti, snowfall } from './ui.js';

const params = new URLSearchParams(location.search);
const TEST = params.has('test');
const app = document.getElementById('app');
const rng = TEST ? mulberry32(Number(params.get('seed')) || 7) : Math.random;
const silent = { play: async () => {}, stop() {}, preload() {} };
const sound = createSound({ silent: TEST });
const pause = ms => (TEST ? Promise.resolve() : sleep(ms));

let state = load();
let player = silent;
let holdTimer = null;                 // the grown-up gear's press-and-hold timer
let nav = 0;                          // bumps on every screen change; stale async work checks it
let greeted = false;
let justBought = { id: null, until: 0 };   // the second half of a double tap on a new purchase is ignored                  // Juniper introduces herself once per visit

const GAME_ICON = {
  warmup: '2744.svg', rhyme: '1f431.svg', onset: '1f41d.svg', final: '1f41f.svg', blend: '26c4.svg',
  letterSound: '1f524.svg', caseMatch: '1f9e4.svg', sight: '2b50.svg', count: '1f98a.svg',
  numLetter: '1f522.svg', living: '1f333.svg', earth: '1f30d.svg', peak: '1f3d4.svg', pond: '26f8.svg',
};

// Where the fort, Juniper and the seven stops sit on the trail, in percent of the screen.
const TRAIL = {
  wide: { fort: [15, 37], guide: [15, 79], stops: [[35, 36], [44.6, 73], [54.3, 36], [64, 73], [73.6, 36], [83.3, 73], [93, 36]] },
  tall: { fort: [28, 20], guide: [73, 20], stops: [[30, 39.5], [70, 48], [30, 56.5], [70, 65], [30, 73.5], [70, 82], [30, 90.5]] },
};

function go(screen) {
  nav++;
  clearTimeout(holdTimer);
  player.stop();
  window.__test = null;
  screen();
}

const today = () => localDate(new Date());
const hatImg = () => { const h = ITEMS.find(i => i.id === state.hat); return h ? h.img : null; };
const juniper = () => guideSvg(hatImg());
const stars = n => el('div', { class: 'stars' },
  [0, 1, 2].map(i => pic('2b50.svg', i < n ? '' : 'dim')));
const snowballs = () => el('div', { class: 'balls', id: 'balls', 'aria-label': `${state.balls || 0} of 3 snowballs` },
  [0, 1, 2].map(i => el('div', { class: 'ball' + (i < (state.balls || 0) ? ' on' : '') })));
const coinPill = (onclick = null) => el(onclick ? 'button' : 'div',
  { class: 'pill coins', id: 'coins', 'aria-label': `${state.coins} coins`, onclick }, pic('1fa99.svg'), el('span', { text: String(state.coins) }));
const showCoins = () => { const n = document.querySelector('#coins span'); if (n) n.textContent = String(state.coins); };
const homeBtn = (to, label = 'Back to the trail') =>
  el('button', { class: 'icon-btn', id: 'home-btn', 'aria-label': label, onclick: () => { sound.fx('tap'); go(to); } }, pic('1f3e0.svg'));

// Coins fly from a spot on the screen into the counter.
function payOut(n, fromEl) {
  if (n <= 0) return;
  state = earn(state, n);
  save(state);
  coinFly(fromEl, document.getElementById('coins'), n);
  setTimeout(() => { sound.fx('coin'); showCoins(); }, TEST ? 0 : 550);
  if (TEST) showCoins();
}

// ---------- trail home ----------
function home() {
  const tall = window.innerHeight > window.innerWidth;
  const spots = tall ? TRAIL.tall : TRAIL.wide;
  const n = streak(state, today());
  const fresh = newlyOpen(state);                       // bonus stops that have just opened
  if (fresh.length) { state = openBonus(state, fresh); save(state); }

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

  const mute = el('button', { class: 'mute', id: 'mute', 'aria-label': 'Music and sounds on or off' }, pic(sound.on ? '1f50a.svg' : '1f507.svg'));
  mute.addEventListener('click', () => {
    const on = sound.toggle();
    swap(mute, pic(on ? '1f50a.svg' : '1f507.svg'));
    sound.fx('pop');
  });

  // The dotted trail runs from Juniper through every stop.
  const pts = [spots.fort, spots.guide, ...spots.stops];
  const trail = el('div', { class: 'trail-line' });
  trail.innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    <polyline points="${pts.map(p => p.join(',')).join(' ')}" fill="none" stroke="#fff" stroke-width="7"
      stroke-dasharray="1 16" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" opacity=".85"/></svg>`;

  const at = ([x, y]) => `left:${x}%;top:${y}%`;
  const stops = AREAS.map((area, i) => el('button',
    { class: 'stop', id: `stop-${area.id}`, style: at(spots.stops[i]), 'aria-label': area.label,
      onclick: () => { sound.fx('tap'); go(() => areaScreen(area)); } },
    el('div', { class: 'stop-disc' }, pic(area.icon)),
    el('div', { class: 'stop-label', text: area.label }),
    stars(areaStars(state, area))));

  const have = totalStars(state);
  const bonus = BONUS.map((b, i) => {
    const open = state.open.includes(b.id);
    const node = el('button',
      { class: 'stop bonus' + (open ? '' : ' locked') + (fresh.includes(b.id) ? ' fresh' : ''), id: `stop-${b.id}`,
        style: at(spots.stops[AREAS.length + i]), 'aria-label': open ? b.label : `${b.label}: locked until ${b.stars} stars` },
      el('div', { class: 'stop-disc' }, pic(b.icon), open ? null : pic('1f512.svg', 'lock')),
      el('div', { class: 'stop-label', text: b.label }),
      open ? el('div', { class: 'stars' }, pic('1fa99.svg'), pic('1fa99.svg'))
        : el('div', { class: 'need' }, pic('2b50.svg'), el('span', { text: `${Math.min(have, b.stars)}/${b.stars}` })));
    node.addEventListener('click', () => {
      if (open) { sound.fx('tap'); go(() => play([b.id], { bonus: true })); return; }
      sound.fx('no');
      node.classList.remove('nope'); void node.offsetWidth; node.classList.add('nope');
      player.play(['guide.locked']);
    });
    return node;
  });

  const gift = state.gift === today() ? null
    : el('button', { class: 'pill gift', id: 'gift', 'aria-label': 'Open your present' }, pic('1f381.svg'));
  if (gift) gift.addEventListener('click', () => {
    const r = claimGift(state, today(), rng);
    if (!r.coins) return;
    state = earn(r.state, -r.coins);                    // payOut adds them back, with the coins flying
    sound.fx('pop');
    confetti(24);
    payOut(r.coins, gift);
    gift.classList.add('opened');
    gift.disabled = true;
    player.play(['guide.gift']);
  });

  swap(app, el('div', { class: 'home' + (tall ? ' tall' : '') },
    trail,
    el('div', { class: 'home-top' },
      el('h1', { class: 'title', text: 'Snow Trail' }),
      el('div', { class: 'home-row' },
        gift,
        n > 0 ? el('div', { class: 'pill', 'aria-label': `${n} days in a row` }, pic('1f525.svg'), el('span', { text: String(n) })) : null,
        el('button', { class: 'pill', id: 'globe-btn', 'aria-label': 'My stickers', onclick: () => { sound.fx('tap'); go(() => reward(false)); } },
          pic('1f52e.svg'), el('span', { text: String(state.stickers) })),
        coinPill(() => { sound.fx('tap'); go(fort); }))),
    el('button', { class: 'fort-btn', id: 'fort-btn', style: at(spots.fort), 'aria-label': 'My snow fort',
      onclick: () => { sound.fx('tap'); go(fort); } }, fortScene(state, { small: true })),
    el('button', { class: 'guide-btn big', id: 'start', style: at(spots.guide), 'aria-label': "Juniper: start today's adventure",
      onclick: () => { sound.fx('tap'); go(() => play(pickSession(state, rng), { adventure: true })); } }, juniper()),
    stops, bonus, mute, gear));
  sound.music(true);
  if (fresh.length) { sound.fx('unlock'); confetti(30); }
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
      onclick: () => { sound.fx('tap'); go(() => play([skill], { area })); } },
      pic(GAME_ICON[skill]),
      el('div', { class: 'levels' }, Array.from({ length: MAX_LEVEL[skill] }, (_, i) =>
        el('div', { class: 'lv' + (i < Math.min(sk.level, MAX_LEVEL[skill]) && sk.seen > 0 ? ' on' : '') }))));
  });
  const say = () => player.play([`area.${area.id}`, 'guide.game']);
  swap(app,
    el('div', { class: 'top' },
      homeBtn(home),
      snowballs(),
      coinPill(),
      el('button', { class: 'guide-btn', id: 'replay-btn', 'aria-label': 'Juniper: say it again', onclick: say }, juniper())),
    el('div', { class: 'stage', id: 'area' },
      el('div', { class: 'area-head' }, pic(area.icon), el('span', { text: area.label })),
      el('div', { class: `choices n${cards.length}`, style: `--cols:${cards.length}` }, cards)));
  sound.music(true);
  player.preload(area.skills.map(s => `intro.${s}`));
  if (!quiet) say();
}

// ---------- playing one or more games ----------
// games: skill ids, or a bonus stop's id ('peak', 'pond').
async function play(games, { adventure = false, area = null, bonus = false } = {}) {
  const my = nav;
  const alive = () => my === nav;
  // Test pages can ask for particular games: ?test=1&games=caseMatch,count
  const forced = TEST && adventure && params.get('games');
  if (forced) games = forced.split(',').filter(g => g in GAME_ICON);

  const dots = games.length > 1 ? games.map(() => el('div', { class: 'dot' })) : [];
  const pips = el('div', { class: 'pips' });
  const stage = el('div', { class: 'stage' });
  const guide = el('button', { class: 'guide-btn', id: 'replay-btn', 'aria-label': 'Juniper: say it again' }, juniper());
  let replay = () => {};
  guide.addEventListener('click', () => replay());
  const back = area ? () => areaScreen(area) : home;
  swap(app,
    el('div', { class: 'top' },
      homeBtn(back, 'Back'),
      el('div', { class: 'dots' }, dots),
      coinPill(),
      guide),
    pips, stage);
  sound.music(false);

  const ctx = {
    stage, player, rng, alive, pause,
    hat: hatImg(),
    sfx: name => sound.fx(name),
    setReplay: fn => { replay = fn; },
    setPips: (done, total) => swap(pips,
      Array.from({ length: total }, (_, i) => el('div', { class: 'pip' + (i < done ? ' done' : '') }))),
    onAnswer: (skill, firstTry, card) => {
      state = recordAnswer(state, skill, firstTry);
      save(state);
      if (firstTry) {                                   // a coin, and Juniper wiggles
        payOut(COIN.right, card || guide);
        guide.classList.remove('cheer');
        void guide.offsetWidth;
        guide.classList.add('cheer');
      }
    },
  };

  const before = state.coins;
  const hatched = [];
  player.preload(games.map(g => `intro.${g}`));
  for (let g = 0; g < games.length; g++) {
    const game = games[g];
    dots.forEach((d, i) => { d.className = 'dot' + (i < g ? ' done' : i === g ? ' now' : ''); });
    swap(pips);
    replay = () => player.play([`intro.${game}`]);
    swap(stage, el('div', { class: 'intro' }, el('div', { class: 'intro-card' }, pic(GAME_ICON[game]))));
    sound.fx('pop');
    await player.play([`intro.${game}`]);
    await pause(500);
    if (!alive()) return;

    if (game === 'peak') {
      await runChoiceGame(ctx, game, 1, 10, { next: mixedSource(state, rng), skin: 'throw' });
    } else {
      const skill = game === 'pond' ? 'count' : game;
      const level = Math.min(skillState(state, skill).level, MAX_LEVEL[skill]);
      if (skill === 'caseMatch') await runMittenGame(ctx, skill, level);
      else if (game === 'pond') await runChoiceGame(ctx, skill, Math.max(2, level), 12, { skin: 'hop' });
      else await runChoiceGame(ctx, skill, level, skill === 'warmup' ? WARMUP_ROUNDS : ROUNDS, { skin: skinFor(skill) });
      if (!alive()) return;
      state = { ...state, skills: { ...state.skills, [skill]: adjustLevel(skillState(state, skill), MAX_LEVEL[skill]) } };
    }
    if (!alive()) return;
    const egg = eggTick(state);                         // every finished game warms the egg
    state = egg.state;
    if (egg.hatched) hatched.push(egg.hatched);
    save(state);
    payOut(COIN.game, stage);
  }

  // The finish: confetti, a fanfare and the bonus coins.
  const extra = (adventure ? COIN.adventure : 0) + (bonus ? COIN.bonus : 0);
  sound.fx('fanfare');
  confetti(50);
  guide.classList.add('dance');
  swap(pips);
  swap(stage, el('div', { class: 'intro' }, el('div', { class: 'intro-card win' },
    pic('1fa99.svg'), el('div', { class: 'win-n', text: `+${state.coins + extra - before}` }))));
  payOut(extra, stage);

  // Record the finish before the celebration, so leaving early loses nothing.
  let next;
  if (adventure) {
    state = finishAdventure(state, today());
    next = () => reward(true);
  } else {
    const result = finishGame(state, today());
    state = result.state;
    next = result.earned ? () => reward(true)
      : bonus ? home
      : () => { areaScreen(area, true); player.play(['guide.nice']); };   // back at the stop, with a new snowball
  }
  save(state);
  await pause(1900);
  if (!alive()) return;
  go(next);
  if (hatched.length) hatch(hatched[hatched.length - 1]);
}

// ---------- the egg hatches (shown over whatever screen comes next) ----------
function hatch(pet) {
  const egg = pic('1f95a.svg', 'hatch-egg');
  const ok = el('button', { class: 'card hatch-ok', id: 'hatch-ok', 'aria-label': 'See your fort' }, pic('1f3f0.svg'));
  const box = el('div', { class: 'hatch-box' }, egg);
  const veil = el('div', { class: 'veil', id: 'hatch' }, box);
  const close = to => { veil.remove(); if (to) go(to); };
  ok.addEventListener('click', () => { sound.fx('tap'); close(fort); });
  veil.addEventListener('click', e => { if (e.target === veil && box.contains(ok)) close(null); });   // tap outside: stay here
  document.body.append(veil);
  const mine = nav;
  (async () => {
    sound.fx('crack');
    await pause(700);
    sound.fx('crack');
    await pause(700);
    if (mine !== nav) { veil.remove(); return; }
    swap(box, pic(pet, 'hatch-pet'), ok);
    sound.fx('fanfare');
    confetti(40);
    player.play(['guide.hatch']);
  })();
}

// ---------- the fort and its shop ----------
function fort(fresh = null) {
  const scene = el('div', { class: 'fort-wrap' }, fortScene(state, { fresh }));
  scene.addEventListener('click', () => sound.fx('pop'));
  const shop = el('div', { class: 'shop', id: 'shop' }, ITEMS.map(item => {
    const owned = state.owned.includes(item.id);
    const worn = state.hat === item.id;
    const btn = el('button',
      { class: 'shop-item' + (owned ? ' owned' : state.coins < item.price ? ' dear' : '') + (worn ? ' worn' : ''), id: `shop-${item.id}`,
        'aria-label': owned ? `${item.id}, yours` : `${item.id}, ${item.price} coins` },
      pic(item.img),
      owned ? pic('2705.svg', 'tick') : el('div', { class: 'price' }, pic('1fa99.svg'), el('span', { text: String(item.price) })));
    btn.addEventListener('click', () => {
      if (justBought.id === item.id && Date.now() < justBought.until) return;
      if (owned) {
        if (item.kind === 'hat') {
          state = wear(state, worn ? null : item.id);
          save(state);
          sound.fx('pop');
          const left = document.getElementById('shop').scrollLeft;
          go(() => fort());
          document.getElementById('shop').scrollLeft = left;
        }
        else sound.fx('tap');
        return;
      }
      const r = buy(state, item);
      if (!r.ok) {
        sound.fx('no');
        btn.classList.remove('nope'); void btn.offsetWidth; btn.classList.add('nope');
        return;
      }
      state = r.state;
      save(state);
      sound.fx('buy');
      confetti(26);
      justBought = { id: item.id, until: Date.now() + 600 };
      const left = document.getElementById('shop').scrollLeft;
      go(() => fort(item.id));
      document.getElementById('shop').scrollLeft = left;
    });
    return btn;
  }));
  swap(app,
    el('div', { class: 'top' },
      homeBtn(home),
      coinPill(),
      el('button', { class: 'guide-btn', id: 'replay-btn', 'aria-label': 'Juniper: tell me about the fort',
        onclick: () => player.play(['guide.fort']) }, juniper())),
    el('div', { class: 'stage fort', id: 'fort' }, scene, shop));
  sound.music(true);
  if (!state.owned.length && !fresh) player.play(['guide.fort']);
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
      homeBtn(home),
      el('div', { class: 'streak', id: 'streak' }, Array.from({ length: Math.min(n, 7) }, () => pic('2b50.svg')),
        n > 7 ? el('span', { text: String(n) }) : null),
      el('button', { class: 'pill coins', id: 'coins', 'aria-label': 'My snow fort', onclick: () => { sound.fx('tap'); go(fort); } },
        pic('1f3f0.svg'), el('span', { text: String(state.coins) }))),
    el('div', { class: 'reward' }, globe,
      el('div', { class: 'pill', id: 'sticker-count' }, pic('2b50.svg'), el('span', { text: String(state.stickers) }))));
  sound.music(true);
  if (justEarned) player.play(['ui.done']);
}

// ---------- grown-ups ----------
function parent() {
  sound.music(false);
  renderParent(app, {
    state, player,
    onBack: () => go(home),
    onReset: () => { state = newState(); save(state); go(parent); },
  });
}

// ---------- start ----------
async function start() {
  snowfall(document.getElementById('sky'));
  ['pointerdown', 'touchend', 'click'].forEach(e => document.addEventListener(e, () => sound.unlock(), true));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { sound.sleep(); player.stop(); }
  });
  if (!TEST) {
    try {
      player = await browserPlayer(on => { document.body.classList.toggle('talking', on); sound.duck(on); });
    } catch { player = silent; }
  }
  go(params.has('parent') ? parent : home);
}
start();
