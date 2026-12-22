/// Verse X-ray: the verse lifted off the page into glowing layers, one behind
/// the other. Swipe through them: the English, the original, how it sounds,
/// word by word, who speaks, what it echoes, and the oldest English.
library;

import 'package:flutter/material.dart';

import '../data/bible_repository.dart';
import '../i18n/i18n.dart';
import '../moments/stage.dart';
import '../ui/film.dart';
import 'page.dart';

/// Closes with a passage to go to.
class XrayPage extends StatefulWidget {
  const XrayPage({super.key, required this.repository, required this.passage});

  final BibleRepository repository;
  final Passage passage;

  @override
  State<XrayPage> createState() => _XrayPageState();
}

class _XrayPageState extends State<XrayPage> {
  final _pages = PageController();
  late final _layers = _look();

  @override
  void dispose() {
    _pages.dispose();
    super.dispose();
  }

  static const _big = TextStyle(
    fontFamily: 'Spectral',
    fontSize: 27,
    height: 1.42,
    color: stageInk,
  );

  List<(String, Widget)> _look() {
    final repository = widget.repository;
    final at = widget.passage;
    final verse = repository
        .chapter(at)
        .where((v) => v.number == at.verse)
        .firstOrNull;
    if (verse == null) return const [];
    final words = repository.wordsAt(at);
    final facts = repository.page.facts(at.book, at.chapter);
    final voices = repository.page.voices;
    final speakers = {
      for (final s in facts.said)
        if (s.verse == at.verse) ?voices[s.voice]?.name,
    };
    final kinds = {
      for (final k in facts.kinds)
        if (k.verse == at.verse)
          switch (k.kind) {
            'p' => t('A promise'),
            'c' => t('A command'),
            'q' => t('A question'),
            _ => t('A warning'),
          },
    };
    final names = repository.names(at);
    final links = repository.crossReferences(at, limit: 5);
    final old = repository.page.oldVerse(oldBibles.first.$1, at);
    final way = verse.language?.direction ?? TextDirection.ltr;
    final font = verse.language == OriginalLanguage.greek
        ? null
        : 'NotoSerifHebrew';
    Widget line(String label, String text) => Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label, style: const TextStyle(fontSize: 14, color: stageSoft)),
          Text(text, style: _big.copyWith(fontSize: 23, height: 1.3)),
        ],
      ),
    );
    return [
      (t('The words'), Text(verse.english, style: _big)),
      if (verse.original case final original?)
        (
          switch (verse.language) {
            OriginalLanguage.greek => t('In Greek'),
            OriginalLanguage.aramaic => t('In Aramaic'),
            _ => t('In Hebrew'),
          },
          Text(
            original,
            textDirection: way,
            style: _big.copyWith(fontFamily: font, height: 1.8),
          ),
        ),
      if (words.isNotEmpty) ...[
        (
          t('How it sounds'),
          Text(
            words
                .map((w) => w.translit.replaceAll('.', '').toLowerCase())
                .join(' '),
            style: _big.copyWith(fontStyle: FontStyle.italic),
          ),
        ),
        (
          t('Word by word'),
          Wrap(
            textDirection: way,
            spacing: 18,
            runSpacing: 14,
            children: [
              for (final w in words)
                ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 160),
                  child: Column(
                    crossAxisAlignment: way == TextDirection.rtl
                        ? CrossAxisAlignment.end
                        : CrossAxisAlignment.start,
                    children: [
                      Text(
                        w.text,
                        textDirection: way,
                        style: _big.copyWith(fontFamily: font, fontSize: 23),
                      ),
                      Text(
                        w.gloss.replaceAll(RegExp(r'[<>\[\]]'), ''),
                        style: const TextStyle(fontSize: 14, color: stageSoft),
                      ),
                    ],
                  ),
                ),
            ],
          ),
        ),
      ],
      if (speakers.isNotEmpty || kinds.isNotEmpty || names.isNotEmpty)
        (
          t('Who and what'),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (speakers.isNotEmpty) line(t('Speaking'), speakers.join(', ')),
              if (kinds.isNotEmpty) line(t('It is'), kinds.join(', ')),
              if (names.isNotEmpty)
                line(
                  t('Named here'),
                  {for (final n in names) n.name}.join(', '),
                ),
            ],
          ),
        ),
      if (links.isNotEmpty)
        (
          t('What it echoes'),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              for (final link in links)
                VerseWords(
                  '${repository.book(link.target.book).code} '
                  '${link.target.chapter}:${link.target.verse}',
                  repository: repository,
                ),
            ],
          ),
        ),
      if (old.isNotEmpty) (t('In English, about 1395'), Text(old, style: _big)),
    ];
  }

  @override
  Widget build(BuildContext context) {
    final at = widget.passage;
    final still = !filmMotion(context);
    return Stage(
      label: t('Verse X-ray'),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 24),
            child: Text(
              '${widget.repository.book(at.book).name} '
              '${at.chapter}:${at.verse}',
              style: const TextStyle(
                fontSize: 16,
                fontWeight: FontWeight.w600,
                color: stageGold,
              ),
            ),
          ),
          Expanded(
            child: PageView.builder(
              controller: _pages,
              itemCount: _layers.length,
              itemBuilder: (context, i) {
                final glass = RepaintBoundary(
                  child: _Glass(_layers[i].$1, _layers[i].$2),
                );
                if (still) return glass;
                return AnimatedBuilder(
                  animation: _pages,
                  builder: (context, child) {
                    final page = _pages.position.haveDimensions
                        ? _pages.page!
                        : 0.0;
                    final away = (i - page).clamp(-1.0, 1.0);
                    return Transform(
                      alignment: Alignment.center,
                      transform: Matrix4.identity()
                        ..setEntry(3, 2, 0.0011)
                        ..rotateY(-0.5 * away)
                        ..scaleByDouble(
                          1 - 0.12 * away.abs(),
                          1 - 0.12 * away.abs(),
                          1,
                          1,
                        ),
                      child: child,
                    );
                  },
                  child: glass,
                );
              },
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(0, 10, 0, 24),
            child: ExcludeSemantics(
              child: AnimatedBuilder(
                animation: _pages,
                builder: (context, _) {
                  final now =
                      _pages.hasClients && _pages.position.haveDimensions
                      ? _pages.page!.round()
                      : 0;
                  return Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      for (var i = 0; i < _layers.length; i++)
                        Container(
                          width: 7,
                          height: 7,
                          margin: const EdgeInsets.symmetric(horizontal: 4),
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            color: i == now
                                ? stageGold
                                : const Color(0x33FFFFFF),
                          ),
                        ),
                    ],
                  );
                },
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// One lit pane.
class _Glass extends StatelessWidget {
  const _Glass(this.title, this.child);

  final String title;
  final Widget child;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 14),
    child: Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 560),
        child: Arrive(
          child: DecoratedBox(
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(26),
              border: Border.all(color: stageGold.withValues(alpha: 0.5)),
              gradient: const LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [Color(0xFF452A15), Color(0xFF1B110B)],
              ),
              boxShadow: const [
                BoxShadow(color: Color(0x47D9742A), blurRadius: 48),
              ],
            ),
            child: SizedBox(
              width: double.infinity,
              child: SingleChildScrollView(
                padding: const EdgeInsets.fromLTRB(26, 26, 26, 30),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text(
                      title,
                      style: const TextStyle(
                        fontSize: 14.5,
                        fontWeight: FontWeight.w600,
                        color: stageGold,
                      ),
                    ),
                    const SizedBox(height: 14),
                    child,
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    ),
  );
}
