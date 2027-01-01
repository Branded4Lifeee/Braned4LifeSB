# Churches nearby

Asked for by the owner on 2027-01-01: "Could i automatically add every church that has public info to the list", then "I want a selector that i can filter by city, by location, by range, by denomination etc". In Groups and churches near you (`riders/near`), under Churches on the way.

## Two lists, kept apart
- **Churches that joined**: sent in by someone, looked at by the owner (sheets.ts, kind `near`, notes/ROADGROUPS.md). They come first.
- **From the public map**: OpenStreetMap, the United States. None of them asked to be here, and the page says so. Never mix the two.
- **This is my church** opens the form with what the map knows. It becomes a `near` sheet with `osm` (its number on the map) and `proof` (how to check it, shown only on admin.html). Nothing changes until an admin says yes; then it stands with those that joined and leaves the public list.
- **Remove it** (owner, 2027-01-01: "Only admins can remove churches or ppl i verify as church heads"): the button shows only to an admin who is signed in. Everyone else is told to write to help@branded4life.net, once, under "Help with this list" at the foot of the page (owner: not on every church). Someone whose "This is my church" got a yes (`church_heads`) takes the church off the public list by erasing its page. The admin page lists what is off (`churches_off`, migration 0026), with "Put it back". It stays off when the data is built again, by its number, or by its name and place. The phone may show an old list for five minutes.

## The directory and the map (riders/findchurch)
Owner, 2027-01-01: "All churches need to be on map with full built in navigation and integration with our road plans etc", "I also cant find the church directories", "I also want it alphabetical or denominational so i can manually search the church list", "I cant search the names of churches". It stands first behind Church and road, and under Together.
- **Map** (parts/Atlas.svelte, mapstyle.ts): MapLibre GL (BSD-3), loaded when opened, its worker from a blob, as the app opens files. Land, roads and letters come from OpenFreeMap (free, no key, no limit, no promise either); its three names have to stay on the map. From far away rings count the churches (`/way/churches/all`), from zoom 8 on each one shows, asked for by squares.
- **The full map** (owner, 2027-01-01: "The maps should be full like google maps not simple"): mapstyle.ts draws three looks, day, night and satellite, from OpenMapTiles' layers: streets with their edges, bridges and tunnels, road numbers as shields, exits, one-way arrows, house numbers, buildings, shops and parks with signs (mapicons.ts, Maki, CC0), peaks, rail, borders. Hills come from the open Terrain Tiles on AWS, satellite pictures from the National Map of the USGS (public domain, the United States only, sharp to zoom 16). 3D raises hills and buildings. Before a look is chosen it is day from 7 to 19 o'clock, night otherwise. `setStyle` throws our own layers away; `dress()` puts them back.
- **On the map**: a search (towns and churches of ours, then `GET /way/places`), buttons that show all gas, food and so on (WANTS; only from zoom 14, as the tiles know no more), a card for whatever is tapped, a finger held down sets a pin, full screen. Churches are left out of the map's own places: ours are shown instead, so that what the owner left out stays out.
- **Places and addresses** (worker/places.ts): while someone types, only towns and churches of ours, the shops in the tiles at hand (`known()` in Atlas.svelte) and, for a house number, the Census Bureau's geocoder. "Search every place" or Enter asks Nominatim of OpenStreetMap. Its terms: never while typing, one question a second from all of us (`placesAll`, 1,500 an hour), answers held (a day), a name to reach us by. Keep to them. Photon was tried first and refuses our server; its volunteers are overrun, so leave it alone. There is no live traffic, no reviews and no street pictures: nobody gives those away.
- **Search and lists** (parts/Churches.svelte): by name anywhere (`/find?q=&s=&n=`), around a place, or a whole state (`/in/AZ`), nearest first, A to Z, or by denomination.
- **Search by name**: web/scripts/churches.mjs cuts every name into words (worker/churchwords.mjs) and puts the church into the file of each word's first three letters, `by/0` to `by/1199`. Words nearly all churches have (COMMON) are in no file: a search of only those needs a state. Changing churchwords.mjs changes both sides at once.
- `in/`, `by/` and all.txt are made by each build of the site (copy-assets.mjs) and are not committed.
- **Add a missing church** (parts/Missing.svelte): anyone sends one in, with the cross of a map on it. It waits in `churches_sent` (migration 0027) until an admin says yes on the admin page, Reports; admins get a notification. Its number is `u` and a count.

## The way there
- **Directions**: `GET /way/route` (worker/route.ts) asks Valhalla on the server of FOSSGIS, the German OpenStreetMap association: free, for fair use, and it may be slow or away. It asks apps to send `x-client-id` (done) and to announce themselves in their GitHub discussions (not done; the owner's to do). We pass on places and nothing about who asks, keep nothing, and let one address ask 60 times an hour. If it goes away, any Valhalla server can take its place in `FROM`.
- **Driving** (nav.ts, `Guide`): the phone's place every second, set onto the road; each turn is said ahead and at the turn, in the reader's language; three places more than 60 meters off the road ask for a new one; within 40 meters of a stop is there. The screen has to stay on and the page open.
- **Where it goes on to**: the plan is kept as `road.plan`. Weather on your way gets the real road (`wayweather.line`), Ride days the stops (`rideday.road`; a stop is "place|verse|note|lat,lon") and gives them back with "Take me along this road", Made it home the name, the Ride log the ride.

## Where you are
The phone asks for squares of one degree (`GET /way/churches/39_-105`, worker/churches.ts) and measures by itself. Files: web/public/churches/<tile>.txt, a line for each church: id, name, lat, lon, kind, street, town, state, zip, phone, website, times, `w` for wheelchair, languages. No email addresses are taken, as many are a person's own.

## The data
- Two sources: OpenStreetMap (231,000) and, for what it lacks, Overture Maps' places (about 212,000 more, and some 119,000 phone numbers and 92,000 websites for both; owner: "Do both"). Overture is under CDLA Permissive 2.0; its name stands under the list. Only churches it is at least 70 percent sure of are taken.
- The two are laid together in `second()` of tool/build_churches.py: the same church when the names share their rare words, or the phone or website is the same, the closer the less it takes. Where in doubt it stays twice. Numbers from Overture begin with `o`.
- OpenStreetMap, under the Open Database License. The line "© OpenStreetMap contributors" with its link has to stay on the page, and the files made from it stay open to anyone.
- Kept: a place of worship with a name whose religion is Christian, or not said but plain from its name or building. Left out: ruins, closed or private ones, shrines, and the second of two with one name in one place.
- Kind of church: the map's own word, else read from the name (`KINDS` in tool/build_churches.py). The town is the address's own, else the nearest one on the map. Nobody checked any of it.
- Left out by the owner (2027-01-01, "Remove both as i dont view those on christian"): Latter-day Saints and Jehovah's Witnesses, known by denomination, name, operator or website (`OUT_*` in tool/build_churches.py).

## Adding one by hand
A church the public map does not have goes into tool/churches/added.txt as a line in the files' own form, with the next number after `a`, and the same line into its tile in web/public/churches. Take the details from the church's own site.

## Building it again (a few times a year)
Needs Rust, Python with shapely, and about 100 GB of download, 15 to 20 minutes; nothing big is kept.
1. Put the date of the newest planet file (bucket osm-pds on Amazon S3) and its size at the top of tool/churches/src/main.rs, then `cargo build --release`.
2. `osm bounds` says where ways and relations begin. `osm upper <ways> <size>` reads them. Write the `w` numbers of upper.jsonl to relways.txt, one a line: `osm ways relways.txt`. Write every `n` of upper.jsonl and both numbers of ways.tsv to ids.txt: `osm nodes 0 <ways> ids.txt`.
3. `python3 tool/churches/overture.py <release, as 2026-12-16.0> us.jsonl` (needs pyarrow, five minutes).
4. `npm pack us-atlas` for states-10m.json, then `python3 tool/build_churches.py <folder> states-10m.json us.jsonl` (three to five minutes).
The scan reads the whole world, so another country needs only its borders in build_churches.py.

## Open
- Only the United States.
- Many churches have no phone, website or times on the map.
- The map, the voice and the way there were tried in a browser with a made-up drive, not on a real phone or a real road.
