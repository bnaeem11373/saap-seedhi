# Saap Seedhi: what to enter in the App Store and Google Play

These answers match the code and the policy of January 2, 2027. If the app starts to store or send anything new, change the code, `privacy.html` and this file together.

## Links

| Field | Value |
| --- | --- |
| Privacy policy | https://bnaeem11373.github.io/saap-seedhi/privacy.html |
| Terms (Apple: license agreement) | https://bnaeem11373.github.io/saap-seedhi/terms.html |
| Contact email | safarpolis@gmail.com |
| Support | https://bnaeem11373.github.io/saap-seedhi/support.html |
| Account deletion (Google) | https://bnaeem11373.github.io/saap-seedhi/support.html#delete |
| Child safety standards (Google, if asked) | https://bnaeem11373.github.io/saap-seedhi/terms.html#child-safety |
| Marketing | https://bnaeem11373.github.io/saap-seedhi/ |

## Listing

- Name: Saap Seedhi
- Subtitle (Apple, 30): Snakes and ladders, with voice
- Short description (Google, 80): Snakes and ladders on one phone, or online with friends and live voice.
- Keywords (Apple, 100): `snakes,ladders,ludo,board,dice,family,friends,voice,desi,pakistan,india,cards`
- Category: Games: Board, Family (Apple) / Board (Google)
- Price: free, no purchases, no ads

Do not use names of other games or brands in the listing.

Description:

```
The snakes and ladders you grew up with, with several hand-drawn looks to pick from.

- Classic: the board you know
- Reloaded: a new board every game, and power cards to swap places, roll twice, block a snake, send one after a friend, or say nope to a card
- 26 free pieces in 12 colors, with silver, gold and diamond rims to win
- One phone: pass it around
- Online: share a code or a link, and talk while you play
- Up to 6 players
- Add friends and keep score between you
- Play without an account. No ads, no purchases, no betting
```

## Apple: App Privacy

Tracking: No. Third-party advertising: No. Data types:

- Contact Info: Name, Email Address - linked to the user, App Functionality
- Identifiers: User ID (handle and Google account number) - linked, App Functionality
- User Content: Gameplay Content (games and wins) - linked, App Functionality
- User Content: Customer Support (reports about players) - not linked, App Functionality
- Voice: not collected. It goes live from player to player, encrypted, and is never stored.

## Google: Data safety

- Does the app collect user data: Yes. Does it share user data: No (only service providers and what the user chooses to show other players or friends)
- Encrypted in transit: Yes
- Users can ask for deletion: Yes, in the app and at the account deletion link above
- Personal info: Name, Email address, User IDs - collected, optional (only with an account), App functionality and Account management
- App activity: Other user-generated content (reports, friends) and Other actions (games and wins) - collected, optional, App functionality and Fraud prevention, security
- Audio: not declared. Live calls are encrypted from device to device, which Google leaves out of the form.

Ads: No. Government, financial or health app: No. News app: No.

## Permissions

Microphone ("Talk with the players in your room"). It is off until the player turns it on.

## Age rating

- Target age: 13 and over. Do not tick any group under 13, and do not list it as made for children.
- User-generated content: Yes. Users can communicate: Yes, live voice with people who have the room code.
- Report, block, and a word filter for names: Yes
- Violence, nudity, drugs, strong language, gambling, contests: No
- Frightening content: None. Dice only move the pieces: answer No to gambling and simulated gambling.
- Web browsing, purchases, location sharing: No
- If the result is lower than 13+, set 13+ by hand.

## Notes for the reviewer

Paste this, and give the test login in the review form, never here:

> Without an account: start a game on one phone with two players.
> Online: on device A open "Play a friend" and tap "Host a room". On device B type the code and tap "Join". Browser tabs at https://bnaeem11373.github.io/saap-seedhi/ work too.
> Report, mute and block: tap another player's name. Remove a player: the host taps the name, then "Remove from the room".
> Account: "My profile", "Continue with Google". Delete it: "My profile", "Delete my Saap Seedhi account".
>
> User content: there is a word filter on names, in-app reporting, blocking, removal by the host, and terms with no tolerance for abuse that users accept before they play online or sign in. We look at reports within 24 hours.

## Still needed before sending it in

- Sign in with Apple next to Google, for the iPhone version. Apple asks for it (guideline 4.8) and it needs a developer account.
- An iPhone and Android build of the app. Apple turns down apps that only open a website (guideline 4.2).
- Google Play: 12 testers for 14 days if the developer account is new and personal.
- Somebody who reads new reports every day. They are in the table `safety_reports` in Supabase. Set `handled` when done.
