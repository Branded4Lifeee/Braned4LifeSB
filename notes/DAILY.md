# Every day (phase 12 of the ideas list)

Asked for by the owner on 2026-12-23 ("Start phase 12"). Release 2.2.0.

## Tracker

| Code | Idea | Website and server | App |
| --- | --- | --- | --- |
| K10 | Start my day (`begin`) | built, tested | built, tested |
| K11 | Do one thing (`deed`) | built, tested | built, tested |
| K14 | Memory house (`house`) | built, tested | built, tested |
| K12 | Teach it back (`teach`) | built, tested | built, tested |
| K8 | Read around it (`around`) | built, tested | built, tested |
| K7 | Check this teaching (`check`) | built, tested | built, tested |

Done when a five-minute session runs from start to finish without touching the screen. On the website since 2026-12-23 (owner: "Put it live"). Released in the app as 2.2.0, build 71 (owner: "Release"). Needs from the owner: a look at ten sample checks (admin page, Checks tab) before it opens to everyone.

Not tried yet: a whole session with its voice on a real phone, Siege's live answers to `/check` and `/teach`, sharing a screenshot into the app, the evening notification and its three buttons.

## How it works

Six pages in a fourth wing of the rooms, `daily` (notes/ROOMS.md). After a change in `web/src/rooms` or its words, run `npm run rooms` in web/.

- **Content.** `python3 tool/daily/build_daily.py` checks every reference and writes the hundred verses in context (`assets/around.json` and `web/src/lib/page/around.json`, six languages) and the 363 small things (`web/src/rooms/content/deeds.json`) from the text files beside it.
- **K10.** `web/src/rooms/session.ts` makes the parts of a session to fit 5, 10 or 20 minutes; `Begin.svelte` plays them by itself. What is skipped often comes less; that is kept on the device only. The reading comes from the plan, or else from the last place read, and goes on into the next chapter when there is time. The website and the app answer the page's questions in `web/src/lib/daily.ts` and `lib/rooms/daily.dart`. On Today: `DayStart.svelte`, `lib/today/day_start.dart`.
- **K11.** Kept in the rooms' own store under `deed`: `{now, done, at}`. One notification in the evening, only if asked for. In the app it has Done, Tomorrow and Let it go (`RoomNotes.kt`); the answer waits on the phone until the app is next in front (`takeDeedAnswer`). The count is in Your year, seen by nobody else.
- **K14.** Up to ten photos, made small and kept on the device only. Practice feeds the ordinary memory verses.
- **K12.** `POST /api/siege/teach` counts as one question. What was missed goes into Things to remember, from the next day.
- **K8.** A mark beside the verse, on the verse of the day and in search, and a switch to take the context along when sharing.
- **K7.** `POST /api/siege/check`: up to five claims, each with Scripture for and against. It judges the claim, never the person who made it. Words or a picture; links to videos are turned away. A result is shared as a link of kind `check`. Closed to everyone but admins until it is opened on the admin page, Checks tab, where ten samples (`web/worker/siege/samples.json`) can be run first. The app takes text and pictures shared from other apps (`MainActivity.takeTarget`, `_sharedPost` in lib/shell.dart).
