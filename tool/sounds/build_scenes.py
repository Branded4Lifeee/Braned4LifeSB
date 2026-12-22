#!/usr/bin/env python3
"""Writes assets/scenes.json (and the website's copy): which sounds lie under
which verses in cinema audio, and how long each loop is. See notes/SOUND.md.

    python3 tool/sounds/build_scenes.py

One line a chapter, its parts set apart by "|":

    MRK 4 | 37-39@Silence storm waves:.8 | 37@waves !thunder:.6

From verse 37 until the word "Silence" in verse 39, "storm" at full and
"waves" at .8; at the word "waves" in verse 37, "thunder" once. A span without
an "@" runs to the end of its last verse. "cut" ends a span at once instead of
letting it die away. Every verse and word is looked up in the app's Bible, so
a mistake stops the build.
"""
import gzip
import json
import os
import re
import sqlite3
import tempfile

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
OUT = [os.path.join(ROOT, 'assets', 'scenes.json'),
       os.path.join(ROOT, 'web', 'src', 'lib', 'sound', 'scenes.json')]

# What lies very quietly under a chapter, or part of one, with nothing marked.
UNDER = {
    'story': {'wind': .3},
    'song': {'heaven': .22},
    'prophet': {'wind': .25, 'drone': .25},
    'letter': {'heaven': .16},
    'vision': {'heaven': .25, 'drone': .3},
}
KINDS = {
    'song': 'JOB PSA PRO ECC SNG LAM WIS SIR',
    'prophet': 'ISA JER EZK HOS JOL AMO OBA MIC NAM HAB ZEP HAG ZEC MAL',
    'letter': 'ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD',
    'vision': 'REV',
}

SCENES = '''
GEN 1 | 1-2 drone:.8 waves:.5 wind:.6 | 3 heaven:.9 | 4-5 heaven:.5 | 6-8 waves:.5 wind:.6 | 9-10 waves:.8 | 11-13 birds:.5 wind:.4 | 14-19 heaven:.6 night:.4 | 20-23 birds waves:.4 | 24-31 birds:.8 river:.3 | 3@Let there be light !rush:.4
GEN 2 | 1-3 heaven:.5 | 4-25 birds:.7 river:.6
GEN 3 | 1-7 birds:.6 | 8-13 birds:.3 wind:.6 | 14-19 drone:.6 wind:.5 | 20-24 fire:.5 wind:.7 drone:.4
GEN 4 | 8-16 wind:.8 drone:.6
GEN 6 | 1-7 drone:.5 wind:.5 | 13-22 wind:.6
GEN 7 | 4-10 wind:.8 rumble:.3 | 11-12 rain rumble:.7 waves:.6 storm:.5 | 13-16 rain:.9 storm:.5 | 17-20 waves rain:.8 storm:.6 | 21-24 waves:.8 rain:.5 drone:.5 | 11@fountains !thunder
GEN 8 | 1-3 wind:.9 waves:.6 | 4-14 lapping:.8 wind:.4 | 15-19 birds:.7 | 20-22 fire:.6 birds:.3
GEN 9 | 12-17 heaven:.7 birds:.3
GEN 11 | 1-4 murmur:.7 fire:.3 | 5-9 murmur wind:.4
GEN 15 | 5-6 night heaven:.5 | 12-16 night:.6 drone:.8 | 17-21 fire:.8 night:.6 drone:.5
GEN 18 | 1-15 birds:.4 wind:.4 | 16-33 wind:.6
GEN 19 | 1-3 night:.7 murmur:.4 | 4-11 shout:.7 night:.4 | 12-23 wind:.7 murmur:.3 | 24-26 fire storm:.6 rumble:.6 | 27-29 fire:.5 wind:.7 | 24@rained !rush | 24@fire !thunder
GEN 21 | 14-19 wind:.8
GEN 22 | 1-8 wind:.7 | 9-10 wind:.8 drone:.8 | 11-14 wind:.5 heaven:.5
GEN 24 | 10-27 river:.3 birds:.5 murmur:.3
GEN 28 | 10-15 night heaven:.8 | 16-22 birds:.4 wind:.4
GEN 32 | 22-32 river night:.8 | 24-28 river:.8 night:.6 drone:.5
GEN 37 | 12-17 wind:.6 birds:.4 | 18-28 wind:.8 drone:.5
GEN 41 | 1-7 river night:.4 | 46-49 wind:.5 murmur:.3
EXO 1 | 8-14 murmur:.5 march:.3 | 22 river:.8 drone:.5
EXO 2 | 1-10 river birds:.5 | 15-22 wind:.6 murmur:.2
EXO 3 | 1 wind:.7 | 2-22 fire:.8 wind:.4 | 5-6 fire:.8 heaven:.5
EXO 7 | 14-25 river:.8 drone:.6
EXO 8 | 1-15 river:.8 night:.8 | 20-24 wind:.7 drone:.4
EXO 9 | 8-12 fire:.4 wind:.5 | 22-26 storm rain fire:.5 rumble:.6 | 27-33 storm:.7 rain:.7 rumble:.4 | 34-35 wind:.4 | 23@thunder !thunder | 24@lightning !thunder:.8 | 28@thunder !thunder:.6
EXO 10 | 13-15 storm:.7 drone:.4 | 16-20 wind | 21-23 drone wind:.3
EXO 12 | 21-28 night:.5 murmur:.3 | 29-30 night:.3 drone murmur:.7 | 31-42 march:.5 murmur:.8 night:.4
EXO 14 | 5-9 march drone:.5 | 10-14 march:.7 murmur waves:.4 | 15-20 waves:.6 wind:.8 night:.3 | 21-22 storm waves march:.5 | 23-25 march waves:.7 storm:.6 | 26-28 waves rumble:.9 storm:.6 | 29-31 lapping murmur:.5 | 21@strong east wind !rush | 27@the sea returned !rush | 28 !splash
EXO 15 | 1-19 murmur:.5 lapping:.6 | 20-21 murmur:.7 lapping:.4 | 22-27 wind:.8 | 20@tambourines !tambourine
EXO 16 | 1-12 wind:.6 murmur:.7 | 13-21 birds:.4 wind:.5
EXO 17 | 1-5 murmur wind:.6 | 6-7 river murmur:.4 | 8-13 shout:.7 march:.8 drone:.3 | 6@water !splash
EXO 19 | 1-15 wind:.6 murmur:.4 | 16-20 storm:.7 rumble fire:.7 murmur:.4 | 21-25 rumble:.7 fire:.6 | 16@thunder !thunder | 16@ram !shofar | 19@ram !shofar:.9 | 18@quaked !thunder:.8
EXO 20 | 1-17 rumble:.4 fire:.3 heaven:.3 | 18-21 rumble storm:.6 murmur:.5 fire:.4 | 18@thunder !thunder | 18@ram !shofar
EXO 32 | 1-6 murmur fire:.4 | 15-20 shout:.4 murmur:.7 fire:.5 | 25-29 shout:.6 drone:.6 | 19@shattering !stone:.5
EXO 33 | 18-23 wind:.6 heaven:.7
EXO 40 | 34-38 heaven:.8 fire:.4 rumble:.3
LEV 9 | 22-24 fire murmur:.7 | 24@Fire !rush
LEV 25 | 8-12 murmur:.4 heaven:.3 | 9@horn !shofar
NUM 10 | 1-10 murmur:.5 | 11-36 march:.6 wind:.4 | 3@sound !trumpet
NUM 13 | 17-25 birds:.5 river:.4 | 26-33 murmur:.8
NUM 16 | 1-19 murmur:.8 | 28-35 rumble drone:.6 shout:.5 | 31@split !thunder | 35@fire !rush
NUM 20 | 2-5 murmur wind:.5 | 6-13 river:.8 murmur:.5 | 11@water gushed !splash
NUM 21 | 4-9 wind:.8 murmur:.5
DEU 5 | 4-22 rumble:.4 fire:.4 | 23-27 fire:.5 murmur:.4
DEU 34 | 1-6 wind heaven:.3 | 7-8 wind:.6 murmur:.3
JOS 3 | 1-13 river:.7 murmur:.5 | 14-17 river march:.6 murmur:.4 | 15@as soon as !splash
JOS 6 | 1-7 wind:.5 murmur:.3 | 8-14 march wind:.4 | 15-19 march drone:.5 | 20 shout rumble | 21-25 fire:.8 shout:.5 | 8@horns !shofar | 13@horns !shofar:.8 | 16@horns !shofar | 20@horns !shofar | 20@collapsed !thunder
JOS 10 | 7-10 march shout:.5 | 11 storm rain rumble:.7 | 12-14 heaven:.5 shout:.4 march:.5 | 11@hailstones !thunder
JDG 5 | 1-31 murmur:.3 river:.4 | 2-3 murmur:.4 river:.3 | 4-5 storm:.6 rumble:.7 rain:.5
JDG 6 | 11-24 wind:.5 birds:.4 | 21 fire | 21@fire !rush:.7
JDG 7 | 1-8 river:.8 murmur:.4 | 9-15 night murmur:.3 | 16-18 night:.7 fire:.3 | 19-22 shout fire:.6 march:.5 | 19@blew !shofar | 20@horns !shofar | 22@horns !shofar:.8
JDG 16 | 23-27 murmur | 28-30 murmur:.7 drone rumble:.4 | 30@pushed !stone | 30@fell !thunder
RUT 2 | 1-23 birds:.7 wind:.5
1SA 3 | 1-14 night:.8 fire:.2 | 15-18 birds:.4
1SA 7 | 5-9 murmur:.6 fire:.3 | 10-11 rumble storm:.6 shout:.6 | 10@thunder !thunder
1SA 16 | 14-23 heaven:.2 wind:.2 | 23@harp !lyre
1SA 17 | 1-3 march:.6 murmur:.6 | 4-11 march:.3 murmur:.5 drone:.5 | 12-31 murmur:.6 wind:.4 | 32-39 wind:.4 fire:.2 | 40 river wind:.4 | 41-47 wind:.7 drone:.7 | 48-49 wind:.4 drone | 50-51 wind:.6 | 52-54 shout march | 49@striking !stone:.5
2SA 6 | 1-5 murmur march:.4 | 6-11 drone:.5 wind:.4 | 12-19 murmur march:.3 | 5@tambourines !tambourine | 15@ram !shofar
2SA 22 | 1-7 waves:.5 drone:.5 | 8-16 rumble storm fire:.5 | 17-20 waves:.6 heaven:.5 | 8@shook !thunder | 14@thundered !thunder
1KI 3 | 5-15 night:.6 heaven:.4
1KI 8 | 10-11 heaven:.8 murmur:.3 | 62-66 murmur:.7 fire:.6
1KI 17 | 1-7 river birds:.8 | 8-16 fire:.3 wind:.5
1KI 18 | 20-24 murmur wind:.5 | 25-29 shout:.7 wind:.4 fire:.2 | 30-35 murmur:.5 wind:.5 | 36-37 wind:.3 | 38 fire rumble:.5 | 39 shout fire:.7 | 40-42 wind:.7 fire:.3 | 43-44 wind waves:.3 | 45-46 rain storm:.8 rumble:.4 | 34@water !splash | 38@fell !rush | 45@heavy rain !thunder
1KI 19 | 1-8 wind:.7 | 9-10 wind:.8 | 11@And a great-11@After the wind storm rumble:.4 | 11@After the wind-12@there was rumble | 12@there was-12@And after fire rumble:.3 cut | 12@And after-13 heaven:.3 | 11@tore !thunder | 11@earthquake !thunder:.8 | 12@fire !rush:.8
2KI 2 | 1-7 wind:.6 | 8 river wind:.6 | 9-10 river:.6 wind:.7 | 11-12 storm fire:.9 rumble:.4 | 13-14 river wind:.5 | 11@whirlwind !rush | 11@chariot !thunder:.6
2KI 5 | 9-14 river:.9 birds:.4 | 14@dipped !splash
2KI 6 | 8-14 march:.7 night:.6 | 15-17 march:.5 fire heaven:.6 | 18-23 march:.4 wind:.4 | 17@chariots !rush:.6
2KI 7 | 5-7 night march:.8 drone:.4
2KI 25 | 8-12 fire shout:.6 march:.6 | 13-17 fire:.6 march:.3
2CH 5 | 11-14 murmur:.7 heaven:.6 | 12@cymbals !cymbals | 13@trumpets !trumpet
2CH 20 | 14-19 murmur:.5 | 20-23 murmur march:.7 | 24-30 wind:.5 murmur:.4 | 28@harps !harp
EZR 3 | 10-13 shout:.7 murmur | 10@cymbals !cymbals | 10@trumpets !trumpet
NEH 8 | 1-12 murmur:.7
EST 8 | 15-17 shout:.4 murmur
JOB 1 | 13-19 wind:.7 drone:.5 | 20-22 wind:.5 | 16@fire !rush:.6 | 19@mighty wind !rush
JOB 38 | 1-7 storm:.8 rumble:.4 | 8-11 waves storm:.4 | 12-21 heaven:.5 waves:.3 | 22-30 storm:.6 rain:.8 | 31-33 night heaven:.6 | 34-38 rain rumble:.6 | 39-41 wind:.6 birds:.4 | 35@lightning !thunder
PSA 1 | 1-3 river:.7 birds:.5 | 4-6 wind:.7
PSA 8 | 1-9 night:.6 heaven:.5
PSA 18 | 4-6 waves:.6 drone:.6 | 7-15 rumble storm fire:.4 | 16-19 waves:.5 heaven:.5 | 7@shook !thunder | 13@thundered !thunder
PSA 19 | 1-6 heaven:.6 birds:.3
PSA 22 | 1-2 night:.5 drone:.4 | 12-18 drone:.8 murmur:.4 | 22-31 heaven:.5 murmur:.3
PSA 23 | 1-3 river:.7 birds:.7 | 4 wind drone:.6 | 5-6 heaven:.6 birds:.4
PSA 29 | 1-2 heaven:.6 | 3-4 waves rumble | 5-9 storm rumble fire:.4 | 10-11 rain:.6 heaven:.5 | 3@thunders !thunder | 7@flames !thunder:.8
PSA 42 | 1-2 river birds:.4 | 3-6 wind:.4 | 7-8 waves night:.3 | 9-11 wind:.4
PSA 46 | 1-3 rumble waves | 4-5 river:.9 birds:.4 | 6-7 rumble:.6 shout:.3 | 8-9 march:.3 fire:.4 | 10-11 heaven:.5 | 2@mountains !thunder:.7
PSA 65 | 7-8 waves murmur:.4 | 9-13 river:.7 rain:.4 birds:.6
PSA 77 | 16-19 storm rain waves:.7 rumble | 17@resounded !thunder
PSA 91 | 1-4 birds:.4 heaven:.4 | 5-8 night:.6 drone:.4 | 9-16 heaven:.5
PSA 93 | 1-2 heaven:.6 | 3-4 waves | 5 heaven:.6
PSA 96 | 11-13 waves:.6 birds:.6 heaven:.4
PSA 98 | 4-6 murmur:.6 | 7-9 waves:.7 river:.6 murmur:.3 | 5@lyre !lyre | 6@trumpets !trumpet
PSA 104 | 1-4 wind heaven:.4 | 5-9 waves rumble:.4 | 10-18 river birds | 19-23 night:.8 | 24-26 waves:.8 | 27-35 birds:.6 heaven:.4
PSA 107 | 4-9 wind | 10-16 drone:.6 | 23-27 storm waves | 28-30 lapping heaven:.4 | 33-38 river:.7 birds:.4 | 25@tempest !thunder
PSA 114 | 1-2 march:.4 | 3-6 waves river:.6 rumble:.5 | 7-8 rumble river:.6
PSA 121 | 1-2 wind:.6 | 3-8 night:.6 heaven:.4
PSA 130 | 1-4 waves:.4 drone:.5 | 5-8 night:.7
PSA 137 | 1-4 river:.8 wind:.4 | 5-9 river:.4 drone:.7 | 2@harps !harp:.6
PSA 148 | 1-6 heaven:.8 | 7-10 waves:.7 storm:.4 birds:.6 | 11-14 murmur:.5 heaven:.5
PSA 150 | 1-2 heaven:.7 | 3-6 murmur:.7 heaven:.5 | 3@horn !shofar | 3@harp !harp | 4@tambourine !tambourine | 5@cymbals !cymbals
SNG 2 | 8-17 birds river:.3
ISA 6 | 1-4 heaven rumble:.5 | 5-7 heaven:.6 fire:.6 | 8-13 heaven:.4 drone:.5 | 4@shook !thunder:.8
ISA 9 | 1-2 drone:.4 heaven:.4 | 3-5 murmur:.4 fire:.5 march:.3 | 6-7 heaven:.8
ISA 35 | 1-2 birds:.7 heaven:.4 | 6-7 river birds:.6 | 8-10 murmur:.6 heaven:.6
ISA 40 | 3-5 wind heaven:.4 | 6-8 wind:.7 | 9-11 birds:.5 heaven:.5 | 12-17 waves:.5 heaven:.4 | 21-26 night:.6 heaven:.6 | 28-31 wind:.7 heaven:.6
ISA 43 | 2 waves:.7 river:.7 fire:.5 | 16-21 waves:.6 river:.7 wind:.4
ISA 53 | 1-3 wind:.5 drone:.4 | 4-9 drone:.8 wind:.4 | 10-12 heaven:.5 drone:.3
JER 38 | 6-13 drone:.7 lapping:.3 | 6@mud !splash:.5
LAM 1 | 1-7 wind:.8 drone:.4
EZK 1 | 1-3 river:.7 | 4-14 storm fire rumble:.4 | 15-21 rumble:.6 heaven:.5 | 22-28 waves:.7 heaven rumble:.4 | 4@flashing !thunder
EZK 37 | 1-6 wind:.9 | 7-8 rumble:.6 wind:.7 march:.3 | 9-10 storm:.8 march:.7 | 11-14 wind:.5 heaven:.5 | 7@rattling !stone:.7 | 10@breath !rush:.7
EZK 47 | 1-12 river birds:.4
DAN 3 | 1-7 murmur | 8-18 murmur:.4 fire:.3 | 19-23 fire march:.4 | 24-25 fire:.9 heaven:.6 | 26-30 fire:.5 murmur:.5 | 5@horn !trumpet | 22@flames !rush
DAN 5 | 1-4 murmur | 5-9 drone murmur:.5 | 25-31 drone:.7 night:.4 | 5@fingers !stone:.4
DAN 6 | 16-18 night:.7 drone:.7 | 19-23 birds:.4 heaven:.5 | 17@stone !stone
DAN 7 | 1-8 waves storm:.7 drone:.5 | 9-10 fire heaven rumble:.4 | 11-12 fire:.8 | 13-14 heaven
JOL 2 | 1-2 drone march:.4 | 3-11 march fire:.7 rumble:.6 | 28-32 heaven:.7 wind:.5 | 1@ram !shofar | 15@ram !shofar
AMO 5 | 24 river | 24@roll !splash:.6
JON 1 | 1-3 lapping murmur:.4 | 4-14 storm waves rumble:.4 | 15@At-15@grew storm waves cut | 16 lapping:.7 murmur:.3 | 17 waves:.4 drone | 4@wind !thunder | 11@worse !thunder:.8 | 15@cast him !splash
JON 2 | 1-9 drone waves:.4 lapping:.4 | 10 waves:.8 birds:.3 | 10@vomited !splash
JON 4 | 5-11 wind birds:.3
NAM 1 | 2-6 storm rumble fire:.4 | 3@whirlwind !thunder
HAB 3 | 3-15 rumble storm:.7 waves:.5 | 17-19 wind:.5 heaven:.5
ZEC 9 | 14-15 storm:.7 shout:.4 | 14@ram !shofar
MAT 2 | 1-8 murmur:.4 | 9-12 night heaven:.5 | 13-15 night:.8 wind:.4 | 16-18 drone:.8 murmur:.3
MAT 3 | 1-12 river:.8 murmur:.5 wind:.3 | 13-15 river:.8 | 16-17 river:.4 heaven | 16@baptized !splash
MAT 4 | 1-11 wind:.9 | 18-22 lapping birds:.4 | 23-25 murmur:.8
MAT 5 | 1-2 murmur:.5 birds:.5 | 3-48 birds:.35 wind:.3
MAT 7 | 24-27 storm:.8 rain rumble:.3 | 28-29 murmur:.7 | 27@fell !thunder
MAT 8 | 23 lapping | 24-26@and it was storm waves rumble:.3 cut | 26@and it was-27 lapping | 24@storm !thunder
MAT 14 | 15-21 murmur birds:.4 lapping:.3 | 22-23 lapping night:.5 | 24-31 storm waves night:.3 | 32-33 lapping | 24@buffeted !thunder:.7 | 30@sink !splash
MAT 17 | 1-3 wind:.5 heaven:.7 | 4-8 heaven rumble:.3 | 5@cloud !thunder:.5
MAT 21 | 1-7 birds:.4 wind:.4 | 8-11 shout:.6 murmur | 12-13 murmur | 14-16 murmur:.7 | 12@overturned !stone:.7
MAT 26 | 17-30 murmur:.2 fire:.25 night:.3 | 31-35 night:.7 | 36-46 night wind:.4 | 47-56 night:.7 march:.6 murmur:.6 | 57-68 murmur:.7 fire:.3 | 69-75 fire:.7 night:.7 murmur:.3
MAT 27 | 11-14 murmur:.5 | 15-26 shout:.7 murmur:.7 | 27-31 murmur march:.5 | 32-44 murmur:.7 wind:.6 | 45-49 wind drone:.9 | 50 drone:.9 wind | 51-54 rumble wind:.7 | 55-56 wind:.6 | 57-61 wind:.5 | 62-66 march:.3 night:.4 | 51@earth quaked !thunder | 60@rolled !stone | 24@water !splash:.4
MAT 28 | 1 birds:.5 wind:.3 | 2-4 rumble heaven:.8 | 5-10 birds:.6 heaven:.5 | 16-20 wind:.4 heaven:.6 | 2@earthquake !thunder | 2@rolled !stone
MRK 1 | 4-8 river:.8 murmur:.5 | 9-11 river:.6 heaven:.7 | 12-13 wind | 16-20 lapping birds:.4 | 32-34 murmur:.8 night:.3 | 35 night:.8 birds:.2 | 9@baptized !splash
MRK 2 | 1-12 murmur:.8
MRK 4 | 1-2 lapping:.7 murmur:.6 | 3-34 lapping:.5 | 35-36 lapping night:.4 | 37-39@Be still storm waves rumble:.4 cut | 39@Be still-41 lapping | 37@storm !thunder | 38@perishing !thunder:.8
MRK 5 | 1-13 lapping:.6 wind:.5 drone:.4 | 21-34 murmur lapping:.3 | 38-40 murmur:.8 | 41-43 heaven:.4 | 13@drowned !splash
MRK 6 | 34-44 murmur birds:.4 | 45-47 lapping night:.5 | 48-50 storm:.9 waves:.8 night:.3 | 51@Then-51@wind storm:.8 waves:.7 cut | 51@wind lapping | 53-56 murmur:.8
MRK 11 | 1-7 birds:.4 wind:.4 | 8-10 shout:.6 murmur | 15-18 murmur | 15@overturned !stone:.7
MRK 14 | 32-42 night wind:.4 | 43-52 night:.7 march:.5 murmur:.6 | 53-65 murmur:.7 fire:.3 | 66-72 fire:.7 night:.7
MRK 15 | 6-15 shout:.7 murmur:.7 | 16-20 murmur march:.5 | 21-32 murmur:.7 wind:.6 | 33-37 wind drone:.9 | 38-41 rumble:.7 wind:.7 | 42-47 wind:.5 | 38@torn !thunder:.7 | 46@rolled !stone
MRK 16 | 1-4 birds:.6 wind:.3 | 5-8 birds:.4 heaven:.6
LUK 2 | 1-5 murmur:.6 wind:.3 | 6-7 night:.7 | 8 night wind:.3 | 9-12 night:.5 heaven | 13-14 heaven murmur:.3 | 15-20 night:.7 birds:.2 | 9@glory !rush:.5
LUK 5 | 1-3 lapping murmur:.6 | 4-7 lapping birds:.5 | 8-11 lapping | 6@large number !splash:.7
LUK 8 | 4-15 murmur:.4 birds:.4 | 22 lapping | 23@windstorm-24@they subsided storm waves rumble:.3 cut | 24@they subsided-25 lapping | 23@windstorm !thunder | 40-48 murmur | 49-56 murmur:.4
LUK 10 | 30-35 wind:.6 birds:.2
LUK 15 | 3-7 wind:.6 birds:.4 | 11-19 wind:.5 | 20-32 murmur:.5 birds:.4
LUK 17 | 11-19 wind:.4 murmur:.4
LUK 19 | 1-10 murmur:.9 | 28-36 birds:.4 wind:.4 | 37-40 shout:.6 murmur | 45-48 murmur
LUK 22 | 14-38 murmur:.2 fire:.25 night:.3 | 39-46 night wind:.4 | 47-53 night:.6 march:.6 murmur:.6 | 54-62 fire:.7 night:.7 murmur:.3
LUK 23 | 1-12 murmur:.7 | 13-25 shout:.8 murmur:.7 | 26-32 murmur:.7 march:.4 | 33-43 murmur:.5 wind:.6 | 44-46 wind drone:.9 | 47-49 wind:.6 murmur:.3 | 50-56 wind:.5
LUK 24 | 1-3 birds:.6 wind:.3 | 4-8 heaven:.8 | 13-27 birds:.4 wind:.5 | 28-35 fire:.3 night:.4 | 50-53 heaven:.8 wind:.4
JHN 1 | 1-5 heaven:.8 | 19-28 river:.7 murmur:.4 | 29-34 river:.8 heaven:.4
JHN 2 | 1-11 murmur:.6 | 13-17 murmur | 7@water !splash:.6 | 15@overturned !stone:.7
JHN 3 | 1-21 night:.7 | 22-30 river:.7 murmur:.3
JHN 4 | 5-26 wind:.4 birds:.4
JHN 5 | 1-9 lapping:.7 murmur:.7
JHN 6 | 1-15 murmur birds:.4 | 16-20 storm:.8 waves night:.4 | 21 lapping
JHN 11 | 28-37 murmur:.6 wind:.3 | 38-42 wind:.6 murmur:.3 | 43-44 wind:.3 heaven:.6 | 41@took away the stone !stone
JHN 12 | 12-19 shout:.6 murmur | 27-30 heaven:.6 rumble:.4 murmur:.4 | 29@thundered !thunder:.7
JHN 13 | 1-30 fire:.25 night:.3 | 5@water !splash:.4
JHN 18 | 1-11 night:.8 march:.5 river:.3 | 12-14 march:.6 night:.5 | 15-18 fire:.7 night:.6 | 25-27 fire:.7 night:.6 | 28-40 murmur:.7
JHN 19 | 1-3 murmur march:.4 | 4-16 shout:.8 murmur:.6 | 17-24 murmur:.7 wind:.5 | 25-27 wind:.6 | 28-30 wind drone:.9 | 38-42 birds:.2 wind:.5
JHN 20 | 1-10 birds:.6 wind:.3 | 11-18 birds:.7 heaven:.5 | 19-23 night:.5 heaven:.4
JHN 21 | 1-3 lapping night:.6 | 4-8 lapping birds:.5 | 9-14 fire:.6 lapping:.6 birds:.4 | 15-25 lapping:.6 birds:.4 | 7@jumped !splash
ACT 1 | 9-11 heaven:.8 wind:.4
ACT 2 | 1 murmur:.4 | 2-4 storm fire:.7 heaven:.4 | 5-13 murmur | 14-36 murmur:.35 | 37-41 murmur:.7 | 2@rushing !rush
ACT 7 | 54-58 shout murmur:.6 | 59-60 shout:.5 heaven:.5
ACT 8 | 36-39 river:.8 birds:.4 | 38@water !splash
ACT 9 | 1-2 wind:.5 | 3-6 heaven rumble:.3 | 7-9 wind:.6 | 3@light !rush:.6
ACT 12 | 6 night:.7 drone:.3 | 7-10 night:.5 heaven:.7 | 11-16 night:.7 | 10@opened !stone:.6
ACT 16 | 13-15 river:.8 birds:.5 | 19-24 shout:.6 murmur | 25 night:.6 heaven:.4 | 26 rumble | 27-34 night:.5 fire:.3 | 26@earthquake !thunder
ACT 19 | 23-41 shout:.7 murmur
ACT 27 | 1-13 lapping waves:.4 wind:.5 | 14-26 storm waves rain:.7 rumble:.3 | 27-38 waves storm:.6 night:.5 rain:.4 | 39-44 waves storm:.4 | 14@Northeaster !thunder | 20@storm !thunder:.8 | 41@pounding !stone
ACT 28 | 1-6 rain:.8 fire:.7 waves:.3
1CO 13 | 1-13 heaven:.3 | 1@gong !cymbals
1CO 15 | 51-57 heaven:.8 | 52@trumpet !shofar
1TH 4 | 16-17 heaven:.9 wind:.4 | 16@trumpet !shofar
HEB 12 | 18-21 fire:.6 storm:.7 rumble:.6 | 22-24 heaven | 26-29 rumble:.6 fire:.5 | 19@trumpet !trumpet | 26@shook !thunder:.7
REV 1 | 10-16 heaven waves:.6 fire:.3 | 17-20 heaven:.7 | 10@trumpet !trumpet
REV 4 | 1-4 heaven | 5-6 heaven:.9 rumble:.7 fire:.6 lapping:.3 | 7-11 heaven murmur:.3 | 1@trumpet !trumpet | 5@thunder !thunder
REV 5 | 1-7 heaven:.8 | 8-10 heaven | 11-14 heaven murmur:.7 | 8@harp !harp
REV 6 | 1-8 march:.8 drone:.6 | 9-11 heaven:.4 drone:.6 | 12-17 rumble storm:.7 shout:.4 | 1@thunder !thunder | 12@earthquake !thunder
REV 7 | 9-12 murmur heaven | 13-17 heaven:.8 river:.3
REV 8 | 1 heaven:.05 | 2-5 fire:.6 rumble:.5 heaven:.4 | 6-7 storm fire:.8 | 8-9 waves fire:.7 rumble:.5 | 10-11 river:.7 fire:.5 | 12-13 drone wind:.6 | 5@earthquake !thunder | 7@sounded !trumpet | 8@sounded !trumpet | 10@sounded !trumpet | 12@sounded !trumpet
REV 11 | 13 rumble shout:.5 | 15-18 heaven murmur:.6 | 19 storm rumble heaven:.4 | 15@trumpet !trumpet | 19@thunder !thunder
REV 12 | 7-9 shout:.6 rumble drone:.7 | 10-12 heaven murmur:.4
REV 14 | 1-5 waves:.7 heaven | 2@harpists !harp | 2@thunder !thunder:.7
REV 16 | 17-21 rumble storm rain:.6 | 18@lightning !thunder | 18@earthquake !thunder
REV 18 | 1-3 rumble:.5 fire:.5 | 8-10 fire murmur:.5 | 17-19 waves:.6 fire:.6 murmur:.6 | 21 waves:.8 | 21@cast it !splash
REV 19 | 1-8 murmur heaven waves:.5 | 11-16 march heaven:.7 | 17-21 march:.7 fire:.6 shout:.4 | 6@thunder !thunder
REV 20 | 7-10 march:.8 fire shout:.3 | 11-15 heaven:.5 drone fire:.4 rumble:.3 | 9@fire !rush
REV 21 | 1-4 heaven | 5-8 heaven:.8 river:.3 | 9-27 heaven:.9
REV 22 | 1-5 river:.9 heaven birds:.5 | 6-21 heaven:.6
'''


def database():
    with gzip.open(os.path.join(ROOT, 'assets', 'bible.db.gz')) as f, tempfile.NamedTemporaryFile(suffix='.db', delete=False) as out:
        out.write(f.read())
    db = sqlite3.connect(out.name)
    os.unlink(out.name)
    return db


def bible(db):
    """Gives a chapter as {verse number: (place from zero, words)}."""
    codes = dict(db.execute('SELECT code, id FROM book'))

    def chapter(code, number):
        rows = db.execute('SELECT ord, label, english FROM verse WHERE book=? AND chapter=? ORDER BY ord', (codes[code], number)).fetchall()
        return {int(re.match(r'\d+', label).group()): (ord_, text) for ord_, label, text in rows}
    return chapter


def main():
    chapter = bible(database())
    listing = json.load(open(os.path.join(ROOT, 'assets', 'sounds', 'sounds.json')))
    sounds = listing['sounds']
    wrong = []
    out = {}

    def level(part, loop):
        name, _, n = part.partition(':')
        if name not in sounds or ('loop' in sounds[name]) != loop:
            wrong.append(f'{ref}: no sound {name}')
        return name, float(n or 1)

    for line in SCENES.strip().split('\n'):
        ref, *parts = [p.strip() for p in line.split('|')]
        code, number = ref.split()
        verses = chapter(code, int(number))

        def place(text, end):
            verse, _, word = text.partition('@')
            if int(verse) not in verses:
                wrong.append(f'{ref}:{verse} is not a verse')
                return 0
            at, words = verses[int(verse)]
            if not word:
                return at + (1 if end else 0)
            found = words.lower().find(word.lower())
            if found < 0:
                wrong.append(f'{ref}:{verse} has no "{word}": {words}')
            return round(at + max(0, found) / max(1, len(words)), 3)

        spans, hits = [], []
        for part in parts:
            # The place ends where the first sound's name begins.
            if ' !' in part:
                where, name = part.rsplit(' !', 1)
                hits.append([place(where, False), *level(name, False)])
                continue
            split = re.match(r'(.*?)\s+((?:(?:cut|' + '|'.join(sounds) + r')(?::[\d.]+)?(?:\s+|$))+)$', part)
            if not split:
                wrong.append(f'{ref}: cannot read "{part}"')
                continue
            where, names = split[1], split[2].split()
            first, _, last = where.partition('-')
            cut = 'cut' in names
            a, b = place(first, False), place(last or first.partition('@')[0], not last or '@' not in last)
            beds = dict(level(x, True) for x in names if x != 'cut')
            if b <= a:
                wrong.append(f'{ref}: "{part}" ends before it begins')
            spans.append([a, b, beds] + ([1] if cut else []))
        key = f'{code} {number}'
        if key in out:
            wrong.append(f'{ref} is there twice')
        out[key] = {'spans': spans, 'hits': sorted(hits)}
    if wrong:
        raise SystemExit('\n'.join(wrong))
    kinds = {code: kind for kind, codes in KINDS.items() for code in codes.split()}
    text = json.dumps({'lead': listing['lead'], 'loops': {n: s['loop'] for n, s in sounds.items() if 'loop' in s},
                       'under': UNDER, 'kinds': kinds, 'chapters': out}, separators=(',', ':'))
    for path in OUT:
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, 'w') as f:
            f.write(text + '\n')
    print(f'{len(out)} chapters, {len(text) // 1024} KB')


if __name__ == '__main__':
    main()
