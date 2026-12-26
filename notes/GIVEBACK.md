# Give back

Stage 10 of the 100 ideas: the wing `giveback`, six pages, and `/StudyBible/api/give` (web/worker/giveback.ts, migration 0023).

| Page | What it does |
| --- | --- |
| openbooks | What came in, what it bought, with receipts. The owner writes the lines on admin.html, tab Giving |
| sendbible | Four Bibles to buy at a store and have sent, the app as a card, one given by hand, and groups that mail one free |
| lendvoice | A reading of a chapter, sent in |
| inside | A letter for someone in prison. It stays on the phone and is printed |
| seen | Photos from readers |
| nexttongue | A vote for the next language, one for each browser |

- Nothing a stranger sends shows before the owner has let it through (admin.html, tab Giving). `sent_in.state`: 0 no file yet (erased after a day), 1 waits, 2 shows.
- Gifts are closed. The settings refuse to open them until they say who holds the money and where a gift goes. Never write "tax deductible": nobody has said it is.
- The radio's prayers, stories and welcomes use the same table (notes/RADIO.md).

## Send a Bible
- No money passes through the page: the giver pays the store. The store links are plain ones and earn nothing. If they ever do (a store's referral program), the line "We earn nothing from these stores" must go and the page has to say so.
- The picks and the free groups are lists at the top of web/src/rooms/pages/Sendbible.svelte, checked 26 December 2026. Look at the links again every few months: products go out of print, and God's Way Foundation opens its form only at times.
- The card is drawn by `press` (web/src/rooms/print/poster.ts) and its code opens the study Bible.

## Open
- Requests from prisons and shelters: chosen as the step after this page. A chaplain or shelter asks, the owner approves on the admin page, the store ships new paperbacks straight there.
- Who may hold gift money: ask an accountant first.
- A ministry for Bibles and letters inside.
- Nobody has sent a photo or a reading from a real phone yet.
