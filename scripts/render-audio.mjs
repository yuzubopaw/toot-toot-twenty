#!/usr/bin/env node
/**
 * Offline audio check for `.workflow/gates/audio_gate.mjs`.
 *
 * Renders every sound effect through the real `shared/sfx.js` output chain, and
 * decodes every voice clip, in headless Chrome: the same engine the games use.
 * Prints `{ cues: [{ name, peakDb, rmsDb, clippedSamples }] }`. Levels are taken
 * from the first to the last audible moment.
 *
 * Exits 1 when a voice clip is missing, unlisted, or outside the voice levels,
 * which are stricter than the gate's.
 */
import { existsSync } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { CLIP_MS } from '../shared/voiceDurations.js';
import { VOICE_CLIPS } from '../shared/voiceManifest.js';

const shared = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'shared');
const CHROME = [
  process.env.CHROME_BIN,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
].find((file) => file && existsSync(file));
const VOICE = { peakDb: -1.5, loudDb: -12, quietDb: -26 };
const TYPES = { '.js': 'text/javascript', '.mp3': 'audio/mpeg' };

function serveShared() {
  const server = http.createServer(async (req, res) => {
    if (req.url === '/') {
      res.setHeader('Content-Type', 'text/html').end('<!doctype html><title>audio</title>');
      return;
    }
    const file = path.join(shared, path.normalize(req.url));
    try {
      if (!file.startsWith(shared + path.sep)) throw new Error('outside shared');
      const body = await readFile(file);
      res.setHeader('Content-Type', TYPES[path.extname(file)] || 'text/plain').end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

/** Runs in the page. */
async function measureAll(ids) {
  const { RECIPES, SFX_NAMES, buildOutput, playRecipe } = await import('/sfx.js');
  const RATE = 48000;

  function measure(name, buffer) {
    const channels = Array.from({ length: buffer.numberOfChannels }, (_, c) => buffer.getChannelData(c));
    const at = (i) => Math.max(...channels.map((data) => Math.abs(data[i])));
    let first = -1;
    let last = -1;
    let peak = 0;
    let clippedSamples = 0;
    for (let i = 0; i < buffer.length; i += 1) {
      const v = at(i);
      if (v > 0.003) {
        if (first < 0) first = i;
        last = i;
      }
      if (v > peak) peak = v;
      if (v >= 0.999) clippedSamples += 1;
    }
    let sum = 0;
    for (const data of channels) for (let i = Math.max(0, first); i <= last; i += 1) sum += data[i] ** 2;
    const rms = first < 0 ? 0 : Math.sqrt(sum / (channels.length * (last - first + 1)));
    const db = (x) => (x > 0 ? Math.round(2000 * Math.log10(x)) / 100 : -120);
    return { name, peakDb: db(peak), rmsDb: db(rms), clippedSamples, ms: Math.round(buffer.duration * 1000) };
  }

  const decoder = new OfflineAudioContext(1, 1, RATE);
  const decode = async (id) => {
    const response = await fetch(`/voice-bank/${id}.mp3`);
    return decoder.decodeAudioData(await response.arrayBuffer());
  };

  async function render(seconds, draw) {
    const ctx = new OfflineAudioContext(2, Math.ceil(seconds * RATE), RATE);
    await draw(ctx, buildOutput(ctx));
    return ctx.startRendering();
  }

  const cues = [];
  for (const name of SFX_NAMES) {
    for (const n of name === 'count' ? [1, 6, 11] : [1]) {
      const seconds = Math.max(...RECIPES[name]({ n }).map((note) => (note.at || 0) + note.dur)) + 0.8;
      const sound = await render(seconds, (ctx, out) => playRecipe(ctx, out.input, name, { n }, 0));
      cues.push(measure(`sfx/${name}${name === 'count' ? `-${n}` : ''}`, sound));
    }
  }
  // The loudest moments: the voice talks while a cheer still rings.
  for (const [name, id] of [['cheer', 'num_6'], ['cheer', 'num_100'], ['fanfare', 'hooray_new_stars_for_you'], ['bundle', 'num_10'], ['plop', 'num_3']]) {
    if (!ids.includes(id)) continue;
    const clip = await decode(id);
    const sound = await render(3, (ctx, out) => {
      playRecipe(ctx, out.input, name, {}, 0);
      const node = ctx.createBufferSource();
      node.buffer = clip;
      node.connect(out.voice);
      node.start(0.12);
    });
    cues.push(measure(`mix/${name}+${id}`, sound));
  }
  for (let i = 0; i < ids.length; i += 32) {
    const batch = ids.slice(i, i + 32);
    cues.push(...await Promise.all(batch.map(async (id) => measure(`voice/${id}`, await decode(id)))));
  }
  return cues;
}

function problems(files, cues) {
  const ids = new Set(VOICE_CLIPS.map((clip) => clip.id));
  const onDisk = new Set(files);
  const out = [];
  for (const id of ids) if (!onDisk.has(id)) out.push(`${id}: listed but not recorded`);
  for (const id of onDisk) if (!ids.has(id)) out.push(`${id}: recorded but not listed`);
  for (const { name, peakDb, rmsDb, ms } of cues) {
    if (!name.startsWith('voice/')) continue;
    if (peakDb > VOICE.peakDb) out.push(`${name}: peak ${peakDb} dB`);
    if (rmsDb < VOICE.quietDb || rmsDb > VOICE.loudDb) out.push(`${name}: level ${rmsDb} dB`);
    const expected = CLIP_MS[name.slice(6)];
    if (!(Math.abs(ms - expected) < 80)) out.push(`${name}: lasts ${ms} ms, listed as ${expected}`);
  }
  return out;
}

if (!CHROME) throw new Error('Chrome not found; set CHROME_BIN');
const files = (await readdir(path.join(shared, 'voice-bank'))).filter((f) => f.endsWith('.mp3')).map((f) => f.slice(0, -4)).sort();
const server = await serveShared();
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] });
let cues;
try {
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  cues = await page.evaluate(measureAll, files);
} finally {
  await browser.close();
  server.close();
}
const bad = problems(files, cues);
for (const line of bad) console.error(`[render-audio] ${line}`);
console.log(JSON.stringify({ cues }));
if (bad.length) process.exitCode = 1;
