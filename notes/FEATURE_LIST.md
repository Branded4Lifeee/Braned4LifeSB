# Feature list build (started 2026-12-15)

The owner asked for these features, built easiest to hardest, each on both the
website (web/) and the app (lib/) where it applies. This file is the live
tracker: it is updated and committed before each step starts and after it ends,
so another agent can pick up exactly where work stopped.

## Rules for whoever picks this up
- Push straight to main, authored `Branded4Life <help@branded4life.net>`, plain messages, no trailers or mentions of tools. No pull requests, no branches.
- Do not edit .github/workflows/build.yml (another piece of work is moving Android to a committed folder).
- Do not publish an app release (v* tag) without the owner's OK.
- Siege is described only as "an AI trained on the Bible"; never mention models in user-facing text.
- Admin emails only as hashes (SIEGE_ADMINS in web/wrangler.jsonc).
- Our Daily Bread text is copyrighted: write our own devotionals, at most link out to ODB.
- UI: bold, cinematic, polished. Use Impeccable, frontend-design, Emil Kowalski skills and ui-ux-pro-max together (installed in the container only, kept out of git).
- After code changes: `graphify update .` and commit graphify-out/.

## Order and status
Status: todo, doing, done (with commit), blocked (with why).

| # | Feature | Status | Notes |
|---|---------|--------|-------|
| 1 | Follow-up chips (tap-to-ask next questions under Siege answers) | done | notes/SIEGE.md "Follow-up chips". App part reaches phones only with the next release. | |
| 2 | Reading streaks | done | Logic web/src/lib/streak.ts and lib/data/streak.dart (same rules, tested both sides); cards web/src/lib/Streak.svelte (Today, under the reading) and lib/today/streak_card.dart (Today, first row). A day counts after ~20 s on a chapter, marking a chapter or plan day read; the days chapters were first read count too. Reading days are kept on the device only (web kv 'readingDays', app Settings.readingDays); add them to backup and sync in step 20. | |
| 3 | Prayer list and answered archive | done | Tally (answered, waiting, this year, longest wait), "Praying for N days", answered archive by month with "Answered after N days", a moment of thanks on marking answered, and "Pray through the list" (one prayer at a time, dark candlelit page). Web: PrayerJournal.svelte + prayers.ts; app: prayer_journal_screen.dart + pray_through_screen.dart (app journal strings are plain English, as before). |
| 4 | Yearly recap | done | "Play your year": a full-screen story (progress bars, tap/hold, count-up numbers, busiest-month chart, top book, books finished, marks, answered prayer, closing verse) and a 1080x1350 share picture. Web: RecapStory.svelte + Recap.svelte; app: lib/mine/year_story.dart + your_year_screen.dart. Old page stays below the play card. | Exists: web/src/lib/Recap.svelte, lib/mine/your_year_screen.dart; make it a cinematic year in review |
| 5 | Memory verse trainer | done | Added "Type it from memory" (whole words or first letters only, live word-by-word check, score meter, suggested grade), stats (learning, known by heart, due today) and a mastery ring per verse. Web: Memory.svelte + memory.ts checkTyped; app: memory_screen.dart checkTyped, _Stats. | Exists: lib/memory/memory_screen.dart, web/src/lib/Memory.svelte |
| 6 | Sermon notes editor | done | Toolbar (heading, bold, list, quote, add a verse with a check that it exists), outline chips that jump to each heading, word count and minutes to preach, focus mode (dark full-screen writing), Read with verses now shows headings, lists, quotes and bold. Ctrl/Cmd+B and +K on the website. Web: Sermons.svelte + sermons.ts (outline, length, noteBlock); app: sermons_screen.dart + sermon_presenter.dart. | Exists: lib/study/sermons_screen.dart, web/src/lib/Sermons.svelte |
| 7 | Sharable sermons | done | "Share as a link" puts notes up as a 'sermon' share ({date, text}, checked in web/worker/shares.ts); sharing again updates the same link (web kv 'sermonShares', app Settings.sermonShare). The /s/ link opens a styled page with verses written out, Save to my sermon notes and Present (web SharedSermon.svelte via Shared.svelte; app SharedSermonView in sermons_screen.dart via SharedLinkScreen). | Share store: web/worker/shares.ts |
| 8 | Daily devotionals (our own, ODB link only) | done | Worker GET /api/siege/devotional?day=&lang= writes one per day per language into R2 devotionals/<lang>/<day>.json (web/worker/siege/devotional.ts). Website: Devotional.svelte page + DevotionalCard on Today. App: lib/today/devotional.dart (card on Today, DevotionalScreen). ODB is a plain link to odb.org. |
| 9 | Character profiles | done | Built from the 125 Tyndale person articles: a profile with a one-line who, books and passages counted, a 66-book strip lit where they appear, moments to read, family-tree mention (charts.json), Ask Siege, and the article. People grid in Themes and people. |
| 10 | Siege lite (offline Siege) | done (APK builds; download needs a device test) | Owner: "an offline version of Siege". Two parts: (a) lite, no extra download: answer from on-device data (meaning search lib/data/meaning.dart, topics, study notes, word studies) and keep past answers and sermon plans readable offline; (b) owner WANTS the optional "Download offline Siege" (a small on-device model, about 0.4 to 2 GB, opt-in, app only; verses still looked up on the phone). |
| 11 | Study path builder | done | Builder card at the top of Your studies (website Studies.svelte, app lib/study/path_builder.dart PathForge). POST /api/siege/path (web/worker/siege/path.ts) returns title, intro, steps {ref,title,note,question}; counts as one question. Offline: meaning search, 66 books, Bible order. Result is a normal study (edit, follow, share). |
| 12 | Small group guide generator | done | A 'Small group guide' choice in Siege's planner (web SermonPlanner.svelte, app SermonPlanScreen): same /api/siege/sermon pipeline with kind 'group' and groupNote() in web/worker/siege/prompt.ts (welcome, read, observation, meaning with leader answers, live it, pray, going deeper, leader notes), 30 to 120 minutes. Same supporter tier as sermon plans. Saves to sermon notes. |
| 13 | Accessibility mode (dyslexic, screen reader) | done | One "Accessibility mode" switch plus four helps: easier reading (Atkinson Hyperlegible everywhere, wider letters and lines), larger text and buttons, stronger contrast, calm motion. Web: settings.svelte.ts applyAccess() sets html[data-easy/big/contrast/calm], rules in app.css, lib/motion.ts calm() replaces every reduced-motion check, Settings section in Mine.svelte, page changes announced through an aria-live line in App.svelte. App: Settings.easyReading/biggerText/strongContrast/calmMotion, lib/ui/access.dart (MediaQuery: text x1.3, disableAnimations, highContrast), appTheme(easy:, contrast:), reading_font.dart, lib/mine/accessibility_screen.dart (Settings > Accessibility). Every app IconButton already has a tooltip for TalkBack. Tests: test/accessibility_test.dart. |
| 14 | Verse art studio | done | Full-screen studio from the verse tools ("Verse art"): shape (post 4:5, story 9:16, square), six painted backdrops or your own photo, three typefaces, three layouts (centred, lower third, editorial with a giant quote mark), tap words to set them in gold italic, film (vignette and grain), share or save a 1080px PNG. Web: web/src/lib/art/studio.ts (drawing) and ArtStudio.svelte, opened from MarkBar; picture.ts now only shares. App: lib/study/art_studio.dart (paintArt, artPicture, ArtStudioScreen), opened from mark_bar.dart; the old widget-look card (verse_picture.dart, with the Hebrew/Greek) is one tap away in the studio's top bar. Photo picking in the app: Device.openPhoto -> DeviceChannel "openPhoto" (new Kotlin, ACTION_OPEN_DOCUMENT image/*). Tests: web tests/studio.test.ts, test/art_studio_test.dart. |
| 15 | Donations built in | done (waiting on owner's Ko-fi secrets) | Ko-fi webhook POST /StudyBible/api/kofi (web/worker/siege/kofi.ts, migration 0008 donations) checks KOFI_TOKEN and unlocks Siege for every account with the giver's email, or later when such an account first checks. Support card on website (Support.svelte: Settings, locked sermon planner) and app (lib/siege/support_card.dart: Settings, locked sermon plan), shown only once the KOFI_PAGE secret is set (sent to the apps in /api/siege/status as `support`). Owner steps in notes/SIEGE.md. Tests: web tests/kofi.test.ts, test/support_card_test.dart. |
| 16 | Kids mode | todo | |
| 17 | Church mode | todo | Presenter exists (web/src/lib/Presenter.svelte, lib/study/sermon_presenter.dart) |
| 18 | Public study | todo | |
| 19 | Group study rooms with group chat | todo | Rooms (Durable Object, web/worker/room.ts) and group plans (web/worker/groups.ts) exist |
| 20 | Accounts sync everywhere | todo | Accounts and sync exist (notes/ACCOUNTS_DESIGN.md) |
| 21 | Animated map | todo | Owner said "Astra" is GPT Astra 6.3 (another AI); we cannot run it, so build the map in our own code; owner may send visuals made there. Atlas in motion exists in the app (lib/study/atlas_screen.dart) |

## Current step
Starting 16, kids mode: a switch that turns the app into a simpler, brighter space for children (picture stories, short readings, big buttons, Siege answering in a child-friendly way, no open web links), website and app.

## Pushing
The Android build thread asked (2026-12-15) to batch pushes about 20 minutes apart: Build cancels in-progress runs on each push to main, so frequent pushes stop the APK being built. Commit locally and push in batches.

## Open questions for the owner
