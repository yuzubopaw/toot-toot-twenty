# Toot-Toot Express: how the game works

Toot-Toot Express is the **adding** game of the three. It was called Toot-Toot Twenty until it grew past twenty; only the save key and this file still carry the old name.

## Play
- Title: tap the big train. Map: stars choose how hard, cards choose the kind of sum. Nothing is locked.
- A visit is five sums, easiest first. Each right answer moves the train one of five stops; at the station the child wins stars and a prize for the engine shed.
- Miss 1: try again. Miss 2: the game counts it out. Miss 3: the answer glows, and the child still taps it. Until then there are always two answers to choose between: with three choices, the first wrong one opens again at the second miss.
- A wrong choice is always believable. A missing part is never as big as its total (only `? = 3` needs the 3 as third choice).
- A second tap on the same button waits 400 ms; another answer counts after 150 ms. A new screen ignores taps for 150 ms.
- No timer, no red cross, no lost progress, no reading needed. Ages and the reset are in Settings behind a three-second hold.

## Levels (`src/game/facts.js` holds every rule)
| Stars | About age | Sums to | Order inside a visit |
| --- | --- | --- | --- |
| 1 | 3 | 5 | 2 and 3, then one more, then 2 + 3. Answers show dots. |
| 2 | 4 | 10 | small or doubles, five and some, then across five or making ten |
| 3 | 5 | 20 | ten and some, no new ten, then a new ten |
| 4 | 6 | 100 | whole tens, no new ten, then a new ten |
| 5 | 6+ | 500 | whole hundreds and fifties, no regrouping, one, then a new hundred |

Stations: join (a + b), make ten / twenty / hundred, missing part (a + ? = t), Sunny Express (mixed).
After two good visits (four of five sums within two tries) the next stars sparkle.

## The picture
- Ones are animals, a ten is a coach with ten windows, a hundred is a double-decker with ten bays. Columns are always hundreds, tens, ones. A bigger column appears only with its first car.
- The first number is coral, the second blue, in the sum and on the cars. A newly made ten or hundred is gold.
- `scenes.js` turns a sum into still pictures: apart, joined, bundle, carried. `stageLayout.js` finds the largest arrangement that fits the box. `ui/Stage.js` slides the pieces from one picture to the next.
- While counting, the running number stands in its own bubble beside the picture. The sum keeps its `?`.
- Ten-cars and hundreds grow when there is room, and animals give up a little size on phones, so the ten windows can be counted.
- Empty seats are drawn inside their wagon, so they move with it.
- Making a ten takes about 1.8 seconds. The answers can be tapped meanwhile, and a tap on the picture or the sum shows it again.

## Rules for changes
- Sizes come from the visible height (`styles/tokens.css`), because browser bars take space. The maths picture gives way first.
- Every timer belongs to a screen (`app/timers.js`) and stops when the child leaves it. The leave dialog pauses them.
- The save key is `tootTootTwenty.v1`. Old saves keep their settings and prizes; the start level comes from the old progress.
- Pictures are in `public/images/v2/`. The `-a`, `-b` and `-new` cars are the same drawing in coral, blue and gold.

## Checking
`npx vitest run` tests the sums, saves, hints and layout. `node scripts/smoke-play.mjs <url or built folder> <screenshot folder>` plays every level in Chrome and measures nine screen sizes; add `layout`, `visits` or `flows` to run one part, or one piece of it such as `layout=844x340`. It opens at most three pages at once.
