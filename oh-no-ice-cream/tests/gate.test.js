import { describe, expect, it } from 'vitest';
import { chooserHref } from '../src/app/gate.js';

describe('gate', () => {
  it('links back to the chooser inside the suite and from a dev server', () => {
    expect(chooserHref('/yuzubomath/oic/', '')).toBe('../');
    expect(chooserHref('/', '?from=chooser')).toBe('/');
    expect(chooserHref('/', '')).toBeNull();
  });
});
