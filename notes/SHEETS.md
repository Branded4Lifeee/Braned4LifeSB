# Sign-up sheets

One small service for every "send a link, everyone writes one line": web/worker/sheets.ts, /StudyBible/api/sheets, tables `sheets` and `sheet_lines` (migration 0021). In the rooms: `sheets('crew')` in web/src/rooms/sheets.svelte.ts.

- No account. The maker's device keeps a key that shows and changes everything; each line's device keeps a key for its line. The server keeps only their SHA-256. Keys go in the body of a POST, never in an address.
- `SHEETS` says for each kind which fields a sheet and a line may have, which must be filled, which only the maker sees (`hidden`; `*` hides every line but one's own), and whether a thing can run out (`room`). A new kind is one line there, and a test.
- A sheet closes on its last day (90 days if none was given, a year at most) and is erased 30 days later (`tidySheets`, daily).

## Kinds added in stage 7

- `visitor`: every line is hidden from all but the maker (`hidden: ['*']`).
- `serve`: `many` lines to a device, each with its own key (`mes` in the client). A job in `about.jobs` is `2027-01-03 Doors|2`. `swap` marks a turn on offer; POST /<id>/take gives it to the first who asks and changes its key.
- `desk`: prayer requests, `many`, hidden. `desk` fields (who follows up, done) are written by the maker with POST /<id>/note and never shown to the writer.

## Kinds added in stages 6 to 8 of the complete plan

- `carry`, `secret`, `rally`, `bless`, `altar`, `photos`, `quiz`, `goal`, `roar`, `chap`, `recall`, `campfire`: what each keeps is in `SHEETS`.
- `gone` is after how many days a closed sheet is erased, instead of 30. `pass: 'ok'` keeps a line hidden until the maker says yes. `secret` is a field of the sheet nobody but the owner of the site sees.
- POST /sheets/fire adds one to this hour of the fire that everyone shares. Answers carry `now`, the server's clock, for things that have to happen together.
