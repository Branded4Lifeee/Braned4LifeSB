# What keeps things safe and light (2.18.0)

Step 3 of "100 features in 10 build steps". Five pages in the wing `easy`, under Settings: gone, lock, safe, bells, offline (web/src/rooms/pages).

- **Bring it back**: what is deleted in the rooms, and notes in the app, waits 30 days (web/src/rooms/care.ts, lib/settings.dart). It stays on the device.
- **Lock a room**: a number of 4 to 8, or the phone's fingerprint. It keeps out someone who holds the phone; it does not encrypt. Forgot the number: the lock comes off after three days.
- **Locked backup**: everything is locked on the device with the person's own code before it is sent (web/src/rooms/safe.ts, web/worker/vault.ts). Nobody can open it without the code, us included. Deleting the account erases it.
- **Reminders**: every room's reminders in one list. In quiet hours they wait, except "Did you make it home?".
- **Take it with me**: the packs that work without a connection.
- **Low data** and **Easy on the battery** are switches in Settings. Under 20 percent nothing moves and dark turns black.
- **Fix a line** (`/said`): sends the two lines, the page and the language, nothing else. They show on the admin page, tab Reports.
- Each room loads when it is opened, on the website and in the app.
- The app only passes on the addresses named in lib/rooms/rooms_store.dart. A room that calls a new one needs it added there: until 2.18.0 the sheets, give, station and messages pages got nothing in the app because of this.
