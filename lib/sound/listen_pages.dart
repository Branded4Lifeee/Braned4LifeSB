/// The Listen room's pages: sleep psalms, whisper mode, Bible beats, commute
/// mode, workout Word, battle cry and the instruments of the Bible. What they
/// play is in assets/listen.json; the reading aloud does the playing.
library;

import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../data/bible_repository.dart';
import '../i18n/i18n.dart';
import '../moments/say.dart';
import '../moments/stage.dart';
import '../settings.dart';
import '../ui/cards.dart';
import '../ui/gallery.dart';
import '../voice/listen_screen.dart';
import '../voice/mini_player.dart';
import '../voice/player.dart';
import 'alarm_page.dart';
import 'clip.dart';
import 'listening.dart';
import 'told_pages.dart';

/// The page of that [key] once the content has been read.
class ListenPage extends StatelessWidget {
  const ListenPage(
    this.page, {
    super.key,
    required this.repository,
    required this.settings,
  });

  final String page;
  final BibleRepository repository;
  final Settings settings;

  @override
  Widget build(BuildContext context) => FutureBuilder(
    initialData: Listening.now,
    future: Listening.load(repository),
    builder: (context, found) => switch (found.data) {
      null => const SizedBox.shrink(),
      final content => switch (page) {
        'sleep' => _Sleep(content),
        'whisper' => _Whisper(repository, settings),
        'beats' => _Beats(content, repository),
        'commute' => _Commute(content, repository, settings),
        'workout' => _Workout(content),
        'battle' => _Battle(content, repository),
        'echo' => EchoPage(content, repository, settings),
        'original' => OriginalPage(repository, settings),
        'pray' => PrayPage(content, repository),
        'theater' => TheaterPage(content),
        'drop' => DropPage(repository, settings),
        'minute' => MinutePage(repository),
        'alarm' => AlarmPage(content, repository, settings),
        'clip' => ClipPage(repository, settings),
        'hymns' => HymnsPage(content, repository, settings),
        _ => _Instruments(content, repository),
      },
    },
  );
}

/// A page with what is playing at its foot.
class ListenRoom extends StatelessWidget {
  const ListenRoom({required this.title, required this.children});

  final String title;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) => GalleryScaffold(
    title: title,
    plain: true,
    body: Column(
      children: [
        Expanded(
          child: ListView(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 32),
            children: children,
          ),
        ),
        if (MomentHooks.player case final player?)
          SafeArea(
            top: false,
            child: MiniPlayer(
              player: player,
              onOpen: () => Navigator.of(context).push<Passage>(
                MaterialPageRoute(builder: (_) => ListenScreen(player: player)),
              ),
            ),
          ),
      ],
    ),
  );
}

void _play(Session session) {
  HapticFeedback.selectionClick();
  MomentHooks.player?.playSession(session);
}

/// A round button that plays something.
class PlayButton extends StatelessWidget {
  const PlayButton({
    super.key,

    required this.label,
    required this.onTap,
    this.on = false,
  });

  final String label;
  final VoidCallback? onTap;
  final bool on;

  @override
  Widget build(BuildContext context) => IconButton.filled(
    tooltip: label,
    iconSize: 28,
    padding: const EdgeInsets.all(14),
    icon: Icon(on ? Icons.pause : Icons.play_arrow),
    onPressed: onTap,
  );
}

TextStyle cardName(BuildContext context) =>
    galleryTitle(context, 21).copyWith(fontWeight: FontWeight.w400);

/// Slow psalms over rain or water in a room that goes dark, dying away when
/// the timer runs out.
class _Sleep extends StatefulWidget {
  const _Sleep(this.content);

  final Listening content;

  @override
  State<_Sleep> createState() => _SleepState();
}

class _SleepState extends State<_Sleep> {
  static final _under = [
    ('rain', msg('Rain')),
    ('lapping', msg('Quiet water')),
    ('river', msg('River')),
    ('night', msg('Crickets')),
    ('fire', msg('Fire')),
    ('', msg('Only the voice')),
  ];
  var _sound = 'rain';
  var _minutes = 30;
  var _on = false;
  var _dark = false;
  Timer? _dim;
  final ReadingPlayer? _player = MomentHooks.player;

  @override
  void initState() {
    super.initState();
    _player?.addListener(_changed);
  }

  @override
  void dispose() {
    _player?.removeListener(_changed);
    _dim?.cancel();
    if (_on) _player?.stop();
    super.dispose();
  }

  void _changed() {
    if (!mounted) return;
    // The timer ran out: the dark stays, so that no light wakes anyone.
    setState(() {
      if (_on && !_player!.active) _dark = true;
    });
  }

  void _start() {
    final psalms = widget.content.sleep;
    // Another psalm first each night.
    final first =
        DateTime.now().millisecondsSinceEpoch ~/ 86400000 % psalms.length;
    setState(() => _on = true);
    _play(
      Session(
        name: t('Sleep psalms'),
        parts: [...psalms.skip(first), ...psalms.take(first)],
        round: true,
        beds: {if (_sound.isNotEmpty) _sound: 0.16},
        speed: 0.8,
        volume: 0.75,
        until: DateTime.now().add(Duration(minutes: _minutes)),
      ),
    );
    _rest();
  }

  /// The screen goes dark by itself; a touch brings it back for a while.
  void _rest() {
    _dim?.cancel();
    setState(() => _dark = false);
    _dim = Timer(const Duration(seconds: 12), () {
      if (mounted && _on) setState(() => _dark = true);
    });
  }

  void _stop() {
    _dim?.cancel();
    setState(() => _on = _dark = false);
    _player?.stop();
  }

  @override
  Widget build(BuildContext context) {
    final playing = _player?.active ?? false;
    return Listener(
      behavior: HitTestBehavior.translucent,
      onPointerDown: (_) {
        if (_on) _rest();
      },
      child: Stack(
        fit: StackFit.expand,
        children: [
          Stage(
            label: t('Sleep psalms'),
            night: true,
            foot: [
              if (_player != null)
                Pill(
                  _on ? t('Stop') : t('Begin'),
                  main: true,
                  onTap: _on ? _stop : _start,
                ),
            ],
            child: Builder(
              builder: (context) => ListView(
                padding: const EdgeInsets.fromLTRB(24, 24, 24, 24),
                children: [
                  Text(
                    t('Sleep psalms'),
                    style: stageTitle(context).copyWith(color: stageGold),
                  ),
                  const SizedBox(height: 20),
                  if (_on)
                    Text(
                      playing
                          ? t('Put the screen down. It ends by itself.')
                          : t('Good night.'),
                      style: proseOf(context).copyWith(fontSize: 20),
                    )
                  else ...[
                    Text(t('Under the voice'), style: proseOf(context)),
                    const SizedBox(height: 12),
                    Wrap(
                      spacing: 10,
                      runSpacing: 10,
                      children: [
                        for (final (id, name) in _under)
                          Pill(
                            t(name),
                            on: _sound == id,
                            onTap: () => setState(() => _sound = id),
                          ),
                      ],
                    ),
                    const SizedBox(height: 28),
                    Text(t('Fade to silence after'), style: proseOf(context)),
                    const SizedBox(height: 12),
                    Wrap(
                      spacing: 10,
                      runSpacing: 10,
                      children: [
                        for (final n in const [15, 30, 45, 60])
                          Pill(
                            fill(t('{n} min'), {'n': n}),
                            on: _minutes == n,
                            onTap: () => setState(() => _minutes = n),
                          ),
                      ],
                    ),
                  ],
                ],
              ),
            ),
          ),
          IgnorePointer(
            child: AnimatedOpacity(
              opacity: _dark ? 0.97 : 0,
              duration: _dark
                  ? const Duration(seconds: 8)
                  : const Duration(milliseconds: 600),
              child: const ColoredBox(color: Colors.black),
            ),
          ),
        ],
      ),
    );
  }
}

/// A whispered voice where there is one, or the usual one held low and slow.
class _Whisper extends StatelessWidget {
  const _Whisper(this.repository, this.settings);

  final BibleRepository repository;
  final Settings settings;

  void _read(Passage from) {
    final book = repository.book(from.book);
    _play(
      Session(
        name: t('Whisper mode'),
        parts: [
          for (var c = from.chapter; c <= book.chapters; c++)
            Part(Passage(book.id, c), book.code),
        ],
        beds: const {},
        speed: 0.88,
        volume: 0.45,
        whisper: true,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final here = settings.lastPassage;
    int id(String code) =>
        repository.books.firstWhere((book) => book.code == code).id;
    return ListenRoom(
      title: t('Whisper mode'),
      children: [
        Text(
          t(
            'Read low and slow, with nothing sudden, for late nights beside someone sleeping.',
          ),
          style: proseOf(context),
        ),
        for (final (label, from) in [
          (
            fill(t('Whisper {place}'), {
              'place': '${repository.book(here.book).name} ${here.chapter}',
            }),
            here,
          ),
          (t('Whisper the Psalms'), Passage(id('PSA'), 1)),
          (t('Whisper John'), Passage(id('JHN'), 1)),
        ]) ...[
          const SizedBox(height: 14),
          OutlinedButton(
            style: OutlinedButton.styleFrom(
              minimumSize: const Size.fromHeight(56),
            ),
            onPressed: () => _read(from),
            child: Text(label),
          ),
        ],
      ],
    );
  }
}

/// Music without words for studying, each piece named after a place.
class _Beats extends StatelessWidget {
  const _Beats(this.content, this.repository);

  final Listening content;
  final BibleRepository repository;

  @override
  Widget build(BuildContext context) {
    final player = MomentHooks.player;
    Widget page() => ListenRoom(
      title: t('Bible beats'),
      children: [
        Text(t('It plays on while you read.'), style: proseOf(context)),
        for (final b in content.beats) ...[
          const SizedBox(height: 14),
          SoftCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(b.name, style: cardName(context)),
                          Text(b.about, style: quietOf(context)),
                        ],
                      ),
                    ),
                    PlayButton(
                      on:
                          player?.music?.id == 'place-${b.id}' &&
                          player!.music!.playing,
                      label:
                          player?.music?.id == 'place-${b.id}' &&
                              player!.music!.playing
                          ? t('Pause')
                          : fill(t('Play {name}'), {'name': b.name}),
                      onTap: () => player?.music?.id == 'place-${b.id}'
                          ? player!.toggleMusic()
                          : player?.playMusic('place-${b.id}', b.name),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                VerseWords(b.ref, repository: repository),
              ],
            ),
          ),
        ],
      ],
    );
    return player == null
        ? page()
        : ListenableBuilder(listenable: player, builder: (_, _) => page());
  }
}

/// Say how long the drive is, and get chapters that end as you arrive.
class _Commute extends StatefulWidget {
  const _Commute(this.content, this.repository, this.settings);

  final Listening content;
  final BibleRepository repository;
  final Settings settings;

  @override
  State<_Commute> createState() => _CommuteState();
}

class _CommuteState extends State<_Commute> {
  var _minutes = 25;
  String? _book;

  @override
  Widget build(BuildContext context) {
    final repository = widget.repository;
    final from = _book == null
        ? widget.settings.lastPassage
        : Passage(
            repository.books.firstWhere((book) => book.code == _book).id,
            1,
          );
    final drive = widget.content.fillDrive(_minutes, from, repository);
    return ListenRoom(
      title: t('Commute mode'),
      children: [
        Text(t('How long is the drive?'), style: proseOf(context)),
        Text(
          fill(t('{n} min'), {'n': _minutes}),
          style: galleryTitle(
            context,
            34,
          ).copyWith(color: Theme.of(context).colorScheme.primary),
        ),
        Slider(
          min: 5,
          max: 120,
          divisions: 115,
          value: _minutes.toDouble(),
          label: '$_minutes',
          onChanged: (value) => setState(() => _minutes = value.round()),
        ),
        Wrap(
          spacing: 8,
          children: [
            for (final (code, name) in [
              (null, t('Where I am reading')),
              ('MRK', t('The Gospel of Mark')),
              ('PSA', t('The Psalms')),
            ])
              ChoiceChip(
                label: Text(name),
                selected: _book == code,
                onSelected: (_) => setState(() => _book = code),
              ),
          ],
        ),
        const SizedBox(height: 20),
        if (drive.parts.isEmpty)
          Text(
            t('The next chapter is longer than that. Try a few more minutes.'),
            style: quietOf(context),
          )
        else ...[
          Text(t('On the way'), style: cardName(context)),
          const SizedBox(height: 6),
          for (final part in drive.parts)
            Text(
              '${repository.book(part.passage.book).name} ${part.passage.chapter}',
              style: proseOf(context),
            ),
          const SizedBox(height: 20),
          FilledButton(
            style: FilledButton.styleFrom(
              minimumSize: const Size.fromHeight(56),
            ),
            onPressed: () => _play(
              Session(
                name: t('Commute mode'),
                parts: drive.parts,
                speed: drive.speed,
                arrive: DateTime.now().add(Duration(minutes: _minutes)),
              ),
            ),
            child: Text(t('Start driving')),
          ),
          const SizedBox(height: 12),
          Text(
            t(
              'Press start before you set off, and leave the phone alone on the road.',
            ),
            style: quietOf(context),
          ),
        ],
      ],
    );
  }
}

/// Strong passages over a beat. Pick a pace, or tap your steps.
class _Workout extends StatefulWidget {
  const _Workout(this.content);

  final Listening content;

  @override
  State<_Workout> createState() => _WorkoutState();
}

class _WorkoutState extends State<_Workout> {
  static final _names = {
    'walk': msg('Walk'),
    'jog': msg('Jog'),
    'run': msg('Run'),
  };
  final _watch = Stopwatch()..start();
  var _taps = <int>[];

  int get _steps => _taps.length < 4
      ? 0
      : 60000 * (_taps.length - 1) ~/ math.max(1, _taps.last - _taps.first);

  void _tap() {
    final now = _watch.elapsedMilliseconds;
    setState(() {
      _taps = [..._taps.where((at) => now - at < 6000), now];
      if (_taps.length > 9) _taps = _taps.sublist(_taps.length - 9);
    });
  }

  @override
  Widget build(BuildContext context) {
    final steps = _steps;
    // Someone tapping every other step is counted at twice that.
    final pace = steps < 90 ? steps * 2 : steps;
    final near = pace == 0
        ? null
        : widget.content.workout.reduce(
            (a, b) => (b.bpm - pace).abs() < (a.bpm - pace).abs() ? b : a,
          );
    final scheme = Theme.of(context).colorScheme;
    return ListenRoom(
      title: t('Workout Word'),
      children: [
        Text(
          t('Pick your pace, or tap along with your steps.'),
          style: proseOf(context),
        ),
        for (final w in widget.content.workout) ...[
          const SizedBox(height: 14),
          DecoratedBox(
            position: DecorationPosition.foreground,
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(22),
              border: near == w
                  ? Border.all(color: scheme.primary, width: 2)
                  : null,
            ),
            child: SoftCard(
              child: Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(t(_names[w.id]!), style: cardName(context)),
                        Text(
                          fill(t('{n} beats a minute'), {'n': w.bpm}),
                          style: quietOf(context),
                        ),
                      ],
                    ),
                  ),
                  PlayButton(
                    label: fill(t('Play {name}'), {'name': t(_names[w.id]!)}),
                    onTap: () => _play(
                      Session(
                        name: t('Workout Word'),
                        parts: w.parts,
                        round: true,
                        beds: {'beat-${w.bpm}': 0.3},
                        speed: w.id == 'walk' ? 1 : 1.1,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
        const SizedBox(height: 18),
        // Counted as the finger lands, not as it lifts.
        Semantics(
          button: true,
          onTap: _tap,
          child: Listener(
            onPointerDown: (_) => _tap(),
            child: Container(
              constraints: const BoxConstraints(minHeight: 100),
              alignment: Alignment.center,
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(22),
                border: Border.all(
                  color: scheme.primary.withValues(alpha: 0.5),
                  width: 2,
                ),
              ),
              child: Text(
                steps == 0
                    ? t('Tap your steps here')
                    : fill(t('{n} steps a minute'), {'n': steps}),
                textAlign: TextAlign.center,
                style: proseOf(context),
              ),
            ),
          ),
        ),
      ],
    );
  }
}

/// About a minute of the strongest words there are, over drums.
class _Battle extends StatelessWidget {
  const _Battle(this.content, this.repository);

  final Listening content;
  final BibleRepository repository;

  @override
  Widget build(BuildContext context) => ListenRoom(
    title: t('Battle cry'),
    children: [
      for (final b in content.battle)
        Padding(
          padding: const EdgeInsets.only(bottom: 14),
          child: SoftCard(
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(b.title, style: cardName(context)),
                      Text(b.when, style: quietOf(context)),
                      _Ref(b.ref, repository),
                    ],
                  ),
                ),
                PlayButton(
                  label: fill(t('Play {name}'), {'name': b.title}),
                  onTap: () {
                    _play(
                      Session(
                        name: t('Battle cry'),
                        parts: [b.part],
                        beds: const {'march': 0.3, 'drone': 0.3},
                      ),
                    );
                    MomentHooks.player?.cinema?.out
                        .once('shofar', 0.4)
                        .ignore();
                  },
                ),
              ],
            ),
          ),
        ),
    ],
  );
}

/// A verse's name, which closes the page and opens it in the reader.
class _Ref extends StatelessWidget {
  const _Ref(this.verse, this.repository);

  final String verse;
  final BibleRepository repository;

  @override
  Widget build(BuildContext context) => TextButton(
    style: TextButton.styleFrom(
      padding: EdgeInsets.zero,
      minimumSize: const Size(48, 48),
    ),
    onPressed: () => openVerse(context, repository, verse),
    child: Text(placed(repository, verse)),
  );
}

/// What each instrument was, how it may have sounded, and where to read of it.
class _Instruments extends StatelessWidget {
  const _Instruments(this.content, this.repository);

  final Listening content;
  final BibleRepository repository;

  @override
  Widget build(BuildContext context) => ListenRoom(
    title: t('Sound of the shofar'),
    children: [
      Text(
        t(
          'These sounds are made by computer from what is known of each instrument. No one can be sure of the tunes.',
        ),
        style: proseOf(context),
      ),
      for (final i in content.instruments) ...[
        const SizedBox(height: 14),
        SoftCard(child: InstrumentCard(i, repository: repository)),
      ],
    ],
  );
}

class InstrumentCard extends StatefulWidget {
  const InstrumentCard(this.instrument, {super.key, this.repository});

  final Instrument instrument;

  /// Null leaves out the verses.
  final BibleRepository? repository;

  @override
  State<InstrumentCard> createState() => _InstrumentCardState();
}

class _InstrumentCardState extends State<InstrumentCard> {
  var _sounding = false;

  Future<void> _hear() async {
    final out = MomentHooks.player?.cinema?.out;
    if (out == null || _sounding) return;
    setState(() => _sounding = true);
    try {
      await out.once(widget.instrument.id, 0.7);
    } on Object catch (error) {
      debugPrint('No sound: $error');
    }
    if (mounted) setState(() => _sounding = false);
  }

  @override
  Widget build(BuildContext context) {
    final i = widget.instrument;
    final repository = widget.repository;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(i.name, style: cardName(context)),
                  Text(
                    i.hebrew,
                    style: TextStyle(
                      fontStyle: FontStyle.italic,
                      color: Theme.of(context).colorScheme.primary,
                    ),
                  ),
                ],
              ),
            ),
            PlayButton(label: t('Hear it'), onTap: _sounding ? null : _hear),
          ],
        ),
        const SizedBox(height: 10),
        Text(i.about, style: proseOf(context)),
        if (repository != null)
          Wrap(
            spacing: 16,
            children: [for (final ref in i.refs) _Ref(ref, repository)],
          ),
      ],
    );
  }
}
