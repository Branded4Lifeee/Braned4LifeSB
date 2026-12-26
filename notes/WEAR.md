# Wear it (stage 6 of the 100 ideas)

Ideas 17.1, 17.2, 17.4, 17.5, 17.6, 17.8 and 19.10. A room in Explore, `wear`, pages under /StudyBible/wear/. (17.9 free prints is in notes/GIVEOUT.md. 17.7 and 17.10 come with stage 10.)

**What works without a seller.** Every page makes something a person can use at any print shop, for free:
- **Your verse on a shirt** (Shirt): the large words are always one run of the verse's own words (tap the first, then the last), so nobody can change Scripture. `wearable` in print/poster.ts draws ink with nothing behind it; `onCloth` shows it on a color. The saved file is 3600 × 4320 pixels.
- **Stickers and patches** (Stickers): six round or six long to a sheet, or the art for one patch. Never a patch with bars above and below it: those mark club members.
- **A coin you can hold** (Coin): both sides as line art for a maker of metal coins, or paper ones to glue on a washer.
- **Sizes for a group** (Crew): a sign-up sheet by link (notes/SHEETS.md). No money.
- **The story in the collar** (Story): tags with a code that opens /StudyBible/wear/story#<key>; tool/rooms/wear.py has the nine stories. `#DAN.6.22` opens any verse.

**The shop** (parts/Shelf.svelte, content/store.json) shows on top of the shirt page as soon as store.json has something in it, and not before:
`{ "name", "about", "price", "picture" (a file under web/public), "url" (the seller's page), "from", "to" }`. `from` and `to` are days; a thirty-day drop is one with both, and it goes by itself.

**Waiting on the owner:** which art the first road line uses, and an account with the print company. Then: make the products there, put them in store.json, order one sample before telling anyone.
