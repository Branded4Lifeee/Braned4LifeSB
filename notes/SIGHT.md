# Sight and sound (phase 13 of the owner's ideas list)

Owner 2026-12-23: "Start phase 13". Samples came first. On the first voices: "These samples sound too white". On the next: "Black deep". Then chose "Build it, psalms spoken" and, for the website, each part as it is finished. The app release, 2.3.0, was approved the same evening.

| Part | What | State |
|---|---|---|
| F2 | The Gospel of Mark read by a cast, then Ruth, Jonah and John | Mark (78 minutes) on the website and ready in the app; choose the voice "Full cast". Ruth, Jonah and John are still to be recorded |
| F8 | Listen in 3D: ten scenes for headphones | on the website |
| K6 | Word films: ten passages as moving words | on the website |
| K4 | Walk the painting: 66 paintings | on the website, with its voice |
| K5 | Then and now: 86 old photographs of Bible places | on the website |
| F4 | Ten psalms spoken over music (no computer singing) | on the website |

## Voices

- No British or white American voices for these. Jesus, the films, the paintings and the psalms: `deep`. The cast's narrator: `m0`, an East African voice. The others: Damascus and East African voices.
- `tool/voices/cast/`: a short recording for each voice, what is said in it (said.json), and who has which voice in each book (MRK.json). `deep` was designed from a description; `a1` to `a4` are from the Arabic Speech Corpus by Nawar Halabi (CC BY 4.0, name it in the credits); `m` and `f` are from the Swahili recordings of Google's WAXAL corpus (CC BY-SA 4.0, name it too; the short clips here stay under that licence). All are computer voices made by Qwen3-TTS (Apache 2.0) and the pages say so.
- `tool/voices/cast.py` speaks a chapter. It listens to each line with the matcher and makes a poor one again. Who speaks comes from assets/page.db.gz; a wrong speaker is corrected in `BY_HAND` of tool/page/build_page.py.
- Workflow "Cast": `book` records a book, one job to a dozen verses, and publishes it as the voice `cast` in the release `audio-cast`. With `chapters` filled in it publishes nothing and leaves the sound as artifacts, unless `earlier` gives the numbers of the runs that hold the rest; a piece is asked for as `4:1/3`. `lines` records tool/sight/lines.json.

- More books: write `cast/<BOOK>.json`, run the workflow, then add the book's code to `CAST` in web/src/lib/listen.svelte.ts and `castBooks` in lib/voice/voices.dart, and to the words about the voice in both. Machines at GitHub are often taken away after half an hour or so: look at the run, and ask for the missing pieces again with `chapters` and `earlier`.

## Pages

- A new room in Explore, "Sight and sound" (`sight` in web/src/rooms/list.ts): `films`, `scenes`, `psalms`, `paintings` and `then`. Everything else about rooms is in notes/ROOMS.md.
- The pictures are in web/public/pictures, with a small copy of each (`-s.webp`), and the website serves them itself. Pages ask for one by name with `host.sight(name)`. The app fetches it from the website the first time and keeps it (RoomsStore.sight), so the APK does not grow.
- A painting plays by itself with or without its voice. When paintings.json has `long` for one, the page plays `painting-<id>.mp3` and follows the `s` (seconds) of each stop.

## Pictures

- `tool/sight/paintings.txt` and `paintings.py`: the Metropolitan Museum's paintings, only ones its list calls public domain. Every stop was looked at against the picture.

- `tool/sight/photos.txt` and `photos.py`: the Library of Congress's Matson photographs. The tool reads each one's record and stops unless it says "No known restrictions".

## Sound

- What is said is in films.txt, psalms.txt, scenes.txt and paintings.txt; `tool/sight/lines.py` turns them into lines.json, and the workflow "Cast" with `lines` speaks them and leaves `lines-<1..12>.tar` on the release `sight-lines` (made by the workflow, never by hand).
- Unpack those into one folder. Then `films.py`, `psalms.py`, `scenes.py` and `walks.py <lines folder> web/public/pictures [ids]` lay them over music and sounds and write both the mp3 files and the pages' lists (`web/src/rooms/content/films.json`, `psalms.json`, `scenes3d.json`; walks.py adds to `paintings.json`, so run it again after paintings.py). They skip anything with a line missing, and several can run at once. They need numpy, scipy, soundfile, onnxruntime and ffmpeg.
- `ASR_MODEL` is a wav2vec2-base-960h letter model in ONNX form with its vocab.json beside it. It finds when each word is said, which is what lights the words up. A copy is not kept here.
- `mix.py` is the workshop: wind, water, thunder and harp are made from noise and waves there; strings, crowds, weeping, sheep and the lion are CC0 recordings in tool/sight/real (its README names them). The owner found the made-up choir, echoing voices and many voices reading together cheap (2026-12-27): no choir, no `hall`, no `+voices`. `under()` keeps the music and noise well below the voice while someone speaks. After mixing, the letter model still read 93 to 99 percent of the words of each film and psalm, and 84 to 98 of each scene (what it loses are crowds shouting together). Nobody has judged the music by ear yet.
- 3D: third-order ambisonics through hrir.npz (Omnitone and SADIE, both named in the credits). Each scene has a version for headphones (`-h`) and one for loudspeakers. Voices get no room echo anywhere. The app keeps scenes, films, psalms and painting voices under `3-...` (RoomsStore.sight); raise that number when they are mixed again.
- A page that waits for a sound counts its starts (`turn`) and drops one that comes late, or two play at once and echo.

## Word films

- web/src/rooms/films: kit.ts (letters and drawing), film.ts (what a line does: rise, break, drown, burn, soar and so on), scenes.ts (what is behind each film). Everything is drawn on a canvas from the clock of the sound, so a film can stop, jump back and be saved as a video on the device.
