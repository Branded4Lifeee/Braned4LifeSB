/// Clips: up to thirty seconds of a reading as a video, its words lighting up
/// as they are said, over an engraving and the sounds of the place. This works
/// out what is heard and seen when; Clips.kt films it. The website makes the
/// same in web/src/lib/sound/clip.ts.
library;

import 'dart:io';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:path_provider/path_provider.dart';

import '../art/art_content.dart';
import '../art/art_image.dart';
import '../art/art_places.dart';
import '../data/bible_repository.dart';
import '../device/device.dart';
import '../i18n/i18n.dart';
import '../moments/stage.dart';
import '../settings.dart';
import '../stories/picture_store.dart';
import '../voice/timings.dart';
import '../voice/voice_store.dart';
import '../voice/voices.dart';
import 'listen_pages.dart';
import 'scenes.dart';
import 'telling.dart' show phrases;

/// The longest a clip can be, in seconds.
const longestClip = 30;

typedef ClipWord = ({String text, double at});
typedef ClipPart = ({double from, List<ClipWord> words});

/// The screens of words, in seconds from [start].
List<ClipPart> clipParts(List<(String, VerseTiming)> verses, double start) {
  final out = <ClipPart>[];
  for (final (english, timing) in verses) {
    double when(int i) =>
        (i < timing.length ? timing.times[i] : timing.end) / 1000 - start;
    for (final (from, to) in phrases(english, 80)) {
      out.add((
        from: out.isEmpty ? 0 : when(from),
        words: [
          for (final m in RegExp(
            r'\S+',
          ).allMatches(english.substring(from, to)))
            (text: m[0]!, at: when(from + m.start)),
        ],
      ));
    }
  }
  return out;
}

/// What Clips.kt needs to know to film verses [from] to [to].
Map<String, Object?> clipPlan({
  required String name,
  required String ref,
  required String code,
  required int chapter,
  required List<Verse> verses,
  required int from,
  required int to,
  required ChapterSound sound,
  required Scenes scenes,
  required String mode,
  required bool tall,
  Uint8List? picture,
}) {
  final mine = [
    for (var ord = from; ord <= to; ord++)
      if (sound.timings?.of(ord) case final timing?
          when verses[ord].english.trim().isNotEmpty)
        (ord: ord, english: verses[ord].english, timing: timing),
  ];
  if (mine.isEmpty) throw StateError('No timings');
  final start = math.max(0.0, mine.first.timing.start / 1000 - 0.15);
  final length = mine.last.timing.end / 1000 - start + 1;
  final beds = <String, List<List<double>>>{};
  final hits = <List<Object>>[];
  if (mode != 'off') {
    final levels = [
      for (final v in mine) scenes.at(code, chapter, v.ord + 0.5, mode).levels,
    ];
    final names = {for (final each in levels) ...each.keys};
    for (final name in names) {
      beds[name] = [
        for (final (i, v) in mine.indexed)
          [
            i == 0 ? 0.0 : v.timing.start / 1000 - start,
            levels[i][name] ?? 0.0,
          ],
      ];
    }
    for (final v in mine) {
      final middle = (v.timing.start + v.timing.end) / 2000 - start;
      for (final hit in scenes.between(
        code,
        chapter,
        v.ord.toDouble(),
        v.ord + 0.999,
        mode,
      )) {
        hits.add([hit.name, middle, hit.level]);
      }
    }
  }
  return {
    'name': name,
    'ref': ref,
    'voice': sound.sound.path,
    'start': start,
    'length': length,
    'width': 1080,
    'height': tall ? 1920 : 1080,
    'picture': picture,
    'pages': [
      for (final part in clipParts([
        for (final v in mine) (v.english, v.timing),
      ], start))
        {
          'from': part.from,
          'words': [
            for (final word in part.words) [word.text, word.at],
          ],
        },
    ],
    'lead': scenes.lead,
    'loops': scenes.loops,
    'beds': beds,
    'hits': hits,
  };
}

/// Opens the page that makes a video of a verse.
void openClip(BuildContext context, BibleRepository repository, Passage at) {
  final settings = MomentHooks.player?.settings;
  if (settings == null) return;
  Navigator.of(context).push(
    MaterialPageRoute<void>(
      fullscreenDialog: true,
      builder: (_) => ClipPage(repository, settings, at: at),
    ),
  );
}

/// Clip that, and verse to reel: choose the verses, the shape and the sound,
/// then make the video and send it.
class ClipPage extends StatefulWidget {
  const ClipPage(this.repository, this.settings, {super.key, this.at});

  final BibleRepository repository;
  final Settings settings;

  /// The verse to begin with; else where the reader last was.
  final Passage? at;

  @override
  State<ClipPage> createState() => _ClipPageState();
}

class _ClipPageState extends State<ClipPage> {
  late final Passage _at = widget.at ?? widget.settings.lastPassage;
  late final _book = widget.repository.book(_at.book);
  late final List<Verse> _verses = widget.repository.chapter(_at);
  late final PlacedArt? _art = nearestArt(
    widget.repository,
    _at.book,
    _at.chapter,
  );
  late int _from = math.max(
    0,
    _verses.indexWhere((v) => v.number == (_at.verse ?? 1)),
  );
  late int _to = _from;
  late String _mode = widget.settings.cinema == 'off'
      ? 'subtle'
      : widget.settings.cinema;
  var _tall = true;
  var _busy = false;
  String? _problem;
  double? _length;
  String? _made;

  @override
  void initState() {
    super.initState();
    _measure();
  }

  String get _ref =>
      '${_book.code == 'PSA' ? t('Psalm') : _book.name} ${_at.chapter}:'
      '${_verses[_from].label}${_to > _from ? '–${_verses[_to].label}' : ''}';

  Future<ChapterSound> _sound() async {
    final chosen = Voice.byId(widget.settings.voice);
    final voice =
        (chosen.kind == VoiceKind.phone ? Voice.byId('af_heart') : chosen)
            .forBook(_book.code);
    final store = MomentHooks.player?.store;
    if (store == null) throw StateError('No recordings');
    final found = await store.chapter(voice, _book.code, _at.chapter);
    if (found.timings == null) throw StateError('No timings');
    return found;
  }

  Future<void> _measure() async {
    final (from, to) = (_from, _to);
    _length = null;
    _made = null;
    _problem = null;
    try {
      final timings = (await _sound()).timings!;
      final a = timings.of(from), b = timings.of(to);
      if (a == null || b == null) throw StateError('No timings');
      if (!mounted || from != _from || to != _to) return;
      setState(() => _length = (b.end - a.start) / 1000 + 1);
    } on Object catch (error) {
      debugPrint('No clip: $error');
      if (!mounted || from != _from || to != _to) return;
      setState(
        () => _problem = t(
          'This chapter’s recording could not be fetched. Try another voice, or try again with a connection.',
        ),
      );
    }
  }

  Future<Uint8List?> _picture(PictureStore? store) async {
    final art = _art?.art;
    if (art == null) return null;
    if (store?.peek(PictureSet.art, art.key) case final files?) {
      return files.first.readAsBytes();
    }
    final data = await rootBundle.load(art.hero ?? art.thumbnail);
    return data.buffer.asUint8List(data.offsetInBytes, data.lengthInBytes);
  }

  Future<void> _make(Device device) async {
    final pictures = Pictures.of(context);
    setState(() {
      _busy = true;
      _problem = null;
    });
    try {
      final folder = Directory('${(await getTemporaryDirectory()).path}/share');
      await folder.create(recursive: true);
      // The last clip has been sent by now, or never will be.
      await for (final old in folder.list()) {
        if (old.path.endsWith('.mp4')) await old.delete();
      }
      final name =
          'verse-${_book.code}-${_at.chapter}-$_from-$_to'
          '${_tall ? '-reel' : ''}-$_mode.mp4';
      final plan = clipPlan(
        name: name,
        ref: _ref,
        code: _book.code,
        chapter: _at.chapter,
        verses: _verses,
        from: _from,
        to: _to,
        sound: await _sound(),
        scenes: await Scenes.load(),
        mode: _mode,
        tall: _tall,
        picture: await _picture(pictures),
      );
      await widget.repository.extras?.getSounds([
        ...(plan['beds'] as Map<String, Object?>).keys,
        for (final hit in plan['hits'] as List<List<Object>>)
          hit.first as String,
      ]);
      await device.makeClip(plan);
      if (mounted) setState(() => _made = name);
    } on Object catch (error) {
      debugPrint('No video: $error');
      if (mounted) {
        setState(
          () => _problem = t(
            'The clip could not be made. Try again, or choose another voice.',
          ),
        );
      }
    }
    if (mounted) setState(() => _busy = false);
  }

  Widget _choice<T>(
    String label,
    T value,
    List<(T, String)> all,
    ValueChanged<T> onChoose,
  ) => Padding(
    padding: const EdgeInsets.only(top: 14),
    child: DropdownButtonFormField<T>(
      key: ValueKey((label, value)),
      initialValue: value,
      isExpanded: true,
      decoration: InputDecoration(labelText: label),
      items: [
        for (final (each, name) in all)
          DropdownMenuItem(value: each, child: Text(name)),
      ],
      onChanged: _busy ? null : (next) => next == null ? null : onChoose(next),
    ),
  );

  @override
  Widget build(BuildContext context) {
    final device = DeviceScope.of(context);
    final length = _length;
    final long = length != null && length > longestClip;
    final made = _made;
    bool said(int i) => _verses[i].english.trim().isNotEmpty;
    return ListenRoom(
      title: t('Clip that'),
      children: [
        Text(
          t(
            'Up to 30 seconds of the reading, its words lighting up as they are said.',
          ),
          style: quietOf(context),
        ),
        const SizedBox(height: 16),
        Center(
          child: ConstrainedBox(
            constraints: BoxConstraints(maxWidth: _tall ? 220 : 300),
            child: AspectRatio(
              aspectRatio: _tall ? 9 / 16 : 1,
              child: _Still(
                art: _art?.art,
                words: _verses[_from].english,
                ref: _ref,
              ),
            ),
          ),
        ),
        _choice(
          t('From verse'),
          _from,
          [
            for (var i = 0; i < _verses.length; i++)
              if (said(i) || i == _from) (i, _verses[i].label),
          ],
          (i) => setState(() {
            _from = i;
            _to = math.max(i, _to);
            // Nothing much longer could fit.
            if (_to > i + 11) _to = i;
            _measure();
          }),
        ),
        _choice(
          t('To verse'),
          _to,
          [
            for (var i = _from; i < math.min(_verses.length, _from + 12); i++)
              if (said(i) || i == _to) (i, _verses[i].label),
          ],
          (i) => setState(() {
            _to = i;
            _measure();
          }),
        ),
        _choice(
          t('Shape'),
          _tall,
          [(true, t('Reel, tall')), (false, t('Square'))],
          (tall) => setState(() {
            _tall = tall;
            _made = null;
          }),
        ),
        _choice(
          t('Cinema audio'),
          _mode,
          [
            ('off', t('Off')),
            ('subtle', t('Subtle')),
            ('dramatic', t('Dramatic')),
          ],
          (mode) => setState(() {
            _mode = mode;
            _made = null;
          }),
        ),
        const SizedBox(height: 16),
        Semantics(
          liveRegion: true,
          child: Text(
            _problem ??
                (length == null
                    ? ''
                    : fill(
                        long
                            ? t(
                                'That is {n} seconds. Choose fewer verses, for 30 at most.',
                              )
                            : t('{n} seconds'),
                        {'n': length.round()},
                      )),
            style: quietOf(context),
          ),
        ),
        const SizedBox(height: 12),
        if (device != null)
          if (made != null) ...[
            FilledButton.icon(
              icon: const Icon(Icons.share_outlined),
              label: Text(t('Share')),
              onPressed: () => device.shareFile(made, 'video/mp4'),
            ),
            const SizedBox(height: 8),
            OutlinedButton.icon(
              icon: const Icon(Icons.play_arrow),
              label: Text(t('Watch it')),
              onPressed: () async {
                try {
                  await device.watch(made);
                } on PlatformException catch (error) {
                  debugPrint('Not shown: $error');
                }
              },
            ),
          ] else
            FilledButton(
              onPressed: _busy || length == null || long
                  ? null
                  : () => _make(device),
              child: Text(_busy ? t('Making the video…') : t('Make the video')),
            ),
      ],
    );
  }
}

/// How the clip will look.
class _Still extends StatelessWidget {
  const _Still({required this.art, required this.words, required this.ref});

  final Engraving? art;
  final String words;
  final String ref;

  @override
  Widget build(BuildContext context) => ClipRRect(
    borderRadius: BorderRadius.circular(20),
    child: ColoredBox(
      color: const Color(0xFF0B0807),
      child: Stack(
        fit: StackFit.expand,
        children: [
          if (art case final art?)
            ArtImage(art, store: Pictures.of(context), label: false),
          const DecoratedBox(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                colors: [
                  Color(0x6B140A05),
                  Color(0xB3140A05),
                  Color(0xCC3A1D0B),
                ],
              ),
            ),
          ),
          Padding(
            padding: const EdgeInsets.all(18),
            child: Column(
              children: [
                Expanded(
                  child: Center(
                    child: Text(
                      words.substring(0, phrases(words, 80).firstOrNull?.$2),
                      textAlign: TextAlign.center,
                      textScaler: TextScaler.noScaling,
                      overflow: TextOverflow.fade,
                      style: const TextStyle(
                        fontFamily: 'Spectral',
                        fontWeight: FontWeight.w600,
                        fontSize: 19,
                        height: 1.25,
                        color: stageInk,
                      ),
                    ),
                  ),
                ),
                Text(
                  ref,
                  textAlign: TextAlign.center,
                  textScaler: TextScaler.noScaling,
                  style: const TextStyle(
                    fontFamily: 'Spectral',
                    fontWeight: FontWeight.w600,
                    color: stageGold,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    ),
  );
}
