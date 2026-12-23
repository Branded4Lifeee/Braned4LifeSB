#!/usr/bin/env python3
"""Writes web/src/games/said.json: the Hebrew, Greek and Aramaic of the games
said aloud, so that they are heard on a device with no Hebrew or Greek voice.
Made with the Kokoro speech engine (Apache-2.0) from the sounds written below.
A word said wrong is put right in SOUNDS, then this is run again, and after it
`npm run games` in web/.

    pip install kokoro-onnx numpy
    python3 tool/games/build_said.py kokoro-v1.0.onnx voices-v1.0.bin
"""
import base64
import json
import os
import re
import subprocess
import sys
import unicodedata

import numpy as np
from kokoro_onnx import Kokoro

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
GAMES = os.path.join(ROOT, 'web', 'src', 'games')

# Each word as the games write it, by its sounds. The mark ˈ stands before the vowel that is
# leaned on. Hebrew as it is read today; Greek as it is taught in schools.
SOUNDS = {
    # Jesus' own words
    'אבא': 'abˈɑ', 'טליתא': 'tɑlˈiθɑ', 'קום': 'kˈum', 'אתפתח': 'ɛfɑθˈɑx', 'כיפא': 'keɪfˈɑ', 'ריקא': 'reɪkˈɑ', 'ממונא': 'mɑmonˈɑ',
    'אלהי': 'ɛlohˈi', 'למא': 'ləmˈɑ', 'שבקתני': 'ʃəvɑktˈɑni',
    # Hebrew
    'וַיֹּאמֶר': 'vɑjˈomɛr', 'אֱלֹהִים': 'ɛlohˈim', 'יְהִי': 'jəhˈi', 'אוֹר': 'ˈor', 'וַיְהִי': 'vɑjhˈi', 'יְהוָה': 'jɑwˈeɪ', 'רֹעִי': 'roʔˈi', 'לֹא': 'lˈo', 'אֶחְסָר': 'ɛxsˈɑr',
    'שְׁמַע': 'ʃəmˈɑ', 'יִשְׂרָאֵל': 'jisrɑʔˈeɪl', 'אֱלֹהֵינוּ': 'ɛlohˈeɪnu', 'אֶחָד': 'ɛxˈɑd', 'בְּרֵאשִׁית': 'bəreɪʃˈit', 'בָּרָא': 'bɑrˈɑ', 'אֵת': 'ˈeɪt', 'הַשָּׁמַיִם': 'hɑʃɑmˈɑjim', 'וְאֵת': 'vəʔˈeɪt', 'הָאָרֶץ': 'hɑʔˈɑrɛʦ',
    'הַרְפּוּ': 'hɑrpˈu', 'וּדְעוּ': 'udəʔˈu', 'כִּי': 'kˈi', 'אָנֹכִי': 'ɑnoxˈi', 'אָרוּם': 'ɑrˈum', 'בַּגּוֹיִם': 'bɑɡojˈim', 'בָּאָרֶץ': 'bɑʔˈɑrɛʦ',
    'זֶה': 'zˈɛ', 'הַיּוֹם': 'hɑjˈom', 'עָשָׂה': 'ɑsˈɑ', 'נָגִילָה': 'nɑɡˈilɑ', 'וְנִשְׂמְחָה': 'vənisməxˈɑ', 'בוֹ': 'vˈo', 'בְּטַח': 'bətˈɑx', 'אֶל': 'ˈɛl', 'בְּכָל': 'bəxˈol', 'לִבֶּךָ': 'libˈɛxɑ', 'וְאֶל': 'vəʔˈɛl', 'בִּינָתְךָ': 'binɑtxˈɑ', 'אַל': 'ˈɑl', 'תִּשָּׁעֵן': 'tiʃɑʔˈeɪn',
    'וְקָרָא': 'vəkɑrˈɑ', 'וְאָמַר': 'vəʔɑmˈɑr', 'קָדוֹשׁ': 'kɑdˈoʃ', 'צְבָאוֹת': 'ʦəvɑʔˈot', 'מְלֹא': 'məlˈo', 'כָל': 'xˈol', 'כְּבוֹדוֹ': 'kəvodˈo',
    # Greek
    'ἐδάκρυσεν': 'ɛdˈɑkrusɛn', 'ὁ': 'hˈo', 'Ἰησοῦς': 'jeɪsˈus', 'μὴ': 'mˈeɪ', 'ἀγαπῶν': 'ɑɡɑpˈon', 'οὐκ': 'ˈuk', 'ἔγνω': 'ˈɛɡno', 'τὸν': 'tˈon', 'θεόν': 'θɛˈon', 'ὅτι': 'hˈoti', 'θεὸς': 'θɛˈos', 'ἀγάπη': 'ɑɡˈɑpeɪ', 'ἐστίν': 'ɛstˈin',
    'ἀδιαλείπτως': 'ɑdiɑlˈeɪptos', 'προσεύχεσθε': 'prosˈjuxɛsθɛ', 'Ἐν': 'ˈɛn', 'ἀρχῇ': 'ɑrxˈeɪ', 'ἦν': 'ˈeɪn', 'λόγος': 'lˈoɡos', 'καὶ': 'kˈaɪ', 'πρὸς': 'prˈos',
    'Μακάριοι': 'mɑkˈɑriɔɪ', 'οἱ': 'hˈɔɪ', 'καθαροὶ': 'kɑθɑrˈɔɪ', 'τῇ': 'tˈeɪ', 'καρδίᾳ': 'kɑrdˈiɑ', 'αὐτοὶ': 'aʊtˈɔɪ', 'θεὸν': 'θɛˈon', 'ὄψονται': 'ˈopsontaɪ', 'πάντα': 'pˈɑntɑ', 'ἰσχύω': 'isxˈuo', 'ἐν': 'ˈɛn', 'τῷ': 'tˈo', 'ἐνδυναμοῦντί': 'ɛndunɑmˈunti', 'με': 'mˈɛ',
    'Ὑμεῖς': 'humˈeɪs', 'ἐστε': 'ɛstˈɛ', 'τὸ': 'tˈo', 'φῶς': 'fˈos', 'τοῦ': 'tˈu', 'κόσμου': 'kˈosmu', 'οὐ': 'ˈu', 'δύναται': 'dˈunɑtaɪ', 'πόλις': 'pˈolis', 'κρυβῆναι': 'krubˈeɪnaɪ', 'ἐπάνω': 'ɛpˈɑno', 'ὄρους': 'ˈorus', 'κειμένη': 'keɪmˈɛneɪ',
    # The names of the letters
    'א': 'ˈɑlɛf', 'ב': 'bˈeɪt', 'ג': 'ɡˈiməl', 'ד': 'dˈɑlɛt', 'ה': 'hˈeɪ', 'ו': 'vˈɑv', 'ז': 'zˈɑjin', 'ח': 'xˈɛt', 'ט': 'tˈɛt', 'י': 'jˈod', 'כ': 'kˈɑf', 'ל': 'lˈɑmɛd', 'מ': 'mˈɛm', 'נ': 'nˈun', 'ס': 'sˈɑmɛx', 'ע': 'ˈɑjin', 'פ': 'pˈeɪ', 'צ': 'ʦˈɑdi', 'ק': 'kˈof', 'ר': 'rˈeɪʃ', 'ש': 'ʃˈin', 'ת': 'tˈɑv',
}
def plain(word):
    """One spelling for each word, whichever way its marks are stored."""
    return re.sub(r'[·.,;\u0387]', '', unicodedata.normalize('NFD', word))


SOUNDS = {plain(k): v for k, v in SOUNDS.items()}


def main(model, voices):
    bank = json.load(open(os.path.join(GAMES, 'bank.json')))
    texts = {}
    # How fast, and whether to keep the words apart.
    for _, letters, *_ in bank['sayings']:
        texts[letters] = 0.72
    for ref, _, tiles, _ in bank['build']:
        words = [t[0] for t in tiles]
        for word in words:
            texts.setdefault(word, 0.8)
        texts[' '.join(words)] = 0.75
        if ref == 'GEN 1:1':
            texts[' '.join(words[5:7])] = 0.72
    for char in re.findall(r"^  L\('(.)'", open(os.path.join(GAMES, 'letters.ts')).read(), re.M):
        texts[char] = 0.85
    missing = {w for t in texts for w in t.split() if plain(w) not in SOUNDS}
    if missing:
        sys.exit(f'No sounds written for: {" ".join(sorted(missing))}')

    engine = Kokoro(model, voices)
    # An English reader's voice, with a Spanish one's open vowels and strong kh.
    voice = 0.5 * engine.get_voice_style('am_michael') + 0.5 * engine.get_voice_style('em_alex')
    out = {}
    for text, speed in texts.items():
        sounds = ' '.join(SOUNDS[plain(w)] for w in text.split()).replace('r', 'ɾ') + '.'
        audio, rate = engine.create(sounds, voice=voice, speed=speed, is_phonemes=True, trim=True)
        audio = audio / max(0.01, np.abs(audio).max()) * 0.9
        audio = np.concatenate([np.zeros(rate // 25), audio, np.zeros(rate // 6)]).astype(np.float32)
        mp3 = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(rate), '-ac', '1', '-i', '-', '-map_metadata', '-1', '-b:a', '40k', '-f', 'mp3', '-'], input=audio.tobytes(), stdout=subprocess.PIPE, check=True).stdout
        out[text] = base64.b64encode(mp3).decode()
    path = os.path.join(GAMES, 'said.json')
    json.dump(out, open(path, 'w'), ensure_ascii=False, separators=(',', ':'))
    print(f'{len(out)} said, {os.path.getsize(path) // 1024} KB')


if __name__ == '__main__':
    main(*sys.argv[1:3])
