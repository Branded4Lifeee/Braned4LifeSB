import 'package:flutter/material.dart';

import '../moments/moments.dart';
import '../moments/pages.dart';
import '../moments/word_page.dart' show wordOfDay;
import '../page/around.dart';
import '../page/aside_sheet.dart';
import '../rooms/daily.dart';
import '../rooms/rooms_page.dart';
import '../rooms/season.dart';
import '../ui/reveal_words.dart';
import '../ui/cards.dart';
import '../ui/film.dart';
import '../guide/for_you.dart';
import '../guide/guide_screen.dart';
import '../art/art_content.dart';
import '../art/art_image.dart';
import '../art/art_places.dart';
import '../art/art_screen.dart';
import '../data/backup_actions.dart';
import '../data/bible_repository.dart';
import '../data/calendar.dart';
import '../data/reading_plan.dart';
import '../data/streak.dart';
import '../data/user_data.dart';
import '../device/device.dart';
import '../home_widgets/home_widgets.dart';
import '../memory/memory_screen.dart';
import '../plans_screen.dart';
import '../prayer/daily_prayer_screen.dart';
import '../siege/siege_screen.dart';
import '../siege/siege_service.dart';
import '../study/calendar_screen.dart';
import '../room/looks_picker.dart';
import '../settings.dart';
import '../stories/picture_store.dart';
import '../study/paths_content.dart';
import '../study/paths_screen.dart';
import 'daily_light_screen.dart';
import 'day_start.dart';
import 'devotional.dart';
import 'streak_card.dart';
import '../ui/gallery.dart';
import '../update/update_views.dart';
import '../update/updates.dart';
import '../i18n/i18n.dart';
import '../live/pairs.dart';
import '../share/creation.dart';
import '../sound/clip.dart';
import '../share/share_sheet.dart';

/// Where the app opens: today's reading over its picture, and under it only
/// what is waiting for the reader.
class TodayScreen extends StatelessWidget {
  const TodayScreen({
    super.key,
    required this.repository,
    required this.settings,
    required this.userData,
    required this.onGo,
    required this.onResume,
    this.onHear,
    this.onTogether,
    this.pictureStore,
    this.updates,
    this.now,
  });

  final BibleRepository repository;
  final Settings settings;
  final UserData userData;

  /// Opens a passage in the reader.
  final ValueChanged<Passage> onGo;

  /// Returns to the reader as it was left.
  final VoidCallback onResume;

  /// Reads a chapter aloud.
  final ValueChanged<Passage>? onHear;

  /// Opens Together, for a group reading a plan.
  final VoidCallback? onTogether;

  /// Null where nothing can be downloaded.
  final PictureStore? pictureStore;

  final Updates? updates;

  /// Tests fix the time of day.
  final DateTime? now;

  /// Engravings that head Today on days whose reading has none of its own.
  static const _turns = [57, 68, 78, 36, 91, 92, 63];

  /// Opens a page that may return a passage.
  Future<void> _open(BuildContext context, Widget screen) async {
    final picked = await Navigator.of(
      context,
    ).push<Passage>(MaterialPageRoute(builder: (_) => screen));
    if (picked != null && context.mounted) onGo(picked);
  }

  /// The plan whose next day heads the page, if one is under way.
  (ReadingPlan, int, List<Passage>)? _today() {
    final plan = settings.currentPlan;
    if (plan == null || !settings.follows(plan.key)) return null;
    final next = settings.nextDay(plan);
    if (next >= plan.days) return null;
    final chapters = plan.schedule(
      repository.books,
      repository.chapterLengths,
    )[next];
    return chapters.isEmpty ? null : (plan, next, chapters);
  }

  /// The art for [chapters], else for where the reader is, else the day's turn.
  /// The second value says whether it pictures the reading.
  (Engraving, bool) _art(List<Passage> chapters, DateTime time) {
    for (final each in chapters) {
      for (final placed in artIn(repository, each.book, each.chapter)) {
        if (artIsLarge(placed.art, pictureStore)) return (placed.art, true);
      }
    }
    return (engraving(_turns[dayNumber(time) % _turns.length]), false);
  }

  @override
  Widget build(BuildContext context) {
    final time = now ?? DateTime.now();
    return ListenableBuilder(
      listenable: Listenable.merge([
        settings,
        userData,
        AroundIt.now,
        ?pictureStore,
        ?updates,
        ?updates?.installer,
      ]),
      // Built whole, so that the tour can scroll to any part of it. The order
      // is the website's (web/src/lib/Today.svelte): greeting, the verse of
      // the day as a film still, the reading, the streak, the devotional,
      // what is waiting, and the For today cards.
      builder: (context, _) {
        final today = _today();
        final streak = streakOf(readingDays(settings, userData), time);
        return SingleChildScrollView(
          padding: const EdgeInsets.only(bottom: 24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // A new version waits at the very top, where it is seen.
              if (updates?.offered case final update?)
                Padding(
                  padding: const EdgeInsets.only(top: 8),
                  child: GalleryRow(
                    leading: const Icon(Icons.system_update_outlined),
                    title: fill(t('Version {version} is ready'), {
                      'version': update.version,
                    }),
                    under: updateStatus(updates!.installer),
                    onTap: () => showUpdate(context, updates!, update),
                  ),
                ),
              Padding(
                padding: const EdgeInsets.fromLTRB(24, 28, 24, 8),
                child: RiseLetters(_greeting(time)),
              ),
              _verseOfDay(context, time, today),
              ForYou(settings: settings, now: time),
              if (settings.room.isEmpty && !settings.roomAsked)
                RoomInvite(settings: settings),
              DayStart(
                settings: settings,
                now: time,
                onOpen: (key, {minutes}) => _open(
                  context,
                  RoomsPage(
                    key,
                    repository: repository,
                    settings: settings,
                    userData: userData,
                    given: minutes == null ? null : RoomGiven(minutes: minutes),
                  ),
                ),
              ),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                child: _next(context, today),
              ),
              if (streak.current > 0 || streak.best > 0)
                StreakCard(streak: streak, now: time),
              PairCard(settings: settings),
              DevotionalCard(settings: settings),
              if (onTogether case final together?
                  when settings.followed.any(
                    (plan) => plan.key.startsWith('own.g-'),
                  ))
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
                  child: SoftCard(
                    lit: true,
                    onTap: together,
                    child: Row(
                      children: [
                        Icon(
                          Icons.groups_outlined,
                          color: Theme.of(context).colorScheme.primary,
                        ),
                        const SizedBox(width: 14),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                t('Your group is reading'),
                                style: const TextStyle(
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                              Text(
                                t('See who has read today'),
                                style: TextStyle(
                                  color: Theme.of(
                                    context,
                                  ).colorScheme.onSurfaceVariant,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              const SizedBox(height: 8),
              ..._rows(context, time, today),
              CardHeading(t('For today')),
              CardStrip(children: _forToday(context, time)),
            ],
          ),
        );
      },
    );
  }

  String _greeting(DateTime time) => time.hour < 12
      ? t('Good morning')
      : time.hour < 18
      ? t('Good afternoon')
      : t('Good evening');

  /// The day's verse as a film still: the engraving runs edge to edge,
  /// drifts, and dissolves into the page, light falls from above, and the
  /// words surface one by one. The same verse the home screen widget shows.
  static final _verses = Expando<List<Map<String, Object>>>();

  Widget _verseOfDay(
    BuildContext context,
    DateTime time,
    (ReadingPlan, int, List<Passage>)? today,
  ) {
    final verses = _verses[repository] ??= verseCards(repository);
    if (verses.isEmpty) return const SizedBox.shrink();
    final verse = verses[dayNumber(time) % verses.length];
    final scheme = Theme.of(context).colorScheme;
    final ref = verse['ref'] as String;
    final text = verse['text'] as String;
    final at = Passage(
      verse['book'] as int,
      verse['chapter'] as int,
      verse['verse'] as int,
    );
    final (art, _) = _art(today?.$3 ?? [settings.lastPassage], time);
    final screen = MediaQuery.sizeOf(context);
    final height = (screen.height * 0.74).clamp(460.0, 720.0);
    final size = (screen.width * 0.086).clamp(30.0, 46.0);
    final device = DeviceScope.of(context);
    final around = AroundIt.now.value?.of(
      '${repository.book(at.book).code} ${at.chapter}:${at.verse}',
    );

    return SizedBox(
      height: height,
      child: Stack(
        fit: StackFit.expand,
        children: [
          GestureDetector(
            onTap: () => _open(
              context,
              ArtScreen(
                repository: repository,
                art: art,
                store: pictureStore,
                heroTag: 'art-today-${art.number}',
              ),
            ),
            child: Hero(
              tag: 'art-today-${art.number}',
              // The picture is drawn once with its grade; the slow drift
              // only moves that finished picture.
              child: Drift(
                child: RepaintBoundary(
                  child: ArtImage(
                    art,
                    store: pictureStore,
                    alignment: const Alignment(0, -0.44),
                    grade: const ColorFilter.matrix(_filmGrade),
                  ),
                ),
              ),
            ),
          ),
          IgnorePointer(
            child: DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.bottomCenter,
                  end: Alignment.topCenter,
                  colors: [
                    scheme.surface,
                    scheme.surface.withValues(alpha: 0.55),
                    scheme.surface.withValues(alpha: 0),
                  ],
                  stops: const [0.02, 0.45, 1],
                ),
              ),
            ),
          ),
          // The still comes in from the page above, painted rather than
          // masked, which would cost a layer on every frame of the drift.
          Positioned(
            left: 0,
            right: 0,
            top: 0,
            height: height * 0.16,
            child: IgnorePointer(
              child: DecoratedBox(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                    colors: [
                      scheme.surface,
                      scheme.surface.withValues(alpha: 0),
                    ],
                  ),
                ),
              ),
            ),
          ),
          if (Theme.of(context).brightness == Brightness.dark)
            const IgnorePointer(child: CustomPaint(painter: _Rays())),
          Positioned(
            left: 24,
            right: 24,
            bottom: 40 + screen.height * 0.04,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                RevealWords(
                  text,
                  style: TextStyle(
                    fontFamily: 'Spectral',
                    fontSize: size,
                    height: 1.12,
                    letterSpacing: -0.012 * size,
                    color: scheme.onSurface,
                    shadows: [
                      Shadow(
                        color: scheme.surface.withValues(alpha: 0.7),
                        blurRadius: 18,
                        offset: const Offset(0, 1),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 12),
                Semantics(
                  header: true,
                  child: Text(
                    t('Verse of the day').toUpperCase(),
                    style: TextStyle(
                      fontSize: 12,
                      letterSpacing: 2.6,
                      fontWeight: FontWeight.w700,
                      color: scheme.primary,
                    ),
                  ),
                ),
                const SizedBox(height: 16),
                Wrap(
                  alignment: WrapAlignment.spaceBetween,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    Padding(
                      padding: const EdgeInsets.only(right: 8),
                      child: Text(
                        ref,
                        style: TextStyle(
                          fontSize: 15,
                          color: scheme.onSurface.withValues(alpha: 0.85),
                        ),
                      ),
                    ),
                    Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        if (around != null) ...[
                          Flexible(
                            child: _Glass(
                              onTap: () =>
                                  showAround(context, repository, at, around),
                              child: Text(
                                t('Read around it'),
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  fontSize: 14,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ),
                          ),
                          const SizedBox(width: 8),
                        ],
                        Flexible(
                          child: _Glass(
                            onTap: () => onGo(at),
                            child: Text(
                              t('Read in context'),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                fontSize: 14,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ),
                        ),
                        if (device != null) ...[
                          const SizedBox(width: 8),
                          _Glass(
                            round: true,
                            tooltip: t('Share'),
                            onTap: () => showShareSheet(
                              context,
                              device: device,
                              creation: Creation(
                                text,
                                reference: ref,
                                text: '“$text” $ref',
                              ),
                              repository: repository,
                              at: at,
                              onClip: () => openClip(context, repository, at),
                            ),
                            child: const Icon(Icons.ios_share, size: 18),
                          ),
                        ],
                      ],
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  /// The website's grade on the engravings: a little sepia, a little more
  /// contrast, a little darker.
  static const List<double> _filmGrade = [
    0.836, 0.252, 0.062, 0, -10, //
    0.115, 0.884, 0.055, 0, -10, //
    0.089, 0.175, 0.638, 0, -10, //
    0, 0, 0, 1, 0,
  ];

  /// Today's reading, or where the reader left off, with Read.
  Widget _next(BuildContext context, (ReadingPlan, int, List<Passage>)? today) {
    final scheme = Theme.of(context).colorScheme;
    final last = settings.lastPassage;
    final Passage target;
    final String heading;
    final String? count;
    final String title;
    final String under;
    if (today case (final plan, final day, final due)) {
      final runs = planRuns(repository, due);
      target = runs.first.$2;
      heading = t('Today’s reading');
      count = fill(t('Day {n} of {all}'), {'n': day + 1, 'all': plan.days});
      title = runs.map((run) => run.$1).join(', ');
      under = fill(t('{plan}, about {min} min'), {
        'plan': plan.title,
        'min': planMinutes(repository, due),
      });
    } else {
      target = last;
      heading = t('Continue reading');
      count = null;
      title = '${repository.book(last.book).name} ${last.chapter}';
      under =
          repository
              .chapter(last)
              .where((verse) => verse.label != '0')
              .firstOrNull
              ?.english ??
          '';
    }
    final small = TextStyle(fontSize: 14, color: scheme.onSurfaceVariant);
    return SoftCard(
      padding: const EdgeInsets.fromLTRB(20, 16, 20, 12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(
                child: Semantics(
                  header: true,
                  child: Text(
                    heading,
                    style: small.copyWith(fontWeight: FontWeight.w700),
                  ),
                ),
              ),
              if (count != null) Text(count, style: small),
            ],
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: galleryTitle(
                        context,
                        30,
                      ).copyWith(fontWeight: FontWeight.w400, height: 1.15),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      under,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: small.copyWith(
                        fontFamily: today == null ? 'Spectral' : null,
                        fontSize: today == null ? 15 : 14,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 16),
              FilledButton(
                  style: FilledButton.styleFrom(
                    minimumSize: const Size(96, 52),
                    padding: const EdgeInsets.symmetric(horizontal: 28),
                    shape: const StadiumBorder(),
                    elevation: 6,
                    shadowColor: const Color(0xCC000000),
                  ),
                  onPressed: () => today == null ? onResume() : onGo(target),
                  child: Text(
                    t('Read'),
                    style: const TextStyle(
                      fontWeight: FontWeight.w700,
                      fontSize: 16,
                    ),
                  ),
                ),
            ],
          ),
          if (today case (final plan, final day, _)) ...[
            const SizedBox(height: 14),
            ClipRRect(
              borderRadius: BorderRadius.circular(3),
              child: SizedBox(
                height: 6,
                child: Stack(
                  fit: StackFit.expand,
                  children: [
                    ColoredBox(color: scheme.onSurface.withValues(alpha: 0.1)),
                    FractionallySizedBox(
                      alignment: Alignment.centerLeft,
                      widthFactor: (day / plan.days).clamp(0.02, 1.0),
                      child: const DecoratedBox(
                        decoration: BoxDecoration(
                          gradient: LinearGradient(
                            colors: [Color(0xFFD9742A), Color(0xFFDCB36A)],
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
          Wrap(
            alignment: WrapAlignment.spaceBetween,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              if (today case (final plan, final day, _))
                TextButton.icon(
                  style: TextButton.styleFrom(padding: EdgeInsets.zero),
                  onPressed: () {
                    settings.activePlan = plan.key;
                    settings.setDayRead(plan.key, day, true);
                  },
                  icon: const Icon(Icons.check_rounded, size: 18),
                  label: Text(t('Mark day read')),
                ),
              if (onHear case final hear?)
                TextButton.icon(
                  style: TextButton.styleFrom(
                    foregroundColor: scheme.onSurface,
                  ),
                  onPressed: () => hear(target),
                  icon: const Icon(Icons.play_arrow_rounded),
                  label: Text(t('Listen')),
                ),
            ],
          ),
        ],
      ),
    );
  }

  /// The cards under For today, as on the website.
  List<Widget> _forToday(BuildContext context, DateTime time) {
    final cards = <Widget>[];
    final evening = eveningAt(time);
    CardTile moment(String key, String label, String title, String under) =>
        CardTile(
          minHeight: 118,
          label: label,
          title: title,
          under: under,
          onTap: () => _open(
            context,
            momentPage(key, repository: repository, settings: settings),
          ),
        );
    // Advent or Holy Week: a door a day.
    if (seasonAt(time) case (final christmas, final door)?) {
      cards.add(
        CardTile(
          minHeight: 118,
          label: christmas ? t('Christmas') : t('Easter'),
          title: fill(t('Door {n} is open'), {'n': door}),
          under: t('A scene behind each door, one a day'),
          onTap: () => _open(
            context,
            RoomsPage('doors', repository: repository, settings: settings),
          ),
        ),
      );
    }
    if (smallHours(time)) {
      cards.add(
        moment(
          'night',
          t('Awake?'),
          t('3 a.m.'),
          t('Awake in the dark: one psalm, one prayer'),
        ),
      );
    }
    if (repository.prayer.available) {
      final prayer = repository.prayer;
      final appointment = prayer.appointment(prayer.churchDay(time));
      cards.add(
        CardTile(
            minHeight: 118,
            label: evening ? t('Evening prayer') : t('Morning prayer'),
            title: t('Daily prayer'),
            under:
                '${appointment.title}. '
                '${evening ? t('Evening Prayer') : t('Morning Prayer')}: '
                '${officeSummary(evening ? appointment.evening : appointment.morning)}',
            onTap: () => _open(
              context,
              DailyPrayerScreen(
                repository: repository,
                settings: settings,
                now: now,
              ),
            ),
          ),
      );
    }

    // The next feast within a fortnight, church or Jewish.
    final coming = upcomingFeasts(time, count: 1);
    if (coming.isNotEmpty &&
        coming.first.date
                .difference(DateTime.utc(time.year, time.month, time.day))
                .inDays <=
            14) {
      final next = coming.first;
      cards.add(
        CardTile(
          minHeight: 118,
          label: t('Coming up'),
          title: next.feast.name,
          under: '${feastDate(next.date)}, ${daysUntil(next.date, time)}',
          onTap: () =>
              _open(context, CalendarScreen(repository: repository, now: now)),
        ),
      );
    }

    // Its verses are the King James Version, which is held back in the UK.
    if (!repository.inUk) {
      cards.add(
        CardTile(
          minHeight: 118,
          label: evening ? t('Evening') : t('Morning'),
          title: t('Daily Light'),
          under: t('A short reading made of verses'),
          onTap: () => _open(context, DailyLightScreen(now: now)),
        ),
      );
    }

    if (Siege.current case final siege?) {
      cards.add(
        ListenableBuilder(
          listenable: siege,
          builder: (context, _) => !siege.on
              ? const SizedBox.shrink()
              : CardTile(
                  minHeight: 118,
                  label: t('Ask anything'),
                  title: t('Siege'),
                  under: t('A Bible teacher who opens the verses with you'),
                  onTap: () => askSiege(context),
                ),
        ),
      );
    }

    cards.add(
      CardTile(
        minHeight: 118,
        label: t('When you need it'),
        title: t('How are you?'),
        under: t('Passages for how you feel'),
        onTap: () => _open(
          context,
          Builder(
            builder: (page) => GuideScreen(
              repository: repository,
              userData: userData,
              settings: settings,
              onGo: (passage) => Navigator.of(page).pop(passage),
            ),
          ),
        ),
      ),
    );
    cards.add(
      moment(
        'sos',
        t('Right now'),
        t('Emergency verses'),
        t('Fear, anger, temptation, grief'),
      ),
    );
    if (Moments.now case final moments?) {
      final word = wordOfDay(moments, time);
      cards.add(moment('word', t('Word of the day'), word.say, word.gloss));
      final (past, days) = moments.historyFor(time);
      cards.add(
        moment(
          'history',
          days == 0
              ? t('On this day')
              : fill(t('Next, in {n} days'), {'n': days}),
          past.year,
          past.what,
        ),
      );
    }
    return cards;
  }

  /// What is waiting for the reader, between the cards above and For today.
  List<Widget> _rows(
    BuildContext context,
    DateTime time,
    (ReadingPlan, int, List<Passage>)? today,
  ) {
    final day = dayNumber(time);
    final rows = <Widget>[];

    final last = settings.lastPassage;
    if (today != null) {
      rows.add(
        GalleryRow(
          title: fill(t('Continue in {place}'), {
            'place': '${repository.book(last.book).name} ${last.chapter}',
          }),
          under: t('Where you left off'),
          onTap: onResume,
        ),
      );
    }

    for (final plan in settings.followed) {
      if (plan.key == today?.$1.key) continue;
      final next = settings.nextDay(plan);
      if (next >= plan.days) {
        rows.add(
          GalleryRow(
            title: plan.title,
            under: t('Finished. Every day is ticked.'),
            trailing: TextButton(
              onPressed: () => settings.unfollow(plan.key),
              child: Text(t('Take off Today')),
            ),
          ),
        );
        continue;
      }
      final chapters = plan.schedule(
        repository.books,
        repository.chapterLengths,
      )[next];
      final runs = planRuns(repository, chapters);
      rows.add(
        GalleryRow(
          title: plan.title,
          under: fill(t('Day {n} of {all}: {places}'), {
            'n': next + 1,
            'all': plan.days,
            'places': runs.map((run) => run.$1).join(', '),
          }),
          onTap: runs.isEmpty ? null : () => onGo(runs.first.$2),
        ),
      );
    }

    final due = userData.memories().where((each) => each.due <= day).length;
    if (due > 0) {
      rows.add(
        GalleryRow(
          title: due == 1
              ? t('1 verse to practice')
              : fill(t('{n} verses to practice'), {'n': due}),
          under: t('Learn by heart'),
          onTap: () => _open(
            context,
            MemoryScreen(repository: repository, userData: userData, now: now),
          ),
        ),
      );
    }

    final path = findPath(repository, settings.activePath);
    if (path != null) {
      final next = pathProgress(userData, path).next;
      // A finished path has nothing to carry on with.
      if (next < path.steps.length) {
        rows.add(
          GalleryRow(
            title: t('Continue your study'),
            under: fill(t('{title}: step {n} of {all}'), {
              'title': path.title,
              'n': next + 1,
              'all': path.steps.length,
            }),
            onTap: () => _open(
              context,
              StepScreen(
                repository: repository,
                userData: userData,
                settings: settings,
                path: path,
                index: next,
              ),
            ),
          ),
        );
      }
    }

    if (_backUpDue(day)) rows.add(_backUp(context, day));

    Widget plans() => PlansScreen(
      repository: repository,
      settings: settings,
      userData: userData,
    );
    if (settings.followed.isEmpty) {
      rows.add(
        GalleryRow(
            title: t('Read a little each day'),
            under: t('Plans have no dates, so you cannot fall behind.'),
            onTap: () => _open(context, plans()),
            trailing: TextButton(
              onPressed: () => settings.activePlan = ReadingPlan.all.first.key,
              child: Text(t('Start John')),
            ),
          ),
      );
    } else {
      rows.add(
        GalleryRow(
            title: t('Reading plans'),
            onTap: () => _open(context, plans()),
          ),
      );
    }
    return rows;
  }

  /// Whether there is enough here to be sorry to lose, and no recent copy.
  bool _backUpDue(int today) {
    final last = settings.backedUp;
    return userData.kept >= 5 &&
        (last == null || today - last >= 30) &&
        today >= settings.backupQuiet;
  }

  Widget _backUp(BuildContext context, int today) {
    final device = DeviceScope.of(context);
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Divider(),
          const SizedBox(height: 12),
          Text(
            t('Keep your notes safe'),
            style: Theme.of(context).textTheme.titleLarge,
          ),
          const SizedBox(height: 4),
          Text(t('Save a backup somewhere else in case this phone is lost.')),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            children: [
              FilledButton.tonal(
                onPressed: () => runBackup(
                  ScaffoldMessenger.of(context),
                  device == null ? BackupWay.copy : BackupWay.save,
                  userData,
                  settings,
                  device,
                ),
                child: Text(t('Back up now')),
              ),
              TextButton(
                onPressed: () => settings.backupQuiet = today + 30,
                child: Text(t('Not now')),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

/// A soft pill over the picture, as the website's `.soft` buttons.
class _Glass extends StatelessWidget {
  const _Glass({
    required this.child,
    required this.onTap,
    this.round = false,
    this.tooltip,
  });

  final Widget child;
  final VoidCallback onTap;
  final bool round;
  final String? tooltip;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final button = Material(
      color: scheme.onSurface.withValues(alpha: 0.1),
      shape: StadiumBorder(
        side: BorderSide(color: scheme.onSurface.withValues(alpha: 0.14)),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: SizedBox(
          height: 44,
          width: round ? 44 : null,
          child: Padding(
            padding: EdgeInsets.symmetric(horizontal: round ? 0 : 16),
            child: Center(
              child: DefaultTextStyle.merge(
                style: TextStyle(color: scheme.onSurface),
                child: IconTheme.merge(
                  data: IconThemeData(color: scheme.onSurface),
                  child: child,
                ),
              ),
            ),
          ),
        ),
      ),
    );
    return tooltip == null ? button : Tooltip(message: tooltip!, child: button);
  }
}

/// Light falling from above the picture in thin rays, fading out from where
/// it starts, as the website's `.rays`.
class _Rays extends CustomPainter {
  const _Rays();

  @override
  void paint(Canvas canvas, Size size) {
    final centre = Offset(size.width / 2, size.height * 0.18);
    final reach = size.longestSide * 0.9;
    final paint = Paint()
      ..shader = RadialGradient(
        colors: [
          const Color(0xFFD9742A).withValues(alpha: 0.07),
          const Color(0x00D9742A),
        ],
      ).createShader(Rect.fromCircle(center: centre, radius: reach * 0.6));
    const period = 13.0;
    const lit = 4.0;
    for (var a = 0.0; a < 360; a += period) {
      final from = a * 3.14159265 / 180;
      final sweep = lit * 3.14159265 / 180;
      final path = Path()
        ..moveTo(centre.dx, centre.dy)
        ..arcTo(
          Rect.fromCircle(center: centre, radius: reach),
          from,
          sweep,
          false,
        )
        ..close();
      canvas.drawPath(path, paint);
    }
  }

  @override
  bool shouldRepaint(_Rays old) => false;
}
