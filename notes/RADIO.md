# Radio Branded

Owner 2026-12-25: "make like an outlaw christian radio station"; "Do online but setup the foundation for a weekly show on [a local] fm station and our own fm later also". Music and artists later. The FM plan, with sources: https://claude.ai/artifact/GmBf45aR53YGMm2wVTRyrA. Contacting a station, filing or paying needs the owner's OK.

- What plays is worked out from the clock (`web/worker/station/clock.ts`), so everyone hears the same thing and nothing runs when nobody listens. The day runs from 5 AM to 5 AM, station time (UTC-7 all year).
- `/StudyBible/api/station/live.mp3` is one endless MP3 for the site, the app, the car, and any player or transmitter. `/StudyBible/api/station` says what is on. Every recording is mono MP3, 96 kbit/s at 48 kHz without a reservoir: 288 bytes to a frame, so any two join and can be cut at any frame. Keep it so.
- `tool/station/shows.txt` is the week's plan, `spots.json` the station's own lines, `weekly/` the scripts of the weekly show, `said/` the recorded lines. Two hosts, picked by the owner 2026-12-25 (they did not like `deep`): `gravel` has nights, Outlaws and prophets and the stories of the weekly show; `roots` has mornings, daytime, and opens and closes the show. `voice` in spots.json and `host | gravel` in a script say who speaks. Their recordings to copy are in tool/voices/cast.
- The workflow "Station" builds everything (`build.py`, `episode.py`) and puts it on the release `radio-1`, with each weekly show also as `outlaws-welcome-<name>.mp3` at 192 kbit/s, 28:30 long, -16 LUFS, and its cue sheet: that is the file for an FM station.
- A new weekly show: write `weekly/002-<name>.txt`, record its lines (`episode.py --lines` lists what is missing, in the form tool/sight/lines.json has for the workflow "Cast"; a person's recording goes in with `voice | file`), put them in `said/`, run "Station". It is on the air within the hour, Sundays at 4 PM and Wednesdays at 7 PM.
- To try it before publishing: serve the folder build.py wrote and run `wrangler dev --var STATION_FILES:http://localhost:<port>`.
- Not offered in the United Kingdom, like the other stations: some pieces quote the King James.
- Owner 2026-12-25: the station names no town or state anywhere, in words or on the air. Times are "station time".
