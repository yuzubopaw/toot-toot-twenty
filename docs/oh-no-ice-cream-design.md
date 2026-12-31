# Oh-No Ice Cream: how it works

The subtraction game, for ages 3 to 6. Customers come to a seaside cart, scoops fall ("Oh no!"),
and the child says how many are left, how many fell, or how many more.

- Folder `oh-no-ice-cream/`, served from `oic/`. `npm run dev:oic` opens it on port 5175.
- Vite, plain JS and CSS, Vitest. Sound, voice and levels come from `shared/`.
- No timers for the child, no lives, no "wrong". No network calls after load.

## Levels

Children see 1 to 4 stars. Ages are shown only in the grown-ups' settings (hold the sun for 3 seconds).
All levels are open. After two good visits the next one sparkles (`shared/levels.js`).

| Level | Sums | Hidden steps a, b, c | Cards |
| --- | --- | --- | --- |
| 1 | within 5 | take 1; take 1 or 2; all | Plop!, Oops! |
| 2 | within 10 | to 6, take 1 or 2; 6 to 10, take 1 to 5; all | Plop!, Drip Drop, Oops!, Twin Cones |
| 3 | within 20 | teens without crossing ten; from 20; through ten | Plop!, Ten Trick, Oops!, Twin Cones |
| 4 | within 100 | whole tens; no tub to open; open a tub | Plop!, Drip Drop, Oops!, Twin Cones |

At level 3, Plop! never crosses ten and Ten Trick always does. Twin Cones has its own three steps there.
At level 4, Twin Cones stays small enough to count: both orders have 1 to 5 tubs, at most 2 tubs apart.

A visit is five sums (`src/game/facts.js`): never the same sum twice, never the same answer twice in a row,
at most one answer of zero. When a small step runs out of sums it borrows from the nearest step.

Choices are in counting order. The wrong ones are the numbers next to the answer: a run of three that may
start, hold or end with the right one, so its place gives nothing away. Whole tens run in tens; other
level 4 sums use one or ten more or less. On every second sum one trap (a number from the sum, or the
result of a common slip) may take the place of one of them. Level 1 never offers more scoops than the child
began with, so a sum that starts at 2 has only two buttons.

The hidden step goes up when 4 of the last 5 answers at that level took at most two tries, and back
when 2 of the last 4 had to be shown.

## Activities

| Card | Question | Taps before answering |
| --- | --- | --- |
| Plop! | Take away: how many are left? | 1, or 2 when a tub must be opened first |
| Oops! | Missing part: how many fell? | none |
| Drip Drop | Count back on number tiles. The landing tile shows `?` | 1 |
| Ten Trick | Take away down to ten, pause, then the rest | 1 |
| Twin Cones | Difference: matched rows, the extra ones ringed. With tubs, each row has its owner's colour | none |

- The tray or the button may be tapped to take away. Scoops may be tapped to count them.
- Fallen scoops land on a mat and leave dashed rings, so both parts can be counted.
- Level 4 counts in tubs of ten and loose scoops. Opening a tub shows one ten turning into ten ones.
- The sum is on screen for the whole round. At level 1 it follows once the scoops have fallen.
- Slips: 1 try again; 2 the game counts it out; 3 the answer glows and the child taps it.
- Tapping the customer repeats the question.

## Code

| Path | Job |
| --- | --- |
| `src/game/` | Pure rules: sums and choices, round phases, hidden steps and stars, what a sum looks like, voice lines |
| `src/app/layout.js`, `src/app/play/blocks.js` | Every screen as pixel boxes from the visible size. The board tries each arrangement and keeps the biggest scoops |
| `src/app/play/` | Board, sum and sign |
| `src/app/screens/` | Title, boardwalk, play, parade, settings |
| `src/app/App.js` | Changes screen. Each change stops all timers and speech |

`localStorage["ohNoIceCream.v1"]` holds `settings`, `levels` (shared), `progress.substage`,
`progress.recentTries`, `progress.modeStars` and `meta`. A save from the first version has no `levels`:
it starts at level 2 if a card had reached band B, at level 3 for C, D or a Ten Trick visit, otherwise at 1.
Its stars move to that level, and its old fields are kept.

## Checks

- `npx vitest run --config oh-no-ice-cream/vitest.config.js` checks the rules over hundreds of seeds, and that
  no two boxes overlap at 17 screen sizes.
- `node scripts/smoke-oic.mjs [built folder] [screenshot folder] [part]` plays every card at every level in
  Chrome with right and wrong answers, and measures the real page. Run at most three parts at once.
