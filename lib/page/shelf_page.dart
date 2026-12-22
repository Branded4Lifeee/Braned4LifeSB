/// Switch my canon: the same books walk to their places on another church's
/// shelf. The choice also orders "Every book" in the library.
library;

import 'dart:math';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../data/bible_repository.dart';
import '../i18n/i18n.dart';
import '../moments/stage.dart';
import '../settings.dart';
import '../ui/gallery.dart';
import 'page.dart';
import 'pages.dart';

const _spines = [
  Color(0xFF7A2C1E),
  Color(0xFF2D4F6B),
  Color(0xFF6B5320),
  Color(0xFF3C5A37),
  Color(0xFF5B3566),
  Color(0xFF1F5A5C),
];

/// The name of a canon in the language of the menus.
String _named(Shelf shelf) => switch (shelf.letter) {
  'J' => t('Jewish'),
  'C' => t('Catholic'),
  'O' => t('Orthodox'),
  'E' => t('Ethiopian'),
  _ => t('Protestant'),
};

class ShelfPage extends StatelessWidget {
  const ShelfPage({
    super.key,
    required this.repository,
    required this.reading,
    required this.settings,
  });

  final BibleRepository repository;
  final Reading reading;
  final Settings settings;

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: settings,
    builder: (context, _) {
      final scheme = Theme.of(context).colorScheme;
      final chosen = reading.canons.firstWhere(
        (c) => c.letter == settings.canon,
        orElse: () => reading.canons[1],
      );
      final books = {for (final b in repository.books) b.code: b};
      final spines = [
        for (final (g, (_, codes)) in chosen.groups.indexed)
          for (final code in codes)
            if (books[code] case final book?) (book, _spines[g % 6]),
      ];
      return GalleryScaffold(
        title: t('Switch my canon'),
        body: ListView(
          padding: const EdgeInsets.fromLTRB(16, 0, 16, 32),
          children: [
            PageIntro(
              t(
                'Whose Bible is it? Every church and synagogue keeps its own shelf. Choose one and watch the books move.',
              ),
            ),
            Wrap(
              spacing: 8,
              children: [
                for (final each in reading.canons)
                  ChoiceChip(
                    label: Text(_named(each)),
                    showCheckmark: false,
                    selected: each == chosen,
                    onSelected: (_) {
                      HapticFeedback.selectionClick();
                      settings.canon = each.letter;
                    },
                  ),
              ],
            ),
            const SizedBox(height: 12),
            Text(chosen.about, style: proseOf(context)),
            const SizedBox(height: 10),
            GoldLabel(fill(t('{n} books here'), {'n': spines.length})),
            const SizedBox(height: 16),
            _shelf(context, spines),
            const SizedBox(height: 18),
            Wrap(
              spacing: 18,
              runSpacing: 6,
              children: [
                for (final (g, (title, codes)) in chosen.groups.indexed)
                  Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Container(
                        width: 12,
                        height: 12,
                        margin: const EdgeInsets.only(right: 6),
                        decoration: BoxDecoration(
                          color: _spines[g % 6],
                          borderRadius: BorderRadius.circular(3),
                        ),
                      ),
                      Flexible(child: Text('$title  ${codes.length}')),
                    ],
                  ),
              ],
            ),
            const SizedBox(height: 16),
            Text(
              t(
                '“Every book” in Explore now follows this order. Choose “All” there to see all 232 again.',
              ),
              style: TextStyle(fontSize: 14, color: scheme.onSurfaceVariant),
            ),
          ],
        ),
      );
    },
  );

  /// The books side by side; each slides to its new place when the canon
  /// changes, because each keeps its key.
  Widget _shelf(BuildContext context, List<(Book, Color)> spines) {
    final scheme = Theme.of(context).colorScheme;
    const wide = 28.0;
    const gap = 3.0;
    const row = 166.0;
    return LayoutBuilder(
      builder: (context, box) {
        final across = max(1, ((box.maxWidth + gap) / (wide + gap)).floor());
        final rows = (spines.length / across).ceil();
        final still = MediaQuery.disableAnimationsOf(context);
        return SizedBox(
          height: rows * row,
          child: Stack(
            children: [
              for (var i = 0; i < rows; i++)
                Positioned(
                  left: 0,
                  right: 0,
                  top: i * row + 152,
                  height: 5,
                  child: ColoredBox(color: scheme.outlineVariant),
                ),
              for (final (i, (book, color)) in spines.indexed)
                AnimatedPositioned(
                  key: ValueKey(book.code),
                  duration: still
                      ? Duration.zero
                      : const Duration(milliseconds: 700),
                  curve: const Cubic(0.22, 1, 0.36, 1),
                  left: i % across * (wide + gap),
                  top:
                      i ~/ across * row +
                      46 * (1 - min(1, sqrt(book.chapters / 60))),
                  width: wide,
                  height: 106 + 46 * min(1, sqrt(book.chapters / 60)),
                  child: RepaintBoundary(
                    child: _Spine(
                      book.name,
                      color,
                      () => Navigator.of(context).pop(Passage(book.id, 1)),
                    ),
                  ),
                ),
            ],
          ),
        );
      },
    );
  }
}

class _Spine extends StatelessWidget {
  const _Spine(this.name, this.color, this.onTap);

  final String name;
  final Color color;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    label: name,
    excludeSemantics: true,
    child: GestureDetector(
      onTap: onTap,
      child: DecoratedBox(
        decoration: BoxDecoration(
          borderRadius: const BorderRadius.vertical(
            top: Radius.circular(4),
            bottom: Radius.circular(2),
          ),
          gradient: LinearGradient(
            colors: [
              Color.lerp(color, Colors.white, 0.16)!,
              color,
              Color.lerp(color, Colors.black, 0.28)!,
            ],
            stops: const [0, 0.3, 1],
          ),
        ),
        child: RotatedBox(
          quarterTurns: 1,
          child: Center(
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 5),
              child: Text(
                name,
                maxLines: 1,
                overflow: TextOverflow.fade,
                softWrap: false,
                textScaler: TextScaler.noScaling,
                style: const TextStyle(
                  fontSize: 12.5,
                  fontWeight: FontWeight.w500,
                  color: Color(0xFFFDF3DF),
                ),
              ),
            ),
          ),
        ),
      ),
    ),
  );
}
