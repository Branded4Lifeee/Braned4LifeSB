import 'package:flutter/material.dart';

import '../data/bible_repository.dart';
import '../data/streak.dart';
import '../data/user_data.dart';
import '../device/device.dart';
import '../i18n/i18n.dart';
import '../prayer/prayer_journal_screen.dart';
import '../rooms/daily.dart';
import '../settings.dart';
import '../study/sermons_screen.dart';
import '../ui/gallery.dart';
import 'year_story.dart';
import '../share/creation.dart';
import '../share/share_sheet.dart';

const _months = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/// What a year held, counted from what is kept on the phone.
class YearInBible {
  YearInBible(
    this.year,
    BibleRepository repository,
    UserData userData,
    Settings settings,
  ) {
    final read = userData.chaptersRead();
    for (final MapEntry(key: (book, _), value: at) in read.entries) {
      final when = DateTime.fromMillisecondsSinceEpoch(at);
      if (when.year != year) continue;
      chapters++;
      perMonth[when.month - 1]++;
      days.add(DateUtils.dateOnly(when));
      byBook[book] = (byBook[book] ?? 0) + 1;
    }
    for (final book in repository.books) {
      if (book.chapters == 0) continue;
      final all = [for (var c = 1; c <= book.chapters; c++) read[(book.id, c)]];
      if (all.every(
        (at) =>
            at != null && DateTime.fromMillisecondsSinceEpoch(at).year == year,
      )) {
        finished.add(book.name);
      }
    }
    sermons = sermonsOf(
      settings,
    ).where((s) => s.date.startsWith('$year')).length;
    answeredPrayers =
        prayersIn(
            settings,
          ).where((p) => p.answered.startsWith('$year')).toList()
          ..sort((a, b) => a.answered.compareTo(b.answered));
    answered = answeredPrayers.length;
    learning = userData.memories().length;
    done = deedsIn(settings, year);
    final marks = userData.all();
    notes = marks.where((m) => m.$2.note.isNotEmpty).length;
    highlights = marks.where((m) => m.$2.highlight != null).length;
  }

  final int year;
  var chapters = 0;
  final perMonth = List.filled(12, 0);
  final days = <DateTime>{};
  final byBook = <int, int>{};
  final finished = <String>[];
  var sermons = 0;
  var answered = 0;

  /// The prayers answered this year, the earliest first.
  var answeredPrayers = <Prayer>[];
  var learning = 0;

  /// Things done because of a chapter (web/src/rooms/pages/Deed.svelte).
  var done = 0;
  var notes = 0;
  var highlights = 0;

  int get busiest {
    var best = 0;
    for (var m = 1; m < 12; m++) {
      if (perMonth[m] > perMonth[best]) best = m;
    }
    return best;
  }

  String summary() =>
      'My $year in the Bible: $chapters chapters read on ${days.length} '
      'days${finished.isEmpty ? '' : ', ${finished.length} books finished'}. '
      'Branded 4 Life Study Bible.';
}

/// Your year: a look back over what was read, written and learned.
class YourYearScreen extends StatefulWidget {
  const YourYearScreen({
    super.key,
    required this.repository,
    required this.userData,
    required this.settings,
  });

  final BibleRepository repository;
  final UserData userData;
  final Settings settings;

  @override
  State<YourYearScreen> createState() => _YourYearScreenState();
}

class _YourYearScreenState extends State<YourYearScreen> {
  var year = DateTime.now().year;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final years = {
      DateTime.now().year,
      for (final at in widget.userData.chaptersRead().values)
        DateTime.fromMillisecondsSinceEpoch(at).year,
      for (final p in prayersIn(widget.settings))
        if (int.tryParse(p.answered.split('-').first) case final y?) y,
    }.toList()..sort((a, b) => b.compareTo(a));
    final y = YearInBible(
      year,
      widget.repository,
      widget.userData,
      widget.settings,
    );
    final top = y.perMonth.reduce((a, b) => a > b ? a : b);
    final books =
        (y.byBook.entries.toList()..sort((a, b) => b.value.compareTo(a.value)))
            .take(3)
            .map((e) => '${widget.repository.book(e.key).name} (${e.value})');
    final device = DeviceScope.of(context);
    final facts = [
      if (y.sermons > 0)
        '${y.sermons} ${y.sermons == 1 ? 'set' : 'sets'} of sermon notes',
      if (y.answered > 0)
        '${y.answered} answered ${y.answered == 1 ? 'prayer' : 'prayers'}',
      if (y.done > 0)
        '${y.done} ${y.done == 1 ? 'thing' : 'things'} done because of a chapter',
      if (y.notes > 0)
        '${y.notes} verse ${y.notes == 1 ? 'note' : 'notes'} kept in all',
      if (y.highlights > 0)
        '${y.highlights} ${y.highlights == 1 ? 'verse' : 'verses'} '
            'highlighted in all',
      if (y.learning > 0)
        '${y.learning} ${y.learning == 1 ? 'verse' : 'verses'} being learned '
            'by heart',
    ];
    return GalleryScaffold(
      title: 'Your $year',
      plain: true,
      body: ListView(
        padding: const EdgeInsets.fromLTRB(20, 8, 20, 32),
        children: [
          if (years.length > 1)
            Wrap(
              spacing: 8,
              children: [
                for (final each in years)
                  ChoiceChip(
                    label: Text('$each'),
                    selected: each == year,
                    onSelected: (_) => setState(() => year = each),
                  ),
              ],
            ),
          if (y.chapters == 0)
            Padding(
              padding: const EdgeInsets.only(top: 16),
              child: Text(
                'Nothing marked as read in $year yet. Mark a chapter as read '
                'at the end of it and this page fills in.',
                style: theme.textTheme.bodyLarge,
              ),
            )
          else ...[
            const SizedBox(height: 16),
            _PlayYear(
              year: year,
              onPlay: () => Navigator.of(context).push(
                PageRouteBuilder<void>(
                  transitionDuration: const Duration(milliseconds: 320),
                  pageBuilder: (_, _, _) => YearStory(
                    slides: _slides(y),
                    picture: _picture(y),
                    device: device,
                  ),
                  transitionsBuilder: (_, a, _, child) => FadeTransition(
                    opacity: CurvedAnimation(parent: a, curve: Curves.easeOut),
                    child: child,
                  ),
                ),
              ),
            ),
            const SizedBox(height: 16),
            Text(
              '${y.chapters}',
              style: theme.textTheme.displayLarge?.copyWith(
                fontFamily: 'Spectral',
                color: scheme.primary,
                height: 1,
              ),
            ),
            Text(
              'chapters read, on ${y.days.length} '
              '${y.days.length == 1 ? 'day' : 'days'}',
              style: theme.textTheme.bodyLarge?.copyWith(
                color: scheme.onSurfaceVariant,
              ),
            ),
            const SizedBox(height: 16),
            Semantics(
              label:
                  'Chapters read each month: '
                  '${[for (var m = 0; m < 12; m++) '${_months[m]} ${y.perMonth[m]}'].join(', ')}',
              child: ExcludeSemantics(
                child: SizedBox(
                  height: 140,
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      for (var m = 0; m < 12; m++)
                        Expanded(
                          child: Padding(
                            padding: const EdgeInsets.symmetric(horizontal: 3),
                            child: Column(
                              mainAxisAlignment: MainAxisAlignment.end,
                              children: [
                                Container(
                                  height: 2 + 112 * y.perMonth[m] / top,
                                  decoration: BoxDecoration(
                                    color: scheme.primary,
                                    borderRadius: const BorderRadius.vertical(
                                      top: Radius.circular(4),
                                    ),
                                  ),
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  _months[m][0],
                                  style: theme.textTheme.bodySmall,
                                ),
                              ],
                            ),
                          ),
                        ),
                    ],
                  ),
                ),
              ),
            ),
            const SizedBox(height: 12),
            Text(
              'Your busiest month was ${_months[y.busiest]}, with '
              '${y.perMonth[y.busiest]} chapters.',
              style: theme.textTheme.bodyMedium,
            ),
            if (books.isNotEmpty)
              Padding(
                padding: const EdgeInsets.only(top: 8),
                child: Text(
                  'You spent the most time in ${books.join(', ')}.',
                  style: theme.textTheme.bodyMedium,
                ),
              ),
            if (y.finished.isNotEmpty)
              Padding(
                padding: const EdgeInsets.only(top: 8),
                child: Text(
                  'Books finished this year: ${y.finished.join(', ')}.',
                  style: theme.textTheme.bodyMedium,
                ),
              ),
          ],
          if (facts.isNotEmpty) ...[
            const SizedBox(height: 12),
            for (final fact in facts)
              Padding(
                padding: const EdgeInsets.only(top: 6),
                child: Text(
                  '•  $fact',
                  style: const TextStyle(fontFamily: 'Spectral', fontSize: 17),
                ),
              ),
          ],
          if (y.answeredPrayers.isNotEmpty) ...[
            Padding(
              padding: const EdgeInsets.only(top: 24, bottom: 4),
              child: Text(
                t('Answered prayers').toUpperCase(),
                style: theme.textTheme.labelMedium?.copyWith(
                  color: scheme.onSurfaceVariant,
                  letterSpacing: 1.2,
                ),
              ),
            ),
            for (final p in y.answeredPrayers)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 8),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      p.text,
                      style: const TextStyle(
                        fontFamily: 'Spectral',
                        fontSize: 17,
                      ),
                    ),
                    Text(
                      p.date.isNotEmpty && p.date != p.answered
                          ? fill(t('Asked {asked}, answered {answered}'), {
                              'asked': p.date,
                              'answered': p.answered,
                            })
                          : fill(t('Answered {answered}'), {
                              'answered': p.answered,
                            }),
                      style: TextStyle(color: scheme.primary),
                    ),
                    if (p.note.isNotEmpty)
                      Text(
                        p.note,
                        style: theme.textTheme.bodySmall?.copyWith(
                          color: scheme.onSurfaceVariant,
                        ),
                      ),
                  ],
                ),
              ),
          ],
          if (y.chapters > 0 && device != null) ...[
            const SizedBox(height: 20),
            Align(
              alignment: Alignment.centerLeft,
              child: FilledButton.icon(
                icon: const Icon(Icons.share),
                label: const Text('Share my year'),
                onPressed: () => showShareSheet(
                  context,
                  device: device!,
                  creation: Creation(y.summary(), text: y.summary()),
                ),
              ),
            ),
          ],
          const SizedBox(height: 20),
          Text(
            'Counted from the chapters you marked as read on this phone. A '
            'chapter read twice counts once, on the day it was last marked.',
            style: theme.textTheme.bodySmall?.copyWith(
              color: scheme.onSurfaceVariant,
            ),
          ),
        ],
      ),
    );
  }

  int _run(int year) =>
      bestRunIn(readingDays(widget.settings, widget.userData), year);

  List<(String, int)> _topBooks(YearInBible y) =>
      (y.byBook.entries.toList()..sort((a, b) => b.value.compareTo(a.value)))
          .take(3)
          .map((e) => (widget.repository.book(e.key).name, e.value))
          .toList();

  List<StorySlide> _slides(YearInBible y) {
    final run = _run(y.year);
    final top = _topBooks(y);
    final days = y.days.length;
    return [
      StorySlide(
        eyebrow: 'Your ${y.year}',
        line: 'A year in the Bible',
        sub: 'Tap to go on. Hold to pause.',
      ),
      StorySlide(
        eyebrow: 'Chapters read',
        number: y.chapters,
        line: 'chapters read, on $days ${days == 1 ? 'day' : 'days'}',
      ),
      if (run > 1)
        StorySlide(
          eyebrow: 'Your longest streak',
          number: run,
          line: 'days in a row with the Bible open',
        ),
      StorySlide(
        eyebrow: 'Your busiest month',
        word: _months[y.busiest],
        line: '${y.perMonth[y.busiest]} chapters that month',
        bars: y.perMonth,
        best: y.busiest,
      ),
      if (top.isNotEmpty)
        StorySlide(
          eyebrow: 'Where you spent the most time',
          word: top.first.$1,
          line: '${top.first.$2} chapters',
          list: [for (final (name, n) in top.skip(1)) '$name ($n)'],
        ),
      if (y.finished.isNotEmpty)
        StorySlide(
          eyebrow: 'Books finished',
          number: y.finished.length,
          line: y.finished.length == 1
              ? 'book read from start to end'
              : 'books read from start to end',
          list: y.finished.take(6).toList(),
        ),
      if (y.notes + y.highlights > 0)
        StorySlide(
          eyebrow: 'What you marked',
          number: y.notes + y.highlights,
          line: 'notes and highlights',
          sub: [
            if (y.notes > 0)
              '${y.notes} verse ${y.notes == 1 ? 'note' : 'notes'}',
            if (y.highlights > 0)
              '${y.highlights} ${y.highlights == 1 ? 'verse' : 'verses'} highlighted',
          ].join(' · '),
        ),
      if (y.answered > 0)
        StorySlide(
          eyebrow: 'Answered prayers',
          number: y.answered,
          line: y.answered == 1 ? 'prayer answered' : 'prayers answered',
          quote: y.answeredPrayers.last.text,
          quoteSub: 'Answered ${y.answeredPrayers.last.answered}',
        ),
      if (y.sermons > 0)
        StorySlide(
          eyebrow: 'Sermon notes',
          number: y.sermons,
          line: 'sets of sermon notes kept',
        ),
      StorySlide(
        eyebrow: 'Your ${y.year}',
        line: 'Your word is a lamp to my feet and a light to my path.',
        sub: 'Psalm 119:105',
        end: true,
      ),
    ];
  }

  YearPicture _picture(YearInBible y) {
    final run = _run(y.year);
    final top = _topBooks(y);
    return (
      year: y.year,
      chapters: y.chapters,
      days: y.days.length,
      rows: [
        if (run > 1) ('$run', 'days in a row, my longest streak'),
        if (y.finished.isNotEmpty)
          (
            '${y.finished.length}',
            y.finished.length == 1
                ? 'book read from start to end'
                : 'books read from start to end',
          ),
        if (top.isNotEmpty) ('★', 'Most time in ${top.first.$1}'),
        if (y.answered > 0)
          (
            '${y.answered}',
            y.answered == 1 ? 'prayer answered' : 'prayers answered',
          ),
        if (y.notes + y.highlights > 0)
          ('${y.notes + y.highlights}', 'notes and highlights'),
      ],
    );
  }
}

/// The way into the year as a story: a glowing card with a pulsing play mark.
class _PlayYear extends StatefulWidget {
  const _PlayYear({required this.year, required this.onPlay});

  final int year;
  final VoidCallback onPlay;

  @override
  State<_PlayYear> createState() => _PlayYearState();
}

class _PlayYearState extends State<_PlayYear>
    with SingleTickerProviderStateMixin {
  late final _pulse = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 2400),
  );

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final still =
        (MediaQuery.maybeDisableAnimationsOf(context) ?? false) ||
        const bool.fromEnvironment('FLUTTER_TEST');
    if (!still && !_pulse.isAnimating) _pulse.repeat();
  }

  @override
  void dispose() {
    _pulse.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final gold = theme.colorScheme.primary;
    const fire = Color(0xFFFF7A2F);
    return Material(
      color: Colors.transparent,
      child: Ink(
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(22),
          border: Border.all(color: gold.withValues(alpha: 0.6)),
          gradient: RadialGradient(
            center: Alignment.bottomLeft,
            radius: 2,
            colors: [
              fire.withValues(alpha: 0.32),
              theme.colorScheme.surfaceContainer,
            ],
            stops: const [0, 0.6],
          ),
          boxShadow: [
            BoxShadow(
              color: fire.withValues(alpha: 0.35),
              blurRadius: 50,
              spreadRadius: -24,
              offset: const Offset(0, 20),
            ),
          ],
        ),
        child: InkWell(
          borderRadius: BorderRadius.circular(22),
          onTap: widget.onPlay,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(20, 16, 20, 16),
            child: Row(
              children: [
                AnimatedBuilder(
                  animation: _pulse,
                  builder: (context, child) {
                    final v = Curves.easeOutQuint.transform(
                      (_pulse.value / 0.7).clamp(0.0, 1.0),
                    );
                    return Container(
                      width: 56,
                      height: 56,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        color: gold,
                        boxShadow: [
                          BoxShadow(
                            color: gold.withValues(alpha: 0.6 * (1 - v)),
                            spreadRadius: 18 * v,
                          ),
                        ],
                      ),
                      child: child,
                    );
                  },
                  child: Icon(
                    Icons.play_arrow_rounded,
                    size: 30,
                    color: theme.colorScheme.onPrimary,
                  ),
                ),
                const SizedBox(width: 16),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Play your ${widget.year}',
                        style: theme.textTheme.titleLarge?.copyWith(
                          fontFamily: 'Spectral',
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        'Your year as a story, with a picture to share at the end.',
                        style: theme.textTheme.bodySmall?.copyWith(
                          color: theme.colorScheme.onSurfaceVariant,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
