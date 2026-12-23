/// The psalm two people pray through on a call (call_screen.dart): the same
/// one on both screens, and a short prayer at its end. The psalms and the
/// prayer are the website's (web/src/lib/live/circle.ts).
library;

import 'package:flutter/material.dart';

import '../data/bible_repository.dart';
import '../i18n/i18n.dart';

const circlePsalms = [23, 27, 34, 42, 46, 62, 91, 121, 130, 139, 142];
const circlePrayer =
    'Lord, you are near to those whose hearts are broken. We come to you together. You know what we cannot find words for. Hold us through this hour, give us your peace, and stay with us until morning. Amen.';

/// How long the circle is rung before something else is offered.
const ringSeconds = 45;

class PrayPanel extends StatelessWidget {
  const PrayPanel({
    super.key,
    required this.bible,
    required this.psalm,
    required this.onChoose,
  });

  final BibleRepository bible;
  final int psalm;
  final ValueChanged<int> onChoose;

  static const _gold = Color(0xFFF6E3BD);

  @override
  Widget build(BuildContext context) {
    final book = bible.books.firstWhere((b) => b.code == 'PSA');
    final verses = bible
        .chapter(Passage(book.id, psalm))
        .where((v) => v.label != '0');
    const words = TextStyle(
      fontFamily: 'Spectral',
      fontSize: 21,
      height: 1.6,
      color: Colors.white,
    );
    final all = circlePsalms.contains(psalm)
        ? circlePsalms
        : [psalm, ...circlePsalms];
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 14),
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        color: Colors.black.withValues(alpha: 0.42),
        borderRadius: BorderRadius.circular(26),
        border: Border.all(color: Colors.white12),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Semantics(
            label: t('Choose a psalm for both of you'),
            container: true,
            child: SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.fromLTRB(14, 12, 14, 4),
              child: Row(
                children: [
                  for (final n in all)
                    Padding(
                      padding: const EdgeInsets.only(right: 6),
                      child: TextButton(
                        style: TextButton.styleFrom(
                          minimumSize: const Size(48, 44),
                          backgroundColor: n == psalm ? _gold : null,
                          foregroundColor: n == psalm
                              ? const Color(0xFF1A1206)
                              : Colors.white,
                          side: const BorderSide(color: Colors.white24),
                        ),
                        onPressed: () => onChoose(n),
                        child: Text('$n'),
                      ),
                    ),
                ],
              ),
            ),
          ),
          Expanded(
            child: ListView(
              key: ValueKey(psalm),
              padding: const EdgeInsets.fromLTRB(20, 10, 20, 28),
              children: [
                Text(
                  fill(t('Psalm {n}'), {'n': psalm}),
                  style: words.copyWith(fontSize: 34, height: 1, color: _gold),
                ),
                const SizedBox(height: 12),
                for (final v in verses)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 10),
                    child: Text.rich(
                      TextSpan(
                        children: [
                          TextSpan(
                            text: '${v.label} ',
                            style: const TextStyle(fontSize: 13, color: _gold),
                          ),
                          TextSpan(text: v.english),
                        ],
                      ),
                      style: words,
                    ),
                  ),
                const Divider(height: 36, color: Color(0x59F6E3BD)),
                Text(
                  circlePrayer,
                  style: words.copyWith(
                    fontStyle: FontStyle.italic,
                    color: _gold,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
