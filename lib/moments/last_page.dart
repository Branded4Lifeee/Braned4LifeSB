/// The last page: a closing scene when the last chapter of a book is read.
/// How long it took, what was highlighted, and what comes next.
library;

import 'package:flutter/material.dart';

import '../data/bible_repository.dart';
import '../data/user_data.dart';
import '../i18n/i18n.dart';
import '../ui/embers.dart';
import 'moments.dart';
import 'stage.dart';

/// Closes with the next book's first chapter, if that is chosen.
class LastPage extends StatelessWidget {
  const LastPage({
    super.key,
    required this.repository,
    required this.userData,
    required this.book,
  });

  final BibleRepository repository;
  final UserData userData;
  final Book book;

  @override
  Widget build(BuildContext context) {
    final days = bookDays({
      for (final MapEntry(:key, :value) in userData.chaptersRead().entries)
        key: dayNumber(DateTime.fromMillisecondsSinceEpoch(value)),
    }, book);
    final marked = [
      for (final (passage, mark) in userData.all())
        if (passage.book == book.id && mark.highlight != null) passage,
    ];
    final some = marked.length <= 3
        ? marked
        : [marked.first, marked[marked.length ~/ 2], marked.last];
    final next = repository.books
        .where((each) => each.id == book.id + 1)
        .firstOrNull;
    final minutes = next == null ? null : Moments.now?.minutesFor(next.id);
    final counts = [
      if (book.chapters > 1) (t('Chapters'), book.chapters),
      if (days > 1) (t('Days'), days),
      if (marked.isNotEmpty) (t('Highlights'), marked.length),
    ];
    return Stage(
      label: t('The last page'),
      behind: const Embers(colour: Color(0xFFD9742A)),
      foot: [
        if (next != null)
          Pill(
            minutes == null
                ? next.name
                : fill(t('Next: {book}, {n} min'), {
                    'book': next.name,
                    'n': minutes,
                  }),
            main: true,
            onTap: () => Navigator.of(context).pop(Passage(next.id, 1)),
          ),
        Pill(t('Stay here'), onTap: () => Navigator.of(context).pop()),
      ],
      child: Builder(
        builder: (context) => Middle(
          child: Arrive(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  t('You finished'),
                  style: const TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.w600,
                    color: stageGold,
                  ),
                ),
                const SizedBox(height: 8),
                Text(
                  book.name,
                  textAlign: TextAlign.center,
                  style: stageTitle(context, 48),
                ),
                if (counts.isNotEmpty) ...[
                  const SizedBox(height: 24),
                  Wrap(
                    alignment: WrapAlignment.center,
                    spacing: 32,
                    children: [
                      for (final (name, n) in counts)
                        MergeSemantics(
                          child: Column(
                            children: [
                              Text('$n', style: stageTitle(context, 34)),
                              Text(name, style: quietOf(context)),
                            ],
                          ),
                        ),
                    ],
                  ),
                ],
                for (final p in some) ...[
                  const SizedBox(height: 24),
                  Text(
                    oneLine(repository.verseText(p)),
                    textAlign: TextAlign.center,
                    style: proseOf(context).copyWith(fontSize: 19),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    '${book.name} ${p.chapter}:${p.verse}',
                    style: quietOf(context),
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}
