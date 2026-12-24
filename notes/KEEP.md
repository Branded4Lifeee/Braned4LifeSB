# Make it and keep it (phase 14)

Owner, 2026-12-24: "Start phase 14". From the ideas list: K13 study wall, K15 printed Bible, K16 voices on the verse, K17 sermon page, J12 tap cards. The shirts (J13) are worked on elsewhere.

## Where it stands
Built on the website, the server and in the app, with tests. The owner chose "Website and app 2.5.0 now" on 2026-12-24: live on the website and released as 2.5.0 (build 74) the same day.

Never tried on a real phone: writing to an NFC card, recording a whole sermon with the screen on, choosing a recording in the app, printing on paper.

Left for later: a study wall that a live group works on together at the same moment. A wall can be shared as a link, and whoever opens it can keep a copy.

## Where things are
| What | Website and rooms | Server | App |
|---|---|---|---|
| Study wall | `web/src/rooms/wall.ts`, `wallpicture.ts`, `pages/Wall.svelte` | share kind `wall` (`shares.ts`) | `lib/keep/keep.dart`, `settings.walls` |
| Print a Bible book | `web/src/rooms/print/`, `pages/Print.svelte` | none | same page |
| Tap cards | `web/src/rooms/pages/Tap.svelte` | `worker/tap.ts` (`/t/JHN.3.16`), share kind `prayer` | `TagWriter.kt`, `Device.writeTag` |
| Voices on the verse | `web/src/lib/live/Voices.svelte`, `said.svelte.ts` | `worker/said.ts` | `lib/keep/voices.dart` lights the verse; the page is the website's |
| Sermon pages | `web/src/lib/live/Pulpit.svelte`, `TalkEdit.svelte`, `Talk.svelte`, `pulpit.svelte.ts` | `worker/pulpit.ts` | the website's page |

What the rooms ask of the website is in `web/src/lib/making.ts`, of the app in `lib/keep/keep.dart`. After a change in `web/src/rooms` run `npm run rooms`.

## Rules
- **Voices** are heard only by the group they were given to, and only after a leader has let them in. A leader's own go in at once. At most 60 seconds, 40 from one person in one group. Whoever spoke, or a leader, can take one down. When someone leaves the group, their voices are no longer heard there.
- **Sermon pages** are drafts that nobody else can see until they are put up, and they cannot be put up without a recording. A church page, or a pastor without one, holds 20. Putting up another asks first, and then deletes the oldest with its recording. At most 60 MB a recording: at 32,000 bits a second that is about four hours.
- The words of a sermon are written down on the device (`siege/sermon/hearing.ts`, shared with "Listen to a sermon with me"). Only the words go to Siege, once, for the outline.
- `live/webm.ts` gives a browser's recording its length and an index, or nobody could move about in it. `live/align.ts` finds where each point begins and three moments to share.
- **Print** offers only the English text that anyone may print: the Berean Standard Bible, and the World English Bible for books 40 to 54. The PDF is made on the device, with only the letters it uses in it. Locked notes are asked for first and left out if they stay locked.
- **Photos on a wall** never leave the device: they are left out of links and of sync.
- **Walls** follow the account as one text each (`kept.walls` in the backup). A backup from an older version has none, which must never count as deleting them.
- **Tap cards** hold a plain web address, so any phone opens them without the app.
- Recordings are in the file store under `said/` and `talks/`. Once a day `worker/kept.ts` deletes those whose row is gone. No new tables: both use `things`.
- An app from before 2.5.0 cannot record on these pages. They say "Update the app first" when the channel `B4LMic` is missing.
