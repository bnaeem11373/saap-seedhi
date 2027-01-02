# Saap Seedhi

Snakes and ladders — the game from the back of a Ludo board.

Two to six players on one screen, or online with a room code. Mark a seat **Bot** and it rolls for itself. Climb the ladders, avoid the snakes, and land on 100.

## Rules

- Pieces start off the board. Count forward from square 1.
- You only take a ladder or a snake when you **land** on it. Passing over does nothing.
- A roll of 1 from the start hits the ladder on 1 and climbs to 38. Landing on 80 climbs straight to 100 and wins.
- **Exact roll to finish** (on by default): if your roll would pass 100, you stay put. Turn it off and any roll that reaches 100 wins.
- **Classic** is the classic Chutes and Ladders layout:
  - Ladders: 1→38, 4→14, 9→31, 21→42, 28→84, 36→44, 51→67, 71→91, 80→100.
  - Snakes: 16→6, 47→26, 49→11, 56→53, 62→19, 64→60, 87→24, 93→73, 95→75, 98→78.
- Every number on the die is equally likely, for players and bots alike. Who goes first is random, and a rematch starts with the next player.

### Reloaded

- Every game has its own board: eight ladders, eight snakes and ten stars, made from one random number (`src/game/board.ts`). Nothing crosses anything else.
- Everyone starts with one power card. Landing on a star gives another, up to two in a hand. One card can be played at the start of a turn, before the roll.
  - **Snake charmer** blocks the next snake. It works by itself, and also against a snake that somebody sends.
  - **Swap places** trades squares with a player up to 20 squares away. Both must have left Start, and the new square does not set off a snake, ladder or star.
  - **Roll twice** gives a second turn right after this one.
  - **Send a snake** drags a player back 10 squares, or a little further if a snake or ladder begins there.
  - **Nope** stops a card that somebody plays. Everyone who holds one is asked, yes or no, before the card does anything. The first yes stops it, and both cards are used up. Online, no answer within 10 seconds counts as no. It can't stop a Snake charmer, which works by itself.
- Bots play their cards too, and use their Nope (`botCard` and `botStops` in `src/game/cards.ts`).
- A phone that still has an older page open is asked to refresh before a Reloaded game can start. Raise `RULES_VERSION` in `src/game/online.ts` when older pages could no longer follow a game.

## Pieces

Twelve colors, and a letter or one of 26 figures, all free (`src/game/pieces.ts`, drawn in `src/components/saap/figures.ts`). A silver, gold or diamond rim unlocks after 5, 15 or 30 wins against other people. Wins come from the account, or without one from this phone, by name.

No two players share a color. Online the host comes first and then everyone in the order they joined: whoever came earlier gets the color, and the later one gets a free one. On one phone the order is the order of the list.

## In this repo

| Path | What it is |
| --- | --- |
| `src/game/rules.ts` | Board geometry, snakes, ladders |
| `src/game/machine.ts` | Turn state machine |
| `src/game/board.ts`, `src/game/cards.ts` | Reloaded: new boards and power cards |
| `src/game/pieces.ts` | The pieces and what unlocks their rims |
| `src/game/audio.ts` | Dice, climb, slide, and win sounds |
| `src/components/saap/` | Board, die, and the match screen |
| `src/lib/account/` | Google sign-in, the saved profile and friends |
| `supabase/migrations/` | The account and friends tables, their privacy rules, and the daily limit on relay passes |
| `supabase/functions/call-relay/` | Gives online players a pass for the call relay |

Wins, sound, and the exact-finish setting stay in the browser (`localStorage` key `saap-seedhi-v1`).

Phones vibrate for the die and for each step on your own turn (`src/game/buzz.ts`). Web pages need no permission for this, and the Vibration switch under Look and rules is remembered on that phone. Safari on iPhones has no vibration for web pages, so there only the tap on the die can be felt (iOS 17.4 and later).

## Playing online

- **Invite friends** shares a link such as `…/saap-seedhi/?room=AB12`. It opens straight into the room, and asks for a name first if the phone has none. Six can play; anyone after that can only watch, and places go to whoever came first.
- The host's phone rolls the die for everyone and runs the game. Each roll has its own number, so every phone spins once per roll and stops on the same face.
- Only the host picks Classic or Reloaded. A Reloaded game can't start while someone in the room still has an older version of the page open, which the start button says.
- A player who hasn't rolled after 20 seconds gets rolled for. The last 10 seconds count down under the die.
- Names have up to 15 letters (`src/game/names.ts`) and are never cut off: they shrink a little or take a second line.
- In an online room, the dots next to a player (in a game, their dot) open a small sheet: mute, report, block, and for the host, remove from the room. Blocking hides their voice, name and reactions on your phone. Reports go to the `safety_reports` table in Supabase through `report_player`, which all three apps share.
- Names with bad words are starred (`src/game/words.ts`).
- Reactions appear over the board on every phone, and next to the name of whoever sent them. Names never appear on the board itself.
- Android phones buzz on your turn, on a snake and on a win, unless Vibration is off.

## Accounts

There are five looks. Flip side, Garden, Block print and Ragdoll come in light and dark; Doomsday, a storm-lit iron castle, is always dark. A new player gets Garden and follows the phone's light or dark setting. Names and ids are in `src/game/themes.ts`, colors in `src/styles.css`, and the splash and start screen art in `src/components/saap/Splash.tsx`. They all share one layout, so a look changes only colors, fonts, corners and art. Ragdoll also draws the snakes as long cats and the ladders as cat trees (`src/components/saap/Cats.tsx`), and Doomsday as armored snakes (`src/components/saap/Castle.tsx`), on the same squares. Both have their own sounds in `src/game/audio.ts`.

Signing in is optional. It uses Google through the same Supabase project as Safarpolis, but the accounts are separate: someone has a Saap Seedhi account only after they tap **Create account** here, which adds their row to `saap_profiles`. The name, username, color, piece, theme, settings, games and wins are saved there. The database takes a rim only from someone with the wins for it. Games against only bots are not counted, and nor is a win by a bot.

Saap Seedhi, Safarpolis and Imposter share one login, but each app signs out and deletes only its own account. The login itself is deleted with the last of the three. The database does this (`server/supabase/migrations/0005_separate_accounts.sql` in the `wayfarer` repository), so **Delete my Saap Seedhi account** only has to delete its `saap_profiles` row. That row also remembers the Google account it belongs to, and `saap_reclaim` gives it back if the login is ever gone.

Friends are added by username and are separate from Safarpolis friends. `saap_friends` can be reached only through the `saap_friend_list`, `saap_add_friend` and `saap_remove_friend` functions, and scores show only once both people are friends.

A friend's page also shows the head to head score. The host gives every online game a random number, and each signed-in phone reports itself to `saap_plays` through `saap_play`: once at the start, so leaving early still counts, and once with its own result. Two friends played together when both have a row for the same finished game. Games on one phone are not included, since the game cannot tell who the others are.

Supabase already sends players back to `https://bnaeem11373.github.io/saap-seedhi/` after Google. If the game moves to another web address, add that address in Supabase under Authentication > URL Configuration > Redirect URLs.

## Change and publish

```
npm ci
npm run dev             # play it locally
npm run publish:pages   # check, test, build, and update the published files
```

GitHub Pages serves the files in this folder, so commit `index.html`, `404.html` and `assets/` after publishing. `index.vite.html` is the page to edit. `src/routes/` and `signaling.server.ts` are left over from the original hosting and are not part of this build.

## Voice calls on mobile data

Phones in an online room talk straight to each other when they can. Some networks, mobile data above all, block that, so calls can go through Cloudflare's relay instead. When a player joins a room, the game asks the `call-relay` function for a pass that lasts six hours. Without a pass, calls still work on networks that allow direct ones.

The relay uses the Cloudflare TURN key named `saap-seedhi`. Its ID and secret are kept encrypted in Supabase's vault as `saap_relay_key`, and only the function can read them. Never put the secret in this repository. The function gives out at most 100 passes a day to one internet address and 1,000 a day in total. That slows misuse but does not cap the Cloudflare bill. To turn the relay off, delete the key in Cloudflare.
