import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { COLLECTIBLES } from '../src/game/collectibles.js';
import { stationsFor } from '../src/game/stations.js';
import { ANIMALS } from '../src/game/visit.js';

const root = new URL('../', import.meta.url);
const folder = new URL('public/images/v2/', root);

function sources(dir) {
  return readdirSync(new URL(dir, root), { withFileTypes: true }).flatMap((f) =>
    f.isDirectory() ? sources(`${dir}${f.name}/`) : [readFileSync(new URL(`${dir}${f.name}`, root), 'utf8')],
  );
}

describe('pictures', () => {
  const code = sources('src/').join('\n');

  it('every picture the game names is there', () => {
    const named = [...code.matchAll(/art\('([a-z0-9-]+)'/g)].map((m) => `${m[1]}.webp`);
    const inCss = [...code.matchAll(/images\/v2\/([a-z0-9-]+\.webp)/g)].map((m) => m[1]);
    const data = [
      ...COLLECTIBLES.map((c) => `${c.art}.webp`),
      ...ANIMALS.map((a) => `animal-${a}.webp`),
      ...[1, 2, 3, 4, 5].flatMap((l) => [`badge-stars-${l}.webp`, ...stationsFor(l).map((s) => s.art)]),
    ];
    for (const file of [...named, ...inCss, ...data]) expect(existsSync(new URL(file, folder)), file).toBe(true);
  });

  it('is called Toot-Toot Express, and has no inline styles for the CSP to block', () => {
    expect(readFileSync(new URL('index.html', root), 'utf8')).toContain('<title>Toot-Toot Express</title>');
    expect(code).not.toContain('Toot-Toot Twenty');
    expect(code).not.toMatch(/<[^>]+ style="/);
  });
});
