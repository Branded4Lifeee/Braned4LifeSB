# Long films

The owner's two animated films of the Life of Jesus, one in Japanese and one in English, each over three hours. The owner made them.

- Upload page: branded4life.net/StudyBible/upload (web/public/upload.html), linked from the admin page, admins only. It sends a film in pieces (5 MB, or 16 MB over 1 GB), three at a time, shows the speed, and goes on where it stopped when the same film is chosen again (told by its size). An upload left alone for a week has to start over, because the storage lets it go.
- Server: web/worker/films.ts, under /StudyBible/api/films. The films are in the site's file bucket: `films/<slot>.json` says which file is kept, `films/<slot>-<tag>.mp4` is it. Slots: `jesus-ja`, `jesus-en`.
- Nobody but an admin can watch yet. Next: once both are up, look at size and format (an MP4 with its index at the end starts slowly; a very high bit rate stops on phone data), then one film page with a switch between Japanese and English, on the website and streamed in the app. Nothing goes inside the APK.
- Test: web/tests/films.test.ts.
