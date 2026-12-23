# Rooms (phases 7 and 8 of the owner's ideas list)

Built 2026-12-23. Owner: "I want all of 7 and 8 and then the version to be 2.0.0 after". 42 pages in three rooms of Explore:

| Room | Key | Pages |
|---|---|---|
| Time and place | `world` | stand, kings, ark, found, meanwhile, week, road, temples, kitchen, seasons, day, walk, sky, tide, battles, knew, prophecy, silent, vault (D1), descent (D3) |
| Guided paths | `life` | first, letters, answered, swap, freedom, grief, fast, marriage, money, sabbath, walkpray, hand (C11) |
| Family and sharing | `home` | altar, school, youth, draw, voice (F6), tonight (F7), street (J14), kit (J16), card (J17), doors (J19) |

A fourth, Every day (`daily`: begin, deed, house, teach, around, check), came with phase 12: notes/DAILY.md.

The address on the website is /StudyBible/<room>/<page>.

## One set of pages, two places

- The pages are written once, in `web/src/rooms/` (Svelte). `host.ts` says what they may ask of whatever shows them. Nothing in that folder may use the network or the page around it directly.
- Website: `web/src/lib/Rooms.svelte` answers.
- App: `npm run rooms` (web/scripts/rooms.mjs) builds one file, `assets/rooms/index.html`, with the app's own fonts and pictures beside it. `lib/rooms/rooms_page.dart` shows it and answers through the channel `B4L`: a message with an id is answered with `b4lAnswer(id, value)`; one without an id wants no answer. `web/tests/rooms.test.ts` fails while the file is older than its sources.
- The list of pages is in `web/src/rooms/list.ts` and `lib/rooms/rooms.dart`; `test/rooms_test.dart` checks that they match.
- Menu words go through `t()` and need all five other languages. Longer content (lessons, recipes, lives) is in English, marked `lang="en"`.

## Content

`python3 tool/rooms/build_rooms.py` writes `web/src/rooms/content/*.json` from `tool/rooms/*.py`. It checks every reference against the Bible and every place against the place list, and stops on a mistake.

## What is kept, and where

- All of it is one text under `rooms` (website: the key-value store; app: `settings.rooms`). It is not in backups, accounts or sync, because it holds letters, grief and recovery. The pages say so; the privacy page too.
- Recordings: IndexedDB `b4l-files` on the website, the folder `rooms` in the app's own storage (`lib/rooms/rooms_store.dart`).
- The Sabbath switch is a setting (`sabbath`, a time in milliseconds). While it is on, only reading and prayer show; `lib/rooms/rest_screen.dart` in the app, `resting` in App.svelte.

## Grandma reads tonight

`web/worker/tales.ts`, under /StudyBible/api/tales. A parent makes a link (no account); the relative records in the browser; the parent's device fetches the recording, and the server then deletes it. Nothing waits longer than 30 days. The link's owner code stays on the device that made it, and the server keeps only a scrambled form.

## What the phone does (Kotlin)

- `RoomNotes.kt`: one notification at a time to come, by key. Set again after a restart.
- `RoomSenses.kt`: steps (the phone's own counter), location, and the list of apps. Each permission is asked for when a page first needs it. None of it is sent anywhere.

## Care

- Freedom, grief and marriage nights show where to find a person first. Alcohol, sleeping pills and benzodiazepines carry a warning not to stop suddenly.
- Fasting lists who should not, and must be ticked before it begins.
- Dates and places that scholars argue about say so.
