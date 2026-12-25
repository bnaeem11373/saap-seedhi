# Saap Seedhi

Snakes and ladders — the game from the back of a Ludo board.

Two to four players on one screen, or online with a room code. Mark a seat **Bot** and it rolls for itself. Climb the ladders, avoid the snakes, and land on 100.

## Rules

- Pieces start off the board. Count forward from square 1.
- You only take a ladder or a snake when you **land** on it. Passing over does nothing.
- A roll of 1 from the start hits the ladder on 1 and climbs to 38.
- **Exact roll to finish** (on by default): if your roll would pass 100, you stay put. Turn it off and any roll that reaches 100 wins.
- This is the classic commercial board: ladders at 1, 4, 9, 21, 28, 36, 51, 71, and 80; snakes at 16, 47, 49, 56, 62, 64, 87, 93, 95, and 98.

## In this repo

| Path | What it is |
| --- | --- |
| `src/game/rules.ts` | Board geometry, snakes, ladders |
| `src/game/machine.ts` | Turn state machine |
| `src/game/audio.ts` | Dice, climb, slide, and win sounds |
| `src/components/saap/` | Board, die, and the match screen |

Wins, sound, and the exact-finish setting stay in the browser (`localStorage` key `saap-seedhi-v1`).
