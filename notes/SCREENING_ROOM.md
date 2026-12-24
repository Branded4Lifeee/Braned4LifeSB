# The screening room

An optional look for the website and the Android app, off unless someone turns it on. Owner, 2026-12-23: "I dont want long tree menus, i kinda like the screening room", "I also dont want to replace the current but offer it as an optional update for now", and chose both styles: the original first, the ones with scenery as more themes.

- Turned on with "Try it" on Today (one card, gone after either answer) or in Settings, "The screening room". Turned off in Settings or at the foot of the theme picker. Kept in `settings.room`: a theme's key, or '' for the classic look.
- Never on in Kids mode or during a Sabbath.
- Code: `web/src/lib/room/`. Only `looks.ts` (the 15 themes) is loaded by everyone; the rest loads when it is on.
  - `rows.ts`: which page is in which row, each page's picture, books as posters. A new page in `menu.ts` must be put in a row here with a picture of its own; `tests/room.test.ts` says so.
  - `room.css`: a theme is a set of values on `[data-room='key']`. `scenery.ts`: the frames, candles, lantern and drifting lights, drawn in code.
  - `Home`, `Find` (search), `Books`, `Beside` (the row under a page), `Looks` (the picker), `Invite`.
- `App.svelte` picks between the looks with `screening`. Four tabs: Home, Bible, Search, You. Home is at the site's root; the usual Today page is then a poster, at `/today/page`.
- Pictures are only ones the site already had: engravings, the paintings and old photographs of phase 13.
- Seen in a phone-sized and a computer-sized browser. Not tried on a real phone.

## In the Android app

Owner, 2026-12-24: "I like these do it for app 2". Built the same day, off by default, for the next app release (2.4.0, which waits for the owner).

- Code: `lib/room/`. `looks.dart` (the 15 themes; `roomOf(settings)` says which is on, or null for the classic look), `rows.dart` (the posters), `pages.dart` (opens the same pages the classic look opens), `home.dart`, `find.dart`, `books.dart`, `nav.dart`, `looks_picker.dart` (picker, invite, Settings page), `scenery.dart`, `picture.dart`.
- `lib/shell.dart` swaps Today and Explore for `RoomHome` and `RoomFind` and the bar for `RoomNav`. The tabs keep their numbers, so links, notifications and widgets work in both looks. Today is a poster that opens as a page.
- The other pages take the theme's colors and headings through `appTheme` in `lib/theme.dart`.
- A new page needs a poster with a picture of its own in `rows.dart`; `test/room_test.dart` checks that each one opens.
- Pictures: 400 pixels wide in `assets/room/pictures` (1.8 MB in all). The one at the top is fetched large from the website the first time and kept. Frames and candles are drawn in `web/src/lib/room/scenery.ts` and saved as small pictures in `assets/room`.
- Letters: `assets/fonts/ScreeningRoom-OFL.txt`. Vietnamese keeps Spectral where a theme's letters lack it.
- Left out in the app: the row of pages under each page (Back goes to where you were), and the tour, which walks through the classic look.
- Seen as pictures drawn by a test, all 15 themes. Not tried on a real phone.
