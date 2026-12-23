# Games (phase 4 of the owner's ideas list)

**Paused 2026-12-23:** the owner did not like the 3D games ("cheap poor poly rubbish") or a realistic trial, and said "Pause the 3d games and remove the list i actually just want the 2d games for now". Only the six flat ones are shown: daily puzzle, sword drill, guess the engraving, cards, say it like Jesus, scribe's desk. The 3D ones (sea, ark, jericho, sling, rooms, temple) keep their code; `web/src/games/paused.ts` lists them and says how to bring them back. Coins now come from reading and from a game finished well.

Started 2026-12-22 ("these games should be fun, and fully immersive and active"). The first 23 were mostly timed quizzes; the owner called many of them bad and chose "Fewer, real action games". Since 2026-12-23 there are 12 in one full-screen hall: Explore, Games, on the website (`/games`, `/games/<key>`) and in the app from the release after 1.13.0. Not yet tried on a real phone.

| Kind | Games (key) |
|---|---|
| Action, 3D | Red Sea run `sea` (endless runner: lanes, corners, five power-ups, missions, daily challenges, six runners, shop, weekly leaderboard), Noah's ark `ark` (five chapters: build, two by two, ark keeper, ride the flood, raven and dove), Walls of Jericho `jericho` (march on the beat for seven days, then shout), David's sling `sling` |
| Take your time | Escape rooms `rooms` (lions' den, Philippi jail, the fish), build the temple `temple` |
| A minute or two | Sword drill `drill`, guess the engraving `lamp`, cards `cards`, say it like Jesus `jesus`, scribe's desk `scribe`, daily verse puzzle `daily` |

Coins, the shop and the looks they buy: notes/COINS.md. Removed on 2026-12-23: the quest, who said it, place it, order, myth, prophet or king, roads, armor, arcs, forty days, scrolls, build a verse, letter pictures, first verse, damaged scroll. What players won in them is still in their saved state.

The models are all made in code (`run/runners.ts`, `run/creatures.ts`, `three.ts`), so they share one look and add nothing to the download. The posters in the hall (`web/src/games/pics/`) are pictures of the games themselves; take new ones when a game changes its looks.

## Written once, shown twice
- The games are plain TypeScript in `web/src/games/`. `hub.ts` is the hall, `kit.ts` the stage, sparks, timers and scoring, `g/` the games, `three.ts` what the 3D ones share, `host.ts` what a game may ask of whatever shows it.
- Website: `web/src/lib/Games.svelte` mounts them.
- App: `npm run games` (in web/) builds everything into one file, `assets/games/index.html`; `lib/games/games_page.dart` shows it and answers through the `B4L` channel (save, open a chapter, speak, share, buzz). It uses the app's own pictures, sounds and fonts and works without a connection.
- **After any change in `web/src/games/` or to a translation the games use, run `npm run games` and commit the file.** `web/tests/games.test.ts` fails while it is stale.

## Where the questions come from
- `tool/games/content.py` (cards, temple parts, clues) is written by hand; it and `questions.py` also still hold what the removed quizzes asked. `python3 tool/games/build_games.py` checks every verse and answer against the Bible, stops on a mistake, and writes `web/src/games/bank.json`.
- The questions and verses are in English in every language; the menus and instructions are translated.

## Sound
- Everything goes through one AudioContext in `web/src/games/sound.ts`, made on the first touch. The hall and the quick games have no background sound; places (sea, ark, rooms, temple) do. Closing the games ends it all: the app also calls `b4lEnd` and empties the page, because a WebView can outlive its screen.
- The app's page may not read other files, so it asks for a recording through `B4L` and gets it back in `b4lSound`.
- Hebrew, Greek and Aramaic are recordings (`web/src/games/said.json`), because many phones have no such voice. `tool/games/build_said.py` makes them with Kokoro from the sounds written in it; correct a word there, run it, then `npm run games`. They are a computer voice and have not been checked by a speaker.

## How rewards work
- Playing gives light (levels) and stone, cedar or gold for the temple. Reading opens card packs and temple parts, and brings coins. Nothing is sold for money and a missed day costs nothing.
- Progress is kept on the device: `games` in the website's own store, `settings.games` in the app. It is not synced between them yet, but the coins are, through the account.
