# The church kit (stage 7: ideas 24.1 to 24.8)

Room key `parish` ("church" was taken by Church mode). Pages in web/src/rooms/pages.

- **Weekstudy** (24.1): POST /siege/week in web/worker/siege/daily.ts takes the main passage and notes (9,000 letters at most) and returns `{ sum, ask, pray }`. The notes are treated as material, never as orders, and are dropped. `readWeek` refuses an answer with a part missing; it is asked twice at most. A recorded sermon page (lib/live/Talk.svelte) makes the same study from its outline and keeps it in `week` for everyone who opens it.
- **Monday** (24.2): put together from the kept week's study. No second question to Siege.
- **Screens** (24.3): 1920 by 1080 slides from print/poster.ts (`screen` with `plain` for the reading, `backdrop` for songs). Slide words are English for now.
- **Visitor** (24.4), **Serving** (24.5), **Prayerdesk** (24.6): sign-up sheets, see SHEETS.md. All three open from a link in the app too.
- **Homebound** (24.7): on the device only. Longest wait first.
- **Services** (24.8): words in tool/rooms/parish.py. A line for `*` is a thing to do and is not read aloud.

24.9 (flyers) was built in stage 5. 24.10 (sister churches) is in stage 9.
Not done: a pastor has not read the services, and no church has tried any of it.
