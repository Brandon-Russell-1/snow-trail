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
    // A clip cut short by a tap is an aborted download, which is expected.
    const why = (r.failure() || {}).errorText || '';
    if (!(r.url().endsWith('.mp3') && /ABORTED/i.test(why))) errors.push(`failed (${why}): ${r.url()}`);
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

async function playAdventure(page, { wrongEvery = 0, shots = null, start = '#start' } = {}) {
  await page.click(start, { force: true });
  let steps = 0;
  const seen = new Set();
  for (;;) {
    await page.waitForFunction(() => document.querySelector('#globe') || document.querySelector('#area') ||
      (window.__test && window.__test.hint() && !window.__test.hint().hasAttribute('data-tapped')), null, { timeout: 30000 });
    if (await page.$('#globe') || await page.$('#area')) break;
    assert.ok(++steps < 400, 'adventure never ended');
    await assertFits(page, `step ${steps}`);
    const kind = await page.evaluate(() => {
      const h = window.__test.hint();
      const show = document.querySelector('.show');
      return (h.classList.contains('mitten') ? 'mitten' : 'choice' + document.querySelectorAll('.card').length) +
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
    assert.equal(await page.locator('.stop').count(), 5);
    await assertFits(page, 'trail home');
    // Stops and Juniper must not sit on top of each other.
    const overlap = await page.evaluate(() => {
      const boxes = [...document.querySelectorAll('.stop, #start, .gear, .home-top .pill, .title')].map(n => [n.id || n.className, n.getBoundingClientRect()]);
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
  assert.equal(await page.locator('.clip.device').count(), 0, 'some clips have no recording');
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
