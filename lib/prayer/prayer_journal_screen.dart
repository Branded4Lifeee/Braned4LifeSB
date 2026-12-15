/// A prayer journal, as the website keeps it: what was asked and when, the
/// verses prayed with (typed as references and opened out below), and the day
/// it was answered. Kept in the settings, in backups and in sync.
library;

import 'dart:convert';

import 'package:flutter/material.dart';

import '../device/note_lock.dart';
import '../data/backup.dart';
import '../data/bible_repository.dart';
import '../settings.dart';
import '../study/sermons_screen.dart';
import '../ui/gallery.dart';
import 'pray_through_screen.dart';

/// One prayer.
class Prayer {
  const Prayer({
    required this.id,
    required this.text,
    required this.date,
    this.answered = '',
    this.note = '',
    required this.at,
  });

  final String id;
  final String text;

  /// The day it was written, as 2026-12-12.
  final String date;

  /// The day it was answered; empty while waiting.
  final String answered;

  /// How it was answered.
  final String note;

  /// When it was last changed, in milliseconds.
  final int at;

  Map<String, Object?> toJson() => {
    'id': id,
    'text': text,
    'date': date,
    'answered': answered,
    'note': note,
    'at': at,
  };

  static Prayer fromJson(Map<String, Object?> json) => Prayer(
    id: json['id'] as String,
    text: json['text'] as String,
    date: json['date'] is String ? json['date'] as String : '',
    answered: json['answered'] is String ? json['answered'] as String : '',
    note: json['note'] is String ? json['note'] as String : '',
    at: json['at'] as int,
  );

  Prayer changed({String? answered, String? note}) => Prayer(
    id: id,
    text: text,
    date: date,
    answered: answered ?? this.answered,
    note: note ?? this.note,
    at: DateTime.now().millisecondsSinceEpoch,
  );
}

/// The prayers kept in [settings], the latest first.
List<Prayer> prayersIn(Settings settings) =>
    [for (final each in prayersOf(settings)) Prayer.fromJson(each)]
      ..sort((a, b) {
        final byDate = b.date.compareTo(a.date);
        return byDate != 0 ? byDate : b.at.compareTo(a.at);
      });

void savePrayers(Settings settings, List<Prayer> prayers) => settings.prayers =
    prayers.isEmpty ? '' : jsonEncode([for (final p in prayers) p.toJson()]);

/// Whole days from one 2026-12-12 date to another; 0 when either is missing.
int daysFrom(String from, String to) {
  final a = DateTime.tryParse('${from}T00:00:00Z');
  final b = DateTime.tryParse('${to}T00:00:00Z');
  if (a == null || b == null) return 0;
  final d = b.difference(a).inHours / 24;
  return d < 0 ? 0 : d.round();
}

/// How the journal stands, as web/src/lib/prayers.ts.
typedef PrayerCounts = ({int waiting, int answered, int longest, int thisYear});

PrayerCounts countsOf(List<Prayer> all, String today) {
  final answered = [for (final p in all) if (p.answered.isNotEmpty) p];
  var longest = 0;
  for (final p in answered) {
    final d = daysFrom(p.date, p.answered);
    if (d > longest) longest = d;
  }
  return (
    waiting: all.length - answered.length,
    answered: answered.length,
    longest: longest,
    thisYear: answered
        .where((p) => p.answered.length >= 4 && today.length >= 4 && p.answered.substring(0, 4) == today.substring(0, 4))
        .length,
  );
}

/// Answered prayers by the month they were answered (2026-12), newest first.
List<(String, List<Prayer>)> answeredByMonth(List<Prayer> all) {
  final answered = [for (final p in all) if (p.answered.length >= 7) p]
    ..sort((a, b) {
      final by = b.answered.compareTo(a.answered);
      return by != 0 ? by : b.at.compareTo(a.at);
    });
  final groups = <String, List<Prayer>>{};
  for (final p in answered) {
    (groups[p.answered.substring(0, 7)] ??= []).add(p);
  }
  return [for (final e in groups.entries) (e.key, e.value)];
}

const _months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/// "December 2026" for 2026-12.
String monthTitle(String month) {
  final m = int.tryParse(month.substring(5, 7)) ?? 1;
  return '${_months[(m - 1).clamp(0, 11)]} ${month.substring(0, 4)}';
}

/// Turns a line of sermon notes into a prayer in the journal, waiting to be
/// answered, with [note] saying where it came from. Gives back its id.
String prayFor(Settings settings, String text, String note, {DateTime? now}) {
  final when = now ?? DateTime.now();
  String two(int n) => n.toString().padLeft(2, '0');
  final id = newNoteId();
  savePrayers(settings, [
    ...prayersIn(settings),
    Prayer(
      id: id,
      text: text.replaceFirst(RegExp(r'^(#+|-)\s*'), '').trim(),
      date: '${when.year}-${two(when.month)}-${two(when.day)}',
      note: note,
      at: when.millisecondsSinceEpoch,
    ),
  ]);
  return id;
}

/// The journal. Pops with a [Passage] when a verse is opened in the reader.
class PrayerJournalScreen extends StatefulWidget {
  const PrayerJournalScreen({
    super.key,
    required this.repository,
    required this.settings,
  });

  final BibleRepository repository;
  final Settings settings;

  @override
  State<PrayerJournalScreen> createState() => _PrayerJournalScreenState();
}

class _PrayerJournalScreenState extends State<PrayerJournalScreen> {
  final _text = TextEditingController();
  var _answered = false;

  Settings get settings => widget.settings;

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  void _add() {
    final text = _text.text.trim();
    if (text.isEmpty) return;
    savePrayers(settings, [
      ...prayersIn(settings),
      Prayer(
        id: newNoteId(),
        text: text,
        date: todayText(),
        at: DateTime.now().millisecondsSinceEpoch,
      ),
    ]);
    _text.clear();
    FocusScope.of(context).unfocus();
  }

  void _replace(Prayer prayer) => savePrayers(settings, [
    for (final p in prayersIn(settings)) p.id == prayer.id ? prayer : p,
  ]);

  Future<void> _markAnswered(Prayer prayer) async {
    final note = await showDialog<String>(
      context: context,
      builder: (_) => _AnsweredDialog(note: prayer.note),
    );
    if (note != null) {
      _replace(prayer.changed(answered: todayText(), note: note));
      if (mounted) showAnswered(context);
    }
  }

  Future<void> _delete(Prayer prayer) async {
    final sure = await showDialog<bool>(
      context: context,
      builder: (dialog) => AlertDialog(
        title: const Text('Delete this prayer?'),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialog).pop(false),
            child: const Text('Cancel'),
          ),
          TextButton(
            onPressed: () => Navigator.of(dialog).pop(true),
            child: const Text('Delete'),
          ),
        ],
      ),
    );
    if (sure != true) return;
    savePrayers(settings, [
      for (final p in prayersIn(settings))
        if (p.id != prayer.id) p,
    ]);
  }

  Widget _prayer(Prayer prayer) {
    final theme = Theme.of(context);
    final refs = {
      for (final ref in [
        ...findRefs(widget.repository, prayer.text),
        ...findRefs(widget.repository, prayer.note),
      ])
        ref.label: ref,
    }.values;
    return Card(
      margin: const EdgeInsets.fromLTRB(16, 0, 16, 12),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 12, 8, 4),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Wrap(
              crossAxisAlignment: WrapCrossAlignment.center,
              spacing: 8,
              runSpacing: 4,
              children: [
                if (prayer.answered.isNotEmpty)
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 2),
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(99),
                      color: theme.colorScheme.primary.withValues(alpha: 0.18),
                    ),
                    child: Text(
                      'Answered after ${daysFrom(prayer.date, prayer.answered)} days',
                      style: theme.textTheme.labelMedium?.copyWith(
                        color: theme.colorScheme.primary,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                Text(
                  prayer.answered.isEmpty
                      ? prayer.date
                      : '${prayer.date} → ${prayer.answered}',
                  style: theme.textTheme.bodySmall?.copyWith(
                    color: theme.colorScheme.onSurfaceVariant,
                  ),
                ),
                if (prayer.answered.isEmpty)
                  Text(
                    'Praying for ${daysFrom(prayer.date, todayText())} days',
                    style: theme.textTheme.bodySmall?.copyWith(
                      color: theme.colorScheme.primary,
                    ),
                  ),
              ],
            ),
            const SizedBox(height: 4),
            Text(
              prayer.text,
              style: const TextStyle(
                fontFamily: 'Spectral',
                fontSize: 17,
                height: 1.4,
              ),
            ),
            if (prayer.note.isNotEmpty)
              Container(
                margin: const EdgeInsets.only(top: 8),
                padding: const EdgeInsets.fromLTRB(12, 8, 12, 8),
                decoration: prayer.answered.isEmpty
                    ? null
                    : BoxDecoration(
                        borderRadius: BorderRadius.circular(12),
                        color: theme.colorScheme.primary.withValues(alpha: 0.08),
                      ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    if (prayer.answered.isNotEmpty)
                      Text(
                        'HOW IT WAS ANSWERED',
                        style: theme.textTheme.labelSmall?.copyWith(
                          color: theme.colorScheme.primary,
                          letterSpacing: 1.2,
                        ),
                      ),
                    Text(
                      prayer.note,
                      style: theme.textTheme.bodyMedium?.copyWith(
                        color: prayer.answered.isEmpty ? theme.colorScheme.primary : null,
                      ),
                    ),
                  ],
                ),
              ),
            const SizedBox(height: 6),
            for (final ref in refs)
              VerseQuote(repository: widget.repository, ref: ref),
            Wrap(
              spacing: 4,
              children: [
                if (prayer.answered.isEmpty)
                  TextButton(
                    onPressed: () => _markAnswered(prayer),
                    child: const Text('Answered'),
                  )
                else
                  TextButton(
                    onPressed: () => _replace(prayer.changed(answered: '')),
                    child: const Text('Back to waiting'),
                  ),
                TextButton(
                  onPressed: () => _delete(prayer),
                  child: const Text('Delete'),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) => NoteGate(
    child: GalleryScaffold(
      title: 'Prayer journal',
      plain: true,
      body: ListenableBuilder(
        listenable: settings,
        builder: (context, _) {
          final theme = Theme.of(context);
          final all = prayersIn(settings);
          final waiting = all.where((p) => p.answered.isEmpty).length;
          final shown = [
            for (final p in all)
              if (p.answered.isNotEmpty == _answered) p,
          ];
          return ListView(
            padding: EdgeInsets.only(
              bottom: MediaQuery.paddingOf(context).bottom + 32,
            ),
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(20, 8, 20, 12),
                child: Text(
                  'Write down what you are praying for. Type a verse, such as '
                  'Philippians 4:6, and it opens out under the prayer. When a '
                  'prayer is answered, mark the day. Your prayers stay on this '
                  'phone, go into your backup and sync with your other devices '
                  'when sync is on.',
                  style: theme.textTheme.bodyMedium,
                ),
              ),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                child: TextField(
                  controller: _text,
                  minLines: 2,
                  maxLines: 6,
                  textCapitalization: TextCapitalization.sentences,
                  decoration: const InputDecoration(
                    labelText: 'A prayer',
                    hintText: 'Lord, I ask…',
                    border: OutlineInputBorder(),
                  ),
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 8, 16, 16),
                child: Align(
                  alignment: Alignment.centerLeft,
                  child: ListenableBuilder(
                    listenable: _text,
                    builder: (context, _) => FilledButton(
                      onPressed: _text.text.trim().isEmpty ? null : _add,
                      child: const Text('Add to the journal'),
                    ),
                  ),
                ),
              ),
              _Tally(counts: countsOf(all, todayText())),
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
                child: Wrap(
                  spacing: 8,
                  children: [
                    ChoiceChip(
                      label: Text('Waiting ($waiting)'),
                      selected: !_answered,
                      onSelected: (_) => setState(() => _answered = false),
                    ),
                    ChoiceChip(
                      label: Text('Answered (${all.length - waiting})'),
                      selected: _answered,
                      onSelected: (_) => setState(() => _answered = true),
                    ),
                  ],
                ),
              ),
              if (!_answered && shown.isNotEmpty)
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
                  child: Align(
                    alignment: Alignment.centerLeft,
                    child: OutlinedButton.icon(
                      style: OutlinedButton.styleFrom(
                        minimumSize: const Size(0, 48),
                        side: BorderSide(color: theme.colorScheme.primary),
                        shape: const StadiumBorder(),
                      ),
                      icon: const Icon(Icons.local_fire_department_outlined),
                      label: const Text('Pray through the list'),
                      onPressed: () => Navigator.of(context).push(
                        PageRouteBuilder<void>(
                          opaque: true,
                          transitionDuration: const Duration(milliseconds: 360),
                          pageBuilder: (_, _, _) => PrayThroughScreen(
                            repository: widget.repository,
                            settings: settings,
                            onAnswer: _markAnswered,
                          ),
                          transitionsBuilder: (_, animation, _, child) => FadeTransition(
                            opacity: CurvedAnimation(parent: animation, curve: Curves.easeOut),
                            child: child,
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              if (_answered)
                for (final (month, prayers) in answeredByMonth(all)) ...[
                  Padding(
                    padding: const EdgeInsets.fromLTRB(20, 12, 20, 8),
                    child: Text.rich(
                      TextSpan(
                        children: [
                          TextSpan(text: monthTitle(month), style: theme.textTheme.titleLarge),
                          TextSpan(
                            text: '  ${prayers.length}',
                            style: theme.textTheme.bodyMedium?.copyWith(
                              color: theme.colorScheme.onSurfaceVariant,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                  for (final prayer in prayers) _prayer(prayer),
                ]
              else
                for (final prayer in shown) _prayer(prayer),
              if (shown.isEmpty)
                Padding(
                  padding: const EdgeInsets.all(20),
                  child: Text(
                    _answered
                        ? 'No answered prayers yet.'
                        : 'Nothing waiting. Add a prayer above.',
                  ),
                ),
            ],
          );
        },
      ),
    ),
  );
}

/// Asks how a prayer was answered; pops with the words, or null.
class _AnsweredDialog extends StatefulWidget {
  const _AnsweredDialog({required this.note});

  final String note;

  @override
  State<_AnsweredDialog> createState() => _AnsweredDialogState();
}

class _AnsweredDialogState extends State<_AnsweredDialog> {
  late final _note = TextEditingController(text: widget.note);

  @override
  void dispose() {
    _note.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AlertDialog(
    title: const Text('Answered'),
    content: TextField(
      controller: _note,
      minLines: 2,
      maxLines: 5,
      decoration: const InputDecoration(
        labelText: 'How it was answered',
        border: OutlineInputBorder(),
      ),
    ),
    actions: [
      TextButton(
        onPressed: () => Navigator.of(context).pop(),
        child: const Text('Cancel'),
      ),
      TextButton(
        onPressed: () => Navigator.of(context).pop(_note.text.trim()),
        child: const Text('Mark answered'),
      ),
    ],
  );
}

/// How many prayers are answered, waiting and answered this year.
class _Tally extends StatelessWidget {
  const _Tally({required this.counts});

  final PrayerCounts counts;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final gold = theme.colorScheme.primary;
    Widget number(int n, String label, {bool big = false}) => Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          '$n',
          style: (big ? theme.textTheme.displaySmall : theme.textTheme.headlineMedium)?.copyWith(
            color: big ? gold : null,
            fontWeight: FontWeight.w600,
            height: 1,
          ),
        ),
        const SizedBox(height: 4),
        Text(label, style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant)),
      ],
    );
    return Semantics(
      container: true,
      label: 'Your prayers',
      child: Container(
        margin: const EdgeInsets.fromLTRB(16, 4, 16, 16),
        padding: const EdgeInsets.fromLTRB(20, 16, 20, 16),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(22),
          border: Border.all(color: gold.withValues(alpha: 0.35)),
          gradient: RadialGradient(
            center: Alignment.topLeft,
            radius: 1.6,
            colors: [gold.withValues(alpha: 0.16), theme.colorScheme.surfaceContainer],
            stops: const [0, 0.6],
          ),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Expanded(flex: 14, child: number(counts.answered, 'answered', big: true)),
                Expanded(flex: 10, child: number(counts.waiting, 'waiting')),
                Expanded(flex: 10, child: number(counts.thisYear, 'answered this year')),
              ],
            ),
            if (counts.longest > 0) ...[
              const SizedBox(height: 10),
              Text(
                'Longest wait before an answer: ${counts.longest} days',
                style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

/// A moment of thanks when a prayer is marked answered: a card that rises
/// with a burst of light behind it, then fades.
void showAnswered(BuildContext context) {
  final overlay = Overlay.maybeOf(context);
  if (overlay == null) return;
  late OverlayEntry entry;
  entry = OverlayEntry(builder: (_) => _Thanks(onDone: () => entry.remove()));
  overlay.insert(entry);
}

class _Thanks extends StatefulWidget {
  const _Thanks({required this.onDone});

  final VoidCallback onDone;

  @override
  State<_Thanks> createState() => _ThanksState();
}

class _ThanksState extends State<_Thanks> with SingleTickerProviderStateMixin {
  late final _c = AnimationController(vsync: this, duration: const Duration(milliseconds: 2600));

  @override
  void initState() {
    super.initState();
    _c.forward().whenComplete(widget.onDone);
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final gold = theme.colorScheme.primary;
    final still = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    return Positioned(
      left: 24,
      right: 24,
      bottom: MediaQuery.paddingOf(context).bottom + 96,
      child: IgnorePointer(
        child: AnimatedBuilder(
          animation: _c,
          builder: (context, child) {
            final t = _c.value * 2600;
            final inV = still ? 1.0 : Curves.easeOutQuint.transform((t / 420).clamp(0.0, 1.0));
            final outV = ((t - 2380) / 220).clamp(0.0, 1.0);
            final burst = Curves.easeOutQuint.transform((t / 900).clamp(0.0, 1.0));
            return Opacity(
              opacity: inV * (1 - outV),
              child: Transform.scale(
                scale: 0.85 + 0.15 * inV,
                child: Center(
                  child: Container(
                    constraints: const BoxConstraints(minWidth: 260, maxWidth: 420),
                    padding: const EdgeInsets.fromLTRB(24, 16, 24, 16),
                    clipBehavior: Clip.antiAlias,
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(22),
                      border: Border.all(color: gold),
                      color: theme.colorScheme.surfaceContainerHigh,
                      boxShadow: [BoxShadow(color: gold.withValues(alpha: 0.4), blurRadius: 50, spreadRadius: -16, offset: const Offset(0, 20))],
                    ),
                    child: Stack(
                      alignment: Alignment.center,
                      clipBehavior: Clip.none,
                      children: [
                        if (!still)
                          Opacity(
                            opacity: 1 - burst,
                            child: Transform.scale(
                              scale: 0.2 + burst * 12,
                              child: Container(
                                width: 30,
                                height: 30,
                                decoration: BoxDecoration(
                                  shape: BoxShape.circle,
                                  gradient: RadialGradient(colors: [gold.withValues(alpha: 0.7), gold.withValues(alpha: 0)]),
                                ),
                              ),
                            ),
                          ),
                        child!,
                      ],
                    ),
                  ),
                ),
              ),
            );
          },
          child: Material(
            type: MaterialType.transparency,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text('Prayer answered', style: theme.textTheme.titleLarge?.copyWith(color: gold)),
                const SizedBox(height: 2),
                Text('It is kept in your answered archive.', style: theme.textTheme.bodySmall),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
