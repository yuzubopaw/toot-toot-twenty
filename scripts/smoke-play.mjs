/**
 * Plays Toot-Toot Express in headless Chrome like a child: every level, right and wrong
 * answers, and measures that nothing overlaps or leaves the screen.
 *   node scripts/smoke-play.mjs [url or built folder] [folder for screenshots] [parts ...]
 * Parts: layout, visits, flows; one of them with layout=1024x690, visits=390x664 or flows=tapping.
 */
import { mkdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };

/** Serve a built folder at /ttt/, as on the real site. */
async function serve(folder) {
  const server = createServer(async (req, res) => {
    const name = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/ttt\//, '') || 'index.html';
    try {
      const body = await readFile(path.join(folder, path.normalize(`/${name}`)));
      res.writeHead(200, { 'content-type': TYPES[path.extname(name)] || 'application/octet-stream' }).end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return server;
}

const target = process.argv[2] || 'http://127.0.0.1:4173/ttt/';
const server = target.startsWith('http') ? null : await serve(path.resolve(target));
const url = server ? `http://127.0.0.1:${server.address().port}/ttt/` : target;
const outDir = path.resolve(process.argv[3] || 'tmp-smoke/toot');
const parts = process.argv.slice(4);
const wants = (part, size) => !parts.length || parts.includes(part) || (size && parts.includes(`${part}=${size.join('x')}`));
mkdirSync(outDir, { recursive: true });

const SAVE_KEY = 'tootTootTwenty.v1';
const SIZES = [
  [1280, 800], [1024, 768], [768, 1024], [390, 844], [844, 390],
  [390, 664], [1024, 690], [820, 1106], [844, 340],
];
const STATIONS = {
  1: ['join', 'missing'],
  2: ['join', 'maketen', 'missing'],
  3: ['join', 'maketen', 'missing', 'express'],
  4: ['join', 'maketen', 'missing', 'express'],
  5: ['join', 'hundred', 'express'],
};
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const check = (ok, message) => {
  if (!ok) throw new Error(message);
};

const launch = () => puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio'],
});
const errors = [];
const failures = [];

/** `fast` shortens the game's own waits, not its animations. */
async function openPage(browser, [width, height], save, { fast = 1 } = {}) {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror', (err) => errors.push(String(err)));
  page.on('console', (msg) => msg.type() === 'error' && errors.push(msg.text()));
  page.on('requestfailed', (req) => errors.push(`failed ${req.url()}`));
  await page.setViewport({ width, height });
  await page.evaluateOnNewDocument((speed) => {
    const real = window.setTimeout;
    window.setTimeout = (fn, ms, ...rest) => real(fn, ms / speed, ...rest);
  }, fast);
  if (save) {
    await page.evaluateOnNewDocument((key, value) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, value);
    }, SAVE_KEY, JSON.stringify(save));
  }
  await page.goto(url, { waitUntil: 'networkidle0' });
  return page;
}

const saveAt = (level, extra = {}) => ({ v: 1, levels: { current: level, visits: {}, good: {} }, ...extra });
const shot = (page, name) => page.screenshot({ path: path.join(outDir, `${name}.png`) });
const tap = async (page, selector) => {
  await sleep(180);
  await page.waitForSelector(selector);
  const box = await (await page.$(selector)).boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
};

/** Boxes that must stay on screen and apart from each other. */
async function checkBoxes(page, label) {
  const problems = await page.evaluate(() => {
    const out = [];
    const view = { w: window.innerWidth, h: window.innerHeight };
    const screen = document.querySelector('.screen');
    const pick = '.chrome-btn, .equation, .stage, .count-bubble:not([hidden]), .choice, .wordmark, .hero-train, .play-badge, .badge, .card, '
      + '.journey-train, .journey-station, .end-stars, .end-prize, .big-btn, .shelf, .setting, .hold';
    const items = [...screen.querySelectorAll(pick)].map((el) => {
      el.getAnimations().forEach((a) => a.effect.getTiming().iterations === Infinity && a.cancel());
      const r = el.getBoundingClientRect();
      return { name: el.className, el, l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height };
    });
    for (const x of items) {
      if (x.w < 1 || x.h < 1) out.push(`${x.name} has no size`);
      if (x.l < -1 || x.t < -1 || x.r > view.w + 1 || x.b > view.h + 1) {
        out.push(`${x.name} leaves the screen: ${[x.l, x.t, x.r, x.b].map(Math.round)}`);
      }
      for (const y of items) {
        if (x === y || x.el.contains(y.el) || y.el.contains(x.el)) continue;
        const over = Math.min(x.r, y.r) - Math.max(x.l, y.l);
        const down = Math.min(x.b, y.b) - Math.max(x.t, y.t);
        if (over > 1 && down > 1) out.push(`${x.name} overlaps ${y.name} by ${Math.round(over)}x${Math.round(down)}`);
      }
    }
    const inside = (parent, children) => {
      const box = screen.querySelector(parent)?.getBoundingClientRect();
      if (!box) return;
      for (const el of screen.querySelectorAll(children)) {
        const r = el.getBoundingClientRect();
        if (r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 1 || r.bottom > box.bottom + 1) {
          out.push(`${el.className} sticks out of ${parent}`);
        }
      }
    };
    const near = (r, box) => r.left >= box.left - 1.5 && r.right <= box.right + 1.5 && r.top >= box.top - 1.5 && r.bottom <= box.bottom + 1.5;
    const wagons = [...screen.querySelectorAll('.block.is-o:not([hidden]):not(.is-gone)')].map((el) => el.getBoundingClientRect());
    screen.querySelectorAll('.token.is-o:not(.is-going), .block:not([hidden]) .open-seat').forEach((el) => {
      if (!wagons.some((w) => near(el.getBoundingClientRect(), w))) out.push(`${el.className} is outside its wagon`);
    });
    const bubble = screen.querySelector('.count-bubble:not([hidden])')?.getBoundingClientRect();
    screen.querySelectorAll('.token').forEach((el) => {
      const r = el.getBoundingClientRect();
      if (bubble && r.left < bubble.right - 1 && r.right > bubble.left + 1 && r.top < bubble.bottom - 1 && r.bottom > bubble.top + 1) out.push('the count covers the picture');
    });
    inside('.equation', '.equation > span');
    inside('.stage', '.token, .block:not([hidden]), .column:not([hidden])');
    screen.querySelectorAll('.choice').forEach((el) => {
      if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) {
        if (!el.querySelector('.choice-star, .retry-mark')) out.push('a choice is too small for its number');
      }
    });
    const phone = Math.min(view.w, view.h) < 500;
    for (const x of items) {
      if (x.name.startsWith('choice') && Math.min(x.w, x.h) < (phone ? 64 : 88) - 0.5) out.push(`choice only ${x.w}x${x.h}`);
      if (x.name.startsWith('chrome-btn') && Math.min(x.w, x.h) < 55.5) out.push(`button only ${x.w}x${x.h}`);
    }
    return out;
  });
  // Go on after a layout fault, so one run lists them all.
  if (problems.length) failures.push(`${label}:\n  ${[...new Set(problems)].join('\n  ')}`);
}

/** Look at every frame for a while: seats stay in their wagon, and everything on the board while a count shows. */
async function watchSeats(page, ms, label) {
  const seen = await page.evaluate((time) => new Promise((resolve) => {
    const out = new Set();
    let frames = 0;
    const end = performance.now() + time;
    const look = () => {
      frames += 1;
      document.querySelectorAll('.block:not([hidden]) .open-seat').forEach((seat) => {
        const s = seat.getBoundingClientRect();
        const w = seat.parentElement.getBoundingClientRect();
        if (s.left < w.left - 1 || s.right > w.right + 1 || s.top < w.top - 1 || s.bottom > w.bottom + 1) out.add('a seat left its wagon');
      });
      if (document.querySelector('.count-bubble:not([hidden])')) {
        const b = document.querySelector('.stage').getBoundingClientRect();
        document.querySelectorAll('.token:not(.is-pulse), .block:not([hidden])').forEach((el) => {
          const e = el.getBoundingClientRect();
          if (e.left < b.left - 1 || e.right > b.right + 1 || e.top < b.top - 1 || e.bottom > b.bottom + 1) out.add('a car left the board as the count opened');
        });
      }
      if (performance.now() < end) requestAnimationFrame(look);
      else resolve({ out: [...out], frames });
    };
    look();
  }), ms);
  check(seen.frames > 5, `${label}: too few frames seen`);
  if (seen.out.length) failures.push(`${label}: ${seen.out}`);
}

/** Work out the answer from the sum on screen, as the child would. */
const readAnswer = (page) => page.evaluate(() => {
  const text = [...document.querySelectorAll('.equation > span')].map((s) => s.textContent.trim());
  const [a, , b, , total] = text;
  return b === '?' ? Number(total) - Number(a) : Number(a) + Number(b);
});
const readChoices = (page) => page.$$eval('.choice', (els) => els.map((el) => Number(el.dataset.value)));
const stopsDone = (page) => page.$eval('.journey', (el) => Number(el.dataset.progress));

async function openTrip(page, station) {
  await tap(page, '[aria-label="Tap to play"]');
  await tap(page, `[data-station="${station}"]`);
  await page.waitForSelector('.choice');
  await sleep(200);
}

async function screens(browser, [width, height]) {
  const size = `${width}x${height}`;
  const page = await openPage(browser, [width, height], undefined, { fast: 3 });
  await checkBoxes(page, `${size} title`);
  await shot(page, `${size}-1-title`);
  for (const [button, name] of [['Settings', 'settings'], ['Engine shed', 'shed']]) {
    await tap(page, `[aria-label="${button}"]`);
    await sleep(100);
    await checkBoxes(page, `${size} ${name}`);
    await shot(page, `${size}-6-${name}`);
    if (name === 'settings') {
      const box = await (await page.$('.hold')).boundingBox();
      await page.mouse.move(box.x + 30, box.y + 20);
      await page.mouse.down();
      await page.waitForSelector('.is-level');
      await page.mouse.up();
      await checkBoxes(page, `${size} grown-ups`);
      await shot(page, `${size}-6-grown-ups`);
      check((await page.$eval('.is-chosen', (el) => el.dataset.level)) === '1', 'letting go of the hold chose a level');
      await tap(page, '[aria-label="Done"]');
    } else await tap(page, '[aria-label="Home"]');
  }
  await tap(page, '[aria-label="Tap to play"]');
  for (const level of [1, 2, 3, 4, 5]) {
    await tap(page, `[data-level="${level}"]`);
    await sleep(80);
    await checkBoxes(page, `${size} map ${level}`);
    if ([1, 3, 5].includes(level)) await shot(page, `${size}-2-map-level${level}`);
  }
  await page.browserContext().close();
  console.log(`screens ok ${size}`);
}

/** The first sum of every station of a level, before and after the trains join. */
async function sums(browser, [width, height], level) {
  const size = `${width}x${height}`;
  const page = await openPage(browser, [width, height], saveAt(level), { fast: 3 });
  await tap(page, '[aria-label="Tap to play"]');
  for (const station of STATIONS[level]) {
    await tap(page, `[data-station="${station}"]`);
    await page.waitForSelector('.choice');
    await sleep(200);
    await checkBoxes(page, `${size} level ${level} ${station} start`);
    await shot(page, `${size}-3-level${level}-${station}-a`);
    await watchSeats(page, station === 'join' ? 1600 : 250, `${size} level ${level} ${station}`);
    await page.waitForSelector('.stage[data-moving="no"]');
    await sleep(500);
    await checkBoxes(page, `${size} level ${level} ${station} joined`);
    await shot(page, `${size}-3-level${level}-${station}-b`);
    await tap(page, '[aria-label="Home"]');
    await sleep(100);
    const covers = await page.evaluate(() => {
      const at = (x, y) => Boolean(document.elementFromPoint(x, y)?.closest('.leave-dialog'));
      const w = window.innerWidth;
      const h = window.innerHeight;
      return at(2, 2) && at(w - 40, 40) && at(40, 40) && at(w / 2, h - 3) && at(w - 3, h - 3);
    });
    check(covers, `${size}: the leave dialog does not cover everything`);
    if (level === 1 && station === 'join') await shot(page, `${size}-4-leave`);
    await tap(page, '[aria-label="Go home"]');
    await tap(page, '[aria-label="Tap to play"]');
  }
  await page.browserContext().close();
  console.log(`sums ok ${size} level ${level}`);
}

/** One whole visit. The second and fourth sums get wrong answers first. */
async function visit(browser, size, level, station) {
  const label = `${size.join('x')} level ${level} ${station}`;
  const page = await openPage(browser, size, saveAt(level), { fast: 2 });
  await openTrip(page, station);
  const facts = new Set();
  for (let i = 0; i < 5; i += 1) {
    await page.waitForFunction((n) => (
      Number(document.querySelector('.journey')?.dataset.progress) === n && !document.querySelector('.choice.is-correct')
    ), {}, i);
    await sleep(500);
    facts.add(await page.$eval('.equation', (el) => el.getAttribute('aria-label')));
    const right = await readAnswer(page);
    const choices = await readChoices(page);
    check(choices.length === (level <= 2 ? 3 : 4), `${label}: ${choices.length} choices`);
    check(choices.filter((n) => n === right).length === 1, `${label}: ${right} not in ${choices}`);
    const wrong = choices.filter((n) => n !== right);
    const misses = i === 1 ? 1 : i === 3 ? 3 : 0;
    for (let m = 0; m < misses; m += 1) {
      const watching = m === 1 ? watchSeats(page, 1600, `${label} count`) : null;
      await tap(page, `.choice[data-value="${wrong[m % wrong.length]}"]`);
      await sleep(150);
      check((await stopsDone(page)) === i, `${label}: the train moved after a wrong answer`);
      if (m === 1) {
        await page.waitForSelector('.token.is-pulse');
        await sleep(520);
        check((await page.$eval('.eq-blank', (el) => el.textContent)) === '?', `${label}: the count is written in the sum`);
        check(await page.$eval('.count-bubble', (el) => Number(el.textContent) > 0), `${label}: no count to see`);
        await checkBoxes(page, `${label} counting`);
        await shot(page, `visit-${size.join('x')}-level${level}-counting`);
        await watching;
        await page.waitForSelector('.count-bubble', { hidden: true, timeout: 40000 });
        check((await page.$$('.choice:not(:disabled)')).length === 2, `${label}: not two answers to choose from`);
        check(!(await page.$('.choice.is-answer')), `${label}: the answer was given away`);
      }
    }
    if (misses >= 2) {
      await page.waitForSelector('.choice.is-answer', { timeout: 40000 });
      await sleep(200);
      await shot(page, `visit-${size.join('x')}-level${level}-show`);
      check((await page.$$eval('.choice.is-answer', (els) => els.map((e) => Number(e.dataset.value)))).join() === String(right), `${label}: wrong one shown`);
    }
    await tap(page, `.choice[data-value="${right}"]`);
    await page.waitForFunction((n) => Number(document.querySelector('.journey').dataset.progress) === n, {}, i + 1);
    await sleep(300);
    const reachable = await page.evaluate(() => ['Home', 'Turn sound off'].every((name) => {
      const btn = document.querySelector(`[aria-label="${name}"]`);
      const r = btn.getBoundingClientRect();
      return btn.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
    }));
    check(reachable, `${label}: the celebration covers Home or mute`);
    if (i === 0) await shot(page, `visit-${size.join('x')}-level${level}-cheer`);
    await sleep(700);
    await checkBoxes(page, `${label} solved ${i + 1}`);
  }
  check(facts.size === 5, `${label}: a sum came twice (${[...facts]})`);
  await page.waitForSelector('.end-screen');
  await sleep(2600);
  await checkBoxes(page, `${label} end`);
  await shot(page, `visit-${size.join('x')}-level${level}-end`);
  const save = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)), SAVE_KEY);
  check(save.levels.visits[level] === 1 && save.collection.unlockedIds.length === 1, `${label}: the visit was not saved`);
  await tap(page, '[aria-label="Play again"]');
  await page.waitForSelector('.choice');
  await page.browserContext().close();
  console.log(`visit ok ${label}`);
}

async function solveAll(page) {
  for (let i = 0; i < 5; i += 1) {
    await page.waitForFunction((n) => (
      Number(document.querySelector('.journey')?.dataset.progress) === n && !document.querySelector('.choice.is-correct')
    ), {}, i);
    await sleep(500);
    await tap(page, `.choice[data-value="${await readAnswer(page)}"]`);
  }
}

async function leaving(browser) {
  // Leaving during the last cheer must not jump to the end screen later.
  let page = await openPage(browser, [1024, 768]);
  await openTrip(page, 'join');
  await solveAll(page);
  await tap(page, '[aria-label="Home"]');
  await page.waitForSelector('.title-screen');
  await sleep(4000);
  check(await page.$('.title-screen'), 'the game jumped away from the title');
  await page.browserContext().close();

  // The leave dialog holds the game still, and "keep playing" goes on.
  page = await openPage(browser, [1024, 768]);
  await openTrip(page, 'join');
  await tap(page, `.choice[data-value="${await readAnswer(page)}"]`);
  await tap(page, '[aria-label="Home"]');
  await sleep(3500);
  check(await page.$('.choice.is-correct'), 'the next sum came behind the dialog');
  await tap(page, '[aria-label="Keep playing"]');
  await page.waitForFunction(() => !document.querySelector('.choice.is-correct'));
  await page.browserContext().close();

  console.log('flow ok leaving');
}

async function oldSave(browser) {
  // An old save keeps its prizes and starts at a fitting level; two good visits invite the next.
  const old = {
    v: 1,
    settings: { muted: true, voice: true, motion: 'auto' },
    mastery: { highestRouteUnlocked: 2, tripsCompleted: 7, tripsByRoute: { 12: 3 }, facts: {}, recentKeys: [] },
    collection: { unlockedIds: ['engine-red', 'engine-yellow'], nextIndex: 2 },
    meta: { updatedAt: 5 },
  };
  let page = await openPage(browser, [1280, 800], old);
  check(await page.$('[aria-label="Turn sound on"]'), 'the old mute was lost');
  await tap(page, '[aria-label="Engine shed"]');
  check((await page.$$('.slot:not(.is-waiting)')).length === 2, 'old prizes are missing');
  await tap(page, '[aria-label="Home"]');
  await tap(page, '[aria-label="Tap to play"]');
  await page.waitForSelector('[data-level="2"].is-chosen');
  await tap(page, '[data-station="join"]');
  await solveAll(page);
  await page.waitForSelector('.end-screen');
  await tap(page, '[aria-label="Play again"]');
  await solveAll(page);
  await page.waitForSelector('.is-invite');
  await sleep(2500);
  await checkBoxes(page, 'invite');
  await shot(page, 'flow-invite');
  await tap(page, '.is-invite');
  await page.waitForSelector('[data-level="3"].is-chosen');
  await page.goto(url, { waitUntil: 'networkidle0' });
  await tap(page, '[aria-label="Engine shed"]');
  check((await page.$$('.slot:not(.is-waiting)')).length === 4, 'new prizes were not saved');
  await shot(page, 'flow-shed');
  await page.browserContext().close();

  console.log('flow ok old save');
}

async function picture(browser) {
  // Making a new ten, step by step, then again after a tap on the picture.
  let page = await openPage(browser, [1280, 800], saveAt(3));
  for (let tries = 0; ; tries += 1) {
    await page.goto(url, { waitUntil: 'networkidle0' });
    await openTrip(page, 'join');
    for (let i = 0; i < 3; i += 1) {
      await page.waitForFunction((n) => Number(document.querySelector('.journey')?.dataset.progress) === n && !document.querySelector('.choice.is-correct'), {}, i);
      await sleep(500);
      await tap(page, `.choice[data-value="${await readAnswer(page)}"]`);
    }
    await page.waitForFunction(() => Number(document.querySelector('.journey').dataset.progress) === 3 && !document.querySelector('.choice.is-correct'));
    if ((await readAnswer(page)) !== 20 || tries > 4) break;
  }
  const film = async (name) => {
    for (let i = 0; i < 12; i += 1) {
      await shot(page, `${name}-${String(i).padStart(2, '0')}`);
      await sleep(170);
    }
  };
  await sleep(900);
  await film('flow-new-ten');
  await sleep(2500);
  await page.click('.stage');
  await sleep(1500);
  check((await page.$$('.token.is-o')).length > 0, 'the replay is empty');
  await page.waitForSelector('.token.is-born');
  await page.browserContext().close();

  console.log('flow ok new ten');
}

async function tapping(browser) {
  // A quick second try counts, a double tap on one answer does not, and one tap opens one screen.
  let page = await openPage(browser, [1280, 800], saveAt(3));
  await tap(page, '[aria-label="Tap to play"]');
  await page.waitForSelector('[data-station="join"]');
  check(await page.$('.map-screen'), 'one tap went through two screens');
  await tap(page, '[data-station="join"]');
  await page.waitForSelector('.choice');
  await sleep(200);
  const right = await readAnswer(page);
  const wrong = (await readChoices(page)).filter((n) => n !== right);
  const at = async (n) => {
    const box = await (await page.$(`.choice[data-value="${n}"]`)).boundingBox();
    return [box.x + box.width / 2, box.y + box.height / 2];
  };
  const [wrongAt, rightAt] = [await at(wrong[0]), await at(right)];
  await page.mouse.click(...wrongAt);
  await page.mouse.click(...wrongAt);
  check((await page.$$('.choice.is-wrong')).length === 1, 'a double tap counted twice');
  await sleep(160);
  await page.mouse.click(...rightAt);
  await sleep(60);
  check(await page.$('.choice.is-correct'), 'the right answer soon after a miss did nothing');
  await page.browserContext().close();

  // Turning a phone while the trains join.
  for (const level of [1, 2, 3]) {
    page = await openPage(browser, [390, 664], saveAt(level));
    await openTrip(page, 'join');
    const watching = watchSeats(page, 5000, `turning level ${level}`);
    await sleep(700);
    await page.setViewport({ width: 844, height: 340 });
    await sleep(1500);
    await page.setViewport({ width: 390, height: 664 });
    await sleep(700);
    await page.setViewport({ width: 844, height: 340 });
    await watching;
    await sleep(500);
    await checkBoxes(page, `turned level ${level}`);
    await shot(page, `flow-turned-level${level}`);
    await page.browserContext().close();
  }

  // Calm mode, and turning the screen in the middle of a sum.
  page = await openPage(browser, [390, 844], saveAt(4, { settings: { motion: 'on', muted: false, voice: true } }));
  check(await page.$eval('html', (el) => el.classList.contains('reduce-motion')), 'calm mode is off');
  await openTrip(page, 'join');
  await page.setViewport({ width: 844, height: 390 });
  await sleep(500);
  await checkBoxes(page, 'after turning');
  await tap(page, `.choice[data-value="${await readAnswer(page)}"]`);
  await sleep(300);
  await shot(page, 'flow-calm');
  await page.browserContext().close();
  console.log('flow ok tapping and turning');
}

/** Each worker has its own Chrome: many tabs in one Chrome wait for each other. */
async function pool(jobs, size) {
  const queue = jobs.slice();
  await Promise.all(Array.from({ length: Math.min(size, jobs.length) }, async () => {
    const browser = await launch();
    try {
      while (queue.length) {
        await queue.shift()(browser).catch((err) => failures.push(String(err.stack || err)));
      }
    } finally {
      await browser.close();
    }
  }));
}

try {
  const jobs = [];
  for (const flow of [oldSave, picture, leaving, tapping]) {
    if (wants('flows') || wants(`flows=${flow.name}`)) jobs.push(flow);
  }
  {
    for (const size of SIZES.filter((s) => wants('layout', s))) {
      jobs.push((b) => screens(b, size));
      for (const level of [1, 2, 3, 4, 5]) jobs.push((b) => sums(b, size, level));
    }
  }
  {
    [[1280, 800], [820, 1106], [390, 664]].forEach((size, s) => {
      if (!wants('visits', size)) return;
      for (const level of [1, 2, 3, 4, 5]) {
        const list = STATIONS[level];
        jobs.push((b) => visit(b, size, level, list[s % list.length]));
      }
    });
  }
  await pool(jobs, 3);
  failures.push(...errors.map((e) => `page error: ${e}`));
  check(!failures.length, `${failures.length} faults\n${failures.join('\n')}`);
  console.log('SMOKE_OK');
} finally {
  server?.closeAllConnections();
  server?.close();
}
// Puppeteer can keep Node alive after every browser is closed.
process.exit(0);
