/// Word of the day: one Hebrew or Greek word, its sound, a picture of a story
/// that uses it (when there is one), and three verses.
library;

import 'package:flutter/material.dart';

import '../art/art_content.dart';
import '../art/art_image.dart';
import '../data/bible_repository.dart';
import '../i18n/i18n.dart';
import '../kids/kids.dart' show dayNumber;
import '../ui/cards.dart';
import '../ui/gallery.dart';
import '../voice/original_speech.dart';
import 'moments.dart';
import 'stage.dart';

DayWord wordOfDay(Moments moments, DateTime now, [int back = 0]) =>
    moments.words[(dayNumber(now) - back) % moments.words.length];

/// Engravings of a story whose own verses use the word.
List<Engraving> picturesOf(
  BibleRepository repository,
  List<Passage> uses,
) {
  final chapters = <(int, int), Set<int>>{};
  for (final p in uses) {
    chapters.putIfAbsent((p.book, p.chapter), () => {}).add(p.verse ?? 0);
  }
  return [
    for (final art in engravings)
      if (repository.reference(art.passage.split('-').first) case final p?)
        if (chapters[(p.book, p.chapter)] case final verses?)
          if (verses.any(
            (v) =>
                v >= p.verse! &&
                v <= (int.tryParse(art.passage.split('-').last) ?? p.verse!),
          ))
            art,
  ];
}

class WordPage extends StatefulWidget {
  const WordPage({super.key, required this.repository, required this.moments});

  final BibleRepository repository;
  final Moments moments;

  @override
  State<WordPage> createState() => _WordPageState();
}

class _WordPageState extends State<WordPage> {
  final _now = DateTime.now();
  var _back = 0;
  late DayWord _word;
  late List<Passage> _uses;
  Engraving? _art;

  @override
  void initState() {
    super.initState();
    _look();
  }

  void _look() {
    _word = wordOfDay(widget.moments, _now, _back);
    _uses = widget.repository.study.occurrences(_word.strong);
    final art = picturesOf(widget.repository, _uses);
    _art = art.isEmpty ? null : art[dayNumber(_now) % art.length];
  }

  @override
  Widget build(BuildContext context) {
    final greek = _word.strong.startsWith('G');
    final art = _art;
    // Three verses, from the start, the middle and the end of its uses.
    final picks = {
      if (_uses.isNotEmpty)
        for (final k in const [0.12, 0.5, 0.88])
          (_uses.length * k).floor(): _uses[(_uses.length * k).floor()],
    }.values;
    return GalleryScaffold(
      title: t('Word of the day'),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 0, 16, 32),
        children: [
          ClipRRect(
            borderRadius: BorderRadius.circular(20),
            child: SizedBox(
              height: 270,
              child: Stack(
                fit: StackFit.expand,
                children: [
                  const ColoredBox(color: Color(0xFF14100D)),
                  if (art != null)
                    ArtImage(
                      art,
                      store: Pictures.of(context),
                      label: false,
                      grade: const ColorFilter.matrix([
                        0.24, 0.18, 0.04, 0, 0, //
                        0.18, 0.18, 0.04, 0, 0, //
                        0.14, 0.14, 0.06, 0, 0, //
                        0, 0, 0, 1, 0,
                      ]),
                    ),
                  Center(
                    child: Padding(
                      padding: const EdgeInsets.all(20),
                      child: FittedBox(
                        child: Column(
                          children: [
                            Text(
                              _word.lemma,
                              textDirection: greek
                                  ? TextDirection.ltr
                                  : TextDirection.rtl,
                              style: TextStyle(
                                fontFamily: greek ? null : 'NotoSerifHebrew',
                                fontSize: 72,
                                height: 1.4,
                                color: const Color(0xFFFFE3AE),
                              ),
                            ),
                            Text(
                              _word.say,
                              style: const TextStyle(
                                fontFamily: 'Spectral',
                                fontStyle: FontStyle.italic,
                                fontSize: 24,
                                color: Color(0xFFF6EEE2),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 16),
          Row(
            children: [
              Expanded(
                child: Text(
                  _word.gloss,
                  style: galleryTitle(
                    context,
                    24,
                  ).copyWith(fontWeight: FontWeight.w400),
                ),
              ),
              TextButton.icon(
                icon: const Icon(Icons.volume_up_outlined),
                label: Text(t('Hear it')),
                onPressed: () => wordVoice.say(
                  text: _word.lemma,
                  language: greek
                      ? OriginalLanguage.greek
                      : OriginalLanguage.hebrew,
                  guide: _word.say,
                  speed: 0.7,
                ),
              ),
            ],
          ),
          Text(_word.why, style: proseOf(context)),
          const SizedBox(height: 10),
          Text(
            [
              fill(t('Used in {n} verses.'), {'n': _uses.length}),
              if (art != null) fill(t('Picture: {name}'), {'name': art.title}),
            ].join(' '),
            style: quietOf(context),
          ),
          for (final p in picks) ...[
            const SizedBox(height: 12),
            SoftCard(
              onTap: () => Navigator.of(context).pop(p),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    oneLine(widget.repository.verseText(p)),
                    style: proseOf(context),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    '${widget.repository.book(p.book).name} '
                    '${p.chapter}:${p.verse}',
                    style: quietOf(context),
                  ),
                ],
              ),
            ),
          ],
          const SizedBox(height: 16),
          Wrap(
            spacing: 10,
            children: [
              OutlinedButton(
                onPressed: () => setState(() {
                  _back++;
                  _look();
                }),
                child: Text(t('The day before')),
              ),
              if (_back > 0)
                OutlinedButton(
                  onPressed: () => setState(() {
                    _back = 0;
                    _look();
                  }),
                  child: Text(t('Today')),
                ),
            ],
          ),
        ],
      ),
    );
  }
}
