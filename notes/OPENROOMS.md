# Open rooms

Asked for by the owner on 2027-01-01: "Start on the asynch rooms that allow seemless messaging and such". Public rooms that are always there. Nobody has to come at the same time: what is written waits for the next person, and shows at once to whoever is there.

On the website at /StudyBible/live/open, in Together and in Live together. The app shows it inside Live together (lib/live/live_page.dart shows the website's pages), so it needs no new version of the app.

## The rooms

- **Today's reading**, `/live/open-2027-01-01`: a room for each day, with that day's chapter on top. A chapter a day from 1 January 2027: the New Testament, Psalms, Proverbs, Genesis, then again (`src/lib/live/openrooms.ts`). Days go by the reader's own date, and a past day stays open. A question for the day changes by the date. "I have read it" counts devices, no account needed.
- **Pray for each other**, `/live/open-prayer`, and **Questions and answers**, `/live/open-questions`. To add one: `STANDING` in openrooms.ts and `NAMES` in openroom.svelte.ts.

## How it works

- `worker/open.ts` (api/open) keeps what is written in D1 (migration 0024). `worker/openroom.ts` is a Durable Object (`OPEN`, tag v6) that keeps nothing and only says "something is new" to everyone who has the room open. The page then asks for what is new, so blocks hold for each reader. Without that line the page asks every 15 seconds.
- `src/lib/live/openroom.svelte.ts`: a message shows at once and waits on the device until it is sent, also after the page was closed. Each has a key, so sending it again never posts it twice.
- An answer to someone sends them a notification (the "messages" kind).

## Keeping it safe

- Anyone reads. Writing needs an account (13 and over, as the terms say). 60 messages an hour.
- No links, email addresses or phone numbers, no pictures, and no way to message a stranger from here.
- Block works both ways. Three different people reporting a message hides it until the owner has looked: admin page, Reports. "Close" there shows it again. The admins get a notification (below).
- An admin (SIEGE_ADMINS) who is signed in can remove any message and stop an account, from the ⋯ under the message.
- Words that sound like danger show the writer the helplines (`needsUrgentHelp`).

## Telling the admins

`worker/admintell.ts`, asked for by the owner on 2027-01-01. Each minute it counts what waits on the admin page: reports from the open rooms, other reported messages and pages, problem reports, groups and listings, photos and recordings sent in. When there is more of a kind than before, every admin with notifications on gets one note, at most one per kind in five minutes. It opens `live/admin-<tab>`, which goes on to the admin page (so apps already out can open it). Admins have a switch for it under Notifications. The notes never carry what was written.

## Not done

- No room by language: everyone writes in the same one.
- Messages (groups and private) still asks every 4 seconds.
