# Siege

Siege is the Bible teacher built into the website and the Android app: it answers questions from the app's own Bible data, plans sermons, and (signed in, with permission) remembers what matters. The owner approved the design on 2026-12-15. It is built in steps, each its own pull request:

1. Bible data on the server and the lookup tools (this step).
2. Ask Siege on the website: chat, tappable verses, limits, free models on Cloudflare Workers AI.
3. Sermon planner, with a paid model and the free models as fallback.
4. Memory and conversations in the account.
5. Siege in the Android app.

## Rules every step keeps

- Siege never types Scripture itself. It writes reference tokens such as `ROM.8.28-30` and the app shows the real text from its own data. The server checks every token.
- Everything it looks up is read-only and public Bible data. Tools never take a user id from the model.
- New interface text goes through `t()` with all five translations.
- Model names, the paid service's address and its key live in GitHub secrets and Worker variables, not in the code.

## Step 1: the Bible database

`tool/build_siege_db.py` builds one SQLite database from `assets/*.db.gz` (main text, other translations, cross-references, original words, lexicon, Matthew Henry, Jamieson-Fausset-Brown, Easton, Smith, Tyndale notes and introductions, Nave's topics, people and places). About 140 MB with the search index. `web/worker/siege/fts.sql` adds the full-text index of the main text.

The Website workflow loads it into a D1 database named `branded-4-life-bible-<fingerprint>` (the fingerprint changes only when the data or the script changes), writes a `ready` table last, binds it as `BIBLE` (`web/scripts/bible-binding.mjs`) and deletes older copies.

Loading costs D1 rows written: about 1.2 million rows plus their indexes and the search index, roughly 3.5 million. The free plan allows 100,000 a day, and going over stops every D1 query on the account (sign-in, groups, Siege) until 00:00 UTC. On 2026-12-15 one full load and three failed half loads (each retried by the next deploy) went far over. So the workflow never loads it by itself: it happens only when the Website workflow is run by hand on main with "Load Siege's Bible data" ticked. Every other run binds the copy whose fingerprint matches, or else the newest copy there is (with a notice that the data has changed). A failed load deletes its half-loaded copy at once and keeps the one before. Before ticking it on the free plan, expect sign-in and Siege to stop for the rest of that UTC day; on Workers Paid it costs nothing extra (50 million rows written a month are included).

`web/worker/siege/tools.ts` has the ten lookups the model can call: `get_passage`, `search_bible`, `topic`, `cross_references`, `original_words`, `word_study`, `study_notes`, `book_intro`, `dictionary`, `person_place`. The King James stays held back in the United Kingdom, as everywhere else. `web/tests/siege-tools.test.ts` builds a small copy with sixteen books and checks each tool.

`GET /StudyBible/api/siege/status` answers `{"bible": true, "books": 83}` once the database is in place.

## Step 2: asking Siege on the website

- Server: `web/worker/siege/` (`index.ts` routes `/api/siege/status` and `/api/siege/ask`, `model.ts` the look-up loop, `check.ts` checks every verse token and swaps typed quotes for real text, `guard.ts` limits, `prompt.ts` the instructions).
- Models are set in `web/wrangler.jsonc` vars: `SIEGE_MODEL` for questions, `SIEGE_MODEL_DEEP` for "Go deeper". Set the var `SIEGE` to `off` to turn Siege off without a deploy of code.
- Limits: signed out 3 questions a day, signed in 10. The whole site stops at 9,500 of the 10,000 free neurons a day; signed-out questions stop at 85% of that. Counts are in D1 (`siege_use`, `siege_day`, migration 0005); questions themselves are not stored.
- Page: `web/src/lib/siege/` (`Siege.svelte` panel, `answer.ts` turns tokens into chips, never HTML). Conversations stay in the browser (`b4l.siege`).
- Owner step: if the deploy fails on the AI binding, add **Workers AI: Read** (and Edit) to the Cloudflare API token, then re-run the workflow.

## Step 3: sermon plans

- `POST /api/siege/sermon` (unlocked accounts only, 3 a day): topic and/or main passage, who will hear it, minutes. Siege studies first (passage, notes, cross-references, original words), then writes a plan with fixed sections: title and big idea, introduction, context, two to four points (text, meaning, supporting passage, illustration to adapt, application), gospel, conclusion, closing prayer, small-group questions, notes for the preacher.
- Model: the paid service when its secrets are set and this month's spend is under the cap (`worker/siege/paid.ts`), otherwise the free models (the deeper one, then the everyday one). If the paid service fails or declines, the free models take over.
- Secrets (GitHub > Settings > Secrets and variables > Actions; web.yml passes them to the Worker): `SIEGE_API_URL` (the service's messages endpoint), `SIEGE_API_KEY`, `SIEGE_API_HEADERS` (JSON of any other headers the service needs), `SIEGE_MODEL_SERMON`, `SIEGE_PRICE_SERMON` ("in,out" dollars per million tokens), `SIEGE_MONTHLY_CENTS` (cap; default 1000). Optional richer plans: `SIEGE_MODEL_SERMON_RICH` and `SIEGE_PRICE_SERMON_RICH`; when set, the planner offers a "Richer plan" box. Spend is counted per day in `siege_day.cents`.
- Page: "Plan a sermon" in the Siege panel (`SermonPlanner.svelte`). "Save to sermon notes" saves it as an ordinary sermon note (plain text, verses written as references), so backups and sync carry it.

## Step 4: memory

- Signed in only, and only with "Let Siege remember things" on (Siege settings). Siege may call the `remember` tool once per answer; the fact is stored as pending (`siege_memory`, migration 0006) and the answer shows "Siege would like to remember: … Keep / No thanks". Nothing is kept without Keep. A server filter drops private topics, and nothing is proposed from a message where someone may be in danger. Pending facts are cleared after a week.
- The 15 most recently used kept facts and the titles of the last 3 conversations go into the request note.
- Conversations are saved to the account (`siege_conv` list, files at `siege/<user>/conv/<id>.json`, newest 100 kept) and pulled onto other devices; ones made before signing in are moved in.
- Routes: `/api/siege/memory`, `/memory/<id>/keep|drop`, `/convs`, `/convs/<id>`. The account download includes Siege's data; deleting the account removes it.

## Unlocking (supporters)

Everyone can ask Siege on the quick model (`SIEGE_MODEL`). Accounts the owner unlocks, for example after a donation, get the heavy model (`SIEGE_MODEL_DEEP`) for every question, "Go deeper" and sermon plans. The list is the `siege_access` table (migration 0007); the code is `web/worker/siege/access.ts`.

The owner unlocks and locks accounts at `/StudyBible/admin` (`web/public/admin.html`): search by name, email or account id. Who is admin is `SIEGE_ADMINS` in `web/wrangler.jsonc`: account ids or `sha256:` hashes of `b4l admin <email>` (lower case), so the addresses are not readable in the code. An email counts when it is the account's checked email or the email of its Google sign-in. Admins are always fully unlocked.

**Full unlock: no daily limit** (owner, 2026-12-23: "full unlcok siege to have no daily limit like me the owner or whitelist like system"). Three levels, `tierOf` in `access.ts`: free, unlocked (heavy model, daily limits stay) and full (no daily limit; `siege_access.full`, migration 0015). It is a closed list: only an admin can put an account on it, with the Locked / Unlocked / Full buttons on the admin page, and Ko-fi gifts only ever give an ordinary unlock. Full accounts also pass the site's own 9,500 stop, so use past the free allowance may be billed if the hosting account is on a paid plan; the monthly cap on paid sermon plans still holds. Their use counts in `siege_day`, so heavy use can make Siege rest for others. `left` then says `unlimited: true` with 999 for apps that only know numbers. Any new Siege feature with a daily count must check `tierOf(...) === 'full'`.

### Ko-fi gifts unlock on their own

`web/worker/siege/kofi.ts`, migration 0008 (`donations`). Ko-fi posts each gift to `https://branded4life.net/StudyBible/api/kofi` (a form whose `data` field is JSON with `verification_token`, `email`, `amount`, `currency`, `from_name`, `kofi_transaction_id`). The token must match the Worker secret `KOFI_TOKEN`; until it is set the route answers 503 and Ko-fi retries. A gift is kept once per transaction id, and every account with that email (checked email or Google sign-in) is unlocked with the note "Ko-fi 5.00 USD on 2026-12-16 from Name"; an account the owner already unlocked keeps its note. An account made later with that email is unlocked the first time `isUnlocked` runs for it (`claimGifts`).

The Support card (web `Support.svelte` in Settings and the locked sermon planner; app `lib/siege/support_card.dart` in Settings and the locked sermon plan screen) shows only when the secret `KOFI_PAGE` (a `https://ko-fi.com/<name>` link) is set; `/api/siege/status` hands it to both apps as `support`, and the app keeps it in `Settings.supportPage`.

Owner setup (phone is fine): GitHub > Settings > Secrets and variables > Actions > add `KOFI_PAGE` (the Ko-fi page link) and `KOFI_TOKEN` (the verification token on Ko-fi's API page, ko-fi.com/manage/webhooks, under Advanced). On that same page set the webhook URL to `https://branded4life.net/StudyBible/api/kofi`. Then run the Website workflow (or push anything).

## Threads and the brain

Rebuilt 2026-12-23 at the owner's word: the brain must show what Siege really does, with about 20 areas in plain names (never anatomy), and nothing may glow for show.

- `worker/siege/threads.ts`, `swarm()`: before the first model turn the lookups run in waves, side by side within a wave. First what the question plainly needs (its passages, notes, cross-references, original words, word and meaning searches, topics, people, dictionary); then the verse most lookups agreed on is studied (`agreed`, weighted votes); then its key original word; then it looks again, with other words, for whatever came back empty (`holes` in `mind.ts`). A greeting sends none. The findings go to the model as one system note (`researchNote`, capped at `MOST_RESEARCH`).
- Budget: the database allows 50 reads for one request on the free plan. A question uses about 18 to 26; `sparing()` stops at 38 (90 for Go deeper). Count again when adding a lookup.
- `worker/siege/mind.ts`: which areas each lookup is work for (`AREAS_OF`), what a question asks and how it feels (`understand`), where Christians differ (`differsOn`), and the five thinkers.
- The five thinkers (Setting, Languages, Whole Bible, Pastor, Skeptic) each read the findings and hand in a short note before the answer is written, all at the same time. They run ONLY for the owner's account (`isAdmin` and full), at the owner's word. Each question then uses six model calls instead of one, from the same daily allowance everyone shares. They never run when someone may be in danger.
- `thread` events: `id`, `state` start|end, `text`, `values`, and now `areas` (codes) and `from` (the threads whose findings set it off). Older apps ignore the new fields; an older server's line still picks an area (`firedBy`, `Fired.of`). `done` carries `took` with the count of lookups and thinkers.
- `Mind` (web `brain.ts`, app `siege_brain.dart`) turns those events into light: areas swell and fade, sparks run along the path between the areas that set each other off, and lookups too quick to see are shown in their real order, slowed down. While the answer is written the light runs from thinking to choosing words to writing. Courses, Weigh and Spar get no events, so they show Thinking only.
- Growth: each use of a path is counted on the device (web `siege-paths` in localStorage, app `siege.paths`), and worn paths show stronger. It is not sent anywhere.
- Drawing: web `brainGL.ts` (90,000, 38,000 or 15,000 points by device, dropping a level when frames run slow; stops off screen; still for less motion). App: the same shape with 10,000 points on drawRawAtlas, worked out in an isolate, halved when frames run slow. Both place language on the left (z below 0). Change areas, places, paths or colours in both files; `test/siege_test.dart` checks the app against the website's numbers.

## Finishing without the page

Each question and sermon plan carries a random job id (`x-siege-job`). The
Worker hands it to a `SiegeJob` Durable Object (worker/siege/job.ts), which
runs it in an alarm, so it finishes even when the phone locks or leaves the
app. Every event is kept in order; a page that lost its connection asks
`GET /api/siege/job/<id>?from=<events seen>` for the rest. Jobs are deleted an
hour after they finish. Without the binding (tests, local) the job runs in the
Worker as before. The brain's stages also come from the server: "Thinking…"
before each model turn, "Writing the answer…" on the last one, and "Checking
every verse…" before the verse check.

## History holds sermon plans

A finished sermon plan is added to Siege's History as a conversation of two
lines (passage and topic, then the plan), both marked `sermon: true`, and
synced to the account like any conversation (`rememberPlan` in
web/src/lib/siege/siege.svelte.ts, `_rememberPlan` in
lib/siege/siege_service.dart).

## How Siege describes itself

The owner's rule: Siege is "an AI trained on the Bible". User-facing text and
the system prompt never mention models or model names.

## Follow-up chips (2026-12-15)

The system prompt asks Siege to end each answer with one line `NEXT: question | question | question`. `web/worker/siege/next.ts` (`splitNext`) cuts that line off before the verse check, so nobody sees it, and the `done` event carries the questions as `next` (up to three). The website (`Said.next` in siege.svelte.ts, `.next` buttons in Siege.svelte) and the app (`Said.next`, `nextQuestions`, `NextQuestions` in lib/siege/siege_screen.dart) keep them with the answer and show them under the newest answer only; a tap asks that question. Older answers and older app builds simply have none. Sermon plans have no follow-ups. Test: web/tests/siege-next.test.ts, test/siege_test.dart.

## Siege lite and offline Siege
- Siege lite (website and app): when the server can't be reached, ask() answers from the device: refs in the question with Tyndale notes, a person article, meaning-search verses. Web: web/src/lib/siege/lite.ts (askLite in siege.svelte.ts). App: lib/siege/siege_lite.dart via Siege.lite (set in shell.dart). Answers carry `lite: true` and show a "Siege lite, offline" tag. siege.on is remembered (web localStorage b4l.siege.on, app Settings.siegeOn) so Siege still opens offline.
- Offline Siege (app only, opt-in): lib/siege/offline_siege.dart downloads Qwen2.5-1.5B-Instruct q4_k_m GGUF (Apache-2.0, 1,117,320,736 bytes, sha256 6a1a2eb6…407e) from Hugging Face into app support dir, resumable, and runs it with the llamadart package (llama.cpp, CPU only; pubspec hooks.user_defines trims the native runtime). Siege.offline streams the answer; context = liteContext() (lite findings with verse text). Answers carry `device: true`. Download / Pause / Remove card in Siege settings. User-facing text never names the model.

## Siege's voice (phase 9 of the ideas list)

The owner's rule (2026-12-22): never the phone's or browser's own voice. The owner picked the voice from a sample of four: `am_fenrir`, speed 0.93. If the voice cannot run, Siege stays silent and the answer is read.

- The voice is made on the person's device, so it costs nothing and the answer is not sent anywhere. Cloud speech was ruled out: one answer would use about a quarter of the free daily allowance.
- Website: `web/src/lib/siege/voice/`. `spoken.ts` turns an answer into short pieces (chips become spoken names, quoted verses are read in full), `sounds.ts` turns text into the voice's sounds, `speaker.worker.ts` makes the sound off the page, `voice.svelte.ts` fetches and keeps the files (93 MB, once, after the person says yes), plays the pieces in order, and uses up to three workers so the voice keeps ahead. English only for now.
- `GET /api/siege/voice/<file>` gives the files: from R2 (`siege-voice/`) after the first time, one fixed version.
- Talking (`Talk.svelte`, `ear.ts`): records a 16 kHz WAV of at most 45 seconds, ends about 1.3 seconds after the person stops, `POST /api/siege/hear` turns it into words, then the normal question runs with `spoken: true` (a short answer made to be heard), it is said aloud, and it listens again. After an answer with helplines it stops and waits.
- Limits: 8 spoken questions a day signed out, 40 signed in (`siege_use.hears`, migration 0016), and each one is also a normal question. Recordings are never kept. About 47 neurons a minute of speech.
- Measured on one processor thread: 1.2 seconds of work for each second of speech, which is why sentences are made side by side.
- Tests: `web/tests/siege-voice.test.ts`.

### Gravel (2.19.0)

The owner's choice (2026-12-26): in English Siege is Gravel, the radio's host. Spanish stays Alex. The owner's rules: the files come once and are kept, nothing has to stay running anywhere, no paid credits, and nothing in the app or on the website names what the voice is made with, the About page included. The licence (CC BY 4.0) asks for the maker to be named, so the notes of the release siege-gravel-1 do that, beside the files. Keep them.

- `tool/voices/live/build.py` makes the files, from fixed versions and `gravel.f32`, what the engine heard in the first ten seconds of `tool/voices/cast/gravel.flac`, and `check.py` holds them against the sizes and sums in the code. The workflow "Gravel" does both and puts them on the release siege-gravel-1. **Run it before a website or an app that wants them goes out.** The site fetches from there into R2 the first time, and gives them at `/api/siege/voice/gravel-*`. A changed file needs a new number in its name.
- Each sentence is made whole and alone, with 0.6 s after it. The engine puts breaths into pauses, so `clean` silences what is quiet and gives commas their time. Numbers are written out in words first. `spoken`, `clean` and the numbers exist twice, in `web/src/lib/siege/voice/` and `lib/siege/voice/`: change both, the same cases are in both tests.
- Website: `gravel.worker.ts` runs as two workers, one that decides the sound and one that turns it into a wave, so it keeps ahead of itself on two slow cores.
- App: `gravel_store.dart` fetches and checks the files, `gravel_maker.dart` runs the engine (package `sherpa_onnx`) off the main thread, `gravel.dart` plays the sentences in order, and Kotlin's `Speech` (Sounds.kt) makes them heard. The engine wants a 73 MB part that listens to a voice to copy; `gravel.onnx` stands in for it and always answers "Gravel".
- The page `/StudyBible/siege-engine` still does the listening, sermons and Spanish. Apps up to 2.18 speak through it, so it keeps the older English voice for them (`speakAsBefore`). Never remove it.
- Since 2.20.0 Gravel also says what the device's voice said, once his files are there: `web/src/lib/speech.ts` (`say`) and `lib/voice/house_speech.dart`. Words said slowly for learning, languages other than English (and Spanish on the website), Hebrew and Greek, and a phone voice someone picked keep the device's voice. The files are offered once.
- Measured on two server threads: about twice as fast as speech in the app's engine, about 1.4 times in a browser. Not measured on a phone.

## Courses, Weigh it in Scripture and argue with me (phase 9: B13, B2, B9)

Server: `web/worker/siege/studio.ts` (what is asked for, and how the answer is read back) and `makeInStudio` in `index.ts`. Siege writes lines of a fixed shape ("SIDE A:", "DAY:", "QUIZ:"); lines that do not fit and passages this Bible lacks are dropped, every verse goes through `check.ts`, and a trial with only one side is refused. Page: `web/src/lib/siege/studio/`. Tests: `web/tests/siege-studio.test.ts`.

- **Weigh it in Scripture** (`POST /trial`, `Weigh.svelte`): a question Christians answer differently, with two views side by side: what each holds, three passages, a hard question for it and its answer; then what they share and what the Bible says plainly. It began as a courtroom with a jury, scales and a verdict; the owner was "conflicted" and said "Remove the jury verdict thing" (2026-12-23), so nothing asks people to vote on Scripture: keep it that way. What all Christians confess is never shown as an open question: a one-word question to the model sorts it first (`sortNote`), and Siege answers it (`CORE`, `PROOF`) and offers to practice in "Argue with me". The passages are read and each line about them is written again with their words in view (`proveTrial`), because models misremember verses. Questions that ask for a case for harm are refused kindly.
- **Argue with me** (`POST /spar`): Siege plays the skeptic, three levels, six answers at most, then a score out of ten for Scripture and for kindness, a stronger answer and the verses that would help. Turns are small, so they have their own daily count (`siege_use.spars`: 8 signed out, 40 signed in); only the score counts as a question. Words that suggest danger stop it and show the helplines.
- **Courses** (`POST /course`, `/lesson`, `/exam`): 5 to 21 days. Each day's lesson is written when it is opened, with three questions. A question answered wrong comes back the next day, any other after a week (a first part of B10). Kept on the device (`siegeCourses`), not synced yet.
- Each trial, course plan, lesson, test and score counts as one of the day's questions. Everyone can use all three; supporters get the heavy model, as with questions. The owner has not decided on another split.
- Only tried with stand-in answers so far: try each once with the real models after the first deploy and tune the wording in `studio.ts`.

## Speed (owner, 2026-12-23: "siege is slow really all around")

A simple question took 48 seconds on the live site and a trial over 100, because the models reason silently before they answer. `quickly()` in `model.ts` turns that off (asked again without the setting if a model refuses it); "Go deeper", sermon plans and the devotional keep it (`think`). Ordinary answers use at most three rounds of lookups, a study path two, two views, courses and scores none, since the likely lookups are already done first. Answers are streamed: each paragraph goes through `check` and out as a `delta` once written, and `done` still carries the whole checked answer. `took` in `done` and in the studio's answers has the milliseconds, rounds and tokens written, for timing the live site.

When the service is full for a moment (error 3040, or no first word in 12 seconds) the same question goes to a stand-in model (`STAND_IN`). Only 3036, the used-up daily allowance, makes Siege say it is resting until tomorrow; before 2026-12-23 a full moment said that too. The studio's requests carry `APP_TASK`, because the model declined some tests and trials as "coursework".

## The rest of phase 9 (2026-12-23, owner: "Finish phase 9")

Server: `web/worker/siege/extras.ts` and `library.ts`. Page: `web/src/lib/siege/more/`, `map/`, `sermon/`. Tests: `web/tests/siege-more.test.ts`, `siege-more-page.test.ts`. Translating and pictures have a small daily count of their own (`siege_use.extras`, migration 0017: 6 signed out, 30 signed in); a sermon's notes count as one question. Full accounts have no limit.

- **The whole library (B20)**: in Siege's settings, "Books Siege may use": the 66 books (as before), with the Apocrypha, or all 232. It goes with each question as `settings.library`; a search that names no scope looks there, always giving the 66 the larger half. Every book outside the 66 carries its kind, told to the model by the lookups (`kindOf`) and shown under the answer by the page (`fromOutside`), so the label never depends on the model. Kids mode always keeps to the 66. Codes of up to seven letters are read now (IGEPH, AJ18).
- **Two languages (B18)**: "Another language" under an answer puts it into one of the site's six languages (`POST /translate`). Every verse mark must come back unchanged or it is asked again, and quoted verses come from the real Bible in that language, never from the model. Kept with the answer. Someone who writes in another language than the page is answered in it.
- **Study memory (B10)**: an answer may end with `KEEP: question | answer | [[ref]]`, cut off by `splitCard` (`next.ts`) and sent as `card`. It lives in the conversation, so it syncs and is deleted with it, and comes back after 1, 3, 7, 16, 35, 90 and 180 days (`more/study.ts`). Never for kids, spoken questions or danger. A switch in settings turns it off.
- **Which verse is this? (B7)**: a picture made small on the device (which also drops where it was taken), read once (`POST /see`), never kept. The model's guess is checked: the words on the picture are compared with the verse in two translations and looked up in the Bible, and a place written on the picture wins.
- **Listen to a sermon with me (B8)**: listening is done on the device (`sermon/ears.ts`, 78 MB once, from `GET /voice/ears-*`), because writing down forty minutes on the server would take about a fifth of everyone's free day. `stretch.ts` cuts at pauses; if the device is slower than the preacher, it catches up after. Words are saved as they come (`siegeSermon`), sent once for the notes (`POST /outline`), and the notes can be saved to Sermon notes. Measured on one processor thread: about 7 seconds of work for 30 seconds of speech.
- **Kids ask out loud (J5)**: a big button on the kids' Today opens Talk; answers follow kids mode. In kids mode Siege hides the grown-up tools.
- **Your map (B14)**: everything asked, as clusters that grow in the order they were asked. Made on the device from the conversations (`map/map.ts`): a question joins a cluster when they share key words or chapters, else it begins a new one.

## Phase 9 in the app (2026-12-23)

Every page of phase 9 is a Flutter page in `lib/siege/`, asking the same server: `siege_courses.dart`, `siege_weigh.dart`, `siege_spar.dart`, `siege_see.dart`, `siege_study.dart`, `siege_map.dart`, `siege_library.dart`, `siege_sermon.dart`, `siege_talk.dart`, with what they share in `studio_parts.dart`. `Siege.make`, `show` and `inAnother` (siege_service.dart) do the calls and throw a `StudioError`. Conversations keep the same shape as the website's (`refs`, `card`, `other`), so study cards and translations follow the account. Tests: `test/siege_more_test.dart`.

- **The voice and the ears are the website's own**, so the app stays small and there is one voice to look after. `siege_engine.dart` opens `/StudyBible/siege-engine` (`web/siege-engine.html`, `web/src/engine.svelte.ts`) in a web view one dot in size, laid over the app because a page that is nowhere on the screen is put to sleep. Dart calls `window.siege.say(...)`, `ask()`, `listen()` and so on; the page answers through the `App` channel in JSON (listed at the top of engine.svelte.ts). **Change that page with care: installed apps use it.**
- The voice's 93 MB and the ears' 78 MB are kept in the web view. `web/public/siege-sw.js` minds only that page and keeps its parts, so a sermon can be written down with no signal once the files are there.
- The phone is asked for the microphone by the app, then the page may use it. Kotlin's `stayOn` (DeviceChannel.kt) keeps the screen on while talking or listening to a sermon.
- Leaving Siege closes the engine and frees its memory, unless a sermon is being heard. If the voice cannot start, Siege stays silent: the phone's own voice is never used.
- Since 2.19.0 English is said by the app itself (see Gravel above).
- Talking shows only with English menus, as on the website.
- Not tried on a real phone yet: speed of the voice and of sermon listening, and the microphone inside the web view.
