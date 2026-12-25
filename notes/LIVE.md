# Live together (phase 6 of the ideas list)

Asked for by the owner on 2026-12-22 ("Start phase 6"). 23 features, on the website at /StudyBible/live and in the app under Together, Live together.

## What there is

| Code | Feature | Where |
| --- | --- | --- |
| G1, G7, G6, H18, H10 | Watch party, follow the sermon, polls and questions, living room game show, memory duel | one live room, `/live/room-<code>`, big screen `/live/screen-<code>` |
| G15 | Nearby in the room | the QR code and 5-letter code of a room; branded4life.net/live is the short address |
| G16 | Debate night | `/live/debate`, or the Debate tab of a room |
| G12 | Voice notes | Messages, website (app: with the Messages overhaul) |
| G3, G18, G9, H12, G10, G13, G17 | Wall of lights, serve board, reading relay, church league, walking together, our year, quiet check-in | `/live/group-<conversation>` |
| G4 | Two people, one Bible | `/live/bible-<conversation>` |
| G5 | Hand it down | `/live/gift` |
| G8 | Pass the verse | `/live/pass` |
| G2 | The whole Bible tonight | `/live/night` |
| G19 | The prayer hour | `/live/hour` |
| G11 | Your story | `/live/story` |
| G14 | Church page | `/live/church` |
| G20 | Small church mode | `/live/planner` |

## How it works

- Website pages: web/src/lib/live/. `Live.svelte` picks the page from the address `<kind>-<id>`. Ready-made debates, services and prayers are in `content.ts` (English only, checked by tests/live-content.test.ts).
- Live rooms: `worker/rooms.ts` makes a code; `worker/liveroom.ts` is a Durable Object (`LIVE`) that passes changes over a WebSocket; the rules are in `worker/roomstate.ts`, which has no Cloudflare in it and is tested alone. The leader's key stays in the browser that opened the room. A room forgets itself 6 hours after its last change. Questions show no name, not even to the leader.
- What groups make: `worker/things.ts`, tables `things` and `thing_marks` (migration 0012). One thing is a need, relay, season, story, gift, church page and so on; a mark is one person's part in it.
- Notifications: `worker/push.ts`. `notify(db, env, users, topic, note)` sends to every device of those people that wants the topic. Browsers get web push, locked for that browser; the server makes its signing key the first time and keeps it in `server_keys`. The app gets Firebase data messages, which carry the title and `plain`, never the words of a message. At most 30 are sent at once (Cloudflare allows 50 calls); the rest wait in `push_queue` for the job that runs each minute.
- The job each minute (`scheduled` in worker/index.ts) also tells people at noon who asked for the prayer hour, and once a day looks for friends gone quiet.
- The app: `lib/live/live_page.dart` shows the website's pages in a window, signed in with the app's own session (a cookie set by Push.kt). The page then hides its bars and asks the app through `B4L` to open a chapter, a conversation, the account, the share sheet or notifications. `lib/live/push.dart` and `Push.kt` turn notifications on and show them; a tap opens the same address a link would.

## Setting up Firebase (once)

1. The project's `google-services.json` values are in android/app/src/main/res/values/firebase.xml. They are not secret.
2. The private key of its service account goes in the GitHub secret `FIREBASE_SERVICE_ACCOUNT` (the whole JSON). The website's workflow passes it to the worker. Without it the website's own notifications still work and phones get none.

## Left to do

- Try the app part on a phone: notifications, a room, signing in from a live page.
- Voice notes in the app come with the Messages overhaul.

## The sermon in my language (K18, phase 15)

- The leader's device hears the preacher (`preaching.svelte.ts`, Moonshine, `siege/sermon/quick.ts`) and sends the English words to the room. The sound never leaves it.
- Each listener's phone translates by itself (`tongue.svelte.ts`, Bergamot) after fetching its language once. Verses the preacher names or quotes are found by `spokenrefs.ts` and shown from a real Bible in that language, never translated.
- The app gets this through the website's page, like the rest of the live rooms.

