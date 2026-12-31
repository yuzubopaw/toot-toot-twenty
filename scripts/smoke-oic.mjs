/**
 * Plays Oh-No Ice Cream in headless Chrome like a child would, right and wrong,
 * and measures that nothing overlaps or leaves the screen.
 *
 *   node scripts/smoke-oic.mjs [built game folder] [screenshot folder] [part]
 *
 * `part` runs one piece: play, measure, stills or manners. `play:3`, `measure:3` and
 * `play:3:390x664` run one level, or one level at one size. Parts may run side by side,
 * three at most; inside a part there is one page at a time, because Chrome pauses pages
 * in the background and that looks like a frozen game.
 */
import { createReadStream, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.resolve(process.argv[2] || path.join(root, 'dist/oic'));
const outDir = path.resolve(process.argv[3] || path.join(root, 'tmp-smoke/oic'));
const part = process.argv[4];
mkdirSync(outDir, { recursive: true });

const SIZES = [
  [1280, 800], [1024, 768], [1024, 690], [768, 1024], [820, 1106],
  [390, 844], [390, 664], [844, 390], [844, 340],
];
const CARDS = {
  1: ['plop', 'oops'],
  2: ['plop', 'dripDrop', 'oops', 'compare'],
  3: ['plop', 'tenTrick', 'oops', 'compare'],
  4: ['plop', 'dripDrop', 'oops', 'compare'],
};
const KEY = 'ohNoIceCream.v1';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };

const server = createServer((req, res) => {
  const name = decodeURIComponent(req.url.split('?')[0]);
  if (name === '/') {
    res.setHeader('content-type', 'text/html');
    res.end('<title>chooser</title><link rel="icon" href="data:,">');
    return;
  }
  const file = path.join(dist, name.replace(/^\/oic\//, '') || 'index.html');
  if (!name.startsWith('/oic/') || !file.startsWith(dist) || !existsSync(file)) {
    res.statusCode = 404;
    res.end();
    return;
  }
  res.setHeader('content-type', TYPES[path.extname(file)] || 'application/octet-stream');
  createReadStream(file).pipe(res);
});
await new Promise((ready) => server.listen(0, '127.0.0.1', ready));
const site = `http://127.0.0.1:${server.address().port}/`;
const url = `${site}oic/`;

const problems = [];
const note = (text) => {
  problems.push(text);
  console.error('PROBLEM', text);
};
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'],
});

/** `speed` shortens the game's timers and motion; 1 is what a child gets. */
async function open(speed, save) {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  const cdp = await page.createCDPSession();
  await cdp.send('Animation.enable');
  await cdp.send('Animation.setPlaybackRate', { playbackRate: speed });
  page.setDefaultTimeout(15000);
  page.on('pageerror', (err) => note(`page error: ${err}`));
  page.on('console', (msg) => msg.type() === 'error' && note(`console: ${msg.text()} ${msg.location().url || ''}`));
  await page.evaluateOnNewDocument((rate, key, stored) => {
    const real = window.setTimeout.bind(window);
    // The parade leaves by itself after a while; give the script time to look.
    window.setTimeout = (fn, ms = 0, ...rest) => real(fn, ms === 7000 ? 30000 : ms / rate, ...rest);
    window.spoken = [];
    window.liveTimers = new Set();
    const clear = window.clearTimeout.bind(window);
    const timed = window.setTimeout;
    window.setTimeout = (fn, ms, ...rest) => {
      const id = timed(() => {
        window.liveTimers.delete(id);
        fn(...rest);
      }, ms);
      window.liveTimers.add(id);
      return id;
    };
    window.clearTimeout = (id) => {
      window.liveTimers.delete(id);
      clear(id);
    };
    const synth = window.speechSynthesis;
    const speak = synth?.speak.bind(synth);
    if (synth) {
      synth.speak = (u) => {
        if (u.text.trim()) window.spoken.push(u.text);
        speak(u);
      };
    }
    if (stored && !localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(stored));
  }, speed, KEY, save || null);
  return page;
}

/** Boxes of everything that must stay apart, checked in the page. */
function measure() {
  const W = window.innerWidth;
  const H = window.innerHeight;
  const shell = document.querySelector('.shell');
  const moving = document.getAnimations().some((a) => a.playState === 'running' && a.effect.getComputedTiming().endTime !== Infinity);
  if (shell.offsetWidth !== W || shell.offsetHeight !== H || moving) return false;
  const bad = [];
  const shown = (el) => {
    const style = window.getComputedStyle(el);
    return style.visibility !== 'hidden' && style.display !== 'none' && el.getClientRects().length > 0;
  };
  const rect = (el) => {
    const r = el.getBoundingClientRect();
    return { l: r.left, t: r.top, r: r.right, b: r.bottom };
  };
  const union = (els) => els.filter(shown).map(rect).reduce((a, b) => (a ? {
    l: Math.min(a.l, b.l), t: Math.min(a.t, b.t), r: Math.max(a.r, b.r), b: Math.max(a.b, b.b),
  } : b), null);
  const all = (selector) => [...document.querySelectorAll(selector)];
  const dialog = document.querySelector('.dialog');
  if (dialog) {
    const r = rect(dialog);
    if (r.l > 0 || r.t > 0 || r.r < W || r.b < H) bad.push('dialog does not cover the screen');
    for (const btn of all('.chrome-btn')) {
      const b = rect(btn);
      if (!dialog.contains(document.elementFromPoint((b.l + b.r) / 2, (b.t + b.b) / 2))) bad.push('dialog is under a corner button');
    }
    return bad;
  }
  const groups = {};
  const add = (name, box) => {
    if (box) groups[name] = box;
  };
  for (const selector of ['.chrome-btn', '.choice', '.action', '.badge', '.card', '.figure', '.play-btn', '.next-btn', '.parade-person', '.option', '.hold-sun']) {
    all(selector).filter(shown).forEach((el, i) => add(`${selector}${i}`, rect(el)));
  }
  for (const selector of ['.tickets', '.customer', '.sign', '.gull', '.cart', '.word-text', '.parade-stars']) add(selector, union(all(selector)));
  add('.sum', union(all('.sum .chip, .sum .split, .sum-mark')));
  add('.board', union(all('.panel, .tray, .item, .tile, .marker')));
  const names = Object.keys(groups);
  names.forEach((name, i) => {
    const a = groups[name];
    if (a.l < -1 || a.t < -1 || a.r > W + 1 || a.b > H + 1) bad.push(`${name} leaves the screen`);
    for (const other of names.slice(i + 1)) {
      const b = groups[other];
      const x = Math.min(a.r, b.r) - Math.max(a.l, b.l);
      const y = Math.min(a.b, b.b) - Math.max(a.t, b.t);
      if (x > 1.5 && y > 1.5) bad.push(`${name} overlaps ${other} by ${Math.round(x)}x${Math.round(y)}`);
    }
  });
  const phone = Math.min(W, H) < 600;
  for (const el of all('.choice, .action')) if (el.offsetHeight < (phone ? 63 : 88) || el.offsetWidth < (phone ? 63 : 88)) bad.push(`small answer ${el.offsetWidth}x${el.offsetHeight}`);
  for (const el of all('.chrome-btn')) if (el.offsetHeight < 56 || el.offsetWidth < 56) bad.push('small corner button');
  for (const el of all('.chip, .choice-number, .sign-number, .tile, .word-text')) if (el.scrollWidth > el.clientWidth + 2) bad.push(`text cut in ${el.className}`);
  for (const [outer, inner] of [['.sign', '.sign-number, .mini-scoop, .mini-tub'], ['.play-btn', '.icon, .pic'], ['.choice', '.choice-number, .mini-scoop'], ['.action', '.pic, .icon, .action-word'], ['.card', '.pic, .stamps'], ['.dialog-stay', '.pic, .icon']]) {
    for (const el of all(outer)) {
      const o = rect(el);
      const out = [...el.querySelectorAll(inner)].map(rect).some((r) => r.l < o.l - 1 || r.t < o.t - 1 || r.r > o.r + 1 || r.b > o.b + 1);
      if (out) bad.push(`contents spill out of ${el.className}`);
    }
  }
  for (const el of all('.screen-root')) if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) bad.push('screen content is larger than the screen');
  for (const img of all('img')) if (img.complete && !img.naturalWidth) bad.push(`missing picture ${img.src}`);
  // A corner button must be the thing under the finger, also while cheering.
  for (const btn of all('.chrome-btn').filter(shown)) {
    const b = rect(btn);
    if (!btn.contains(document.elementFromPoint((b.l + b.r) / 2, (b.t + b.b) / 2))) bad.push(`${btn.getAttribute('aria-label')} is covered`);
  }
  return bad;
}

async function check(page, where, sizes) {
  const before = page.viewport();
  const measureAt = async ({ width, height }) => {
    // `measure` answers false until the layout has followed and one-shot motion is over.
    const found = await (await page.waitForFunction(measure)).jsonValue();
    for (const text of new Set(found)) note(`${where} at ${width}x${height}: ${text}`);
  };
  if (!sizes) return measureAt(before);
  for (const [width, height] of sizes) {
    await page.setViewport({ width, height });
    await measureAt({ width, height });
  }
  await page.setViewport(before);
  return measureAt(before);
}

const shot = (page, name) => page.screenshot({ path: path.join(outDir, `${name}.png`) });
const tap = async (page, selector) => {
  await page.waitForSelector(selector);
  await page.click(selector);
};
/** The game ignores taps for a moment after a new screen. */
const settle = () => wait(380);

async function toMap(page) {
  await page.goto(url, { waitUntil: 'networkidle0' });
  await settle();
  await tap(page, '.play-btn');
  await page.waitForSelector('.card');
  await settle();
}

/** Works the sum out from the pictures and the numerals, separately. */
function readRound() {
  const visible = (el) => window.getComputedStyle(el).visibility !== 'hidden';
  const count = (selector) => [...document.querySelectorAll(selector)].filter(visible).length;
  const text = (part) => document.querySelector(`.chip-${part}`).textContent;
  const [start, take, left] = ['start', 'take', 'left'].map(text);
  const fell = [...document.querySelectorAll('.fallen')].filter(visible)
    .reduce((sum, el) => sum + (el.querySelector('img').src.includes('tub-ten') ? 10 : 1), 0);
  const stay = count('.scoop:not(.is-gone)') + 10 * count('.tub:not(.is-gone):not(.is-opened)');
  const extra = count('.scoop.is-extra') + 10 * count('.tub.is-extra');
  const pairs = document.querySelectorAll('.head').length > 0;
  return {
    start,
    take,
    left,
    fromSum: take === '?' ? Number(start) - Number(left) : Number(start) - Number(take),
    fromPictures: pairs ? extra : take === '?' ? fell : stay,
    fell: pairs ? null : fell,
    stay: pairs ? null : stay,
    choices: [...document.querySelectorAll('.choice')].map((el) => Number(el.dataset.answer)),
    // Drawn widths, without the clear edges of the pictures.
    drawn: [['.tub', 222 / 240], ['.scoop', 174 / 192]].map(([selector, part]) => (
      Math.min(...[...document.querySelectorAll(selector)].map((el) => el.offsetWidth * part)))),
    sumShown: [...document.querySelectorAll('.chip')].every(visible),
  };
}

const readyToAnswer = (page) => page.waitForFunction(() => {
  const picks = [...document.querySelectorAll('.choice')];
  return picks.length >= 2 && !picks.some((el) => el.matches('.is-waiting, .is-yes'));
});

/**
 * One visit. Round 1 goes wrong three times, round 2 once, the rest are right.
 * `onStage(name, round)` runs at each still moment.
 */
async function playRounds(page, label, onStage) {
  await settle();
  for (let i = 0; i < 5; i += 1) {
    await page.waitForFunction((n) => document.querySelectorAll('.ticket.is-on').length === n && !document.querySelector('.choice.is-yes'), {}, i);
    await onStage('arrive', i);
    if (label.startsWith('L') && !label.startsWith('L1')) {
      if (!(await page.evaluate(() => window.getComputedStyle(document.querySelector('.chip-left')).visibility === 'visible'))) note(`${label}: the sum is hidden at the start`);
    }
    const full = await page.evaluate(readRound);
    if (full.stay !== null && full.stay + full.fell !== Number(full.start)) note(`${label}: ${full.start} at the start, but pictures show ${full.stay} and ${full.fell} fell`);
    for (let taps = 0; taps < 2 && await page.$('.action'); taps += 1) {
      await tap(page, '.action');
      await page.waitForFunction(() => !document.querySelector('.action'));
      await page.waitForSelector('.action, .choice');
    }
    await readyToAnswer(page);
    const seen = await page.evaluate(readRound);
    const sum = `${seen.start} - ${seen.take} = ${seen.left}`;
    if (seen.fromSum !== seen.fromPictures) note(`${label} ${sum}: pictures show ${seen.fromPictures}`);
    if (seen.fell !== null && seen.take !== '?' && seen.fell !== Number(seen.take)) note(`${label} ${sum}: ${seen.fell} fell`);
    if (seen.choices.filter((n) => n === seen.fromSum).length !== 1) note(`${label} ${sum}: choices ${seen.choices}`);
    if (label.startsWith('L4') && label.includes('compare')) {
      const [tub, scoop] = seen.drawn;
      const { width, height } = page.viewport();
      if ((width === 390 || width === 844) && (tub < 44 || scoop < 36)) note(`${label} ${sum} at ${width}x${height}: tub ${tub}, scoop ${scoop}`);
    }
    if (!seen.sumShown) note(`${label} ${sum}: sum hidden while answering`);
    await onStage('answer', i);
    const wrong = seen.choices.filter((n) => n !== seen.fromSum);
    if (label.startsWith('L1') && Math.max(...seen.choices) > Number(seen.start)) note(`${label} ${sum}: a choice has more scoops than the start: ${seen.choices}`);
    // Two buttons stay open after a slip, so there is no greyed one to wait for.
    const second = wrong[1] ?? wrong[0];
    if (i < 2) {
      await page.click(`[data-answer="${wrong[0]}"]`);
      await page.waitForSelector(wrong.length > 1 ? '.choice.is-retry' : '.choice.is-wiggling');
      await onStage('retry', i);
    }
    if (i === 0) {
      await wait(410);
      await page.click(`[data-answer="${second}"]`);
      await page.waitForSelector('.choice.is-waiting');
      await readyToAnswer(page);
      await onStage('counted', i);
      await wait(410);
      await page.click(`[data-answer="${second}"]`);
      await page.waitForSelector('.choice.is-reveal');
      await onStage('reveal', i);
    }
    await page.click(`[data-answer="${seen.fromSum}"]`);
    await page.waitForFunction((n) => document.querySelectorAll('.ticket.is-on').length > n || document.querySelector('.parade-person'), {}, i);
    if (await page.$('.choice.is-yes')) await onStage('solved', i);
  }
  await page.waitForSelector('.parade-person');
  await onStage('end', 5);
}

const saveAt = (level, substage = 'a') => ({
  v: 1,
  settings: { muted: false, voice: true, motion: 'auto' },
  levels: { current: level, visits: {}, good: {} },
  progress: { substage: { [level]: substage } },
});

/** Keeps a picture and the state of the page when a visit stalls. */
async function playVisit(page, label, onStage = async () => {}) {
  try {
    await playRounds(page, label, onStage);
  } catch (err) {
    const { width, height } = page.viewport();
    await shot(page, `stalled-${width}x${height}-${label}`);
    const state = await page.evaluate(() => [
      document.hidden, window.liveTimers.size, document.querySelectorAll('.ticket.is-on').length,
      document.querySelector('.screen-root').dataset.screen, document.querySelector('.dock')?.innerText, window.spoken.at(-1),
    ].join(' | '));
    err.message = `${label} at ${width}x${height} stalled (${state}): ${err.message}`;
    throw err;
  }
}

/* 1. Every activity at every level, at the first and the last step, start to finish. */
async function playLevel([width, height], level, stage) {
  const size = `${width}x${height}`;
  const page = await open(10, saveAt(level, stage));
  await page.setViewport({ width, height });
  await toMap(page);
  for (const mode of CARDS[level]) {
    const label = `L${level}${stage} ${mode}`;
    await settle();
    await tap(page, `[data-mode="${mode}"]`);
    await page.waitForSelector('.sum');
    await playVisit(page, label, async (moment, i) => {
      await check(page, `${label} ${moment}`);
      const keep = (moment === 'answer' && i === 2) || (moment === 'arrive' && i === 1 && stage === 'c');
      if (keep) await shot(page, `${size}-L${level}${stage}-${mode}-${moment}`);
    });
    await settle();
    await tap(page, '.next-btn');
    await page.waitForSelector('.card');
  }
  await page.browserContext().close();
  console.log('played', size, `level ${level}${stage}`);
}

/* 2. Every screen measured at every size. */
async function measureScreens() {
  const page = await open(10, saveAt(1));
  await page.setViewport({ width: 1280, height: 800 });
  await page.goto(url, { waitUntil: 'networkidle0' });
  await check(page, 'title', SIZES);
  await settle();
  await tap(page, '[aria-label="Settings for grown-ups"]');
  await check(page, 'settings', SIZES);
  await page.browserContext().close();
}

async function measureLevel(level) {
  const page = await open(10, saveAt(level, 'c'));
  await page.setViewport({ width: 1280, height: 800 });
  await toMap(page);
  await check(page, `map level ${level}`, SIZES);
  for (const mode of CARDS[level]) {
    await settle();
    await tap(page, `[data-mode="${mode}"]`);
    await page.waitForSelector('.sum');
    await playVisit(page, `L${level}c ${mode}`, async (moment, i) => {
      if (['answer', 'end'].includes(moment) || (moment === 'arrive' && i > 2)) await check(page, `L${level}c ${mode} ${moment}`, SIZES);
    });
    await settle();
    await tap(page, '.next-btn');
    await page.waitForSelector('.card');
  }
  await page.browserContext().close();
  console.log('measured level', level, 'at every size');
}

/* 3. Screenshots of the still screens at every size. */
async function stillScreens([width, height]) {
  const page = await open(1, saveAt(2));
  await page.setViewport({ width, height });
  await page.goto(url, { waitUntil: 'networkidle0' });
  await shot(page, `${width}x${height}-title`);
  await settle();
  await tap(page, '.play-btn');
  await wait(600);
  await shot(page, `${width}x${height}-map`);
  await tap(page, '[data-level="1"]');
  await wait(500);
  await shot(page, `${width}x${height}-map-level1`);
  await tap(page, '[data-mode="plop"]');
  await page.waitForSelector('.action');
  await wait(900);
  await tap(page, '[aria-label="Home"]');
  await wait(100);
  await check(page, 'dialog');
  await shot(page, `${width}x${height}-dialog`);
  await page.browserContext().close();
}

/* 4. Real speed, and the promises about leaving, muting, saving and going home. */
async function manners() {
  const page = await open(1, {
    v: 1,
    settings: { muted: false, unlockAll: true },
    progress: { band: { plop: 'B', dripDrop: 'A', oops: 'A', tenTrick: 'D' }, visits: { plop: 4 }, stars: { plop: 2 } },
  });
  await page.setViewport({ width: 1024, height: 690 });
  await toMap(page);
  const start = await page.evaluate(() => [document.querySelector('.badge.is-current').dataset.level, document.querySelectorAll('.card').length]);
  if (start.join() !== '2,4') note(`old save opened at ${start}`);

  await tap(page, '[data-mode="plop"]');
  await playVisit(page, 'L2 plop real speed', async (moment, i) => {
    if (moment !== 'solved') return;
    await check(page, 'cheering');
    if (i === 0) await shot(page, 'real-solved');
    if (i !== 1) return;
    // Mute and home must work during the cheering.
    await tap(page, '[data-mute-btn]');
    if (!(await page.evaluate((key) => JSON.parse(localStorage.getItem(key)).settings.muted, KEY))) note('mute did not work while cheering');
    await wait(420);
    await tap(page, '[data-mute-btn]');
    await tap(page, '[aria-label="Home"]');
    if (!(await page.$('.dialog'))) note('home did not work while cheering');
    await wait(420);
    await tap(page, '.dialog-stay');
  });
  await wait(1200);
  await shot(page, 'real-parade');
  const spoken = await page.evaluate(() => window.spoken);
  console.log('voice lines:', spoken.length, spoken.slice(0, 12));
  await settle();
  await tap(page, '.next-btn');
  await page.waitForSelector('.card');

  // Leave in the middle of the falling scoops: nothing may speak or tick afterwards.
  await settle();
  await tap(page, '[data-mode="oops"]');
  await wait(500);
  await tap(page, '[aria-label="Home"]');
  await wait(500);
  const during = await page.evaluate(() => [window.liveTimers.size, document.querySelectorAll('.fallen.is-on').length]);
  if (during.join() !== '0,0') note(`the round went on behind the dialog: ${during}`);
  await tap(page, '.dialog-leave');
  await page.waitForSelector('.card');
  await wait(900);
  const after = await page.evaluate(() => {
    const said = window.spoken.length;
    return [window.liveTimers.size, said];
  });
  await wait(2500);
  const later = await page.evaluate(() => [window.liveTimers.size, window.spoken.length]);
  if (after[0] !== 0 || later.join() !== after.join()) note(`still going after leaving: ${after} then ${later}`);

  // Progress and the chosen level are kept.
  await tap(page, '[data-level="3"]');
  await page.reload({ waitUntil: 'networkidle0' });
  const kept = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)), KEY);
  if (kept.levels.current !== 3 || kept.levels.visits[2] !== 1 || kept.progress.modeStars[2].plop !== 3) note(`save lost: ${JSON.stringify(kept)}`);

  // Settings open only after a long hold, and calm motion is respected.
  await settle();
  await tap(page, '[aria-label="Settings for grown-ups"]');
  const sun = await (await page.waitForSelector('.hold-sun')).boundingBox();
  await page.mouse.move(sun.x + sun.width / 2, sun.y + sun.height / 2);
  await page.mouse.down();
  await wait(3200);
  await page.mouse.up();
  await page.waitForSelector('.option');
  await check(page, 'settings open', SIZES);
  await shot(page, 'settings');
  const calm = await page.evaluateHandle(() => [...document.querySelectorAll('.option')].find((el) => el.textContent === 'Calm'));
  await calm.click();
  if (!(await page.evaluate(() => document.documentElement.classList.contains('reduce-motion')))) note('calm motion is off');
  await toMap(page);
  await tap(page, '[data-mode="tenTrick"]');
  await playVisit(page, 'L3 tenTrick calm', async (moment, i) => {
    if (moment === 'solved' && i === 2) await shot(page, 'calm-solved');
  });

  await page.goto(url, { waitUntil: 'networkidle0' });
  await tap(page, '[aria-label="All games"]');
  await page.waitForFunction((home) => location.href === home, {}, site);
  await page.browserContext().close();
  console.log('manners');
}

const PARTS = {
  play: () => SIZES.filter((size) => !onlySize || size.join('x') === onlySize).flatMap((size) => LEVELS.flatMap((level) => ['a', 'c'].map((stage) => () => playLevel(size, level, stage)))),
  measure: () => [...(onlyLevel > 1 ? [] : [measureScreens]), ...LEVELS.map((level) => () => measureLevel(level))],
  stills: () => SIZES.map((size) => () => stillScreens(size)),
  manners: () => [manners],
};
const [onlyPart, onlyLevel, onlySize] = (part || '').split(':');
const LEVELS = onlyLevel ? [Number(onlyLevel)] : Object.keys(CARDS).map(Number);
const jobs = (onlyPart ? [onlyPart] : ['manners', 'measure', 'play', 'stills']).flatMap((name) => PARTS[name]());

try {
  for (const job of jobs) {
    try {
      await job();
    } catch (err) {
      note(`${err.message} ${err.stack.split('\n').filter((l) => l.includes('smoke-oic')).slice(0, 2).join(' ')}`);
    }
  }
} finally {
  await browser.close();
  server.closeAllConnections();
  server.close();
}
if (problems.length) {
  console.error(`${problems.length} problems`);
} else console.log('oic play ok');
// Chrome can leave a pipe open, which would keep this script waiting.
process.exit(problems.length ? 1 : 0);
