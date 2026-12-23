// Browser smoke test. usage: node tests/smoke.mjs [baseUrl] [--shots]
// Plays whole adventures by tapping, at tablet sizes, and checks nothing breaks.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const base = (process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'http://localhost:8123/').replace(/\/?$/, '/');
const SHOTS = process.argv.includes('--shots');
const SIZES = [[600, 1024], [1024, 600], [768, 1024], [1024, 768]];
if (SHOTS) fs.mkdirSync('.superpowers/shots', { recursive: true });

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
let failures = 0;
const check = async (name, fn) => {
  try { await fn(); console.log('ok   ' + name); } catch (e) { failures++; console.log('FAIL ' + name + '\n     ' + String(e.message).split('\n').join('\n     ')); }
};

async function open(size, query, init) {
  const context = await browser.newContext({ viewport: { width: size[0], height: size[1] }, hasTouch: true });
  if (init) await context.addInitScript(typeof init === 'string' ? `if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); ${init} }` : init);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('requestfailed', r => {
    // A clip cut short by a tap, or a picture still loading when the page reloads, is an aborted download: expected.
    const why = (r.failure() || {}).errorText || '';
    if (!(/\.(mp3|svg)$/.test(r.url()) && /ABORTED/i.test(why))) errors.push(`failed (${why}): ${r.url()}`);
  });
  page.on('response', r => { if (r.status() >= 400) errors.push(`${r.status()}: ${r.url()}`); });
  await page.goto(base + query);
  return { page, errors, context };
}

// Every tappable thing is on screen, big enough, and nothing scrolls.
async function assertFits(page, label) {
  const bad = await page.evaluate(() => {
    const out = [];
    const vw = innerWidth, vh = innerHeight;
    for (const b of document.querySelectorAll('#app button')) {
      const r = b.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) continue;
      if (b.closest('.shop') && r.top >= 0 && r.bottom <= vh + 1) { if (r.width < 63 || r.height < 55) out.push('too small: shop item'); continue; }   // the shop row scrolls sideways
      if (r.left < -1 || r.top < -1 || r.right > vw + 1 || r.bottom > vh + 1) out.push(`off screen: ${b.className} ${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)},${Math.round(r.bottom)}`);
      if (r.width < 63 || r.height < 55) out.push(`too small: ${b.className || b.id} ${Math.round(r.width)}x${Math.round(r.height)}`);
    }
    for (const box of document.querySelectorAll('.show, .choices, .mittens')) {
      if (box.scrollHeight > box.clientHeight + 2 || box.scrollWidth > box.clientWidth + 2) out.push(`overflow: ${box.className} [${box.firstElementChild && box.firstElementChild.className}] ${box.scrollWidth}x${box.scrollHeight} in ${box.clientWidth}x${box.clientHeight}`);
    }
    if (document.documentElement.scrollHeight > vh + 1) out.push('page scrolls');
    return out;
  });
  assert.deepEqual(bad, [], label);
}

async function playAdventure(page, { wrongEvery = 0, shots = null, start = '#start', until = null } = {}) {
  await page.click(start, { force: true });
  if (until) await page.waitForSelector(until, { state: 'detached' });
  let steps = 0;
  const seen = new Set();
  for (;;) {
    await page.waitForFunction(u => document.querySelector('#globe') || document.querySelector('#area') || (u && document.querySelector(u)) ||
      (window.__test && window.__test.hint() && !window.__test.hint().hasAttribute('data-tapped')), until, { timeout: 30000 });
    if (await page.$('#globe') || await page.$('#area') || (until && await page.$(until))) break;
    assert.ok(++steps < 400, 'adventure never ended');
    await assertFits(page, `step ${steps}`);
    const kind = await page.evaluate(() => {
      const h = window.__test.hint();
      const show = document.querySelector('.show');
      return (h.classList.contains('mitten') ? 'mitten' : 'choice' + document.querySelectorAll('.card').length) +
        (document.querySelector('.skin-throw') ? '-throw' : document.querySelector('.skin-hop') ? '-hop' : '') +
        (show ? '-' + (show.querySelector('.big') ? 'big' : show.querySelector('.stone') ? 'trail' : show.querySelector('.slot') ? 'pattern' : 'count') : '') +
        (document.querySelector('.card .glyph.word') ? '-word' : document.querySelector('.card .glyph') ? '-glyph' : '');
    });
    if (shots && !seen.has(kind)) { seen.add(kind); await page.screenshot({ path: `${shots}-${kind}.png` }); }
    if (wrongEvery && steps % wrongEvery === 0) {
      // Tap a wrong card first, twice (the second tap must not count again).
      await page.evaluate(() => {
        const h = window.__test.hint();
        const wrong = [...document.querySelectorAll('.card')].find(c => c !== h && !c.disabled);
        if (wrong) { wrong.click(); wrong.click(); }
      });
    }
    await page.evaluate(() => { const h = window.__test.hint(); h.setAttribute('data-tapped', ''); h.click(); h.click(); });
  }
  // A pet may have hatched over the top: tap beside it to stay on this screen.
  if (await page.$('#hatch')) {
    await page.waitForSelector('#hatch-ok');
    await page.mouse.click(4, 4);
    await page.waitForSelector('#hatch', { state: 'detached' });
  }
  return steps;
}

for (const size of SIZES) {
  const tag = size.join('x');
  await check(`full adventure at ${tag}`, async () => {
    const { page, errors, context } = await open(size, `?test=1&seed=${size[0] + size[1]}`);
    await page.waitForSelector('#start');
    await assertFits(page, 'home');
    if (SHOTS) await page.screenshot({ path: `.superpowers/shots/${tag}-home.png` });
    const steps = await playAdventure(page, { wrongEvery: 4, shots: SHOTS ? `.superpowers/shots/${tag}` : null });
    await assertFits(page, 'reward');
    if (SHOTS) await page.screenshot({ path: `.superpowers/shots/${tag}-reward.png` });
    const saved = JSON.parse(await page.evaluate(() => localStorage.getItem('snowtrail.v1')));
    assert.equal(saved.stickers, 1);
    assert.equal(saved.days.length, 1);
    const seen = Object.values(saved.skills).reduce((n, s) => n + s.seen, 0);
    assert.ok(seen >= 3 + 4 * 6, `only ${seen} answers recorded in ${steps} steps`);
    const overcount = Object.entries(saved.skills).filter(([, s]) => s.seen > 10);
    assert.deepEqual(overcount, [], 'double taps were counted twice');
    assert.deepEqual(errors, []);
    await context.close();
  });
}

for (const size of [[600, 1024], [1024, 600]]) for (const lv of [1, 3]) {
  await check(`every game at level ${lv}, ${size.join('x')}`, async () => {
    const ALL = ['warmup', 'rhyme', 'onset', 'final', 'blend', 'letterSound', 'caseMatch', 'sight', 'count', 'numLetter', 'living', 'earth'];
    const skills = Object.fromEntries(ALL.map(k => [k, { level: lv, recent: [], seen: 0, correct: 0 }]));
    const { page, errors, context } = await open(size, `?test=1&seed=${lv}&games=${ALL.join()}`,
      `localStorage.setItem('snowtrail.v1', ${JSON.stringify(JSON.stringify({ v: 1, skills, stickers: 30, days: ['2026-12-20'] }))})`);
    await page.waitForSelector('#start');
    await playAdventure(page, { wrongEvery: 5, shots: SHOTS ? `.superpowers/shots/all${lv}-${size.join('x')}` : null });
    await assertFits(page, 'reward');
    if (SHOTS) await page.screenshot({ path: `.superpowers/shots/all${lv}-${size.join('x')}-reward.png` });
    const saved = JSON.parse(await page.evaluate(() => localStorage.getItem('snowtrail.v1')));
    assert.deepEqual(ALL.filter(k => saved.skills[k].seen < 3), [], 'games that recorded no answers');
    assert.equal(saved.stickers, 31);
    assert.deepEqual(errors, []);
    await context.close();
  });
}

await check('six adventures in a row', async () => {
  const { page, errors, context } = await open([1024, 768], '?test=1&seed=3');
  for (let i = 0; i < 6; i++) {
    await page.waitForSelector('#start');
    await playAdventure(page);
    const saved = JSON.parse(await page.evaluate(() => localStorage.getItem('snowtrail.v1')));
    assert.equal(saved.stickers, i + 1);
    await page.click('#home-btn');
  }
  assert.deepEqual(errors, []);
  await context.close();
});

for (const size of [[600, 1024], [1024, 600], [1024, 768]]) {
  await check(`trail: pick a stop, pick games, three snowballs make a sticker (${size.join('x')})`, async () => {
    const { page, errors, context } = await open(size, '?test=1&seed=5');
    await page.waitForSelector('#start');
    assert.equal(await page.locator('.stop').count(), 7);
    assert.equal(await page.locator('.stop.locked').count(), 2);
    await assertFits(page, 'trail home');
    // Stops and Juniper must not sit on top of each other.
    const overlap = await page.evaluate(() => {
      const boxes = [...document.querySelectorAll('.stop, #start, #fort-btn, .gear, .mute, .home-top .pill, .title')].map(n => [n.id || n.className, n.getBoundingClientRect()]);
      const out = [];
      for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
        const [a, b] = [boxes[i][1], boxes[j][1]];
        if (a.left < b.right - 2 && b.left < a.right - 2 && a.top < b.bottom - 2 && b.top < a.bottom - 2) out.push(boxes[i][0] + ' / ' + boxes[j][0]);
      }
      return out;
    });
    assert.deepEqual(overlap, []);
    if (SHOTS) await page.screenshot({ path: `.superpowers/shots/trail-${size.join('x')}.png` });
    await page.click('#stop-letters');
    await page.waitForSelector('#area');
    await assertFits(page, 'stop screen');
    assert.equal(await page.locator('.game-card').count(), 2);
    if (SHOTS) await page.screenshot({ path: `.superpowers/shots/stop-${size.join('x')}.png` });
    for (let i = 1; i <= 3; i++) {
      await playAdventure(page, { start: i % 2 ? '#game-letterSound' : '#game-caseMatch' });
      const saved = JSON.parse(await page.evaluate(() => localStorage.getItem('snowtrail.v1')));
      assert.equal(saved.balls, i % 3);
      assert.equal(saved.stickers, i === 3 ? 1 : 0);
      if (i < 3) assert.equal(await page.locator('#balls .ball.on').count(), i);
    }
    assert.ok(await page.$('#globe'), 'third game did not show the sticker globe');
    await page.click('#home-btn');
    await page.waitForSelector('#stop-world');
    await page.click('#stop-world');
    await page.waitForSelector('#game-earth');
    await page.click('#home-btn');
    await page.waitForSelector('#start');
    assert.deepEqual(errors, []);
    await context.close();
  });
}

const seed = obj => `localStorage.setItem('snowtrail.v1', ${JSON.stringify(JSON.stringify(obj))})`;
const savedState = page => page.evaluate(() => JSON.parse(localStorage.getItem('snowtrail.v1')));
const topSkills = Object.fromEntries(['warmup', 'rhyme', 'onset', 'final', 'blend', 'letterSound', 'caseMatch', 'sight', 'count', 'numLetter', 'living', 'earth']
  .map(k => [k, { level: 3, recent: [], seen: 10, correct: 10 }]));
topSkills.numLetter.level = 2; topSkills.living.level = topSkills.earth.level = topSkills.warmup.level = 1;

for (const size of [[600, 1024], [1024, 600], [768, 1024], [1024, 768]]) {
  await check(`coins, present, fort shop and hats (${size.join('x')})`, async () => {
    const { page, errors, context } = await open(size, '?test=1&seed=9');
    await page.waitForSelector('#start');
    // An answer right first try pays a coin; a finished game pays five more.
    await page.click('#stop-numbers');
    await playAdventure(page, { start: '#game-warmup' });
    let s = await savedState(page);
    assert.equal(s.coins, 3 + 5);
    assert.equal(await page.textContent('#coins span'), '8');
    assert.equal(s.egg, 1);
    await page.click('#home-btn');
    // The daily present pays once.
    await page.click('#gift', { force: true });
    s = await savedState(page);
    assert.ok(s.coins >= 18 && s.coins <= 27, `coins after the present: ${s.coins}`);
    assert.equal(await page.textContent('#coins span'), String(s.coins));
    await page.reload();
    await page.waitForSelector('#start');
    assert.equal(await page.$('#gift'), null, 'the present came back the same day');
    // The fort: buy the cheapest thing, be refused the dearest.
    await page.click('#fort-btn');
    await page.waitForSelector('#fort');
    await assertFits(page, 'fort');
    if (SHOTS) await page.screenshot({ path: `.superpowers/shots/fort-empty-${size.join('x')}.png` });
    const coins = s.coins;
    await page.click('#shop-flag');
    s = await savedState(page);
    assert.deepEqual(s.owned, ['flag']);
    assert.equal(s.coins, coins - 10);
    assert.equal(await page.locator('.fort-wrap image[data-item="flag"]').count(), 1);
    await page.evaluate(() => document.getElementById('shop-crown').click());
    assert.deepEqual((await savedState(page)).owned, ['flag']);
    assert.deepEqual(errors, []);
    await context.close();
  });
}

await check('a rich fort: everything bought shows, hats go on and off and follow Juniper into games', async () => {
  const { page, errors, context } = await open([1024, 768], '?test=1&seed=2', seed({ v: 1, skills: {}, stickers: 2, days: [], balls: 0, coins: 900, pets: ['1f427.svg', '1f407.svg'], egg: 3 }));
  await page.waitForSelector('#fort-btn');
  await page.click('#fort-btn');
  const ids = await page.locator('.shop-item').evaluateAll(ns => ns.map(n => n.id.slice(5)));
  assert.ok(ids.length >= 20);
  for (const id of ids) await page.evaluate(i => document.getElementById('shop-' + i).click(), id);
  let s = await savedState(page);
  assert.equal(s.owned.length, ids.length);
  assert.equal(s.hat, 'crown');
  assert.equal(await page.locator('.fort-wrap image.piece').count(), 16);
  assert.equal(await page.locator('.fort-wrap image.pet').count(), 2);
  assert.equal(await page.locator('#replay-btn image.hat').count(), 1);
  await assertFits(page, 'full fort');
  if (SHOTS) await page.screenshot({ path: '.superpowers/shots/fort-full.png' });
  await page.waitForTimeout(700);
  await page.evaluate(() => document.getElementById('shop-crown').click());       // take it off
  assert.equal((await savedState(page)).hat, null);
  assert.equal(await page.locator('#replay-btn image.hat').count(), 0);
  await page.evaluate(() => document.getElementById('shop-tophat').click());
  await page.click('#home-btn');
  await page.waitForSelector('#start image.hat');
  if (SHOTS) await page.screenshot({ path: '.superpowers/shots/home-rich.png' });
  await page.click('#start', { force: true });
  await page.waitForSelector('#replay-btn image.hat');
  assert.deepEqual(errors, []);
  await context.close();
});

await check('the egg hatches after four games and the pet moves into the fort', async () => {
  const { page, errors, context } = await open([1024, 768], '?test=1&seed=4', seed({ v: 1, skills: {}, stickers: 0, days: [], balls: 0, egg: 3 }));
  await page.waitForSelector('#stop-numbers');
  await page.click('#stop-numbers');
  await page.click('#game-warmup');
  await page.waitForSelector('#hatch-ok', { timeout: 30000 }).catch(() => {});
  for (let i = 0; i < 20 && !(await page.$('#hatch-ok')); i++) {
    await page.evaluate(() => { const h = window.__test && window.__test.hint(); if (h) h.click(); });
    await page.waitForTimeout(150);
  }
  await page.waitForSelector('#hatch-ok');
  if (SHOTS) await page.screenshot({ path: '.superpowers/shots/hatch.png' });
  await page.click('#hatch-ok');
  await page.waitForSelector('#fort');
  assert.equal(await page.locator('.fort-wrap image.pet').count(), 1);
  const s = await savedState(page);
  assert.deepEqual([s.pets.length, s.egg], [1, 0]);
  assert.deepEqual(errors, []);
  await context.close();
});

for (const size of [[600, 1024], [1024, 600]]) {
  await check(`bonus stops: locked at first, open with stars, both play through (${size.join('x')})`, async () => {
    const fresh = await open(size, '?test=1');
    await fresh.page.waitForSelector('#stop-peak.locked');
    await fresh.page.click('#stop-peak');
    await fresh.page.waitForTimeout(200);
    assert.ok(await fresh.page.$('#start'), 'a locked stop opened');
    await fresh.context.close();

    const { page, errors, context } = await open(size, '?test=1&seed=6', seed({ v: 1, skills: topSkills, stickers: 4, days: [], balls: 0 }));
    await page.waitForSelector('#stop-peak');
    assert.equal(await page.locator('.stop.locked').count(), 0);
    assert.deepEqual((await savedState(page)).open, ['peak', 'pond']);
    await assertFits(page, 'home with bonus stops');
    if (SHOTS) await page.screenshot({ path: `.superpowers/shots/home-open-${size.join('x')}.png` });
    let before = (await savedState(page)).coins;
    const peakSteps = await playAdventure(page, { start: '#stop-peak', shots: SHOTS ? `.superpowers/shots/peak-${size.join('x')}` : null, until: '#start' });
    assert.equal(peakSteps, 10);
    let s = await savedState(page);
    assert.equal(s.coins - before, 10 + 5 + 10);
    assert.equal(s.balls, 1);
    before = s.coins;
    const pondSteps = await playAdventure(page, { start: '#stop-pond', shots: SHOTS ? `.superpowers/shots/pond-${size.join('x')}` : null, until: '#start' });
    assert.equal(pondSteps, 12);
    s = await savedState(page);
    assert.equal(s.coins - before, 12 + 5 + 10);
    assert.equal(s.skills.count.seen, 22);
    assert.deepEqual(errors, []);
    await context.close();
  });
}

await check('leaving during the coin celebration still keeps the snowball and the day (real timing)', async () => {
  const { page, errors, context } = await open([1024, 768], '?seed=1');
  await page.waitForSelector('#stop-numbers');
  await page.click('#stop-numbers');
  await page.click('#game-warmup');
  for (let i = 0; i < 3; i++) {
    await page.waitForFunction(() => window.__test && window.__test.hint() && !window.__test.hint().hasAttribute('data-tapped'), null, { timeout: 40000 });
    await page.evaluate(() => { const h = window.__test.hint(); h.setAttribute('data-tapped', ''); h.click(); });
  }
  await page.waitForSelector('.intro-card.win', { timeout: 40000 });
  await page.click('#home-btn');
  await page.waitForSelector('#area');
  const s = await savedState(page);
  assert.deepEqual([s.balls, s.days.length], [1, 1]);
  assert.equal(await page.locator('#balls .ball.on').count(), 1);
  assert.deepEqual(errors, []);
  await context.close();
});

await check('a double tap on a hat buys it and leaves it on', async () => {
  const { page, errors, context } = await open([1024, 768], '?test=1', seed({ v: 1, skills: {}, stickers: 0, days: [], balls: 0, coins: 100 }));
  await page.waitForSelector('#fort-btn');
  await page.click('#fort-btn');
  await page.evaluate(() => { document.getElementById('shop-cap').click(); document.getElementById('shop-cap').click(); });
  const s = await savedState(page);
  assert.deepEqual([s.owned, s.hat, s.coins], [['cap'], 'cap', 85]);
  await page.waitForTimeout(700);
  await page.evaluate(() => document.getElementById('shop-cap').click());       // a later, deliberate tap takes it off
  assert.equal((await savedState(page)).hat, null);
  assert.deepEqual(errors, []);
  await context.close();
});

await check('a save from before coins existed keeps its levels and stickers', async () => {
  const { page, errors, context } = await open([768, 1024], '?test=1',
    seed({ v: 1, skills: { rhyme: { level: 2, recent: [true], seen: 9, correct: 7 } }, stickers: 6, days: ['2026-12-21'], balls: 2 }));
  await page.waitForSelector('#start');
  assert.equal(await page.textContent('#globe-btn span'), '6');
  assert.equal(await page.textContent('#coins span'), '0');
  await page.click('#stop-sounds');
  assert.equal(await page.locator('#game-rhyme .lv.on').count(), 2);
  assert.equal(await page.locator('#balls .ball.on').count(), 2);
  assert.deepEqual(errors, []);
  await context.close();
});

await check('corrupt saved data starts fresh', async () => {
  const { page, errors, context } = await open([768, 1024], '?test=1', () => localStorage.setItem('snowtrail.v1', '{'));
  await page.waitForSelector('#start');
  assert.equal(await page.textContent('#globe-btn span'), '0');
  assert.deepEqual(errors, []);
  await context.close();
});

await check('blocked storage still plays', async () => {
  const { page, errors, context } = await open([768, 1024], '?test=1', () => {
    Storage.prototype.getItem = () => { throw new Error('denied'); };
    Storage.prototype.setItem = () => { throw new Error('denied'); };
  });
  await page.waitForSelector('#start');
  await page.click('#start', { force: true });
  await page.waitForFunction(() => window.__test && window.__test.hint());
  assert.deepEqual(errors, []);
  await context.close();
});

await check('home button leaves a game cleanly', async () => {
  const { page, errors, context } = await open([1024, 768], '?test=1');
  await page.click('#start', { force: true });
  await page.waitForFunction(() => window.__test && window.__test.hint());
  await page.click('#home-btn');
  await page.waitForSelector('#start');
  await page.waitForTimeout(300);
  assert.ok(await page.$('#start'), 'stale game replaced the home screen');
  assert.deepEqual(errors, []);
  await context.close();
});

await check('a finger resting on the gear does not pull the grown-up page into a game', async () => {
  const { page, errors, context } = await open([1024, 768], '?test=1');
  await page.waitForSelector('.gear');
  await page.dispatchEvent('.gear', 'pointerdown');
  await page.click('#start', { force: true });
  await page.waitForTimeout(2600);
  assert.equal(await page.$('#parent'), null, 'grown-up page replaced the game');
  assert.deepEqual(errors, []);
  await context.close();
});

await check('grown-up page opens by holding the gear, lists skills and clips', async () => {
  const { page, errors, context } = await open([768, 1024], '?test=1');
  await page.waitForSelector('.gear');
  await page.click('.gear');                                   // a quick tap must NOT open it
  await page.waitForTimeout(300);
  assert.ok(await page.$('#start'), 'a quick tap opened the grown-up page');
  await page.dispatchEvent('.gear', 'pointerdown');
  await page.waitForSelector('#parent', { timeout: 4000 });
  assert.equal(await page.locator('#parent tbody tr').count(), 11);
  await page.waitForSelector('.clip');
  assert.ok(await page.locator('.clip').count() > 300);
  const device = await page.locator('.clip.device small').allTextContents();
  assert.deepEqual(device.sort(), ['guide.fort', 'guide.gift', 'guide.hatch', 'guide.locked', 'intro.peak', 'intro.pond'], 'clips with no recording');
  if (SHOTS) await page.screenshot({ path: '.superpowers/shots/parent.png' });
  await page.click('#parent-back');
  await page.waitForSelector('#start');
  assert.deepEqual(errors, []);
  await context.close();
});

await check('real audio: a round plays its clips and an early tap still works', async () => {
  const { page, errors, context } = await open([1024, 768], '');
  await page.waitForSelector('#start');
  const played = [];
  page.on('request', r => { if (r.url().endsWith('.mp3')) played.push(r.url().split('/').pop()); });
  await page.click('#start', { force: true });
  await page.waitForFunction(() => window.__test && window.__test.hint(), null, { timeout: 20000 });
  await page.evaluate(() => window.__test.hint().click());       // tap before the prompt finishes
  await page.waitForFunction(() => window.__test && window.__test.hint() && !window.__test.hint().classList.contains('right'), null, { timeout: 20000 });
  assert.ok(played.some(p => p.startsWith('intro.')), 'no intro clip requested: ' + played.join());
  assert.ok(played.some(p => p.startsWith('fx.yes.')), 'no praise clip requested: ' + played.join());
  assert.deepEqual(errors, []);
  await context.close();
});

await browser.close();
console.log(failures ? `\n${failures} FAILED` : '\nall smoke checks passed');
process.exit(failures ? 1 : 0);
