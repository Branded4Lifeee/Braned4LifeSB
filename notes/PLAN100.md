# The complete build plan, stage by stage

The owner's plan of 100 ideas in 11 stages. Every page here is a room (notes/ROOMS.md): `tool/rooms/add_page.py` puts a new one in every list from one JSON file.

## Said aloud
- `web/src/rooms/aloud.ts`: `spoken(name, words)` plays a recorded line from web/public/pictures/<name>.mp3; when there is none, or the page is in another language, the live voice says it.
- What Gravel and Roots say is in `tool/rooms/live.py` and `said.py`. The workflow Cast (what: rooms, release: rooms-said) records whatever has no mp3 yet and is not in `said-done.txt`.

## Stage 2, get noticed
Before the ink (wear/ink), Jericho (life/jericho), The mirror (life/mirror). The mirror shows the camera on the device and keeps nothing.

## Stage 3, stay clean (wing sober)
- hour, calls, sit, pulse, payday, places, clear, ninety, lie, chip, scar, stone. The door has a section "Before it comes".
- **Who to call** has a button for the home screen (PersonWidget.kt) and a night watch, a sheet of kind `watch`.
- **Places to stay away from** (StayAway.kt): Android watches the places itself; needs "Allow all the time". One word an hour at most. Nothing is sent.
- **Heartbeat psalm** (pulse.ts): red light through a finger, steady only after a few beats. It is for calming down, never for health.
- **Answer the lie** has a stop button the whole time and leads to a person. Keep it that way.
- **Chip night** is a sheet of kind `chip` with sound; only its maker hears the lines.
- Ask someone long in recovery to read these pages. Nobody has yet.

## Stage 4, coming home (wing giveout, door section "Coming home")
- countdown, court, papers, job, opendoors, lift, firstpay, mailkept, firstweek, bymail, porch, jubilee.
- Sheets of kind `lift`, `first`, `porch` and `open`. `open` is listed: the owner looks at each on admin.html, tab Reports.
- **Siege by mail** and the practice interview use POST /siege/help/<which> (worker/siege/more.ts, `HELPS`): an answer in named parts, never a chat. `lead`, `visit`, `sermon`, `notes`, `hard`, `see`, `write` and `handout` are there for stage 9.
- The porch lamp is a widget (PorchWidget.kt); it opens the page and is turned on and off there.
- Papers are general, not legal advice. Someone who has been through release should read all twelve pages.

## Stage 5, ride together (wing riders, door section "While you ride")
- **pack**: a sheet of kind `pack`. POST /sheets/<id>/at writes my line and answers with everyone's, every 15 seconds; its own limit (`riding`). Positions replace each other. A recording is a line's sound, at most 20 seconds; the station waits meanwhile (`host.ride('soft')`, then `'loud'`). The page has to stay open: there is no service in the background.
- **wayweather**: worker/way.ts. Towns in web/public/towns come from GeoNames (npm all-the-cities, CC BY 4.0), the forecast from MET Norway (CC BY 4.0). Both are named on the page; keep that line, the licences ask for it. Not in the app's files: both need a connection.
- **ridelog**, **stones**: on the device only. Stones are a second list in StayAway.kt (`kind: 'stones'`), one word per stone in twelve hours.
- **enginepsalm**: rumble.ts finds the lowest steady note between 25 and 180 a second.
- **leftcard**, **roadbible**: parts/Passed.svelte, kinds `passed` and `bible`; places to 0.1 degree.
- **riderdown** is a button and says so. Noticing a crash by itself waits until a real group has ridden with it.
- Ride mode (heart/helmet): the next button of a headset reads a verse while the station plays (`host.ride('taps')`).
- Done when one real group has ridden with it. Nobody has yet.

## Stage 6, walk with someone (wing parish, door section "Your group")
- mentor, beforementor, fiveparts, baptism, breakfast, womenstable: on the device, words in content/mentor.json.
- **carry** and **secretgood** are sheets. In secretgood the draw is told only to who drew; the maker cannot see it either.
- A pastor should read the baptism lessons and Before you mentor.

## Stage 7, church and gatherings (door section "At a gathering")
- Sheets of kind `rally`, `bless`, `altar`, `photos`, `quiz`, `goal`, `roar`, `chap`. `chap` is listed: the owner looks at each on admin.html, tab Reports, and calls who vouches first. Photos wait for the leader's yes (`desk: ['ok']`).
- The rally page works without signal once it was opened. Try it at one real event.

## Stage 8, live the story (wing world, door section "Live the story")
- **manna** is gone by noon and does not come back. **daybreak** uses sun.ts for sunset and sunrise where the phone is.
- **thecall**: four notes `ring.0` to `ring.3`, at times nobody is told; RoomNotes.kt rings as a call does.
- **nobible** closes the Bible in the app too (TakenScreen around the reader, shell.dart) until the week is over or the reader ends it.
- **livingfire**: one sheet for everyone, `livingfire01`, with counts by the hour (POST /sheets/fire); kept 48 hours.
- **campfire**: phones in a circle play one part each, by the server's `now`.

## Stage 9, Siege goes further (wing daily, door section "Let Siege help")
- Every page is parts/Helper.svelte with one of the `HELPS` in worker/siege/more.ts. Pictures go through parts/Looksee.svelte.
- **mynotes** shows the notes before anything is sent. **asksermon** sends only the pieces near the question (near.ts).
- **voicemsg** and "Record or print it" on Siege's answers record in Siege's own voice on the device (`host.recorded`).

## Stage 10, more phones
- **onwatch** (wing daily): a watch shows the phone's notifications by itself, so there is no app on the watch. Notes `watch.verse` and `watch.0` to `watch.3`. A note whose words hold U+001E says the next part each day (RoomNotes.kt). "Rider down" on them opens riders/riderdown#down on the phone, which starts counting.
- iPhone: notes/IPHONE.md. Waits for the owner's Apple account.
- More languages: readers vote on giveback/nexttongue. No votes yet (27 December 2026).

## Stage 11, money and partners
- Artists on the air and the live hour: end of notes/RADIO.md.
- Waits for the owner: the shop, gifts, a phone number.
