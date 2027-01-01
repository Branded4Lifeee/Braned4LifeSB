# Churches nearby

Asked for by the owner on 2027-01-01: "Could i automatically add every church that has public info to the list", then "I want a selector that i can filter by city, by location, by range, by denomination etc". In Groups and churches near you (`riders/near`), under Churches on the way.

## Two lists, kept apart
- **Churches that joined**: sent in by someone, looked at by the owner (sheets.ts, kind `near`, notes/ROADGROUPS.md). They come first.
- **From the public map**: OpenStreetMap, the United States. None of them asked to be here, and the page says so. Never mix the two.
- **This is my church** opens the form with what the map knows. It becomes a `near` sheet with `osm` (its number on the map) and `proof` (how to check it, shown only on admin.html). Nothing changes until an admin says yes; then it stands with those that joined and leaves the public list.
- **Remove it** (owner, 2027-01-01: "Only admins can remove churches or ppl i verify as church heads"): the button shows only to an admin who is signed in. Everyone else is told to write to help@branded4life.net, once, under "Help with this list" at the foot of the page (owner: not on every church). Someone whose "This is my church" got a yes (`church_heads`) takes the church off the public list by erasing its page. The admin page lists what is off (`churches_off`, migration 0026), with "Put it back". It stays off when the data is built again, by its number, or by its name and place. The phone may show an old list for five minutes.

## Where you are
The phone asks for squares of one degree (`GET /way/churches/39_-105`, worker/churches.ts) and measures by itself. Files: web/public/churches/<tile>.txt, a line for each church: id, name, lat, lon, kind, street, town, state, zip, phone, website, times, `w` for wheelchair, languages. No email addresses are taken, as many are a person's own.

## The data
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
3. `npm pack us-atlas` for states-10m.json, then `python3 tool/build_churches.py <folder> states-10m.json`.
The scan reads the whole world, so another country needs only its borders in build_churches.py.

## Open
- Only the United States.
- Many churches have no phone, website or times on the map.
- Not tried on a real phone.
