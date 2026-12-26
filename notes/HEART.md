# Memorize it (stage 2 of the 100 ideas)

Owner, 2026-12-26: "Start and push all stages one after the other". Ideas 20.1 to 20.9 and 16.8. (20.10, The chain, comes with stage 9.) A new room in Explore, `heart`, pages under /StudyBible/heart/. Shared pages, so the website and the app have the same ones.

| Page | File (web/src/rooms/pages) | What it does |
|---|---|---|
| Verse tracks | Tracks | twelve verses spoken in time over a band, made to loop |
| Road drills | Drills | the voice says half, two notes, you say the rest, it says how you did |
| Twelve verses for the fight | Twelve | one verse a week, each against something |
| A whole chapter | Chapter | parts of a few lines, each joined to the last |
| Meaning first | Meaning | Siege asks what each line means |
| Where you slip | Slips | only the words you miss |
| Your voice, on loop | Myvoice | record a verse, play it round and round |
| Say it to a person | Reciting | on a call, their phone shows the words |
| The missing word | Fade | one more word gone a day; also a home screen widget |
| Ride mode | Helmet | four buttons big enough for gloves |

- What the pages share is in web/src/rooms/heart.ts (the state, `keep('heart')`, on the device only) and web/src/rooms/ear.ts (listening). A verse counts as said at 88 of 100 words (`HAD`).
- **Listening.** A recited verse goes to `/siege/hear?for=verse`, is written down and dropped. It has its own count a day (table column `recites`, migration 0020; `RECITES` in web/worker/siege/guard.ts), so it never eats the questions to Siege. When the count is used up the reader checks themself.
- **Meaning first** (`/meaning` in web/worker/daily.ts) makes the questions for a verse once and keeps them for everyone, without who asked. `readMeaning` throws an answer away unless its lines are the verse's own words.
- **Verse tracks.** Words, speeds and keys in tool/heart/tracks.txt, all from the BSB as it stands. `tool/heart/tracks.py --lines` prints the lines to speak (the Roots and Gravel hosts); with a folder of spoken lines it plays the band, sets each phrase on its bar and writes `track-<id>.mp3`, `say-<id>.mp3` (web/public/pictures) and content/tracks.json. The band is made by the script; nothing is borrowed and nothing is sung.
- **The missing word.** The order the words go in is worked out from the verse, the same on the website, in the app and in the widget. web/tests/heart.test.ts and test/home_widgets_test.dart hold the same numbers; change both or neither.
- **Ride mode** in the app steers the radio and the reader through `RoomHooks.ride` (lib/shell.dart).
- `host.visit('room/page')` did nothing in the 2.7.0 app. The page is now loaded again in place.
- Checked by the owner's ear, not yet: the first track.
