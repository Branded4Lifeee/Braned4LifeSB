# Sight and sound (phase 13 of the owner's ideas list)

Owner 2026-12-23: "Start phase 13". Samples came first. On the first voices: "These samples sound too white". On the next: "Black deep". Then chose "Build it, psalms spoken" and, for the website, each part as it is finished. The app release waits for the owner's word.

| Part | What | State |
|---|---|---|
| F2 | The Gospel of Mark read by a cast, then Ruth, Jonah and John | tool written, recording |
| F8 | Listen in 3D: ten scenes for headphones | planned |
| K6 | Word films: ten passages as moving words | planned |
| K4 | Walk the painting: 66 paintings | on the website, to read; the voice is still to come |
| K5 | Then and now: 86 old photographs of Bible places | on the website |
| F4 | Ten psalms spoken over music (no computer singing) | planned |

## Voices

- No British or white American voices for these. Jesus, the films, the paintings and the psalms: `deep`. The cast's narrator: `m0`, an East African voice. The others: Damascus and East African voices.
- `tool/voices/cast/`: a short recording for each voice, what is said in it (said.json), and who has which voice in each book (MRK.json). `deep` was designed from a description; `a1` to `a4` are from the Arabic Speech Corpus by Nawar Halabi (CC BY 4.0, name it in the credits); `m` and `f` are from Google's WAXAL recordings of Swahili (name it too). All are computer voices made by Qwen3-TTS (Apache 2.0) and the pages say so.
- `tool/voices/cast.py` speaks a chapter. It listens to each line with the matcher and makes a poor one again. Who speaks comes from assets/page.db.gz; a wrong speaker is corrected in `BY_HAND` of tool/page/build_page.py.
- Workflow "Cast": `book` records a book, one job to a chapter, and publishes it as the voice `cast` in the release `audio-cast`. With `chapters` filled in it publishes nothing and leaves the sound as an artifact. `lines` records tool/sight/lines.json.

## Pages

- A new room in Explore, "Sight and sound" (`sight` in web/src/rooms/list.ts): `then` and `paintings` so far. Everything else about rooms is in notes/ROOMS.md.
- The pictures are in web/public/pictures, with a small copy of each (`-s.webp`), and the website serves them itself. Pages ask for one by name with `host.sight(name)`. The app fetches it from the website the first time and keeps it (RoomsStore.sight), so the APK does not grow.
- A painting plays by itself with or without its voice. When paintings.json has `long` for one, the page plays `painting-<id>.mp3` and follows the `s` (seconds) of each stop.

## Pictures

- `tool/sight/paintings.txt` and `paintings.py`: the Metropolitan Museum's paintings, only ones its list calls public domain. Every stop was looked at against the picture.

- `tool/sight/photos.txt` and `photos.py`: the Library of Congress's Matson photographs. The tool reads each one's record and stops unless it says "No known restrictions".
