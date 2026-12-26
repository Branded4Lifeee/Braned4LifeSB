# Easy for everyone (stage 4 of the 100 ideas)

Ideas 23.1 to 23.7. (23.8 signed passages and 23.9 learn to read come with stage 8, 23.10 the phone line with stage 11.) A room in Explore, `easy`, pages under /StudyBible/easy/.

- **The one-button Bible** (Onebutton): tap reads or stops, hold and talk. What was said goes to `/siege/hear?for=verse`, is written down and dropped; `spoken.ts` turns the words into something to do (tests/easy.test.ts has the sentences). Commands are in English for now. When it cannot listen it says so and still reads.
- **The picture menu** (Pictures): first tap says the name, second opens. The people to call come from the set-up.
- **Set it up for mom** (Setup): everything chosen is in the link after the #, which a browser never sends to a site. `openUp` in easy.ts takes nothing it does not know. In the app such a link opens the page itself (`roomLinkIn`, also for Two homes and Say it to a person).
- **Pick up where we were**: `Ease.goOn` and `Ease.start` (host.ease). In the app `_easyStart` in lib/shell.dart; on the site App.svelte opens the chosen page instead of Today. A browser may refuse to play before the first tap; the page then waits for it.
- **Plain words** (Plain, POST /siege/plain): a chapter in four to ten easy sentences, kept once made at `plain/1/<lang>/<chapter>.json`. It always stands in a dashed box that says it is not the Bible, above the Bible's own words. Do not show it anywhere without that box.
- **Giant print booklets** (Booklets): 22, 28 or 36 points, through print/plain.ts.
- **The screen reader pass** (2026-12-26): axe-core over 20 main pages and all rooms at phone size. Fixed: spoken greetings and the verse of the day, a map with buttons in it, heading order on four pages, one pale label, pinch zoom on the games page. Left: the games page is a drawing and has no headings. Not yet tried with TalkBack by a blind person.
- Still open: one older person and one who struggles to read, for an hour each.
