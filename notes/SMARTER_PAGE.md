# A smarter page (phase 3 of the owner's ideas list)

Started 2026-12-22. 25 ideas, on the website and in the app, speaker colors (C3) first. Both parts are written and pushed. The app part ships only with a release the owner approves, and has not been tried on a phone yet.

| Idea | Website | App |
|---|---|---|
| On the page: C3 speaker colors, C14 promise or command, C18 who is "he"?, C2 weather, C8 heartbeat, C12 margin ghosts, C19 long-distance echo, B15 Siege in the margins | done | done, not released |
| Over the page: C4 chat view, C5 scroll mode, C9 the original page, C1 verse X-ray | done | done, not released |
| Explore, A smarter page: C15 four Gospels, B17 letters from Paul's desk, C13 Bible in your colors, D7 untranslatables, D11 puns, D16 family of a word, D19 translation time travel, D17 Josephus, D5 compare the claims, D4 switch my canon, B3 interview the witness, B5 verse detective, B11 thread puller | done | done, not released |

## Where things come from
- `tool/page/build_page.py <folder of the Clear Bible clones>` works out who speaks, who a pronoun means, promises, commands, questions and warnings, how strongly each verse feels, and which verses quote an older book. It writes `assets/page.db.gz`. `BY_HAND` at the top corrects single passages: a wrong speaker the owner reports is fixed there, then rebuild.
- `tool/page/content.py` holds everything written by hand (puns, words, families, Josephus, claims, letters, questions, canons, skies, the Siege prompts). `tool/page/build_reading.py` checks every verse and word against the Bible, stops on a mistake, and writes `assets/reading.json` and the website's copy (a test checks they match). Run it after build_page.
- `tool/page/build_old.py <bible_databases>` writes `assets/old.db.gz` (Wycliffe, Tyndale, Geneva).
- Sources and commits: notes/SOURCES.lock.md. Then run `tool/build_web_data.py` for the website's files (`page/`, `old/`).
- Facts cover the 66 books. Much of it is by rule, so some speakers, pronouns and kinds are wrong; the "See it differently" sheet says so.

## How it works
- "See it differently" above a chapter holds the switches and the ways to open the chapter. All switches start off except the notes in the margin.
- Colors: God gold, Jesus red, then eight colors in the order people first speak. Same on both (`--voice-*` in web/src/app.css).
- A look from a photo is two hues, a strength, and dark or light, packed in a code such as B4L-DE3B7F. The photo never leaves the device. The website and the app must make the same look from the same code (`web/src/lib/page/look.ts`, `lib/page/look.dart`; both tests check one code).
- A choice of canon is kept and puts "Every book" in that church's order.
- Your own notes come back in the margin when they are 300 days old or more.

## On the website
`web/src/lib/page/`: `page.ts` (facts), `look.ts`, the sheets and full-page views, and `pages/` for Explore's room.

## In the app
`lib/page/`: `page.dart` (facts, speakers, bubbles, notes in the margin), `look.dart`, `sky.dart`, `heartbeat.dart`, `lens_sheet.dart` ("See it differently"), `aside_sheet.dart`, the full-page views (`chat_view.dart`, `scroll_view.dart`, `bare_view.dart`, `xray.dart`), and Explore's room (`pages.dart`, `look_page.dart`, `tree_page.dart`, `shelf_page.dart`, `siege_pages.dart`).
- The reader draws the colors through `PageInk` in `lib/reader/verse_tile.dart`. A long press on a verse opens the X-ray.
- The date of a note is kept in the `note_at` table; notes from before this count from the day the new version is first opened.
- The verse detective skips empty words and tries this Bible's own word for some ("tired", "weary"). The two lists are in `siege_pages.dart` and `Detective.svelte`; keep them alike.

## To try on a phone
How smooth the weather and the scroll are, the long press for the X-ray, picking a photo for a look, and sharing its code.
