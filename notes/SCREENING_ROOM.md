# The screening room

An optional look for the website, off unless someone turns it on. Owner, 2026-12-23: "I dont want long tree menus, i kinda like the screening room", "I also dont want to replace the current but offer it as an optional update for now", and chose both styles: the original first, the ones with scenery as more themes.

- Turned on with "Try it" on Today (one card, gone after either answer) or in Settings, "The screening room". Turned off in Settings or at the foot of the theme picker. Kept in `settings.room`: a theme's key, or '' for the classic look.
- Never on in the Android app, in Kids mode or during a Sabbath. The app does not have it yet; the owner decides when.
- Code: `web/src/lib/room/`. Only `looks.ts` (the 15 themes) is loaded by everyone; the rest loads when it is on.
  - `rows.ts`: which page is in which row, each page's picture, books as posters. A new page in `menu.ts` must be put in a row here with a picture of its own; `tests/room.test.ts` says so.
  - `room.css`: a theme is a set of values on `[data-room='key']`. `scenery.ts`: the frames, candles, lantern and drifting lights, drawn in code.
  - `Home`, `Find` (search), `Books`, `Beside` (the row under a page), `Looks` (the picker), `Invite`.
- `App.svelte` picks between the looks with `screening`. Four tabs: Home, Bible, Search, You. Home is at the site's root; the usual Today page is then a poster, at `/today/page`.
- Pictures are only ones the site already had: engravings, the paintings and old photographs of phase 13.
- Seen in a phone-sized and a computer-sized browser. Not tried on a real phone.
