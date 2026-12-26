# Spanish

Stage 8 of the 100 ideas. Someone who reads only Spanish can now use the rooms, hear the Bible and talk with Siege.

## The rooms in Spanish
- The pages' own words live in English in web/src/rooms/content/*.json. content/es.json holds the same words in Spanish, by a number made from the English (`mark`, the same in web/src/rooms/words.ts and tool/rooms/spanish.py). `setHost(host, lang)` puts them in place before a room opens.
- Change an English line and its Spanish is gone until it is written again. `python3 tool/rooms/spanish.py check` says what is missing; `list` and `add` write it by hand; the workflow "Spanish" drafts what is missing and `merge` takes the parts.
- Most of es.json is a machine's draft that was checked by rule (numbers, placeholders, length) and read in samples. A Spanish speaker should read the rooms, first the ones on grief, recovery and coming home.
- Not translated: films, tracks, psalms, 3D scenes and the street, which have English recordings.
- Buttons and titles are in the usual files (web/src/lib/i18n), in all five languages.

## The Spanish Bible
- Reina-Valera 1909. The edition numbers some chapters as the Hebrew does. The build used to leave 11 of them out and let 7 run a verse or more off. tool/spanish_fixes.json holds the 18 chapters in the main text's numbers, and tool/build_translations.py lays them over the rest. Two verses (Psalm 52:9 and 2 Chronicles 33:10) were split from the verse the edition joins them to.
- The app fetches the Bibles from the release `extras-2`. The file on the phone is spanish-2.db; the old spanish.db is removed.
- Read aloud: voice `es_alex` (tool/voices, workflow "Voices", input `books` for some books only). Where a chapter is not recorded the device's own voice reads.

## Two languages (wing `tongues`)
- leer: the Bible in Spanish, a word lit as it is read (parts/Aloud.svelte, timing.ts). Without word times the place is guessed from the letters.
- english: 30 lessons. readjohn: 26 lessons, John's words from the main text; a word is bright once its letters were taught. Content in tool/rooms/tongues.py.
- bridge: POST /siege/bridge translates a letter and keeps nothing. Both letters are in the link, `/tongues/bridge`.

## Siege in Spanish
web/src/lib/siege/voice/sounds.ts turns Spanish letters into sounds for the voice in the browser. The one-button Bible understands Spanish (web/src/rooms/spoken.ts).

## Open
- Signed passages (23.8): needs written leave from the makers of the videos.
- Never tried with a real Spanish speaker or on a real phone.
