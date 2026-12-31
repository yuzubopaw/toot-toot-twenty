# MathGames Suite — Project Brief & Slice Locks (`state/BRIEF.md`)

## 1. Game Bible
- **Track & Engine Profile**: `game-web` (`Vite + vanilla JS + CSS + Vitest + Puppeteer headless Chrome`, offline WebAudio + SpeechSynthesis)
- **Taste Profile**: `Profile A — Kids / Casual / Educational` (`../.workflow/OWNER_TASTE.md`)
- **Suite Structure (One Subject per Game)**:
  1. **Toot-Toot Express** (`src/`): Addition up to `500` (`★` to 5, `★★` to 10, `★★★` to 20, `★★★★` to 100, `★★★★★` bonus to 500 with place-value animals/cars/trains).
  2. **Jump-Jump Bunny** (`jump-jump-bunny/`): Counting, ordering, before/next, and skip-counting (`★` 1–5, `★★` 1–10, `★★★` to 30, `★★★★` to 100 by 10s/5s/2s).
  3. **Oh-No Ice Cream** (`oh-no-ice-cream/`): Subtraction (`★` within 5, `★★` within 10, `★★★` within 20, `★★★★` within 100).
  4. **Suite Chooser**: `site/index.html` built into `dist/` via `scripts/build-site.mjs`.
- **Core Loop & Anti-Busywork Laws**:
  - Children aged 3–6 play completely independently without adult reading (pictures, stars, and offline spoken voice—never text-only buttons like `"Continue"`).
  - Big hero characters (big shiny train, animated jumping bunny, scoops) and BIG math visuals; every right answer triggers both visual motion and pleasant soft marimba/bell/whistle SFX (**no background music**).
  - Zero timers, zero red `X`, zero lost progress: 3-miss gentle coaching ladder (retry -> count out -> highlight answer for child to tap).
- **Backwards-Compatible Save Keys**: Must preserve `tootTootTwenty.v1`, `jumpJumpBunny.v1`, and `ohNoIceCream.v1`.
- **Frozen Safe-Area Viewport Matrix**: `1280x800`, `1024x690` (iPad Safari landscape), `820x1106` (iPad Safari portrait), `390x664` (Phone Safari portrait), `844x340` (Phone Safari landscape).

## 2. Slice Locks
- Pure client-side static bundle (`default-src 'self'`), zero external CDN/network calls, zero runtime dependencies beyond existing Vite build.
- Retired historical folders live in `../_archive/` and must never be edited.

## 3. Parked Items (Deferred P2 Polish)
- Optional toggleable background music track (explicitly OFF for now).

## 4. Asset Manifest Notes
- Any countable container sprite (e.g., 10-carrot basket, 10-seat train car, 10-scoop tray) must keep 100% of countable items uncropped at all 5 safe-area viewports (`picturedCount === logicalCount`).
- Background sky/sun artwork must keep top-left/top-right HUD star-badge zones clear (`scenery_block` keep-clear verification).
