# Coins

One wallet for the whole app, kept with the account. Coins are earned and never bought with money, and nothing of the Bible itself is ever locked behind them.

## Where things are

- `web/src/games/run/rules.ts`: every rule: what a run pays, missions, daily challenges, `EARN` (other ways to earn, and how often a day), `SHOP` (what things cost). The site's server uses the same file, so a price is changed in one place.
- `web/worker/coins.ts`: the server, `/StudyBible/api/coins`. It works out what things are worth itself, and refuses runs that could not have been run. Tables `purses` and `run_board` (`worker/migrations/0014_coins.sql`).
- `web/src/games/run/purse.ts`: the purse on a device. It counts at once and hands over what it has when there is a connection; what the server answers wins. Without an account coins are kept on the device, but the shop needs an account.
- `web/src/games/run/coins.ts`: the page Coins and looks (`/StudyBible/games/coins`), and `gather()`, which pays for chapters read when the games are opened, on the website and in the app alike.
- `web/src/games/run/looks.ts`: the looks for sale. Each is a recipe like the one a reader's own picture gives (`web/src/lib/page/look.ts`, `lib/page/look.dart`), so a new look is one line there, one price in `SHOP` and its two texts in the lists.

## Leaderboard

Weekly, for the Red Sea run. It shows a made-up name ("Swift Lion 12"), never the reader's own, and one can hide.

## Not built yet

Fonts, profile frames, group goals and seasonal things. Verses learned and prayers are in `EARN` but nothing reports them yet.
