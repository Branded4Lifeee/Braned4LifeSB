# Things to hand out (stage 5 of the 100 ideas)

Ideas 17.9, 18.1, 18.4, 18.7, 22.1, 22.9, 24.9, 25.7 and 25.8. (25.5, the inside edition, is built and waits for a ministry: notes/INSIDE.md.) A room in Explore, `giveout`, pages under /StudyBible/giveout/. Words in tool/rooms/giveout.py, verses taken from the Bible by reference when a page is drawn.

- **The press** (web/src/rooms/print/poster.ts): `press` is ink on white paper, to print; `screen` is light on dark, for a post (1080 × 1350) or a slide (1920 × 1080). The large words are cut into one to four lines that each fill the width (`setLarge`), like wood type. An engraving is turned to pure ink (`inked`), so it prints sharp and cheap. `FACES` says where the faces are in pictures that would otherwise be cut at the neck. `card` and `tenUp` make ten business cards to a Letter or A4 sheet; `folded` is one sheet printed on one side and folded twice.
- **Free posters and tracts** (Prints), **A flyer in a minute** (Flyer), **Pocket cards** (Streetcards, six languages from street.json; the Spanish ones open /es), **The shelter kit** (Shelter, one PDF).
- **The road captain's sheet** (Captain): kept on the device, medical notes never in what is sent, one button erases it. It warns when the way between fuel stops is over 80% of the smallest tank.
- **Bless the bikes** (Bikes) and **Start a group** (Startgroup): read on the phone or printed.
- **First 30 days home** (Homeagain): a Course. The overdose warning and the crisis line stand before the first day; keep them there.
- **The front page in Spanish**: /es is made at build time by web/scripts/landing.mjs from landing/index.html and scripts/landing.es.json. Change a line in the English page and the build fails until its Spanish is changed too. Phones set to Spanish go there from /; "English" there leads back and is remembered for the visit. Links to the study Bible from /es set its language to Spanish.
- Still open: someone who has been through release to read Homeagain, a Spanish speaker to read /es.
