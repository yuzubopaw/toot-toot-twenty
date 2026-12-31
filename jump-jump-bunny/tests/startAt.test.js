import { describe, expect, it } from 'vitest';
import { readParams, startAt } from '../src/app/startAt.js';
import { ACTIVITIES_BY_LEVEL } from '../src/game/problems.js';

const from = (search, saved) => startAt(readParams(search), saved);

describe('starting from the address', () => {
  it('opens the title without any checkpoint, at the level the child had', () => {
    expect(from('', 3)).toEqual({ screen: 'title', level: 3 });
    expect(from('?seed=77&mute=1')).toEqual({ screen: 'title', level: 1 });
  });

  it('opens each screen', () => {
    expect(from('?state=map&level=4')).toEqual({ screen: 'map', level: 4 });
    expect(from('?state=settings')).toEqual({ screen: 'settings', level: 1 });
    expect(from('?state=end&level=3')).toEqual({ screen: 'parade', level: 3, activity: 'tenFrames' });
    expect(from('?state=nonsense')).toEqual({ screen: 'title', level: 1 });
  });

  it('opens every activity of every level at every checkpoint', () => {
    for (const [level, activities] of Object.entries(ACTIVITIES_BY_LEVEL)) {
      for (const activity of activities) {
        for (const checkpoint of ['answering', 'miss1', 'count', 'reveal', 'dialog']) {
          expect(from(`?state=${checkpoint}&level=${level}&mode=${activity}`))
            .toEqual({ screen: 'play', level: Number(level), activity, checkpoint });
        }
      }
    }
  });

  it('unpacks a whole checkpoint from `state`, as the layout gate sends it', () => {
    const packed = globalThis.encodeURIComponent('answering&level=4&mode=order');
    expect(from(`?seed=77&mute=1&state=${packed}`)).toEqual({ screen: 'play', level: 4, activity: 'order', checkpoint: 'answering' });
    expect(readParams(`?seed=77&mute=1&state=${packed}`)).toMatchObject({ seed: 77, mute: true });
  });

  it('never starts an activity the level does not have', () => {
    expect(from('?state=answering&level=1&mode=order')).toMatchObject({ level: 1, activity: 'howMany' });
    expect(from('?mode=order')).toMatchObject({ screen: 'play', level: 3, activity: 'order', checkpoint: 'answering' });
    expect(from('?mode=compare', 4)).toMatchObject({ level: 4, activity: 'compare' });
    expect(from('?state=answering&level=9', 2)).toMatchObject({ level: 2, activity: 'howMany' });
  });
});
