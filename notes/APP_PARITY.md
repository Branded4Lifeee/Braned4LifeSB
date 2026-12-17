# App vs website: layout and feature gaps (v1.7.5, 2026-12-16)

Compared side by side at phone size (website at branded4life.net/StudyBible, app 1.7.5 rendered from main).

## Everywhere (shell)
- Top bar: website has logo, current place ("Genesis 1 ⌄"), search, Ask Siege and Aa on every tab. App: only a greeting and search on Today, nothing on Explore, Together or You.
- Dock: website floats a rounded pill above the page, with a lit round ember behind the open tab. App: full-width bar stuck to the bottom edge.
- Background: website has the warm Aurora glow behind every page plus sparks. App: sparks only, plain black page.

## Today
- Website order: big greeting (letters rise) → verse of the day as a full-bleed film still over the engraving (drifting picture, light rays, words surface one by one) → "Today's reading / Continue reading" card with Read button and progress bar → streak card → devotional card → group card → rows → "For today" cards that scroll sideways (Daily prayer, Coming up feast, Daily Light, Siege, How are you?).
- App order: plan picture hero with "Continue in", Read/Listen → streak → devotional → verse in a boxed card → plain rows for prayer, feast, Daily Light, plans. No "For today" boxes, no reading card, small greeting.
- Streak: in both since 1.7.5, but only shows after at least one day is read (same rule on both).

## Explore
- Website: rounded picture tiles: Every book wide, Stories/Study and Learn/Maps as 2-up squares, Pray wide. Search is a rounded field.
- App: full-width picture bands with text on the left, no rounded tiles, Stories missing as its own tile.

## Bible (reader)
- Website chapter opening: centred small-caps book name, huge glowing chapter number, Listen / Present / With a friend pills, italic book summary, date note, centred italic gold section headings between rules, drop cap.
- App: "Old Testament" left, number right, section headings in small plain sans.

## Together
- Website: Messages card, "Read with a friend" card with Start reading together + Join with a code, serif section headings with hairlines.
- App: picture header, one "Start or join" button, small uppercase headings.

## You
- Website: account card, three stat boxes (chapters read, notes, highlights), segmented tabs, notes and highlights list with filter chips right on the page.
- App: picture header, stats as one line of small text, rows that open sub-pages.

## Menus and sub-menus
- Owner wants every menu as cards like the "For today" boxes, in the app and on the website.

## Status (2026-12-16)
- [x] Shell: top bar (lib/ui/top_bar.dart) on every tab but the reader; floating rounded dock with the gliding light (lib/ui/gallery_nav.dart).
- [x] Today (lib/today/today_screen.dart): website order. Greeting with rising letters, verse of the day as a film still (drift, grade, rays, words surface), reading card with Read, streak, devotional, group card, rows, For today cards that scroll sideways. A new version's row sits at the very top.
- [x] Explore: picture tiles (ArtTile in lib/ui/cards.dart) as the website, with Stories as its own tile; each room's pages are icon cards two to a row (study_home.dart).
- [x] Reader: title card (book name spaced in gold, huge number in a candle glow, rule, Listen and With a friend, intro and date on chapter 1); compact under 720 px tall so the first verse stays in sight. Section headings in gold italic between rules (verse_tile.dart).
- [x] Together: Read with a friend card with two buttons, serif headings with hairlines, the website's wording.
- [x] You: three stat boxes (chapters read, notes, highlights); no picture header.
- [x] Menus as cards: every GalleryRow in the app is its own card (lib/ui/gallery.dart). On the website, `.pg nav > .row`, Mine `.more` buttons and Today's rows are separate cards (new look).
- Shared pieces: lib/ui/cards.dart (SoftCard, CardTile, CardGrid, CardStrip, CardHeading, ArtTile), lib/ui/film.dart (RiseLetters, Drift, filmMotion: off in tests and under reduced motion).
- Tests: verses can sit below a short test screen now; test/nav.dart `tapIn` scrolls them into sight first.

## Keeping it smooth

Rules from the Explore stutter fix (1.7.6): paint picture grades with `DecorationImage(colorFilter:)`, not `ColorFiltered`; animate only move and fade over a `RepaintBoundary`, never scale or clip on every frame; one blurred shadow per card; no `clipBehavior` on cards (InkWell `borderRadius` keeps the ink in). The Embers overlay redraws the whole screen 30 times a second, so everything under it must be cheap to draw. No ShaderMask or ColorFiltered around anything that moves (Today's drift): use painted gradients and ArtImage `grade`.

## Still different
- No drop cap on the first verse, no reading progress thread, no Present button in the app reader.
- The website's You lists notes and highlights on the page; the app opens them as a page.
- The app has no Aurora background glow, only the sparks.
