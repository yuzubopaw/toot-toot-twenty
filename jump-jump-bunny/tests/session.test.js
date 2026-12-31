import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createClock } from '../src/app/clock.js';
import { createBurrowCue, showsArc } from '../src/app/play/hopCues.js';
import { factWeigher, recordFact, strength } from '../src/game/facts.js';
import { speakDurationMs, resolveVoiceClips } from '../../shared/voiceManifest.js';
import { numberWords } from '../../shared/numberWords.js';
import { ACTIVITY_NAMES, LEVEL_LINES, countedNumbers, promptLine, retryLine, showLine, winLine } from '../src/game/lines.js';
import { ACTIVITIES_BY_LEVEL, generateVisit } from '../src/game/problems.js';
import { createMulberry32 as mulberry32 } from '../../shared/testBridge.js';
import { answer, enterBurrow, freshRound, hopTo, triesOf, wanted } from '../src/game/session.js';

const howMany = { activity: 'howMany', level: 1, answer: 3, n: 3, choices: [2, 3, 4] };
const hop = { activity: 'countOut', level: 1, answer: 3, n: 3, pads: 5 };
const order = { activity: 'order', level: 3, sequence: [14, 19, 28], choices: [28, 14, 19] };

describe('choosing an answer', () => {
  it('is right at once', () => {
    const { round, result } = answer(freshRound(howMany, 0), 3);
    expect(result).toBe('correct');
    expect(round.solved).toBe(true);
    expect(triesOf(round)).toBe(1);
    expect(answer(round, 3).result).toBe('ignored');
  });

  it('dims one choice, then counts with all of them back, then locks all but the answer', () => {
    let { round, result } = answer(freshRound(howMany, 0), 2);
    expect([result, round.dimmed, round.revealed]).toEqual(['wrong', [2], false]);
    expect(answer(round, 2)).toEqual({ round, result: 'ignored' });
    ({ round } = answer(round, 4));
    expect([round.misses, round.dimmed, round.revealed]).toEqual([2, [], false]);
    ({ round } = answer(round, 2));
    expect([round.misses, round.revealed, wanted(round)]).toEqual([3, true, 3]);
    expect(answer(round, 4).result).toBe('ignored');
    ({ round, result } = answer(round, 3));
    expect(result).toBe('correct');
    expect(triesOf(round)).toBe(4);
  });
});

describe('hop to the number', () => {
  it('hops forward pad by pad and back in one go', () => {
    const three = hopTo(freshRound(hop, 0), 3);
    expect(three.path).toEqual([1, 2, 3]);
    expect(hopTo(three.round, 5).path).toEqual([4, 5]);
    expect(hopTo(three.round, 1).path).toEqual([1]);
    expect(hopTo(three.round, 3).path).toEqual([]);
  });

  it('the burrow finishes the round, and before a hop it is not a miss', () => {
    const start = freshRound(hop, 0);
    expect(enterBurrow(start)).toEqual({ round: start, result: 'ignored' });
    expect(enterBurrow(hopTo(start, 3).round).result).toBe('correct');
  });

  it('leaves the bunny in place after miss 1 and puts it right after miss 2', () => {
    let { round } = enterBurrow(hopTo(freshRound(hop, 0), 5).round);
    expect([round.misses, round.hopped]).toEqual([1, 5]);
    ({ round } = enterBurrow(round));
    expect([round.misses, round.hopped, round.revealed]).toEqual([2, 3, false]);
    ({ round } = enterBurrow(hopTo(round, 2).round));
    expect([round.misses, round.hopped, round.revealed]).toEqual([3, 3, true]);
    expect(hopTo(round, 5).path).toEqual([]);
    expect(enterBurrow(round).result).toBe('correct');
  });
});

describe('smallest to biggest', () => {
  it('needs two taps; the last number goes by itself', () => {
    let { round, result } = answer(freshRound(order, 0), 14);
    expect([result, round.placed]).toEqual(['step', [14]]);
    ({ round, result } = answer(round, 19));
    expect([result, round.placed]).toEqual(['correct', [14, 19, 28]]);
  });

  it('counts misses over the whole round and brings dimmed numbers back', () => {
    let { round } = answer(freshRound(order, 0), 28);
    expect(round.dimmed).toEqual([28]);
    ({ round } = answer(round, 14));
    expect([round.dimmed, wanted(round)]).toEqual([[], 19]);
    ({ round } = answer(round, 28));
    expect(round.misses).toBe(2);
    expect(triesOf(answer(round, 19).round)).toBe(3);
  });
});

describe('practice record', () => {
  it('brings weak problems back sooner than strong or just-seen ones', () => {
    let facts = {};
    for (let i = 0; i < 4; i += 1) facts = recordFact(facts, 'strong', 1);
    facts = recordFact(facts, 'weak', 4);
    expect(strength(facts.strong)).toBeGreaterThan(strength(facts.weak));
    for (let i = 0; i < 12; i += 1) facts = recordFact(facts, `later${i}`, 1);
    const weigh = factWeigher(facts);
    expect(weigh('weak')).toBeGreaterThan(weigh('strong'));
    expect(weigh('strong')).toBeGreaterThan(weigh('later5'));
    expect(weigh('never seen')).toBe(3);
  });

  it('does not grow without limit', () => {
    let facts = {};
    for (let i = 0; i < 400; i += 1) facts = recordFact(facts, `k${i}`, 1);
    expect(Object.keys(facts)).toHaveLength(300);
    expect(facts.k399.seen).toBe(1);
  });
});

describe('hop to cues', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('shows the dotted arc only in the first round, until the first hop', () => {
    const start = freshRound(hop, 0);
    expect(showsArc(start)).toBe(true);
    expect(showsArc(hopTo(start, 1).round)).toBe(false);
    expect(showsArc(enterBurrow(hopTo(start, 5).round).round)).toBe(false);
    for (let index = 1; index < 6; index += 1) expect(showsArc(freshRound(hop, index))).toBe(false);
  });

  it('lights the burrow after a hop and calls only after three quiet seconds', () => {
    const looks = [];
    const cue = createBurrowCue(createClock(), (look) => looks.push(look));
    cue.lit();
    vi.advanceTimersByTime(2900);
    expect(looks).toEqual(['lit']);
    // Another hop starts the wait again.
    cue.lit();
    vi.advanceTimersByTime(2900);
    expect(looks).toEqual(['lit', 'lit']);
    vi.advanceTimersByTime(100);
    expect(looks).toEqual(['lit', 'lit', 'calling']);
    cue.lit();
    cue.dark();
    vi.advanceTimersByTime(9000);
    expect(looks.slice(3)).toEqual(['lit', 'dark']);
  });
});

describe('spoken lines', () => {
  it('asks the whole question in every round', () => {
    for (let index = 0; index < 6; index += 1) {
      expect(promptLine(hop, index)).toBe('Hop to three, then tap the burrow!');
      expect(promptLine({ activity: 'compare', a: 9, b: 7, answer: 'left' }, index)).toBe('Which has more? Or the same?');
    }
  });

  it('has a recording for every line and every counted number', () => {
    const lines = new Set([
      ...Object.values(ACTIVITY_NAMES), ...Object.values(LEVEL_LINES),
      'Try again!', 'Now you tap it!', 'Hooray! New stars for you!', 'Hooray! Great counting!',
    ]);
    for (const [level, activities] of Object.entries(ACTIVITIES_BY_LEVEL)) {
      for (const activity of activities) {
        for (let seed = 1; seed <= 30; seed += 1) {
          for (const p of generateVisit(activity, Number(level), mulberry32(seed))) {
            const target = wanted(freshRound(p, 0));
            for (const line of [promptLine(p), promptLine(p, 3), winLine(p), retryLine(p, 1), retryLine(p, 99), showLine(p, target)]) lines.add(line);
            for (const n of countedNumbers(p)) lines.add(numberWords(n));
          }
        }
      }
    }
    for (const line of lines) {
      expect(resolveVoiceClips(line), line).not.toBeNull();
      expect(speakDurationMs(line)).toBeGreaterThan(300);
    }
  });

  it('counts each picture to its end', () => {
    expect(countedNumbers({ activity: 'howMany', answer: 3 })).toEqual([1, 2, 3]);
    expect(countedNumbers({ activity: 'tenFrames', n: 23, answer: 23 })).toEqual([10, 20, 21, 22, 23]);
    expect(countedNumbers({ activity: 'compare', a: 4, b: 2 })).toEqual([1, 2, 3, 4]);
    expect(countedNumbers({ activity: 'compare', a: 30, b: 21 })).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 20, 30]);
  });

  it('has a sensible line for every problem', () => {
    for (const [level, activities] of Object.entries(ACTIVITIES_BY_LEVEL)) {
      for (const activity of activities) {
        for (const p of generateVisit(activity, Number(level), mulberry32(5))) {
          const target = wanted(freshRound(p, 0));
          for (const line of [promptLine(p), promptLine(p, 3), winLine(p), retryLine(p, 1), showLine(p, target)]) {
            expect(line).toMatch(/^[A-Z][^{}]*[.!?]$/);
            expect(line).not.toMatch(/undefined|NaN|\d/);
          }
        }
      }
    }
    expect(winLine(hop)).toBe('Three hops!');
    expect(retryLine(hop, 2)).toBe('Keep hopping!');
    expect(retryLine(hop, 5)).toBe('Hop back!');
    expect(winLine({ activity: 'compare', a: 12, b: 21, answer: 'right' })).toBe('Twenty-one is more!');
  });
});
