# MathGames Suite — Project Brief & Slice Locks (`state/BRIEF.md`)

## 1. Game Bible
- **Track & Engine Profile**: `game-web` (`Vite + vanilla JS + CSS + Vitest + Puppeteer headless Chrome`, offline WebAudio + offline pre-rendered human neural-TTS `.mp3` voice bank + strict `localService` natural-prosody `SpeechSynthesis` fallback)
- **Taste Profile**: `Profile A — Kids / Casual / Educational` (`../.workflow/OWNER_TASTE.md`)
- **Approved `G0` Visual Swatch (Multiplication)**: **Swatch A — *Bake-Bake Bear*** (warm golden-apricot & berry bakery, plump brown chef-hat bear in berry-red apron with head snugly connected to body/apron, equal cream plates of cupcakes, 5-grouped muffin-tray arrays, & 10-cupcake window boxes).
- **Suite Structure (Four Standalone Subjects Under One Picture Chooser)**:
  1. **Toot-Toot Express** (`src/`, built to `dist/ttt/`): **Adding (`+`)** up to `500` (`★` to 5, `★★` to 10, `★★★` to 20, `★★★★` to 100, `★★★★★` bonus to 500). Save key: `tootTootTwenty.v1`.
  2. **Jump-Jump Bunny** (`jump-jump-bunny/`, built to `dist/jjb/`): **Counting (`123`)** (`★` 1–5, `★★` 1–10, `★★★` to 30, `★★★★` to 100 by 10s/5s/2s). Save key: `jumpJumpBunny.v1`. All bunny characters (`bunny-sit`, `bunny-cheer`, `friend-cocoa`, `friend-peach`, `friend-lavender`, and `card-*.webp`) MUST have solid, anatomically connected heads/scarves/collars with zero floating-head neck gaps.
  3. **Oh-No Ice Cream** (`oh-no-ice-cream/`, built to `dist/oic/`): **Taking away (`−`)** (`★` within 5, `★★` within 10, `★★★` within 20, `★★★★` within 100). Save key: `ohNoIceCream.v1`.
  4. **Bake-Bake Bear** (`bake-bake-bear/`, built to `dist/bbb/`): **Multiplying (`×`)** (`★` small groups & doubles `1–5 × 1–2` and `2×3, 3×2` with products `<= 10` — deliberate `G0`-approved multiplication override above 5, paired with countable cupcake dot icons on every answer button; `★★` `2..5 × 2..5` up to `25`; `★★★` up to `50`; `★★★★` up to `100` with structured 5-grouped arrays and `a × 10` ten-cupcake boxes, minimum rendered cupcake `>= 22px` across all 5 viewports). Save key: `bakeBakeBear.v1`.
  5. **Suite Chooser**: `site/index.html` + `site/gate.css` + external `site/gate.js` (Test Bridge, CSP-compliant) built into `dist/` via `scripts/build-site.mjs`:
     - Header pill `"Yuzubo's Math World"` sized so `390px` portrait never clips.
     - Operator badge (`+`, `123`, `−`, `×`) placed as a corner badge inside `.gate-art` so `.gate-name` shows only `"Toot-Toot"`, `"Jump-Jump"`, `"Oh-No!"`, `"Bake-Bake"` without horizontal clipping on `1024x690`, `844x340`, or `390x664`.
     - **4-across** row on landscape (`1280x800`, `1024x690`, `844x340`) and **2×2 grid** on portrait (`820x1106`, `390x664`), with `[data-hit-role="card"]` and `[data-hit-id]` on all 4 `<a>` cards.

- **30-Second Core Loop & Anti-Busywork Laws**:
  - Solo pre-readers / early readers (ages 3–7) play completely independently without adult reading (pictures, stars `★`–`★★★★★`, icons, and warm offline human voice — never text-only buttons like `"Continue"`).
  - In **Bake-Bake Bear**, answer buttons are ALWAYS immediately tappable (including during `Miss 2` spoken count-out — tapping an answer stops the active count immediately, `S2`). Tapping a plate/row is optional helper skip-counting.
  - **Screen-Truth Counting (`B1`, `B2`)**:
    - `box-ten.webp` (`countable_items: 10`) is used **only** when group size `b === 10` (`a × 10`, drawing `a` boxes of 10 cupcakes — never for `10 × 7`!). On phone viewports (`390x664` as `2 × 5`, `844x340` as `5 × 2`) or when `a >= 6`, `box-ten.webp` is CSS-cropped to its open cupcake tray (`native x: 52..548, y: 168..358`, hiding the tall upper lid while keeping all 10 cupcakes 100% uncropped at `>= 22px` each, ~`155×60px` per box) so the equation pill and chrome have generous clearance.
    - In `plates`, `trays`, and `boxes`, `window.__GAME_STATE__.picturedCount` MUST be computed live from the rendered DOM elements (`count('[data-countable="1"]') + 10 * count('[data-countable="10"]')`) so `picturedCount === logicalCount` proves actual rendered visual truth.
    - In `jumps` (`Skip Tiles`), tiles display numerals (`b, 2b, ..., ?`) alongside a single numeral step-size badge (`+b`), and `picturedCount` is strictly `null` (`logicalCount = a * b`).
  - **3-Step Gentle Coaching Ladder (`S1`, `S2`)**:
    - Miss 1 (`phase: 'miss1'`): gentle `"Try again!"` + soft `nudge` SFX; on 3-choice rounds the tapped wrong button dims/locks until Miss 2, whereas on **2-choice rounds (`S1`)** it wiggles and dims visually (`is-tried`) while remaining tappable so Miss 2 and Miss 3 remain reachable.
    - Miss 2 (`phase: 'count'`): highlights each group/row/tile in rhythm, shows a running count bubble, and speaks the multiples out loud while keeping answer buttons tappable (`S2`).
    - Miss 3 (`phase: 'reveal'`): models the count and warmly pulses the right answer button (`is-hinted`) for the child to tap.

- **Human Voice & Audio Architecture (`B3`, `B4`)**:
  - **100% Complete Offline Human Voice Bank (`public/voice/` -> `dist/voice/`, served at `/voice/<id>.mp3`)**:
    - Pre-rendered warm human neural-TTS `.mp3` clips (mono 24 kHz, loudness-normalized `peak <= -1.0 dBFS`, tablet-audible `RMS >= -28 dBFS`, fetched into `AudioContext.decodeAudioData` — never Vite inline `data:` URLs) covering:
      1. Integers `0`..`100`, exact hundreds `100, 200, 300, 400, 500`, and hundred-and prefixes `"one hundred and"`..`"four hundred and"` so **every integer `0..500`** (including all Toot-Toot `★★★★★` sums) plays as 1–2 gapless human-voice buffers;
      2. Every static prompt, cheer, star line, level line, and dynamic phrase clause across **all 4 games** (`Toot-Toot`, `Jump-Jump`, `Oh-No`, `Bake-Bake`), verified by a unit test against `shared/voiceManifest.js` so no sentence ever mixes clip audio with `speechSynthesis`.
  - **Strict `localService` `SpeechSynthesis` Fallback (`shared/voice.js`, `B3`)**:
    - Preserves `v.localService === true` as a hard requirement (zero remote network speech calls; passes existing `shared/tests/shared.test.js`), ranking local `Premium` > `Enhanced` > `Natural` > `Siri` > standard local English voices at natural `pitch: 1.0, rate: 0.95` (removing the `1.12x` robotic pitch shift), used only if WebAudio `.mp3` buffers are unavailable (e.g. headless unit mocks).
  - **Audio Hygiene**: Soft marimba/bell/wooden-whistle WebAudio SFX (`shared/sfx.js`), **BGM OFF**, instant cancellation of voice + SFX timers on Mute, screen transition, Home, All-Games exit, and `pagehide`.

- **Back-to-Chooser ("All Games") Navigation Rule (`S5`)**:
  - Shared `shared/gate.js` helper `chooserHref(pathname, search)`: returns `'../'` when served under `/ttt/`, `/jjb/`, `/oic/`, or `/bbb/`, or `'/'` when `?from=chooser` is present in `search`.
  - Every game (`ttt`, `jjb`, `oic`, `bbb`) places the **"All Games"** chrome control (`aria-label="All games"`, `data-hit-role="chrome"`, `data-hit-id="all-games"`) consistently in the top-right chrome cluster across **all screens**:
    - Direct link on **Title**, **Map**, **Parade/End**, **Shed**, and **Settings** screens.
    - Intercepted button/link on **Play/Trip** screens during an active round: opens the 2-picture gentle leave-confirm dialog (`Stay` vs `Leave`), remembering whether the child tapped **Home** (goes to game's Map/Title) or **All Games** (navigates to `chooserHref`).

- **Test Parameter Isolation**:
  - Query parameters `?seed=<int>&level=<n>&mode=<id>&fact=<axb>&state=<checkpoint>&save=fresh&motion=0|1&mute=0|1` support deterministic testing across all games; `?save=fresh` uses an in-memory storage adapter and NEVER overwrites the child's real `localStorage` key.

## 2. Slice Locks (IN This Run)
1. **Shared Foundation (`shared/`)**: Offline human voice bank (`public/voice/*.mp3` + `shared/voiceManifest.js` + `shared/voice.js`), `shared/gate.js`, `shared/testBridge.js`, offline audio physics harness `scripts/render-audio.mjs`, and Vitest unit tests (`shared/tests/`).
2. **Bunny Neck Repair (`jump-jump-bunny/`)**: Repaired `560x760` connected-neck bunny sprites (`bunny-sit`, `bunny-cheer`, `friend-cocoa`, `friend-peach`, `friend-lavender`) and `960x640` activity cards (`card-how-many`, `card-hop-to`, `card-what-next`, `card-compare`), plus All-Games button on Play/Parade/Settings and Test Bridge integration.
3. **Bake-Bake Bear (`bake-bake-bear/`)**: Full 4-star multiplication game (`plates`, `trays`, `jumps`, `boxes`; Title, Map, Play, Parade, Settings; `bakeBakeBear.v1`; Vitest unit & 5-viewport layout tests; Test Bridge).
4. **Suite Chooser & Existing Game Integration**: 4-card chooser (`site/index.html`, `site/gate.css`, `site/gate.js`), All-Games button + Test Bridge across `Toot-Toot Express` and `Oh-No Ice Cream`, and updated `scripts/build-site.mjs`, `package.json`, `scripts/smoke-bundle.mjs`, and `scripts/publish.mjs` (including `.mp3` MIME support).

## 3. Parked Items (Deferred `P2` Polish)
- Optional toggleable background music loop (explicitly `OFF`).
- Division (`÷`) fifth game.
- Multi-profile child switcher.

## 4. Asset Manifest Summary (Exact Match with `state/ASSET_MANIFEST.json`)
- `jump-jump-bunny/public/images/{bunny-sit,bunny-cheer,friend-cocoa,friend-peach,friend-lavender}.webp`: `560x760`, `bottom-center`, planned max display `192x260`.
- `jump-jump-bunny/public/images/{card-how-many,card-hop-to,card-what-next,card-compare}.webp`: `1920x1280`, `center`, planned max display `1120x747`.
- `bake-bake-bear/public/images/{bear-idle,bear-cheer}.webp`: `600x720`, `bottom-center`, planned max display `240x288`.
- `bake-bake-bear/public/images/{cupcake-berry,cupcake-gold}.webp`: `256x256`, `center`, planned max display `110x110`, `countable_items: 1`.
- `bake-bake-bear/public/images/plate.webp`: `480x220`, `center`, planned max display `220x100`.
- `bake-bake-bear/public/images/box-ten.webp`: `600x380`, `center`, planned max display `260x165`, `countable_items: 10`.
- `bake-bake-bear/public/images/bg-bakery.webp`: `1600x1000`, `center`, planned max display `1280x800`, `keep_clear_zones: [[0,0,280,120],[1320,0,280,120]]`.
- `bake-bake-bear/public/images/card-{plates,trays,jumps,boxes}.webp`: `800x560`, `center`, planned max display `380x266`.
- `bake-bake-bear/public/images/badge-stars-{1,2,3,4}.webp`: `220x120` (suite-matched star badges), `center`, planned max display `130x60`; `sparkle.webp`: `96x96`, planned max display `64x64`.
