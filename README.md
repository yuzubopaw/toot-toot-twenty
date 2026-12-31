# Toot-Toot, Jump-Jump & Oh-No!

One page, three maths games for children aged 3 to 6. A child taps a picture to choose.

| Game | Teaches | Levels |
| --- | --- | --- |
| **Toot-Toot Express** | Adding | to 5, 10, 20, 100 and 500 |
| **Jump-Jump Bunny** | Counting | 1 to 5, 1 to 10, to 30, to 100 |
| **Oh-No Ice Cream** | Taking away | within 5, 10, 20 and 100 |

Children see the levels as stars: one star is about age 3, four stars about age 6. Adding to 500 is a five-star bonus. No level is locked. After two good visits the next level sparkles.

In every game: a miss gets a gentle retry, then the game counts it out, then it shows the answer for the child to tap. There is no timer, no red X, no advert, no account and no tracking. Progress stays on the device.

## Play on the web

**https://yuzubopaw.github.io/yuzubomath/**

Toot-Toot is at `ttt/`, Jump-Jump at `jjb/`, Oh-No at `oic/`. Each keeps its own save.

## For grown-ups

- The speaker button turns all sound off.
- Settings has spoken numbers, calmer movement and reset. The grown-up part opens by pressing and holding.
- Numbers are spoken with the device's own voice. If it has none, a chime plays and the number is shown.

## Play on this computer

Needs Node 20 or later.

```bash
npm install
npm test
npm run build
npm run preview
```

Or run `sh play.sh`, which does all of this. Open the address it prints (usually `http://localhost:4173`). For an iPad on the same home Wi-Fi, open the Network address in Safari.

To work on one game: `npm run dev` (Toot-Toot), `npm run dev:jjb` (Jump-Jump), `npm run dev:oic` (Oh-No).

## Publish to the web

Publishing is automated in two ways:

1. **One command from this Mac:**
   ```bash
   sh publish.sh "Short summary of changes"
   ```
   (or `sh publish.sh` / `npm run deploy` when changes are already committed on `main`).
   It runs all unit tests, ESLint, the full production build, and the Chrome `/yuzubomath/` smoke test, pushes `main` to `yuzubopaw/toot-toot-twenty`, updates `yuzubomath/` on `yuzubopaw/yuzubopaw.github.io`, and verifies that `https://yuzubopaw.github.io/yuzubomath/` serves the new bundle.
2. **Automatic GitHub Actions deploy:**
   Every push or merged pull request to `main` on `yuzubopaw/toot-toot-twenty` runs `.github/workflows/pages.yml`, which tests, builds and syncs `dist/` into `yuzubopaw/yuzubopaw.github.io/yuzubomath` using `PAGES_DEPLOY_KEY`.

## Where things are

- `src/`, `public/`, `tests/`: Toot-Toot Express
- `jump-jump-bunny/`, `oh-no-ice-cream/`: the other two games
- `shared/`: voice, sound effects and levels, used by all three
- `site/`: the first page
- `docs/`: how each game teaches and behaves
- `scripts/smoke-*.mjs`: play the built games in Chrome and report problems
- `scripts/publish.mjs`, `publish.sh`: one-step test, build, push and live publish
