# Long films

The owner's two animated films of the Life of Jesus, one in Japanese and one in English, each over three hours. The owner made them.

- Upload page: branded4life.net/StudyBible/upload (web/public/upload.html), linked from the admin page, admins only. It sends a film in pieces (5 MB, or 16 MB over 1 GB), three at a time, shows the speed, and goes on where it stopped when the same film is chosen again (told by its size). An upload left alone for a week has to start over, because the storage lets it go.
- Server: web/worker/films.ts, under /StudyBible/api/films. The films are in the site's file bucket: `films/<slot>.json` says which file is kept, `films/<slot>-<tag>.mp4` is it. Slots: `jesus-ja`, `jesus-en`.
- The page is Who then is this? (`web/src/rooms/pages/Whothen.svelte`, sight/whothen), the film's own title. Everyone can watch: `GET /films/shown` says what there is, `GET /films/<slot>` streams it with ranges. It keeps the place, and changing the voices goes on at the same moment, as both films are 3:10:57 long. Replace a film with one cut differently and that no longer fits.
- Both came as 480 by 270, about 182 MB each, with English words in the picture. A sharper copy can be put in with Replace it on the upload page; the page's "about 180 MB" then has to change too. The credits name the Colloquial Japanese Bible (1954, 1955) and the World English Bible.
- In the app a film fills the screen on its side (lib/rooms/rooms_page.dart, `_fill`); the back button makes it small again.
- Test: web/tests/films.test.ts.
