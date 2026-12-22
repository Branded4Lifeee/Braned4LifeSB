/// Today in Bible history, and the whole year of dates. Every date says how
/// sure it is.
library;

import 'package:flutter/material.dart';

import '../data/bible_repository.dart';
import '../i18n/i18n.dart';
import '../ui/cards.dart';
import '../ui/gallery.dart';
import '../today/daily_light_screen.dart' show monthWord;
import 'moments.dart';
import 'say.dart';
import 'stage.dart';

final _kinds = {
  'b': msg('A Bible date, worked out by scholars'),
  'c': msg('Church history'),
  't': msg('The traditional date'),
};

class HistoryPage extends StatelessWidget {
  const HistoryPage({
    super.key,
    required this.repository,
    required this.moments,
    this.now,
  });

  final BibleRepository repository;
  final Moments moments;

  /// Tests fix the day.
  final DateTime? now;

  @override
  Widget build(BuildContext context) {
    final time = now ?? DateTime.now();
    final (next, days) = moments.historyFor(time);
    return GalleryScaffold(
      title: t('Today in Bible history'),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 0, 16, 32),
        children: [
          SoftCard(
            lit: true,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  days == 0
                      ? t('On this day')
                      : fill(t('Next, in {n} days'), {'n': days}),
                  style: TextStyle(
                    fontWeight: FontWeight.w600,
                    color: Theme.of(context).colorScheme.primary,
                  ),
                ),
                const SizedBox(height: 6),
                Text(
                  '${dayOf(next.month, next.day)}, ${next.year}',
                  style: galleryTitle(
                    context,
                    23,
                  ).copyWith(fontWeight: FontWeight.w400),
                ),
                const SizedBox(height: 12),
                Text(
                  next.what,
                  style: proseOf(context).copyWith(fontSize: 21),
                ),
                const SizedBox(height: 10),
                Text(t(_kinds[next.kind]!), style: quietOf(context)),
                if (next.ref case final ref?) ...[
                  const SizedBox(height: 14),
                  VerseWords(ref, repository: repository),
                ],
              ],
            ),
          ),
          const SizedBox(height: 28),
          Text(
            t('The whole year'),
            style: galleryTitle(
              context,
              23,
            ).copyWith(fontWeight: FontWeight.w400),
          ),
          for (var m = 1; m <= 12; m++)
            ExpansionTile(
              initiallyExpanded: m == time.month,
              tilePadding: EdgeInsets.zero,
              expandedCrossAxisAlignment: CrossAxisAlignment.start,
              childrenPadding: const EdgeInsets.only(bottom: 16),
              title: Text(monthWord(m)),
              children: [
                for (final h in moments.history)
                  if (h.month == m) ...[
                    const SizedBox(height: 10),
                    Text(
                      '${dayOf(h.month, h.day)}, ${h.year}',
                      style: const TextStyle(fontWeight: FontWeight.w600),
                    ),
                    Text(h.what, style: proseOf(context)),
                    if (h.kind != 'c')
                      Text(t(_kinds[h.kind]!), style: quietOf(context)),
                    if (h.ref case final ref?)
                      TextButton(
                        style: TextButton.styleFrom(
                          padding: EdgeInsets.zero,
                        ),
                        onPressed: () => openVerse(context, repository, ref),
                        child: Text(placed(repository, ref)),
                      ),
                  ],
              ],
            ),
          const SizedBox(height: 16),
          Text(
            t(
              'Bible dates follow the usual match of the old Jewish calendar to ours, and can be a day or more off.',
            ),
            style: quietOf(context),
          ),
        ],
      ),
    );
  }
}
