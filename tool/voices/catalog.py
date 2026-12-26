"""The voices, and where the recordings of the people are found."""

# Chapter files of the people who read the Berean Standard Bible. The text and
# these recordings are in the public domain (https://berean.bible/terms.htm).
PEOPLE = {
    "hays": ("Barry Hays", "https://openbible.com/audio/hays/BSB_{nn:02d}_{abbr}_{chapter:03d}_H.mp3"),
    "souer": ("Bob Souer", "https://openbible.com/audio/souer/BSB_{nn:02d}_{abbr}_{chapter:03d}.mp3"),
    "gilbert": ("Jordan Gilbert", "https://openbible.com/audio/gilbert/BSB_{nn:02d}_{abbr}_{chapter:03d}_G.mp3"),
}

# Voices made by the Kokoro speech engine (Apache-2.0). The key is the engine's
# own name for each, which also names the files.
COMPUTER = {
    "af_heart": "Hannah",
    "af_bella": "Bella",
    "bf_emma": "Emma",
    "am_michael": "Michael",
    # Whispers; used by whisper mode (notes/SOUND.md).
    "af_nicole": "Whisper",
    # Spanish: reads the Reina-Valera 1909 (book_text.spanish), under the name
    # es_alex, so that no English list offers it.
    "es_alex": "Alex",
}

# How the Spanish reader names the books, as web/src/lib/i18n/libros.ts does.
SPANISH = dict(x.split(" ", 1) for x in (
    "GEN Génesis|EXO Éxodo|LEV Levítico|NUM Números|DEU Deuteronomio|JOS Josué|JDG Jueces|RUT Rut|"
    "1SA 1 Samuel|2SA 2 Samuel|1KI 1 Reyes|2KI 2 Reyes|1CH 1 Crónicas|2CH 2 Crónicas|EZR Esdras|"
    "NEH Nehemías|EST Ester|JOB Job|PSA Salmos|PRO Proverbios|ECC Eclesiastés|SNG Cantares|ISA Isaías|"
    "JER Jeremías|LAM Lamentaciones|EZK Ezequiel|DAN Daniel|HOS Oseas|JOL Joel|AMO Amós|OBA Abdías|"
    "JON Jonás|MIC Miqueas|NAM Nahúm|HAB Habacuc|ZEP Sofonías|HAG Hageo|ZEC Zacarías|MAL Malaquías|"
    "MAT Mateo|MRK Marcos|LUK Lucas|JHN Juan|ACT Hechos|ROM Romanos|1CO 1 Corintios|2CO 2 Corintios|"
    "GAL Gálatas|EPH Efesios|PHP Filipenses|COL Colosenses|1TH 1 Tesalonicenses|2TH 2 Tesalonicenses|"
    "1TI 1 Timoteo|2TI 2 Timoteo|TIT Tito|PHM Filemón|HEB Hebreos|JAS Santiago|1PE 1 Pedro|2PE 2 Pedro|"
    "1JN 1 Juan|2JN 2 Juan|3JN 3 Juan|JUD Judas|REV Apocalipsis"
).split("|"))

# The engine's own name where ours is another.
ENGINE = {"es_alex": "em_alex"}

# The 66 books in the order the recordings number them, as the app's code and
# the short name in the file name.
RECORDED = [
    tuple(pair.split(":")) if ":" in pair else (pair.upper(), pair)
    for pair in (
        "Gen Exo Lev Num Deu Jos Jdg Rut 1Sa 2Sa 1Ki 2Ki 1Ch 2Ch Ezr Neh Est Job "
        "Psa Pro Ecc Sng Isa Jer Lam Ezk Dan Hos Jol Amo Oba Jon Mic Nam Hab Zep "
        "Hag Zec Mal Mat Mrk Luk Jhn Act Rom 1Co 2Co Gal Eph Php Col 1Th 2Th 1Ti "
        "2Ti TIT:Tts PHM:Phm Heb Jas 1Pe 2Pe 1Jn 2Jn 3Jn JUD:Jud Rev"
    ).split()
]


def recording_url(voice, code, chapter):
    for number, (book, abbr) in enumerate(RECORDED, 1):
        if book == code:
            return PEOPLE[voice][1].format(nn=number, abbr=abbr, chapter=chapter)
    raise KeyError(f"No recording of {code}")
