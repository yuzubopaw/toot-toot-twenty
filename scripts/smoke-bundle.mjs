// Checks the joined site: chooser -> each game -> back, at three screen sizes.
// Each game has its own deeper play script.
// Run `npm run build && npm run preview`, then `node scripts/smoke-bundle.mjs [url]`.
import { mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const url = process.argv[2] || 'http://127.0.0.1:4173/';
const outDir = new URL('../tmp-smoke/bundle/', import.meta.url);
mkdirSync(outDir, { recursive: true });

const GAMES = ['ttt', 'jjb', 'oic', 'bbb'];
const SIZES = [[1280, 800], [820, 1106], [390, 664]];

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
});

async function checkSize([width, height]) {
  // Its own context, so no size sees another one's saves.
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  await page.setViewport({ width, height });
  const problems = [];
  page.on('pageerror', (err) => problems.push(String(err)));
  page.on('console', (msg) => msg.type() === 'error' && problems.push(msg.text()));
  page.on('response', (res) => res.status() >= 400 && problems.push(`${res.status()} ${res.url()}`));
  page.on('request', (req) => {
    if (!req.url().startsWith(url) && !req.url().startsWith('data:')) problems.push(`outside request ${req.url()}`);
  });

  async function onScreen(selector) {
    const el = await page.waitForSelector(selector, { visible: true });
    const b = await el.boundingBox();
    if (b.width < 50 || b.height < 50) problems.push(`${selector} is too small`);
    if (b.x < 0 || b.y < 0 || b.x + b.width > width + 1 || b.y + b.height > height + 1) {
      problems.push(`${selector} leaves the screen`);
    }
  }
  const shot = (name) => page.screenshot({ path: new URL(`${width}x${height}-${name}.png`, outDir).pathname });

  await page.goto(url, { waitUntil: 'networkidle0' });
  for (const game of GAMES) await onScreen(`a[href="./${game}/"]`);
  const cards = await page.$$eval('a[data-hit-role="card"]', (links) => links.length);
  if (cards !== GAMES.length) problems.push(`the chooser has ${cards} cards, not ${GAMES.length}`);
  await shot('gate');
  for (const game of GAMES) {
    await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.click(`a[href="./${game}/"]`)]);
    if (!page.url().includes(`/${game}/`)) problems.push(`${game} opened ${page.url()}`);
    await onScreen('[aria-label="Tap to play"], [aria-label="Play"]');
    await onScreen('[aria-label="All games"]');
    if (!(await page.$('meta[http-equiv="Content-Security-Policy"]'))) problems.push(`${game} has no security policy`);
    await shot(game);
    await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.click('[aria-label="All games"]')]);
    await onScreen(`a[href="./${game}/"]`);
  }
  await context.close();
  return problems.map((p) => `${width}x${height}: ${p}`);
}

const problems = (await Promise.all(SIZES.map(checkSize))).flat();
await browser.close();
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log('smoke ok');
