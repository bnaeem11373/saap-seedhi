# Saap Seedhi

Snakes and ladders — the game from the back of a Ludo board.

Two to six players on one screen, or online with a room code. Mark a seat **Bot** and it rolls for itself. Climb the ladders, avoid the snakes, and land on 100.

## Rules

- Pieces start off the board. Count forward from square 1.
- You only take a ladder or a snake when you **land** on it. Passing over does nothing.
- A roll of 3 from the start hits the ladder on 3 and climbs to 38.
- **Exact roll to finish** (on by default): if your roll would pass 100, you stay put. Turn it off and any roll that reaches 100 wins.
- Ladders start at 3, 12, 23, 36, 49, 62, and 75. Snakes start at 29, 42, 55, 68, 81, 90, and 98.

## In this repo

| Path | What it is |
| --- | --- |
| `src/game/rules.ts` | Board geometry, snakes, ladders |
| `src/game/machine.ts` | Turn state machine |
| `src/game/audio.ts` | Dice, climb, slide, and win sounds |
| `src/components/saap/` | Board, die, and the match screen |
| `src/lib/account/` | Google sign-in and the saved profile |
| `supabase/migrations/` | The account table and its privacy rules |

Wins, sound, and the exact-finish setting stay in the browser (`localStorage` key `saap-seedhi-v1`).

## Accounts

There are three looks (Flip side, Garden, Block print), each in light and dark. A new player gets Garden and follows the phone's light or dark setting. Names and ids are in `src/game/themes.ts`, colors in `src/styles.css`, and splash art in `src/components/saap/Splash.tsx`.

Signing in is optional. It uses Google through the same Supabase project as Safarpolis, but the accounts are separate: someone has a Saap Seedhi account only after they tap **Create account** here, which adds their row to `saap_profiles`. The name, color, theme, settings, games and wins are saved there.

Supabase already sends players back to `https://bnaeem11373.github.io/saap-seedhi/` after Google. If the game moves to another web address, add that address in Supabase under Authentication > URL Configuration > Redirect URLs.

## Change and publish

```
npm ci
npm run dev             # play it locally
npm run publish:pages   # check, test, build, and update the published files
```

GitHub Pages serves the files in this folder, so commit `index.html`, `404.html` and `assets/` after publishing. `index.vite.html` is the page to edit. `src/routes/` and `signaling.server.ts` are left over from the original hosting and are not part of this build.
