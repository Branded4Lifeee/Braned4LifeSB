# Phase 15: Everywhere

Owner 2026-12-25: "Start phase 15". Owner the same day: "Publish it" (website and app 2.6.0; the prison edition stays unpublished).

| Code | What | State |
|---|---|---|
| K18 | The sermon in my language | Written; see LIVE.md |
| F12 | Radio Branded | Written; see RADIO.md. Publish the recordings with the workflow "Station" before the site goes live |
| J18 | Big screen edition | Website and TvActivity written; never tried on a real TV |
| J15 | Pass it phone to phone | Written and tested; never tried between two real phones |
| I15 | Prison and recovery edition | Written and tested; see INSIDE.md. Not published until a ministry has said what is allowed |

Waiting on the owner: a TV to try J18 on, a prison or recovery ministry to say what I15 must follow, and the Google registration (new-ideas plan) that J15 leans on.

## The big screen (J18)

- `web/tv.html` and `web/src/tv/`, at /StudyBible/tv; branded4life.net/tv leads there. A page of its own, apart from the site, so an old TV has little to load. A rem is a hundredth or so of the screen's width.
- Only up, down, left, right, OK and Back. Back is the browser's own: every page opened is a `pushState`.
- Five shelves (`shelves.ts`) from what the site already has. Nothing is copied: a new film, painting, story or photograph shows up by itself.
- `Play.svelte` plays everything. `Rest.svelte` is the picture frame, by choice or after five idle minutes on the shelves; its words change sides so that no screen is marked.
- A phone as the remote: the TV starts a live room of the kind `tv` and shows its code; `/live/tv-<code>` (`lib/live/TvRemote.svelte`) sends `{t:'tv', go}` or `{t:'tv', open}`. In that kind of room anyone may press. The TV tells the room what is on as a `card`.
- Android TV: `TvActivity.kt` shows that page; its LEANBACK_LAUNCHER is what a TV's home screen starts. The same APK serves phones and TVs.

## Pass it phone to phone (J15)

- In the app: Settings, "Give this app to someone" (`lib/offline/give_screen.dart`). `copyApp` in DeviceChannel.kt leaves the installed APK in the share folder and Android's own sharing (Quick Share, Bluetooth) carries it.
- A pack (`lib/offline/hand_over.dart`, `.b4lpack`) is one file: a line of its own, the length of the list, the list, then the files end to end.
- Nothing in a pack is believed. The app carries the fingerprint of every chapter, picture and database it can download (`assets/genuine.txt.gz`). After publishing a voice, the pictures or the extras anew, run `python3 tool/genuine.py` and release the app, or the new files can't be handed on.
- Recordings of people come from their own home and have no fingerprints, so they aren't offered.
- Left: once Google asks for registered apps everywhere (2027), a phone may refuse this app when it is handed over unless the owner has registered it.
- A phone gets the APK that its own phone was given: the small arm64 one does not run on an old 32-bit phone. The page says so.
