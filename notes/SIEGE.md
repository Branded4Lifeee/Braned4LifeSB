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

The Website workflow loads it into a D1 database named `branded-4-life-bible-<fingerprint>` (the fingerprint changes only when the data or the script changes), writes a `ready` table last, binds it as `BIBLE` (`web/scripts/bible-binding.mjs`) and, on main, deletes older copies. If loading fails, Siege stays off and the rest of the site is published as usual.

`web/worker/siege/tools.ts` has the ten lookups the model can call: `get_passage`, `search_bible`, `topic`, `cross_references`, `original_words`, `word_study`, `study_notes`, `book_intro`, `dictionary`, `person_place`. The King James stays held back in the United Kingdom, as everywhere else. `web/tests/siege-tools.test.ts` builds a small copy with sixteen books and checks each tool.

`GET /StudyBible/api/siege/status` answers `{"bible": true, "books": 83}` once the database is in place.

## Step 2: asking Siege on the website

- Server: `web/worker/siege/` (`index.ts` routes `/api/siege/status` and `/api/siege/ask`, `model.ts` the look-up loop, `check.ts` checks every verse token and swaps typed quotes for real text, `guard.ts` limits, `prompt.ts` the instructions).
- Models are set in `web/wrangler.jsonc` vars: `SIEGE_MODEL` for questions, `SIEGE_MODEL_DEEP` for "Go deeper". Set the var `SIEGE` to `off` to turn Siege off without a deploy of code.
- Limits: signed out 3 questions a day, signed in 10. The whole site stops at 9,500 of the 10,000 free neurons a day; signed-out questions stop at 85% of that. Counts are in D1 (`siege_use`, `siege_day`, migration 0005); questions themselves are not stored.
- Page: `web/src/lib/siege/` (`Siege.svelte` panel, `answer.ts` turns tokens into chips, never HTML). Conversations stay in the browser (`b4l.siege`).
- Owner step: if the deploy fails on the AI binding, add **Workers AI: Read** (and Edit) to the Cloudflare API token, then re-run the workflow.
