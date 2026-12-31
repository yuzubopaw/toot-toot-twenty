import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => readFileSync(path.join(root, file), 'utf8');
const html = read('site/index.html');
const build = read('scripts/build-site.mjs');

/** Where each game's public files come from before the build. */
const PUBLIC = { ttt: 'public', jjb: 'jump-jump-bunny/public', oic: 'oh-no-ice-cream/public', bbb: 'bake-bake-bear/public' };

describe('the chooser', () => {
  it('has one card for each of the four games, and the build makes them all', () => {
    const cards = [...html.matchAll(/data-hit-id="card-(\w+)" href="\.\/(\w+)\/"/g)].map((m) => [m[1], m[2]]);
    expect(cards).toEqual(Object.keys(PUBLIC).map((game) => [game, game]));
    for (const game of Object.keys(PUBLIC)) expect(build).toMatch(new RegExp(`dist/${game}'|dist, '${game}'`));
  });

  it('shows only pictures that exist', () => {
    const pictures = [...html.matchAll(/src="\.\/(\w+)\/([^"]+\.webp)"/g)];
    expect(pictures.length).toBeGreaterThan(8);
    for (const [, game, file] of pictures) expect(existsSync(path.join(root, PUBLIC[game], file)), `${game}/${file}`).toBe(true);
  });

  it('is copied whole, with the shared voice beside the games', () => {
    const own = [...html.matchAll(/(?:src|href)="\.\/([\w-]+\.\w+)"/g)].map((m) => m[1]);
    expect(own).toEqual(expect.arrayContaining(['gate.css', 'gate.js', 'favicon.svg']));
    for (const file of own) expect(build).toContain(`path.join(dist, '${file}')`);
    expect(build).toContain("path.join(dist, 'voice')");
  });
});
