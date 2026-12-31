import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import * as bunny from '../../jump-jump-bunny/src/game/lines.js';
import { MAX_NUMBER } from '../../jump-jump-bunny/src/game/problems.js';
import { crossesTen, legalFacts } from '../../oh-no-ice-cream/src/game/facts.js';
import * as ice from '../../oh-no-ice-cream/src/game/lines.js';
import { MODES_BY_LEVEL, STAGES } from '../../oh-no-ice-cream/src/game/modes.js';
import { factsFor } from '../../src/game/facts.js';
import * as train from '../../src/game/lines.js';
import { MAX_LEVEL as TRAIN_LEVELS, expressStop, stationsFor } from '../../src/game/stations.js';
import * as bake from '../bakeLines.js';
import { numberWords } from '../numberWords.js';
import { CLIP_MS } from '../voiceDurations.js';
import { VOICE_CLIPS, resolveVoiceClips, speakDurationMs } from '../voiceManifest.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const bank = path.join(root, 'shared/voice-bank');
const onDisk = new Set(readdirSync(bank).filter((f) => f.endsWith('.mp3')).map((f) => f.slice(0, -4)));
const range = (lo, hi) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);

/** Lines that are not said fully by recordings on disk. */
const unspoken = (lines) => [...new Set(lines)].filter((line) => {
  const clips = resolveVoiceClips(line);
  return !clips?.length || !clips.every((id) => onDisk.has(id));
});

describe('voice bank', () => {
  it('has exactly the clips in the manifest, each with its length', () => {
    const ids = VOICE_CLIPS.map((clip) => clip.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect([...onDisk].sort()).toEqual([...ids].sort());
    expect(Object.keys(CLIP_MS).sort()).toEqual([...ids].sort());
    for (const id of ids) expect(CLIP_MS[id], id).toBeGreaterThan(100);
  });
  it('says every recorded phrase', () => {
    expect(unspoken(VOICE_CLIPS.map((clip) => clip.text))).toEqual([]);
  });
});

describe('numbers', () => {
  it('says 0 to 500 from words, digits, and with or without "and"', () => {
    for (const n of range(0, 500)) {
      const expected = n <= 100 || n % 100 === 0
        ? [`num_${n}`]
        : [`hundred_and_${Math.floor(n / 100)}`, `num_${n % 100}`];
      expect(resolveVoiceClips(numberWords(n))).toEqual(expected);
      expect(resolveVoiceClips(numberWords(n).replace(' and ', ' '))).toEqual(expected);
      expect(resolveVoiceClips(String(n))).toEqual(expected);
      expect(expected.every((id) => onDisk.has(id)), String(n)).toBe(true);
    }
  });
  it('leads on in the middle of a line and closes at its end', () => {
    expect(resolveVoiceClips('Seven, eight, nine!')).toEqual(['lead_7', 'lead_8', 'num_9']);
    expect(resolveVoiceClips('Twenty, one!')).toEqual(['lead_20', 'num_1']);
    expect(resolveVoiceClips('Twenty-one!')).toEqual(['num_21']);
  });
});

describe('resolveVoiceClips', () => {
  it('gives all of a line or nothing, never a part', () => {
    for (const line of ['Three plus giraffe!', 'five hundred and one', 'Try again, Ada!', '', '...', null, undefined]) {
      expect(resolveVoiceClips(line)).toBe(null);
    }
  });
  it('does not care about case or curly quotes, and is repeatable', () => {
    expect(resolveVoiceClips('LET’S COUNT')).toEqual(['lets_count']);
    expect(resolveVoiceClips('Three plus four!')).toEqual(resolveVoiceClips('three plus four'));
  });
  it('knows how long a line takes', () => {
    expect(speakDurationMs('Three plus four!')).toBe(CLIP_MS.lead_3 + CLIP_MS.plus_4);
    expect(speakDurationMs('Hello giraffe')).toBe(450 + 13 * 62);
    expect(speakDurationMs(null)).toBe(450);
  });
});

describe('every line of every game', () => {
  it('Toot-Toot Express', () => {
    const lines = range(1, TRAIN_LEVELS).map(train.starLine);
    for (const level of range(1, TRAIN_LEVELS)) {
      for (const { id, say } of stationsFor(level)) {
        lines.push(say);
        for (const slot of range(0, 4)) {
          const kind = id === 'express' ? expressStop(level, slot) : id;
          for (const [a, b] of factsFor(level, kind, slot)) lines.push(train.questionLine({ kind, a, b, total: a + b }));
        }
      }
    }
    for (const n of range(0, 500)) lines.push(`Tap ${numberWords(n)}!`);
    lines.push('Hooray! Sunny Station!', 'Hooray! Sunny Station! New stars!');
    expect(lines.length).toBeGreaterThan(5000);
    expect(unspoken(lines)).toEqual([]);
  });

  it('Jump-Jump Bunny', () => {
    const lines = [...Object.values(bunny.ACTIVITY_NAMES), ...Object.values(bunny.LEVEL_LINES)];
    const most = Math.max(...Object.values(MAX_NUMBER));
    for (const activity of ['howMany', 'tenFrames', 'next']) {
      for (const answer of range(1, most)) {
        for (const step of [1, 2, 5, 10]) {
          for (const hidden of [0, 3]) {
            const problem = { activity, answer, step, hidden };
            lines.push(bunny.promptLine(problem), bunny.winLine(problem), bunny.retryLine(problem, 1), bunny.showLine(problem, answer));
          }
        }
      }
    }
    for (const answer of range(1, MAX_NUMBER[2])) {
      const problem = { activity: 'countOut', answer };
      lines.push(bunny.promptLine(problem), bunny.winLine(problem), bunny.showLine(problem, 'burrow'));
      lines.push(bunny.retryLine(problem, answer - 1), bunny.retryLine(problem, answer + 1));
    }
    for (const n of range(1, most)) {
      const order = { activity: 'order', sequence: [n, (n % most) + 1, most + 1 - n] };
      lines.push(bunny.promptLine(order, 0), bunny.promptLine(order, 1), bunny.winLine(order), bunny.showLine(order, n));
      for (const answer of ['left', 'right', 'same']) {
        const pair = { activity: 'compare', a: n, b: 1, answer };
        lines.push(bunny.promptLine(pair), bunny.winLine(pair), bunny.showLine(pair, answer));
      }
    }
    expect(unspoken(lines)).toEqual([]);
  });

  it('Oh-No Ice Cream', () => {
    const lines = [];
    for (const [level, modes] of Object.entries(MODES_BY_LEVEL)) {
      for (const mode of modes) {
        for (const stage of STAGES) {
          for (const [start, take] of legalFacts(Number(level), stage, mode)) {
            const problem = {
              level: Number(level), mode, start, take, answer: mode === 'oops' ? take : start - take, regroup: level === '4' && crossesTen(start, take),
            };
            lines.push(ice.promptLine(problem), ice.questionLine(problem), ice.praiseLine(problem), ice.revealLine(problem));
          }
        }
      }
    }
    expect(lines.length).toBeGreaterThan(5000);
    expect(unspoken(lines)).toEqual([]);
  });

  it('Bake-Bake Bear', () => {
    const lines = [...Object.values(bake.BAKE_LINES), ...Object.values(bake.BAKE_MODE_NAMES), ...range(1, 4).map(bake.bakeStarLine)];
    for (const b of range(1, 10)) {
      lines.push(bake.bakeCountInLine(b));
      for (const a of range(1, 10)) {
        lines.push(bake.bakeFactLine({ a, b }), bake.bakeRevealLine(a * b), numberWords(a * b));
        for (const mode of Object.keys(bake.BAKE_MODE_NAMES)) {
          lines.push(bake.bakePromptLine({ mode, a, b }), bake.bakePraiseLine({ mode, a, b }));
        }
      }
    }
    expect(lines.join()).not.toContain('undefined');
    expect(unspoken(lines)).toEqual([]);
  });
});

/* ---------- lines written straight into a screen ---------- */

const GAMES = ['src', 'jump-jump-bunny/src', 'oh-no-ice-cream/src', 'bake-bake-bear/src'];

function sources(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sources(full);
    return entry.name.endsWith('.js') ? [full] : [];
  });
}

/** The arguments of every `say(…)`, `speak(…)` and `sayLater(…)` call. */
function spokenArguments(code) {
  const out = [];
  for (const call of code.matchAll(/\b(?:say|speak|sayLater)\(/g)) {
    const from = call.index + call[0].length;
    let to = from;
    for (let depth = 1; depth > 0 && to < code.length; to += 1) {
      if (code[to] === '(') depth += 1;
      if (code[to] === ')') depth -= 1;
    }
    out.push(code.slice(from, to - 1));
  }
  return out;
}

describe('lines inside the screens', () => {
  const calls = GAMES.flatMap((game) => sources(path.join(root, game)))
    .flatMap((file) => spokenArguments(readFileSync(file, 'utf8')));

  it('are all recorded', () => {
    const quoted = calls.filter((args) => !args.includes('`'))
      .flatMap((args) => [...args.matchAll(/'((?:[^'\\]|\\.)*)'|"([^"]*)"/g)].map((m) => m[1] ?? m[2]))
      .filter((line) => /^[A-Z]/.test(line));
    expect(quoted).toContain('Ten scoops out!');
    expect(quoted).toContain('Now you tap it!');
    expect(quoted.length).toBeGreaterThan(15);
    expect(unspoken(quoted)).toEqual([]);
  });
  it('have no pattern that the tests above do not cover', () => {
    const patterns = calls.filter((args) => args.includes('`') && /^\s*`/.test(args));
    expect(patterns.sort()).toEqual([
      "`Hooray! Sunny Station!${invited ? ' New stars!' : ''}`",
      '`Tap ${numberWords(problem.answer)}!`',
    ]);
  });
});
