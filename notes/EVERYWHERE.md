# Phase 15: Everywhere

Owner 2026-12-25: "Start phase 15". Nothing is pushed or released until the owner says so.

| Code | What | State |
|---|---|---|
| K18 | The sermon in my language | Written; see LIVE.md |
| F12 | Radio Branded | Written; see RADIO.md. Publish the recordings with the workflow "Station" before the site goes live |
| J18 | Big screen edition | Website and TvActivity written; never tried on a real TV |
| J15 | Pass it phone to phone | See below |
| I15 | Prison and recovery edition | See below |

Waiting on the owner: a TV to try J18 on, a prison or recovery ministry to say what I15 must follow, and the Google registration (new-ideas plan) that J15 leans on.

## The big screen (J18)

- `web/tv.html` and `web/src/tv/`, at /StudyBible/tv; branded4life.net/tv leads there. A page of its own, apart from the site, so an old TV has little to load. A rem is a hundredth or so of the screen's width.
- Only up, down, left, right, OK and Back. Back is the browser's own: every page opened is a `pushState`.
- Five shelves (`shelves.ts`) from what the site already has. Nothing is copied: a new film, painting, story or photograph shows up by itself.
- `Play.svelte` plays everything. `Rest.svelte` is the picture frame, by choice or after five idle minutes on the shelves; its words change sides so that no screen is marked.
- A phone as the remote: the TV starts a live room of the kind `tv` and shows its code; `/live/tv-<code>` (`lib/live/TvRemote.svelte`) sends `{t:'tv', go}` or `{t:'tv', open}`. In that kind of room anyone may press. The TV tells the room what is on as a `card`.
- Android TV: `TvActivity.kt` shows that page; its LEANBACK_LAUNCHER is what a TV's home screen starts. The same APK serves phones and TVs.
