# Branded 4 Life Inside (I15): prisons and recovery houses

A separate, small app in `inside/`, not the study Bible with things hidden. It has no code that reaches a network and asks Android for no permission at all. The workflow "Inside" stops if the finished APK asks for any.

## What is in it

- The whole Bible, Berean Standard and King James, with search; Tyndale's study notes and introductions.
- One voice, inside the APK. The workflow asks how much: some (New Testament, Psalms and Proverbs, about 290 MB), whole (about 925 MB) or none.
- Four ready paths (`inside/paths/`): Getting free (30), When anger comes (21), Missing someone (52), Going home (21). Getting free and Missing someone are the website's freedom path and year of grief, with what can't be done inside changed.
- A prayer journal and answers to the paths, locked with a PIN (`lib/vault.dart`): sealed with AES-GCM, the key drawn from the PIN with scrypt, waits after five wrong tries, locks when the app is left. A forgotten PIN means starting again. No backup, no screenshots.
- Not in it, and not to be added: accounts, sync, messages, radio, calls, Siege, links, updates.

- For the United States. In the United Kingdom the King James needs leave from its patentees, so take it out of `gather.py` first.

## On paper

`python3 inside/tool/print.py --out <folder>` makes a PDF of each path, black on white, US Letter, with every verse written out and lines to write on.

## Making it

`python3 inside/tool/gather.py` puts `inside/assets/` together from the study Bible's assets (not in git). Then `flutter test` in `inside/`. The APK: run the workflow "Inside". It is kept with the run and not released.

## Before anyone inside gets it

Ask one prison or recovery ministry: what tablets are used and who may install on them, what a chaplain has to approve, whether paper may be stapled or has to come from a publisher, whether a PIN is allowed on notes, and whether the words of the paths fit. The paths are plain encouragement and not treatment; a chaplain or counselor should read them first.
