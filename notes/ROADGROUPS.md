# Road groups

Stage 9 of the 100 ideas: the wing `riders`, nine pages. All but one are sign-up sheets (notes/SHEETS.md) with a link and no account.

| Page | Kind of sheet | Notes |
| --- | --- | --- |
| rideday | `ride` | A stop is "Place|ROM 8:28|note". Erased 7 days after |
| gothome | `home` | `due` is when to ask. `homeTick` runs each minute, once for each sheet: riders who have not tapped are asked, the others are told to call. Only accounts that ticked "Tell my phone" get notes. Riders also get a note from their own phone |
| needhand | `hand` | Closes after a day and is erased the day after |
| near | `near` | Groups and churches. `listed` 1 waits, 2 is on the map; a change sends it back to 1. The owner decides on admin.html, tab Reports. `meet` is given only to the maker and to lines with `yes`. Places are rounded to 0.1 degree on the server. The list goes to the phone whole, so the site never learns where the reader is |
| chain | `chain` | A line is written first and gets a ticket; the recording goes to /sound/<ticket> once. Files in R2 under chain/<sheet>/, swept daily. Joined on the phone |
| adopt | `place` | Counts what people bring (`sums`), not lines |
| sister | `sister` | |
| remembered | `wall` | Photos stay on the phone that added them |
| marks | none | On this phone only (Matthew 6:3), on purpose |

- Migration 0022. `lasts` sheets live as long as their maker opens them once a year.
- `sheetPage(kind, path)` in web/src/rooms/sheets.svelte.ts is what every such page shares.
- The map's lines are Natural Earth 1:110m (public domain), thinned: web/src/rooms/content/world.json.

## Open
- Nobody has ridden with it. One real group should plan a ride, go, and tap home.
- The map of groups is empty until people send them in and the owner says yes. Churches from the public map: notes/CHURCHES.md.
- Notes to phones were tested in code only.
