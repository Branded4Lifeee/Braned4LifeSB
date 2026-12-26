# Sign-up sheets

One small service for every "send a link, everyone writes one line": web/worker/sheets.ts, /StudyBible/api/sheets, tables `sheets` and `sheet_lines` (migration 0021). In the rooms: `sheets('crew')` in web/src/rooms/sheets.svelte.ts.

- No account. The maker's device keeps a key that shows and changes everything; each line's device keeps a key for its line. The server keeps only their SHA-256. Keys go in the body of a POST, never in an address.
- `SHEETS` says for each kind which fields a sheet and a line may have, which must be filled, which only the maker sees (`hidden`; `*` hides every line but one's own), and whether a thing can run out (`room`). A new kind is one line there, and a test.
- A sheet closes on its last day (90 days if none was given, a year at most) and is erased 30 days later (`tidySheets`, daily).
