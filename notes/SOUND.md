# Sound (phase 2 of the owner's ideas list)

Started 2026-12-22. 18 ideas, on the website and in the app. Status: pushed to main 2026-12-22 (the owner chose "All of phase 2" on 2026-12-22). The app part is in 1.9.0 (build 60), which the owner approved on 2026-12-22.

| Idea | Website | App |
|---|---|---|
| F1 cinema audio (dramatic and subtle, both asked for by the owner) | live | 1.9.0, not tried on a phone |
| F3 sleep psalms, F18 whisper mode, F9 commute mode, F14 workout Word, F15 battle cry, F17 shofar sounds, F5 Bible beats | live | 1.9.0, not tried on a phone |
| F10 echo reading, F11 verse alarm (app only), F16 original first, F20 hymn finder, F13 daily drop, B19 one-minute answer, I3 pray it with me, J2 bedtime theater | live | 1.9.0, not tried on a phone |
| F19 clip that, J1 verse to reel | live | 1.9.0, not tried on a phone |

## The sound layer
- `tool/sounds/make_sounds.py` makes every sound in `assets/sounds/` mostly from noise and simple waves (heaven and drone are recorded strings, murmur and shout recorded crowds: tool/sight/real): 15 loops (storm, waves, fire, crowds...), 12 single sounds (thunder, shofar, lyre...), 3 workout beats and 6 pieces of music named after places. No recordings, so nothing to credit. The two crowds are computer voices laid over each other and half of them backwards, so no words can be made out.
- `tool/sounds/build_scenes.py` holds the scenes: 196 chapters, one line each, saying which sounds lie under which verses. It looks every verse and word up in the Bible and stops on a mistake. It writes `assets/scenes.json` and the website's copy (a test checks they match). Change the scenes there, not in the JSON.
- A chapter without a scene has a very quiet background by the kind of book (wind for stories, a soft chord for psalms and letters).
- Levels: `BED` and `ONCE` in `web/src/lib/sound/scenes.ts` and `lib/sound/scenes.dart` set how loud each mode is beside the voice. Keep the two the same. Subtle leaves out the low drone.
- Off until chosen: in the player, "Voice and sound", then Cinema audio. Setting `cinema`: off, subtle or dramatic.

## The Listen room
- In Explore, beside "now" and "discover". `tool/sounds/build_listen.py` holds what it plays (psalms, workout passages, battle cries, instruments, music) and writes `assets/listen.json` and the website's copy.
- Everything is a session: a list of parts read by the usual reading aloud, with its own sounds, speed, volume and end (`Session` in `lib/sound/listening.dart`, `startSession` in `web/src/lib/listen.svelte.ts`). While one plays, cinema audio keeps quiet. Music can play with nothing being read.
- Commute mode reckons how long chapters take and nudges the speed on the way so that the last one ends on arrival.
- Whisper mode uses the voice `af_nicole` where it has been made (run the Voices workflow for it), and otherwise the listener's own voice held low.
- Pages: `web/src/lib/sound/pages/` and `lib/sound/listen_pages.dart`. Instrument words can be tapped in the reader (both).

## Things said a line at a time
- Echo reading, original first, pray it with me, bedtime theater, the daily drop and one-minute answers are lists of steps (`Step`) that a `Teller` says in turn, in `web/src/lib/sound/told.svelte.ts` and `lib/sound/telling.dart`. A step with a verse is cut out of the chosen voice's recording by its letter timings; anything else, and any verse without a recording, is said by the phone's own voice.
- Hymn finder: `tool/sounds/hymns.py` holds the words, tunes and which chapters each hymn is for; `make_sounds.py` plays the tunes on a made organ. Three tunes come from Bach's chorales. The other 14 were written down from memory and only their bar lengths were checked, so they need to be heard by someone who knows them ("O Come, O Come, Emmanuel" most of all). Some hymns use another tune of the same metre.

## The verse alarm (app)
- `lib/sound/alarm_page.dart` and `VerseAlarm.kt`: an exact alarm (USE_EXACT_ALARM, or SCHEDULE_EXACT_ALARM up to Android 12) starts `AlarmService`, which plays birdsong and then a verse. It is set again after a restart by `Reminder.kt`. Google Play allows USE_EXACT_ALARM only for alarm and calendar apps, so look at that again before any Play release.

## Clip that and verse to reel
- One page, "Clip that", in the Listen room and beside Verse art on a verse: up to 30 seconds, square or a tall reel, cinema audio off, subtle or dramatic, over the engraving nearest in the book. The device's own voice cannot be recorded, so Hannah (`af_heart`) reads then.
- Website: `web/src/lib/sound/clip.ts` draws a canvas and the browser records it as it plays, so it takes as long as the clip. MP4 where the browser can, else WebM.
- App: `lib/sound/clip.dart` works out what is heard and seen when, and `Clips.kt` films it (OpenGL onto an H.264 encoder, AAC sound, into the share folder). In the app the engraving is soft unless the art download is on the phone.

## On the website
- `web/src/lib/sound/`: `scenes.ts` (what belongs at a verse), `engine.ts` (plays and fades, Web Audio), `cinema.ts` (keeps in step with `listen.svelte.ts`). The mp3 files are copied to `public/sounds` when building.
- With a voice that has no timings the place is worked out from the length of the verses.

## In the app
- `lib/sound/scenes.dart` (what belongs at a verse), `lib/sound/sounds.dart` (`Cinema` keeps in step with `lib/voice/player.dart`), `Sounds.kt` (decodes, fades and mixes everything into one stream beside the voice). The choice is at the top of the voice sheet.
