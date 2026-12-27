# Radio Branded

Owner 2026-12-25: "make like an [outlaw] christian radio station"; "Do online but setup the foundation for a weekly show on [a local] fm station and our own fm later also". Music and artists later. The FM plan, with sources: https://claude.ai/artifact/GmBf45aR53YGMm2wVTRyrA. Contacting a station, filing or paying needs the owner's OK.

- What plays is worked out from the clock (`web/worker/station/clock.ts`), so everyone hears the same thing and nothing runs when nobody listens. The day runs from 5 AM to 5 AM, station time (UTC-7 all year).
- `/StudyBible/api/station/live.mp3` is one endless MP3 for the site, the app, the car, and any player or transmitter. `/StudyBible/api/station` says what is on. Every recording is mono MP3, 96 kbit/s at 48 kHz without a reservoir: 288 bytes to a frame, so any two join and can be cut at any frame. Keep it so.
- `tool/station/shows.txt` is the week's plan, `spots.json` the station's own lines, `weekly/` the scripts of the weekly show, `said/` the recorded lines. Two hosts, picked by the owner 2026-12-25 (they did not like `deep`): `gravel` has nights, Runaways and prophets and the stories of the weekly show; `roots` has mornings, daytime, and opens and closes the show. `voice` in spots.json and `host | gravel` in a script say who speaks. Their recordings to copy are in tool/voices/cast.
- The workflow "Station" builds everything (`build.py`, `episode.py`) and puts it on the release `radio-1`, with each weekly show also as `radio-branded-weekly-<name>.mp3` at 192 kbit/s, 28:30 long, -16 LUFS, and its cue sheet: that is the file for an FM station.
- A new weekly show: write `weekly/002-<name>.txt`, run the workflow "Cast" with `station` and the release radio-1 (it records what `episode.py --lines` says is missing and leaves lines-1.tar to lines-12.tar there; a person's recording goes in with `voice | file`), put the lines in `said/` as `.ogg` (Opus, 64 kbit/s), run "Station". The script has to leave 4 to 100 seconds for the last music.
- To try it before publishing: serve the folder build.py wrote and run `wrangler dev --var STATION_FILES:http://localhost:<port>`.
- Not offered in the United Kingdom, like the other stations: some pieces quote the King James.
- Owner 2026-12-25: the station names no town or state anywhere, in words or on the air. Times are "station time".
- The weekly show is "The Rough Road" (owner, 2026-12-25; before that it had another name). A new one every Sunday at 4 PM, again on Wednesday at 7 PM, counted from Sunday 27 December 2026 (`since` in build.py); after the last it starts from the first again.
- Owner 2026-12-25: not "outlaw" or "outlaws" anywhere: "idk if we should call it outlaws if we arnt a 1% group". It is the name of a real club. The station says "rough road gospel".
- The shows read the whole Bible between them, once by each of three readers, and take it up every day where they stopped. Making the readings again (workflow "Station" with `readings` ticked, only after shows.txt changes) takes an hour and a half; without it only the station's own words and the weekly shows are made. Files over 1.5 GB are split, and have the time they were made in their names, so that a listener with the last list is not disturbed. The workflow deletes files that neither the new list nor the last one names, and the site asks for the list every ten minutes, so leave ten minutes between two runs.
- The short address, said on the air, is branded4life.net/radio.

## On the radio (stage 11 of the 100 ideas, 2026-12-26)

The wing `onair`: missed, whatwas, dedicate, prayerline, roadstories.

- `api/station` also answers `/shows`, `/show/<name>.mp3` (seeks), `/podcast.xml` (picture: web/public/podcast.jpg), `/next?ref=PSA 23` (the next times in two weeks) and `?back=3` (what was on).
- `blocks` in station.json are hours put over the week's plan: the prayer hour at 10 PM, Road stories on Saturdays and Sundays at 5 PM, and the Spanish hours at 6 AM and 8 PM. `people.py` makes them, run by the workflow "On the air" at 9:10 PM station time every evening. A block without recordings is not there, and the week's plan plays. "Station" keeps them. The two workflows never run together.
- What people record goes to `api/give/sent/prayer|story|hello` and waits for the owner on admin.html, tab Giving. Listen to all of it first: no full names of others, no open court cases, nobody in danger. Someone in danger is called back or prayed for in person, not played.
- "Praying along" is a count for one night, without who.
- The Spanish hours start by themselves when the release `audio-es_alex` has chapters. Rough Road in Spanish waits for the owner's choice of voice.
- The lines `prayers`, `prayed` and `stories` in spots.json have to be recorded with "Cast" (`station`); without them a block starts with the first recording.
- Waiting for the owner: music on the station (16.10); a phone number to call in (23.10), which costs money each minute; sending the page for FM stations to anyone (16.9).

## Songs and the live hour (stage 11 of the complete plan, 2026-12-27)

- **onair/sendsong**: artists send their own song (`api/give/sent/song`, MP3 or M4A, 16 MB). It waits on admin.html, tab Giving; "Play it on the station" puts it on the page at once and in The song hour, Fridays and Saturdays at 9 PM, from the next evening ("On the air" builds the block `songs`). Without a picked song there is no such hour and no music. No covers of songs under copyright.
- The line `songs` in spots.json has to be recorded with "Cast" (`station`); until then the hour starts with the first song.
- **onair/golive**: the owner makes a host code on admin.html, tab Radio. It works for a day, one at a time; "Take the microphone back" ends it within seconds.
- The host's phone makes frames like the station's own (96 kbit/s, 48 kHz, mono, no reservoir, 288 bytes) and posts them every two seconds to `api/station/golive/part/<code>`. worker/onair.ts, one Durable Object, hands them to every open live.mp3. After twelve silent seconds, or End, each listener goes back to the program where the clock is. Players hear it 10 to 20 seconds late.
- `live.mp3` always cuts at whole frames (`TAKE`), so that a host can come in anywhere.
- While someone is live, `api/station` names them alone in `on`, with 45 seconds to go, so that players ask again.
- Tried on a computer with a made-up station and tone, and the page with a test microphone. Not yet from a real phone on the real station.
