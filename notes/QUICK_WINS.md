# Quick wins (phase 1 of the owner's ideas list)

Started 2026-12-22. The owner's list has 200 ideas in ten phases; phase 1 is 26 small ones that need no new groundwork.
Codes are the list's own. Status: todo, doing, done.

| Group | Ideas | Website | App |
|---|---|---|---|
| Real life | I1 3 a.m. mode, I2 breathe a verse, I5 burn it, I7 emergency verses, I12 before the hard talk, I19 thank you jar, I20 hospital mode | doing | todo |
| Reader | C6 one verse at a time, C7 pace reader, C10 time to finish, C17 tap any number, C20 the last page | todo | todo |
| Languages and history | D2 why isn't this in my Bible, D6 word of the day, D9 name decoder, D12 acrostics, E4 Bible over my city, E12 what did it cost, E20 today in Bible history | todo | todo |
| Siege | B4 explain it four ways, B6 is that in the Bible, B12 where Christians differ, B16 sermon stress test | todo | todo |
| Reach | J3 coloring pages, J11 verse stickers, J20 iPhone guide (website only) | todo | todo |

## How it is built
- One content file, `assets/moments.json`, holds the verses, prayers, measures, names, dates and so on. The app bundles it; the website keeps a copy in `web/src/lib/moments/moments.json` (a test checks they match), as with journeys.json.
- Titles and buttons go through t() in all languages. The longer content in moments.json is English, like the study notes.
- Verses are named by reference and read from the app's own Bible, never typed into the file, except the breathing phrases, which a test checks against the verse.
