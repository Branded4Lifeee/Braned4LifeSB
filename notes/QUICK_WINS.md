# Quick wins (phase 1 of the owner's ideas list)

Started 2026-12-22. The owner's list has 200 ideas in ten phases; phase 1 is 26 small ones that need no new groundwork.
Codes are the list's own. Status: todo, doing, done.

| Group | Ideas | Website | App |
|---|---|---|---|
| Real life | I1 3 a.m. mode, I2 breathe a verse, I5 burn it, I7 emergency verses, I12 before the hard talk, I19 thank you jar, I20 hospital mode | done | todo |
| Reader | C6 one verse at a time, C7 pace reader, C10 time to finish, C17 tap any number, C20 the last page | done | todo |
| Languages and history | D2 why isn't this in my Bible, D6 word of the day, D9 name decoder, D12 acrostics, E4 Bible over my city, E12 what did it cost, E20 today in Bible history | done | todo |
| Siege | B4 explain it four ways, B6 is that in the Bible, B12 where Christians differ, B16 sermon stress test | done | todo |
| Reach | J3 coloring pages, J11 verse stickers, J20 iPhone guide (website only) | done | todo |

## How it is built
- One content file, `assets/moments.json`, holds the verses, prayers, measures, names, dates and so on. The app bundles it; the website keeps a copy in `web/src/lib/moments/moments.json` (a test checks they match), as with journeys.json.
- Titles and buttons go through t() in all languages. The longer content in moments.json is English, like the study notes.
- Verses are named by reference and read from the app's own Bible, never typed into the file, except the breathing phrases, which a test checks against the verse.
- `tool/build_moments.py` writes both copies, and refuses to if a verse named in it does not exist or a phrase is not in its verse. Change the content there, not in the JSON.

## Where things are on the website
- `web/src/lib/moments/`: `pages.ts` lists the pages (Explore's rooms "For this moment" and "Discover", the jump menu); `Moments.svelte` opens them at `/now/<key>` and `/discover/<key>`; `moments.ts` has the reckoning (measures, walks, dates, pace); `Stage.svelte` is the dark full screen; `HelpFirst.svelte` is the crisis line, always first on the pages for a hard moment.
- Reader: `Swipe.svelte` (one verse at a time, with the pace), `MeasureSheet.svelte`, `LastPage.svelte`; times to finish are in `BookSheet.svelte`.
- Siege: `web/src/lib/siege/SiegeTools.svelte`. The four tools are ordinary questions with a ready-made wording, so nothing on the server changed.
