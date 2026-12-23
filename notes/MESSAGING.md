# Messages: groups and private messages

Asked for by the owner on 2026-12-16: "full group and private messaging".

## What there was before

- A group plan's chat (worker/chat.ts, lib/plans/group_chat_screen.dart, web/src/lib/GroupChat.svelte). It lives inside a shared reading plan, needs no account, and each device posts under a first name. It stays as it is.
- Reading with a friend: a private room that passes highlights, no text.

## What Messages adds

A "Messages" page in Together, on the website (/StudyBible/messages) and in the app. It needs an account, because a private message has to reach a person, not a device.

- **Groups** stand on their own (no plan needed). Anyone signed in can make one with a name and a line about it. Others join with the group's invite link (/StudyBible/messages/join/<code>). The one who made it is the owner; the owner can make members admins. The owner and admins can rename the group, make a new invite link (the old one stops working) or turn the link off, and remove members or messages. Anyone can leave; when the owner leaves, the longest-standing admin (or member) becomes owner; when the last member leaves, the group and its messages are deleted.
- **Private messages** are between two accounts. To start one you need either the other person's message link (/StudyBible/messages/u/<code>, under "Your message link"; a new link can be made at any time, which stops the old one) or to share a group with them (tap their name in the member list). There is no search of all accounts, so no stranger can find you.
- In both: prayer requests with "I'm praying", taking back your own message, unread counts per conversation and in total (badge on Together), muting a conversation (no badge).
- **Block**: a blocked person cannot send you private messages, and you cannot send them any; their messages in shared groups are hidden from you. Blocks are listed and can be undone.
- **Report**: any message can be reported with a reason. Reports are kept in the `reports` table for the owner to read (D1). Nothing is sent anywhere.

## How it works

- Server: web/worker/messages.ts under /StudyBible/api/messages, D1 tables in worker/migrations/0011_messages.sql. Every call needs the account session (cookie on the site, Bearer token in the app).
- New messages are fetched by polling: every 4 seconds in an open conversation, every 20 seconds on the list, and the unread badge once a minute and when the app comes back. Notifications: worker/push.ts, see notes/LIVE.md.
- Kept: the newest 2,000 messages of each conversation. Deleting the account deletes the person's messages, memberships, private conversations, blocks and message link; their reports are kept without their name. Accounts unused for 2 years go the same way.
- Limits: 600 messages an hour per account, 20 new groups an hour, 30 joins an hour, 1,000 characters a message, 200 members a group.

## API

All under /StudyBible/api/messages.

| Call | What it does |
| --- | --- |
| GET / | conversations, newest first, with unread counts; `unread` total |
| GET /unread | `{ unread, calls }`: the total and the calls ringing for you now |
| GET /me | your message link code (made on first ask) |
| POST /me | a new message link code |
| POST /groups `{title, about}` | makes a group; returns it with its invite |
| GET /join/<code> | what the invite opens (title, about, members), no sign-in needed |
| POST /join/<code> | joins |
| POST /direct `{code}` or `{user}` | opens (or makes) a private conversation |
| GET /c/<id>?after=N | messages after N (newest 80 at 0), members, and marks read |
| POST /c/<id> `{text, prayer}` | sends |
| PATCH /c/<id> `{title, about, muted}` | rename (owner/admin), mute (anyone) |
| POST /c/<id>/invite, DELETE /c/<id>/invite | new invite link, or none |
| DELETE /c/<id>/m/<n> | takes back your own (owner/admin: anyone's in a group) |
| POST /c/<id>/voice?seconds=N&prayer=0 or 1 | sends a voice note (the sound is the body) |
| GET /c/<id>/m/<n>/voice | its sound, for members |
| POST /c/<id>/m/<n>/answered | the one who asked marks a prayer answered, again to undo |
| POST /c/<id>/m/<n>/praying | "I'm praying", again to undo |
| POST /c/<id>/m/<n>/report `{reason}` | reports a message |
| PUT /c/<id>/members/<user> `{role}` | owner makes someone admin or member |
| DELETE /c/<id>/members/<user> | leave (yourself) or remove (owner/admin) |
| GET /blocked, PUT /blocked/<user>, DELETE /blocked/<user> | blocks |
| POST /c/<id>/media?w=&h=&text=&prayer= (body: the file) | sends a photo (JPEG, PNG, WebP, HEIC, 12 MB), GIF (12 MB) or video (MP4, WebM, MOV, 3GP, 60 MB); the first bytes are checked |
| GET /c/<id>/m/<n>/media | the file, with Range for video |
| GET /c/<id>/m/<n>/link-image | the link card's picture, fetched through the server |
| POST /c/<id>/voice?seconds=&prayer= (body: audio) | a voice note (phase 6) |
| POST /c/<id>/call `{video}` | starts a call, or finds the one going on; rings the others by push |
| GET /c/<id>/call?video=1 (WebSocket) | joins the call room |
| DELETE /c/<id>/call | declines (a private call only) |
| GET /ice | STUN and, when set, Cloudflare TURN servers |

## Where it stands (2026-12-16)

All built and pushed: server, website, app, links. The app part reaches phones with the next release. Since 2026-12-22 (migration 0012): notifications, voice notes (kept in R2 under `voice/<conversation>/`, 90 seconds and 2 MB at most, deleted with the message) and prayer requests marked answered. Not done: a page to read reports (read the `reports` table in D1 for now), and the graphify graph was not rebuilt in this pass.


## Photos, GIFs, videos, links and calls (2026-12-23)

Owner asked: "overhaul the messaging to allow videos, messages, gifs, links, video call voice call etc".

- Server: worker/media.ts (file checks, ranges, link previews with an SSRF guard), worker/calls.ts (call notes, ICE servers), worker/callroom.ts (CallRoom Durable Object, binding CALLS, migration tag v4), migration 0013_media.sql (media, link and call columns, a `calls` table). Files are in R2 under media/<convo>/, removed with the message and tidied daily. Limits: 120 photos and videos an hour, 30 calls an hour.
- Link previews: the first web address in a message is looked up when it is sent (4 seconds at most, http and https only, no addresses inside a network). The card shows the page's title, words, site and picture.
- Calls: everyone connects to everyone (WebRTC mesh), 8 people at most, in groups of up to 50. The room only passes connection details. When the room empties a note is written in the conversation (the length, or "Missed"). Some strict networks need a relay: set the secrets CALLS_TURN_KEY_ID and CALLS_TURN_TOKEN (a Cloudflare Calls TURN key) and /ice gives them out; without them only STUN is used.
- Ringing: a push (phase 6's notify) opens `messages/<id>?call=video|voice`; the website and app also see `calls` on the 15-second unread check and show Answer and Decline.
- Website: web/src/lib/Messages.svelte (attach, paste, lightbox, link cards, call notes), web/src/lib/Call.svelte, web/src/lib/RingBanner.svelte. Photos are made smaller (2048 px JPEG) before sending.
- App: lib/messages/media_widgets.dart, lib/messages/call_screen.dart, conversation_screen.dart, IncomingCall in messages_screen.dart. Packages image_picker, video_player (videos and voice notes), flutter_webrtc, record. GIFs come from the phone keyboard (Gboard's GIF button), through the text box's content insertion. Android permissions CAMERA, RECORD_AUDIO and others for calls were added.
- Fixes after 1.13.0 (owner: calls crashed, sometimes did not connect, and did not ring with the app closed): the one already in a call now only answers (no two offers at once), signaling messages are handled one at a time and ICE candidates wait for the other side's description, the app asks for the microphone, camera and Bluetooth (Android 12+ crashed without BLUETOOTH_CONNECT) before a call, and a call push rings like a phone call (Push.kt `ring`, channel "calls", over the lock screen, 45 seconds, Answer and Decline). Ringing with the app closed needs Notifications turned on in the app. The TURN secrets are now passed by web.yml when set.
- To find why a call does not ring with the app closed: Notifications (Live together, Notifications, or the website's notifications page) has "Send a test notification", which sends to each of your devices and shows what Firebase or the browser answered (POST /StudyBible/api/push/test).
- Ringing (2026-12-23): the Firebase key could not be read before, so no phone push had gone out. Now a call push starts `Ringer` in Push.kt (looping ringtone and buzz, silent channel "ringing", 45 seconds), full screen over the lock screen where Android allows it (Android 14+ asks once: offerLockScreenCalls in live_page.dart), and MainActivity shows over the lock screen when opened with ?call= until the call screen closes. When a call is answered or ends, CallRoom sends a `stop` push so the other phones stop ringing.
- Not done: GIF search inside the app (would need a GIPHY or Tenor key), trying calls between two phones on a real network.
