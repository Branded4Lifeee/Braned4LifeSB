# People beside you (phase 11 of the ideas list)

Asked for by the owner on 2026-12-23 ("Start phase 11"). Release 2.1.0.

## Tracker

| Code | Idea | Website and server | App |
| --- | --- | --- | --- |
| K1 | Tell us what broke | built, tested | built, tested |
| K2 | Pray with me now | built, tested | built, tested |
| K3 | Prayer pairs | built, tested | built, tested |
| K9 | Ask a real person | built, tested | built, tested |

Done when a report from the owner's phone shows on the admin page and a prayer call rings a second phone. Needs from the owner: one test call between two phones, and the word to put it live and to release.

## How it works

Tables: migration `0018_beside.sql`.

- **K1.** `web/worker/problems.ts`, `Report.svelte`, `report.svelte.ts`. The last few errors are kept on the device, never with notes, prayers or messages. The form shows everything it sends. A report has no account on it, only a scrambled device mark; 10 a day for each device; deleted after six months. Admin page, Reports tab: repeats together by their first error, worst on top, and the messages people reported.
- **K2.** `web/worker/circle.ts`, `live/Pray.svelte` (`/live/pray`), `live/PsalmPanel.svelte`. A circle is a conversation of kind `circle` that no list shows, so it rings through the ordinary calls (notes/MESSAGING.md) and older apps can answer it. Only its owner starts a call. Its call room lets two people in: the first to answer. A later one is closed with 4010. The psalm goes between phones as `data: {psalm: n}` in a signal. No answer in 45 seconds: a prayer request into each friend's private conversation, and the 3 a.m. page. The crisis line is always above the button. Friends test the ring with a push tagged `call-test`.
- **K3.** `web/worker/pairs.ts`, `live/Pairs.svelte` (`/live/pairs`), `PairCard.svelte` on Today. The owner of a group turns it on, members join by choice. The minute job pairs on Monday, nudges on Wednesday and asks what changed on Friday, all after 14:00 UTC; last week's partner is avoided, and an odd one makes a group of three. Kept for five weeks.
- **K9.** A Siege answer is sent as a message with `ask` (`siege/SendTo.svelte`, `siege/AskCard.svelte`). Replies carry `re` and one of `agree`, `add`, `talk`. `GET /api/messages/asks` brings them back; `siege/person.svelte.ts` pins them to the saved answer.
- The live pages open in the app too. An app that knows the requests below has a `B4LPray` channel (`appKnows` in live/api.ts); an older one is told to update and is never offered a button that does nothing. They ask it through `B4L` for: `pray {convo, psalm, title}` (the call, then the page gets `b4lprayed {detail: {answered}}`), `answered {text, note}` (into the prayer list), `messages` with an id, `<id>?call=voice`, or nothing for the list.

## In the app

- `lib/report/`: `problems.dart` keeps the last five errors (never the text a reader wrote: a FormatException or SQL error is cut to its reason), `report_sheet.dart` is the form. Opened from Settings (You), a live page that did not load, and `BrokenPart`, which stands in for a part of a page that could not be drawn. The last two add a picture of the page, which can be taken off.
- `lib/messages/call_screen.dart`: `psalm`, `giveUp` and `onAnswered` make a call a prayer call; `pray_panel.dart` holds the psalms and the prayer, the same as `web/src/lib/live/circle.ts`. `live_page.dart` opens it when the page asks.
- `LiveHooks` (live_page.dart), set by the shell, opens a live page or a conversation from anywhere: Together, How are you?, a group's details, Today.
- `lib/live/pairs.dart` is the Today card; `lib/siege/person.dart` sends an answer and pins the replies.
- Not tried on a phone yet: ringing the circle, the psalm on both screens, a report with a picture.
