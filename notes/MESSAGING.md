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
| GET /unread | `{ unread }` only |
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

## Where it stands (2026-12-16)

All built and pushed: server, website, app, links. The app part reaches phones with the next release. Since 2026-12-22 (migration 0012): notifications, voice notes (kept in R2 under `voice/<conversation>/`, 90 seconds and 2 MB at most, deleted with the message) and prayer requests marked answered. Not done: a page to read reports (read the `reports` table in D1 for now), and the graphify graph was not rebuilt in this pass.
