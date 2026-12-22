# Quick wins (phase 1 of the owner's ideas list)

Started 2026-12-22. The owner's list has 200 ideas in ten phases; phase 1 is 26 small ones that need no new groundwork.
Codes are the list's own. Status: todo, doing, done.

| Group | Ideas | Website | App |
|---|---|---|---|
| Real life | I1 3 a.m. mode, I2 breathe a verse, I5 burn it, I7 emergency verses, I12 before the hard talk, I19 thank you jar, I20 hospital mode | done | done |
| Reader | C6 one verse at a time, C7 pace reader, C10 time to finish, C17 tap any number, C20 the last page | done | done |
| Languages and history | D2 why isn't this in my Bible, D6 word of the day, D9 name decoder, D12 acrostics, E4 Bible over my city, E12 what did it cost, E20 today in Bible history | done | done |
| Siege | B4 explain it four ways, B6 is that in the Bible, B12 where Christians differ, B16 sermon stress test | done | done |
| Reach | J3 coloring pages, J11 verse stickers, J20 iPhone guide (website only) | done | done |

## How it is built
- One content file, `assets/moments.json`, holds the verses, prayers, measures, names, dates and so on. The app bundles it; the website keeps a copy in `web/src/lib/moments/moments.json` (a test checks they match), as with journeys.json.
- Titles and buttons go through t() in all languages. The longer content in moments.json is English, like the study notes.
- Verses are named by reference and read from the app's own Bible, never typed into the file, except the breathing phrases, which a test checks against the verse.
- `tool/build_moments.py` writes both copies, and refuses to if a verse named in it does not exist or a phrase is not in its verse. Change the content there, not in the JSON.

## Where things are on the website
- `web/src/lib/moments/`: `pages.ts` lists the pages (Explore's rooms "For this moment" and "Discover", the jump menu); `Moments.svelte` opens them at `/now/<key>` and `/discover/<key>`; `moments.ts` has the reckoning (measures, walks, dates, pace); `Stage.svelte` is the dark full screen; `HelpFirst.svelte` is the crisis line, always first on the pages for a hard moment.
- Reader: `Swipe.svelte` (one verse at a time, with the pace), `MeasureSheet.svelte`, `LastPage.svelte`; times to finish are in `BookSheet.svelte`.
- Siege: `web/src/lib/siege/SiegeTools.svelte`. The four tools are ordinary questions with a ready-made wording, so nothing on the server changed.

## Where things are in the app
- `lib/moments/`: `pages.dart` lists the pages for Explore's two rooms; `moments.dart` has the content and the reckoning; `stage.dart` has the dark full screen and the crisis line; the rest are the pages.
- Reader: `swipe.dart`, `measure_sheet.dart`, `last_page.dart`; times to finish are in `lib/reader/book_picker.dart`.
- Siege: `lib/siege/siege_tools.dart`.
- Emergency verses widget: `SosWidget.kt` and the `sos_*` resources, kept apart from the widgets `tool/make_widgets.py` writes. Shaking the jar: `Shake.kt`.
- Different from the website: the walks start from a city in the list (no location permission), coloring pages print through the phone's share list, and the iPhone guide is website only.
- Not yet tried on a real phone: the widget, shaking, buzzing and reading aloud.
