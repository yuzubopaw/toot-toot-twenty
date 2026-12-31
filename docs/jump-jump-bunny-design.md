# Jump-Jump Bunny: the counting game

Counting only, for ages 3 to 6. Code in `jump-jump-bunny/`, shared level, voice and sound code in `shared/`.

## Levels
Children see stars. Ages appear only in the grown-ups' screen. Nothing is locked.

| Stars | Age | Numbers | Activities |
| --- | --- | --- | --- |
| 1 | about 3 | 1 to 5 | How many, Hop to, What next |
| 2 | about 4 | 1 to 10 | How many, Hop to, What next, Compare |
| 3 | about 5 | to 30 (month days to 31) | Carrot baskets, What next, Order, Compare |
| 4 | about 6 | to 100 | Carrot baskets, What next (tens, fives, twos), Order, Compare |

A visit is 6 rounds, easy ones first. After two good visits (5 of 6 answers within two tries) the next stars sparkle.

## Activities
- **How many** (`howMany`): bunnies on flower pads. Tap the number.
- **Hop to** (`countOut`): tap a pad and the bunny hops there, counting each pad. Then tap the burrow.
- **What next** (`next`): one stone in the row is empty, the last or the first. Tap its number.
- **Carrot baskets** (`tenFrames`): baskets of ten and a tray of ones. Tap the number.
- **Order** (`order`): tap the smallest number, then the middle one. The last climbs up by itself.
- **Compare** (`compare`): tap the blanket with more, or the "same" picture.

## Rules
- To 5: one row, as large as fits, with no empty pads. Level 1 may use two short rows on a narrow screen.
- 6 to 10: a 2 x 5 frame with its empty pads, at least 16 px clear of the answers.
- Above 10: baskets of ten in rows of five, and a 2 x 5 tray. A basket always shows ten carrots a child can count, so it is never drawn under 45 px wide.
- Level 1 shows carrots beside every number, for children who cannot read numbers yet.
- Hop to never hints at the answer. The dotted arc to the first pad means "you can hop here" and shows only in the first round, before the first hop. The burrow is softly lit after any hop and pulses after 3 quiet seconds, whether the count is right or not. Only once the game has counted it out does the burrow call at once.
- Hop to and Compare say the whole question in every round. The Compare picture is neutral: two empty blankets with a question mark.
- The answer can be tapped at once. Tapping bunnies or carrots to count them is optional help.
- Miss 1: "Try again", and that choice dims. Miss 2: the game counts it out. Miss 3: it counts again and the answer glows; the child still taps it.
- No timers, red crosses, lives or background music. No words for the child to read.
- Problems that went badly come back more often; ones just seen come back rarely.

## How it is built
- `game/`: problems, rounds, practice record and spoken lines, without screen code.
- `app/layout.js`: every size on the stage, worked out from the visible width and height.
- `app/play/`: one board per activity. `app/screens/PlayScreen.js` runs the round.
- `app/clock.js`: every delay on a screen. Leaving stops it, the leave dialog holds it.
- `public/images/card-*.webp`: map pictures with spare scenery all round, so a card can be any shape. `MapScreen.js` names the part that must show.
- `src/assets/bunny-hop.webp`: nine poses, 280 x 380 each, feet on one line. The code adds the height of the hop.

## Save
Key `jumpJumpBunny.v1`. `levels` comes from `shared/levels.js`; `progress` holds finished visits per activity and the practice record. A save from before levels opens at 2 stars if the child had already reached numbers to 10, otherwise at 1.
