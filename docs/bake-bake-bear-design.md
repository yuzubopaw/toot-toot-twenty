# Bake-Bake Bear: the multiplication game (`bake-bake-bear/`)

Multiplying through equal groups, 5-grouped muffin-tray arrays, skip-count stepping tiles, and missing-group plates/boxes, for ages 3 to 7. Built to `dist/bbb/`, sharing `shared/` level progression, offline human `.mp3` voice bank, WebAudio SFX, chooser navigation, and Web Test Bridge.

## 1. Exact Allowed Fact Table by Level & Mode (`B1`, `S3`)
Children see only stars (`★` to `★★★★`). All 4 levels are unlocked from the start; after two good visits (4 of 5 rounds within two tries), the next star badge sparkles. Every cupcake on screen renders at **`>= 22px`** across all 5 frozen safe-area viewports (`1280x800`, `1024x690`, `820x1106`, `390x664`, `844x340`).

- **Strict Ten-Box Grouping & Phone Open-Tray Crop Rule (`B1`)**: `box-ten.webp` (`countable_items: 10`, showing a 2×5 grid of 10 cupcakes) is used **ONLY when `b === 10`** (`a × 10`, rendering `a` boxes of 10 cupcakes). Facts like `10 × 7` are NEVER drawn as 7 ten-boxes; tens facts in `plates`, `boxes`, and `trays` always use `b = 10` (`a ∈ 2..10`). On phone viewports (`844x340` laid out `5 across × 2 rows`; `390x664` laid out `2 across × 5 rows`) or whenever `a >= 6`, render `box-ten.webp` cropped via CSS `object-fit`/`background-position` to its open tray rectangle (`native x: 52..548, y: 168..358`, hiding the tall upper lid while keeping 100% of all 10 cupcakes uncropped at `>= 22px` wide, ~`155×60px` per box), leaving `>= 100px` height on `844x340` and `>= 240px` on `390x664` for chrome and the equation pill.

| Stars | About age | Mode | Exact Allowed `(a, b)` Pairs (`a` groups/rows of `b`) | Max Items Rendered |
| --- | --- | --- | --- | --- |
| `★` (1) | 3–4 | `plates`, `trays` | `(1..5, 1)`, `(1..5, 2)`, `(2, 3)`, `(3, 2)` — products `1..10` (explicit `G0` override above 5; answer buttons show countable cupcake dot icons beside numerals; `<= 4` totals offer 2 choices, `>= 5` offer 3 choices) | `<= 10` cupcakes |
| `★★` (2) | 4–5 | `plates`, `trays`, `jumps`, `boxes` | `a ∈ {2, 3, 4, 5}`, `b ∈ {2, 3, 4, 5}` (all 16 pairs, products `4..25`) | `<= 25` cupcakes |
| `★★★` (3) | 5–6 | `plates`, `boxes` | `(a ∈ 2..6, b ∈ 2..5)` (products `4..30`) AND `(a ∈ 2..5, b = 10)` (`2..5` `box-ten`s, products `20..50`) | `<= 30` cupcakes or `<= 5` ten-boxes |
| `★★★` (3) | 5–6 | `trays` | `(a ∈ 2..6, b ∈ 2..6)` (5-split array with divider gap after row 5 & col 5, products `4..36`) AND `(a ∈ 2..5, b = 10)` (`2..5` `box-ten` rows) | `<= 36` cupcakes or `<= 5` ten-boxes |
| `★★★` (3) | 5–6 | `jumps` | `a ∈ 2..6, b ∈ {2, 3, 4, 5, 6, 7, 8, 10}` with `a * b <= 50` | `6` numeral tiles + 1 legend badge |
| `★★★★` (4) | 6–7 | `plates`, `boxes` | `(a ∈ 2..10, b = 10)` (`2..10` `box-ten`s in up to 2×5 grid, products `20..100`) AND `(a ∈ 4..6, b = 5)` (`20..30`) | `<= 10` ten-boxes or `<= 30` cupcakes |
| `★★★★` (4) | 6–7 | `trays` | `(a ∈ 2..6, b ∈ 6..9)` (structured 5-column/5-row divided baking tin, max `6×9=54` cupcakes so `6` rows stay `>= 22px` even on `844x340`!) AND `(a ∈ 2..10, b = 10)` (`2..10` `box-ten`s) | `<= 54` structured cupcakes or `<= 10` ten-boxes |
| `★★★★` (4) | 6–7 | `jumps` | Full `a ∈ 2..10, b ∈ 2..10` tables including `7×8, 8×9, 9×9, 10×10` up to `100` | `<= 10` numeral tiles + 1 legend badge |

## 2. Screen-Truth `picturedCount` Rules (`B2`)
1. **`plates` (`a × b = ?`, `answer = a * b`)**: Renders `a` plates (each containing `b` `cupcake-*.webp` elements tagged `data-countable="1"`) OR, when `b === 10`, `a` `box-ten.webp` elements tagged `data-countable="10"`. `picturedCount` is computed directly from visible DOM nodes (`ones + 10 * tens`), equaling `logicalCount = a * b`.
2. **`trays` (`a × b = ?`, `answer = a * b`)**: Renders an `a × b` baking-tin grid with a clear visual 5-group divider gap after column 5 and row 5 (or `a` `box-ten` strips when `b === 10`). `picturedCount` is computed from rendered DOM nodes, equaling `logicalCount = a * b`.
3. **`jumps` (`a × b = ?`, `answer = a * b`)**: Renders `a` stepping-stone numeral tiles (`b, 2b, ..., ?`) plus one numeral step-size badge (`+b`, no mini-cupcakes), and reports `picturedCount: null, logicalCount: a * b`.
4. **`boxes` (`? × b = total`, `answer = a`)**: Renders `a` distinct plates/ten-boxes each holding `b` cupcakes (`total = a * b`) with warm dashed group rings so the child counts how many groups of `b` make `total`. `picturedCount` is computed from rendered DOM nodes (`a * b`) and `logicalCount` is `a * b` (`problem.total`), while `answer` is `a` and revealed `equationText` is `${a} × ${b} = ${a * b}`.

## 3. 3-Step Gentle Coaching Ladder (`S1`, `S2`)
- **Immediate Tap & Interruptible Coaching (`S2`)**: Answer buttons stay tappable in `answering`, `miss1`, `count`, and `reveal` phases. If the child taps an answer while `Miss 2` (`count`) is speaking multiples, the count animation and audio cancel immediately and process the tap.
- **Miss 1 (`phase: 'miss1'`, `S1`)**: Speaks `"Try again!"` + soft `nudge` marimba SFX. When 3 choices exist, the tapped wrong choice dims/disables until Miss 2; when **only 2 choices exist (`S1`)**, the wrong choice wiggles and dims slightly (`is-tried`) while staying `disabled = false` so Miss 2 and Miss 3 remain reachable.
- **Miss 2 (`phase: 'count'`)**: Highlights group `1..a` in sequence (`~480ms` per group, capped/paced cleanly for `a <= 10`), shows a floating count bubble (`b, 2b, ..., a*b`), and speaks each multiple via the offline human voice bank. Re-enables any dimmed button from Miss 1.
- **Miss 3 (`phase: 'reveal'`)**: Pulses/glows the correct answer button (`is-hinted`); child taps it to succeed.

## 4. Responsive Layout & Top Chrome (`390x664` & `844x340` Safe)
- **Map Screen**: Top row holds `Mute` on left and `All Games` + `Home` + `Settings` on right; on narrow portrait (`<= 540px`, e.g. `390x664`), the 4 star badges sit on their own clean centered second row so top buttons never crowd or overlap.
- **Play Screen**: Top row holds `Mute` (left), 5-cupcake round progress pips (center), and `All Games` + `Home` (right). Equation pill (`3 × 2 = ?`) sits on its own dedicated band below chrome (or beside Bear in ultra-short `844x340` landscape) so `layout_gate.mjs` sees `0` overlaps and `0` viewport spills at both settled and mid-transition frames.
- **Test Parameters**: Supports `?seed=<int>&level=<1..4>&mode=<plates|trays|jumps|boxes>&fact=<axb>&state=<title|map|answering|miss1|count|reveal|dialog|end>&save=fresh&motion=0|1&mute=0|1`. `?save=fresh` uses an ephemeral in-memory store without touching `localStorage["bakeBakeBear.v1"]`.
