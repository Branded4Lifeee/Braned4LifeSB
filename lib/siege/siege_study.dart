/// What was studied with Siege comes back: each answer may leave one question,
/// asked again after a day, then three, a week, and so on, as long as it is
/// remembered. The card lives with its answer, so it follows the account and
/// goes when the conversation is deleted. As web/src/lib/siege/more/study.ts.
library;

import 'dart:math';

import 'package:flutter/material.dart';

import '../i18n/i18n.dart';
import 'siege_screen.dart';
import 'siege_service.dart';
import 'studio_parts.dart';

const _day = 86400000;
const _waits = [1, 3, 7, 16, 35, 90, 180];

class StudyCard {
  const StudyCard({
    required this.q,
    required this.a,
    this.ref,
    required this.due,
    this.step = 0,
  });

  final String q;
  final String a;
  final String? ref;

  /// When it is asked next.
  final int due;

  /// How many times in a row it was known.
  final int step;

  /// The card a new answer left, first asked tomorrow.
  static StudyCard? fresh(Object? json, int now) => json is Map
      ? fromJson({'q': json['q'], 'a': json['a'], 'ref': json['ref'], 'due': now + _day, 'step': 0})
      : null;

  static StudyCard? fromJson(Object? json) {
    if (json is! Map || json['q'] is! String || json['a'] is! String)
      return null;
    final (ref, due, step) = (json['ref'], json['due'], json['step']);
    return StudyCard(
      q: json['q'] as String,
      a: json['a'] as String,
      ref: ref is String ? ref : null,
      due: due is num ? due.toInt() : 0,
      step: step is num ? step.toInt() : 0,
    );
  }

  Map<String, Object?> toJson() => {
    'q': q,
    'a': a,
    'ref': ref,
    'due': due,
    'step': step,
  };

  StudyCard marked(bool knew, int now) {
    final next = knew ? min(step + 1, _waits.length - 1) : 0;
    return StudyCard(
      q: q,
      a: a,
      ref: ref,
      step: next,
      due: now + _waits[next] * _day,
    );
  }
}

typedef Waiting = ({Said said, Conversation of, StudyCard card});

/// Every card, the longest waiting first.
List<Waiting> cardsOf(List<Conversation> list) => [
  for (final c in list)
    for (final s in c.said)
      if (s.card case final card?) (said: s, of: c, card: card),
]..sort((a, b) => a.card.due.compareTo(b.card.due));

/// The cards to ask today: they fall due by the day, not the minute.
List<Waiting> dueNow(List<Conversation> list, DateTime now) {
  final end = DateTime(now.year, now.month, now.day + 1).millisecondsSinceEpoch;
  return [
    for (final x in cardsOf(list))
      if (x.card.due < end) x,
  ];
}

/// Questions from earlier answers, asked again on the day they are about to
/// be forgotten. Closes with the conversation to open, if one was chosen.
class StudyScreen extends StatefulWidget {
  const StudyScreen({
    super.key,
    required this.siege,
    required this.bible,
    required this.onGo,
  });

  final Siege siege;
  final SiegeBible bible;
  final ValueChanged<String> onGo;

  @override
  State<StudyScreen> createState() => _StudyScreenState();
}

class _StudyScreenState extends State<StudyScreen> {
  // The round is set when it begins, so a card marked does not jump about.
  late final round = dueNow(
    widget.siege.conversations,
    DateTime.now(),
  ).take(12).toList();
  int at = 0;
  int knew = 0;
  bool shown = false;

  void _mark(bool yes) {
    widget.siege.markCard(round[at].said, yes);
    setState(() {
      if (yes) knew++;
      shown = false;
      at++;
    });
  }

  @override
  Widget build(BuildContext context) {
    final now = at < round.length ? round[at] : null;
    if (now == null) return _done(context);
    return StudioPage(
      title: t('Things to remember'),
      children: [
        Text('${at + 1} / ${round.length}', style: softStyle(context)),
        AnimatedSwitcher(
          duration: calm(context, 320),
          child: StudioCard(
            key: ValueKey(at),
            children: [
              Text(now.card.q, style: bigStyle(context)),
              if (shown) ...[
                Text(now.card.a, style: sayStyle(context)),
                if (now.card.ref case final ref?)
                  VerseCard(ref: ref, bible: widget.bible, onGo: widget.onGo),
              ],
            ],
          ),
        ),
        if (shown) ...[
          Row(
            children: [
              Expanded(
                child: OutlinedButton(
                  style: bigButton,
                  onPressed: () => _mark(false),
                  child: Text(t('Not yet')),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: FilledButton(
                  style: bigButton,
                  onPressed: () => _mark(true),
                  child: Text(t('I knew it')),
                ),
              ),
            ],
          ),
          TextButton(
            onPressed: () => Navigator.pop(context, now.of.id),
            child: Text(t('Open what we talked about')),
          ),
        ] else
          FilledButton(
            style: bigButton,
            onPressed: () => setState(() => shown = true),
            child: Text(t('Show the answer')),
          ),
      ],
    );
  }

  Widget _done(BuildContext context) {
    final all = cardsOf(widget.siege.conversations);
    final days = all.isEmpty
        ? 0
        : max(
            1,
            ((all.first.card.due - DateTime.now().millisecondsSinceEpoch) /
                    _day)
                .ceil(),
          );
    return StudioPage(
      title: t('Things to remember'),
      children: [
        Text(
          round.isEmpty
              ? t('Nothing to go over today')
              : fill(t('{n} of {all} remembered'), {
                  'n': knew,
                  'all': round.length,
                }),
          style: bigStyle(context),
        ),
        Text(
          all.isEmpty
              ? t(
                  'When you study something with Siege, it asks you about it again the next day, then less and less often, so it stays with you.',
                )
              : days == 1
              ? fill(
                  t(
                    'Siege keeps {n} things you studied. The next one comes back tomorrow.',
                  ),
                  {'n': all.length},
                )
              : fill(
                  t(
                    'Siege keeps {n} things you studied. The next one comes back in {days} days.',
                  ),
                  {'n': all.length, 'days': days},
                ),
          style: sayStyle(context),
        ),
        for (final x in all.take(40))
          ListTile(
            contentPadding: EdgeInsets.zero,
            title: Text(x.card.q),
            trailing: const Icon(Icons.chevron_right),
            onTap: () => Navigator.pop(context, x.of.id),
          ),
      ],
    );
  }
}
