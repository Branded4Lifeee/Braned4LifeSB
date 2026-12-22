/// Things said a line at a time, with room between them: echo reading, the
/// original first, prayers, stories, the daily drop and one-minute answers
/// (web/src/lib/sound/told.svelte.ts). Bible verses are cut from the chosen
/// voice's recording of the chapter; everything else is the phone's own voice.
library;

import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/foundation.dart';

import '../data/bible_repository.dart';
import '../siege/siege_answer.dart' hide Part;
import '../siege/siege_answer.dart' as siege show TextPart, RefPart, WordPart;
import '../siege/siege_screen.dart' show SiegeBible;
import '../voice/player.dart';
import '../voice/speech.dart';
import '../voice/voice_store.dart';
import '../voice/voices.dart';
import 'listening.dart';
import 'scenes.dart';

class Step {
  const Step(
    this.say, {
    this.show,
    this.language,
    this.verse,
    this.wait = 0,
    this.yours,
    this.pitch = 1,
    this.over,
    this.group,
    this.picture,
  });

  final String say;

  /// What is shown, where it is not what is said.
  final String? show;

  /// A locale such as 'he-IL'; null is English.
  final String? language;

  /// A verse of the Bible, or the letters of it from one to another.
  final ({Passage passage, String code, int ord, int from, int to})? verse;

  /// Seconds of quiet afterwards, for the listener.
  final double wait;

  /// Said over the wait: "Your turn".
  final String? yours;
  final double pitch;

  /// A small heading over the line.
  final String? over;

  /// Steps in a row with the same group are shown as one line.
  final int? group;

  /// An asset shown over the line.
  final String? picture;
}

/// Where to breathe in a verse: pieces short enough to hold in the head.
List<(int, int)> phrases(String text, [int most = 70]) {
  final cuts = [
    for (final m in RegExp('[,;:.!?—][”’"\']*(?=\\s|\$)|—').allMatches(text))
      m.end,
  ];
  if (cuts.lastOrNull != text.length) cuts.add(text.length);
  final out = <(int, int)>[];
  var from = 0, end = 0;
  void push(int to) {
    // A piece with nowhere to breathe is cut between words, near its middle.
    if (to - from > most * 1.4) {
      final middle = text.indexOf(' ', from + (to - from) ~/ 2);
      if (middle > 0 && middle < to - 8) {
        out.add((from, middle + 1));
        from = middle + 1;
        return push(to);
      }
    }
    if (text.substring(from, to).trim().isNotEmpty) out.add((from, to));
    from = to;
  }

  for (final cut in cuts) {
    if (cut - from > most && end > from) push(end);
    end = cut;
  }
  push(text.length);
  return out;
}

Iterable<String> sentences(String text) => RegExp(
  '[^.!?]+(?:[.!?]+[”’"\')\\]]*|\$)\\s*',
).allMatches(text).map((m) => m[0]!.trim()).where((s) => s.isNotEmpty);

/// A part to be heard, verse by verse, or in phrases with room to [echo] each.
List<Step> partSteps(BibleRepository repository, Part part, {String? echo}) => [
  for (final (ord, verse) in repository.chapter(part.passage).indexed)
    if (ord >= (part.from ?? 0) &&
        ord <= (part.to ?? ord) &&
        verse.english.trim().isNotEmpty)
      for (final (from, to)
          in echo == null
              ? [(0, verse.english.length)]
              : phrases(verse.english))
        Step(
          verse.english.substring(from, to).trim(),
          verse: (
            passage: part.passage,
            code: part.code,
            ord: ord,
            from: from,
            to: to,
          ),
          over: from == 0 && verse.number > 0
              ? '${part.passage.chapter}:${verse.label}'
              : null,
          wait: echo == null ? 0 : 1.6 + (to - from) / 13,
          yours: echo,
        ),
];

/// What Siege wrote, as it is best heard: its quotes read from the Bible.
List<Step> answerSteps(
  BibleRepository repository,
  String text, {
  String? language,
}) {
  final bible = SiegeBible(repository);
  final out = <Step>[];
  for (final (group, block) in blocksOf(text).indexed) {
    if (block.kind == BlockKind.quote) {
      final ref = parseRef(block.ref);
      final passage = bible.passage(block.ref);
      if (ref == null || passage == null) continue;
      final last = ref.c2 == ref.c1 ? ref.v2 ?? ref.v1 : null;
      var first = true;
      for (final step in partSteps(
        repository,
        Part(Passage(passage.book, passage.chapter), ref.code),
      )) {
        final n = int.tryParse(
          step.over?.split(':').last.split(RegExp(r'\D')).first ?? '',
        );
        if (ref.v1 != null && (n == null || n < ref.v1! || n > (last ?? n))) {
          continue;
        }
        out.add(
          Step(
            step.say,
            verse: step.verse,
            over: first ? bible.name(block.ref) : null,
          ),
        );
        first = false;
      }
      continue;
    }
    final plain = [
      for (final part in block.parts)
        switch (part) {
          siege.TextPart(:final text) => text,
          siege.RefPart(:final ref) => bible.name(ref),
          siege.WordPart() => '',
        },
    ].join().replaceAll(RegExp(r'\s+'), ' ').trim();
    for (final s in sentences(plain)) {
      out.add(Step(s, show: plain, group: group, language: language));
    }
  }
  return out;
}

/// A piece of a story, its speakers each with a voice of their own.
List<Step> storySteps(String text, int group, {String? picture}) {
  final pieces = [
    for (final m in RegExp('“[^”]*”?|[^“]+').allMatches(text))
      if (RegExp(r'\p{L}', unicode: true).hasMatch(m[0]!)) m[0]!,
  ];
  final out = <Step>[];
  for (final (i, piece) in pieces.indexed) {
    var pitch = 1.0;
    if (piece.startsWith('“')) {
      final before = i == 0 ? '' : pieces[i - 1];
      final after = pieces.elementAtOrNull(i + 1) ?? '';
      final near =
          '${before.substring(math.max(0, before.length - 60))} '
          '${after.substring(0, math.min(40, after.length))}';
      pitch = RegExp(r'\b(God|Lord|LORD|Yahweh|Jesus)\b').hasMatch(near)
          ? 0.75
          : RegExp(
              r'\b(she|woman|women|Mary|Eve|Sarai?h?|Martha|girl|mother|daughter)\b',
              caseSensitive: false,
            ).hasMatch(near)
          ? 1.3
          : 1.12;
    }
    for (final s in sentences(piece)) {
      out.add(
        Step(
          s.replaceAll(RegExp('[“”]'), ''),
          show: text,
          group: group,
          pitch: pitch,
          picture: picture,
        ),
      );
    }
  }
  return out;
}

/// Says steps one after another.
class Teller extends ChangeNotifier {
  Teller(
    this.steps, {
    required this.title,
    required this.speech,
    this.player,
    this.quiet,
    this.speed = 1,
    this.gap = 0.25,
    this.beds,
  });

  final List<Step> steps;
  final String title;
  final Speech? speech;
  final ReadingPlayer? player;

  /// Ends whatever else is being heard.
  final VoidCallback? quiet;
  final double speed;
  final double gap;
  final Levels? beds;

  var at = -1;
  var on = false;
  var ended = false;

  /// Seconds the listener has now, or 0 while something is being said.
  var yours = 0.0;
  var _run = 0;
  String? _loaded;

  Future<void> play([int? from]) async {
    final mine = ++_run;
    quiet?.call();
    player?.elsewhere = _command;
    on = true;
    final begin = from ?? (ended || at < 0 ? 0 : at);
    ended = false;
    notifyListeners();
    await _silence();
    if (mine != _run) return;
    try {
      await player?.audio?.hold(title: title, subtitle: '', playing: true);
    } on Object catch (error) {
      debugPrint('No controls: $error');
    }
    if (beds case final beds?) unawaited(player?.cinema?.hold(beds));
    for (var i = begin; i < steps.length; i++) {
      if (mine != _run) return;
      final step = steps[i];
      at = i;
      yours = 0;
      notifyListeners();
      if (step.say.isNotEmpty) {
        final recorded = step.verse != null && await _recorded(step, mine);
        if (mine != _run) return;
        if (!recorded) await _speak(step);
        if (mine != _run) return;
      }
      if (step.wait > 0) {
        yours = step.wait;
        notifyListeners();
      }
      final rest = step.wait > 0 ? step.wait : gap;
      await Future<void>.delayed(Duration(milliseconds: (rest * 1000).round()));
    }
    if (mine != _run) return;
    on = false;
    ended = true;
    yours = 0;
    notifyListeners();
    await _leave();
  }

  Future<void> _speak(Step step) async {
    final speech = this.speech;
    if (speech == null) return;
    try {
      if (speech case final Pitch voice) await voice.setPitch(step.pitch);
      await speech.speak(
        step.say,
        speed: speed,
        voice: step.language == null ? player?.phoneVoice : null,
        language: step.language,
      );
    } on Object catch (error) {
      debugPrint('Not said: $error');
    }
  }

  /// Cuts the words from the chosen voice's recording; false if it has none.
  Future<bool> _recorded(Step step, int mine) async {
    final verse = step.verse!;
    final player = this.player;
    final store = player?.store, audio = player?.audio;
    if (player == null || store == null || audio == null) return false;
    final voice = Voice.byId(player.settings.voice).forBook(verse.code);
    if (voice.kind == VoiceKind.phone) return false;
    final ChapterSound found;
    try {
      found = await store.chapter(voice, verse.code, verse.passage.chapter);
    } on Object catch (error) {
      debugPrint('No recording: $error');
      return false;
    }
    if (mine != _run) return true;
    final said = found.timings?.of(verse.ord);
    if (said == null || verse.to > said.length + 1) return false;
    final start = said.times[math.min(verse.from, said.length - 1)];
    final end = verse.to < said.length ? said.times[verse.to] : said.end;
    try {
      if (_loaded == found.sound.path) {
        await audio.seek(start);
        await audio.play();
      } else {
        await audio.load(
          found.sound.path,
          startMs: start,
          speed: speed,
          title: title,
          subtitle: voice.name,
          play: true,
        );
        _loaded = found.sound.path;
      }
      final watch = Stopwatch()..start();
      final most = (end - start) / speed + 3000;
      while (mine == _run && watch.elapsedMilliseconds < most) {
        final now = await audio.state();
        if (now == null) return false;
        final left = (end - now.position) / speed;
        // A moment is allowed for the player to get going, and to seek.
        if (watch.elapsedMilliseconds > 400 && (left <= 0 || !now.playing)) {
          break;
        }
        await Future<void>.delayed(
          Duration(milliseconds: left.clamp(20, 120).round()),
        );
      }
      if (mine == _run) await audio.pause();
      return true;
    } on Object catch (error) {
      debugPrint('Recording not played: $error');
      _loaded = null;
      return false;
    }
  }

  void _command(String command) {
    switch (command) {
      case 'pause' || 'stop':
        pause();
      case 'play' when !on:
        play();
      case 'next':
        step(1);
      case 'previous':
        step(-1);
    }
  }

  Future<void> _silence() async {
    _loaded = null;
    try {
      await speech?.stop();
    } on Object catch (error) {
      debugPrint('Could not stop: $error');
    }
  }

  Future<void> _leave() async {
    if (player?.elsewhere == _command) player?.elsewhere = null;
    unawaited(player?.cinema?.rest());
    try {
      if (speech case final Pitch voice) await voice.setPitch(1);
      await player?.audio?.stop();
    } on Object catch (error) {
      debugPrint('Could not stop: $error');
    }
  }

  Future<void> pause() async {
    if (!on) return;
    _run++;
    on = false;
    yours = 0;
    notifyListeners();
    await _silence();
    await _leave();
  }

  void step(int by) {
    final to = (at + by).clamp(0, steps.length - 1);
    if (on) {
      play(to);
    } else {
      at = to;
      notifyListeners();
    }
  }

  @override
  void dispose() {
    final was = on;
    _run++;
    on = false;
    if (was) _silence().then((_) => _leave());
    super.dispose();
  }
}
