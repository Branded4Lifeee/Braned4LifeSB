/// The original page: the book with no verse numbers, headings or chapter
/// breaks, which were all added much later. Or as it was first written, in
/// Hebrew without vowels and Greek with no spaces.
library;

import 'package:flutter/material.dart';

import '../data/bible_repository.dart';
import '../i18n/i18n.dart';
import '../moments/stage.dart' show quietOf;
import 'page.dart';

class BarePage extends StatefulWidget {
  const BarePage({super.key, required this.repository, required this.passage});

  final BibleRepository repository;
  final Passage passage;

  @override
  State<BarePage> createState() => _BarePageState();
}

class _BarePageState extends State<BarePage> {
  late final _book = widget.repository.book(widget.passage.book);
  late var _from = widget.passage.chapter;
  var _first = false;

  /// The verses of a chapter run together, broken only where the text itself
  /// makes a long pause.
  List<String> _paragraphs(int chapter) {
    final place = Passage(_book.id, chapter);
    final setting = widget.repository.setting(place);
    final out = <String>[];
    for (final v in widget.repository.chapter(place)) {
      if (v.label == '0') continue;
      if (out.isEmpty || (setting.of(v.ord).gap && out.last.length > 500)) {
        out.add('');
      }
      final words = v.english.replaceAll(RegExp(r'\s+'), ' ').trim();
      out.last = out.last.isEmpty ? words : '${out.last} $words';
    }
    return out;
  }

  Widget _chapter(BuildContext context, int chapter) {
    final scheme = Theme.of(context).colorScheme;
    if (_first) {
      final verses = widget.repository.chapter(Passage(_book.id, chapter));
      final language = verses
          .where((v) => v.original != null)
          .firstOrNull
          ?.language;
      if (language == null) return const SizedBox.shrink();
      final greek = language == OriginalLanguage.greek;
      return Text(
        greek
            // A place to break the line after every letter, as they did.
            ? greekAsWritten(
                verses.map((v) => v.original ?? '').join(),
              ).split('').join('\u200b')
            : hebrewAsWritten(verses.map((v) => v.original ?? '').join(' ')),
        textDirection: language.direction,
        style: TextStyle(
          fontFamily: greek ? null : 'NotoSerifHebrew',
          fontSize: greek ? 21 : 25,
          height: 1.75,
          letterSpacing: greek ? 1.2 : null,
          color: scheme.onSurface,
        ),
      );
    }
    final style = TextStyle(
      fontFamily: 'Spectral',
      fontSize: 20,
      height: 1.72,
      color: scheme.onSurface,
    );
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final (i, words) in _paragraphs(chapter).indexed)
          i == 0 && chapter == _from && words.length > 1
              ? Text.rich(
                  TextSpan(
                    children: [
                      TextSpan(
                        text: words[0],
                        style: TextStyle(
                          fontSize: 58,
                          height: 1,
                          color: scheme.primary,
                        ),
                      ),
                      TextSpan(text: words.substring(1)),
                    ],
                  ),
                  style: style,
                )
              // A chapter goes on where the last one stopped, with only the
              // small step in that a new thought has.
              : Text.rich(
                  TextSpan(
                    children: [
                      const WidgetSpan(child: SizedBox(width: 30)),
                      TextSpan(text: words),
                    ],
                  ),
                  style: style,
                ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    final quiet = quietOf(context);
    final language = widget.repository
        .chapter(widget.passage)
        .where((v) => v.original != null)
        .firstOrNull
        ?.language;
    Widget note(String text) => Padding(
      padding: const EdgeInsets.symmetric(vertical: 24),
      child: Text(text, textAlign: TextAlign.center, style: quiet),
    );
    return Scaffold(
      appBar: AppBar(
        titleSpacing: 0,
        title: SegmentedButton<bool>(
          showSelectedIcon: false,
          segments: [
            ButtonSegment(value: false, label: Text(t('In English'))),
            ButtonSegment(value: true, label: Text(t('As first written'))),
          ],
          selected: {_first},
          onSelectionChanged: (chosen) =>
              setState(() => _first = chosen.single),
        ),
      ),
      body: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 680),
          child: ListView.builder(
            key: ValueKey((_from, _first)),
            padding: const EdgeInsets.fromLTRB(24, 8, 24, 48),
            itemCount: _book.chapters - _from + 3,
            itemBuilder: (context, i) {
              if (i == 0) {
                return Column(
                  children: [
                    if (_from > 1)
                      TextButton(
                        onPressed: () => setState(() => _from = 1),
                        child: Text(t('Read from the start of the book')),
                      ),
                    if (_first)
                      note(switch (language) {
                        null => t(
                          'The original of this book is not in the app.',
                        ),
                        OriginalLanguage.greek => t(
                          'Greek was written in capitals with no spaces between the words. This is how the first readers met it.',
                        ),
                        _ => t(
                          'Hebrew was written with no vowels. The dots came about a thousand years later.',
                        ),
                      }),
                  ],
                );
              }
              if (i == _book.chapters - _from + 2) {
                return note(
                  t(
                    'Chapters were added about the year 1200, and verse numbers in 1551.',
                  ),
                );
              }
              return _chapter(context, _from + i - 1);
            },
          ),
        ),
      ),
    );
  }
}
