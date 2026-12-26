# Six doors, help and the tour (2.18.0)

Steps 1 and 2 of "100 features in 10 build steps". The website and the app read the same files, in assets/guide:

| File | What |
| --- | --- |
| doors.json | The six doors and which page is behind which. Written from web/src/lib/doors.ts: `UPDATE=1 npx vitest run tests/doors.test.ts` |
| help.json | Three lines for every page: what it is for, how it works, an example |
| tours.json | "What brings you here?", five tours, the leader's tour, the first seven days, first-time tips |
| needs.json | What people type ("can't sleep") and the pages that open |
| news.json | The What's new card. Change its version, title and body with each release |
| words/ | All of it in five languages, checked by web/tests/guide.test.ts |
| voice/ | The stops read aloud, `<language>-<tour>-<stop>.mp3` |

- A new page needs a place in doors.ts and three lines in help.json. The tests say so when one is missing.
- A new or changed line: `python3 tool/guide.py lines es` lists what has no words yet. Put a words-es.json in a folder and run `python3 tool/guide.py add <folder>`.
- A changed stop has to be read again. English: the workflow Cast with `guide` and the release guide-voice (Roots, and Gravel for the sober and the riding tour). Spanish: the voice es_alex, lines from `python3 tool/guide.py spoken es`. The other four languages have no voice.
- The app's side: lib/guide (guide, tour, help, for_you), lib/explore. The website's: web/src/lib/guide, Doors.svelte.
- Large text: test/every_page_test.dart opens every page of the app at twice the text size on a small phone. The games and live rooms are not in it.

The five languages are first drafts. Nobody who grew up with them has read them yet.
