# Games (phase 4 of the owner's ideas list)

Started 2026-12-22 ("these games should be fun, and fully immersive and active"). 23 games in one full-screen hall: Explore, Games, on the website (`/games`, `/games/<key>`) and in the app. Live on the website; the owner approved the app part for 1.11.0 (build 62). Not yet tried on a real phone.

| Kind | Games (idea, key) |
|---|---|
| Quick | H2 sword drill `drill`, H3 who said it `who`, H5 place it `place`, H6 put it in order `order`, H13 guess the engraving `lamp`, H17 two truths and a myth `myth`, H19 prophet or king `sort`, H4 daily verse puzzle `daily` |
| Grow as you read | H7 cards `cards`, H9 choose the road `roads`, H11 armor of God `armor`, H14 arc hunter `arcs`, H15 build the temple `temple`, H16 forty days `camp`, H20 hidden scrolls `scrolls` |
| Hebrew, Greek, Aramaic | D8 build a verse `build`, D10 letter pictures `letters`, D13 first verse `course`, D15 damaged scroll `torn`, D20 say it like Jesus `jesus`, D14 scribe's desk `scribe` |
| Big | H1 Bible quest `quest`, H8 three 3D escape rooms `rooms` (lions' den, Philippi jail, the fish) |

David's sling (`sling`, added 2026-12-22 after the owner called many of the games bad) is the sample of what the weak ones should become: a real action game in 3D, not a timed quiz. It is on the website, and in the app with the next release. The owner was asked whether to replace the quiz-like games with fewer such games, improve all of them, or rework only the ones they name.

## Written once, shown twice
- The games are plain TypeScript in `web/src/games/`. `hub.ts` is the hall, `kit.ts` the stage, sparks, timers and scoring, `g/` the games, `three.ts` what the 3D ones share, `host.ts` what a game may ask of whatever shows it.
- Website: `web/src/lib/Games.svelte` mounts them.
- App: `npm run games` (in web/) builds everything into one file, `assets/games/index.html`; `lib/games/games_page.dart` shows it and answers through the `B4L` channel (save, open a chapter, speak, share, buzz). It uses the app's own pictures, sounds and fonts and works without a connection.
- **After any change in `web/src/games/` or to a translation the games use, run `npm run games` and commit the file.** `web/tests/games.test.ts` fails while it is stale.

## Where the questions come from
- `tool/games/questions.py` (185 questions, every book) and `tool/games/content.py` (myths, events, places, cards, scrolls, roads, wilderness tasks) are written by hand. `python3 tool/games/build_games.py` checks every verse and answer against the Bible, stops on a mistake, and writes `web/src/games/bank.json`.
- "Who said it" uses the speakers in `assets/page.db.gz`, for well-known people only.
- The questions and verses are in English in every language; the menus and instructions are translated.

## Sound
- Everything goes through one AudioContext in `web/src/games/sound.ts`, made on the first touch. The hall and the quick games have no background sound; places (quest, rooms, temple, wilderness) do. Closing the games ends it all: the app also calls `b4lEnd` and empties the page, because a WebView can outlive its screen.
- The app's page may not read other files, so it asks for a recording through `B4L` and gets it back in `b4lSound`.
- Hebrew, Greek and Aramaic are recordings (`web/src/games/said.json`), because many phones have no such voice. `tool/games/build_said.py` makes them with Kokoro from the sounds written in it; correct a word there, run it, then `npm run games`. They are a computer voice and have not been checked by a speaker.

## How rewards work
- Playing gives light (levels) and stone, cedar or gold for the temple. Reading opens card packs, scroll jars, quest books and temple parts. Nothing is sold and a missed day costs nothing.
- Progress is kept on the device: `games` in the website's own store, `settings.games` in the app. It is not synced between them yet.
