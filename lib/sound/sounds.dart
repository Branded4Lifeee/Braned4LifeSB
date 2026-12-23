import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

import '../offline/extras.dart';
import '../settings.dart';
import 'scenes.dart';

/// Plays the loops and single sounds in assets/sounds beside the voice.
abstract class SoundOut {
  /// Fades to exactly these loops, letting any others die away.
  Future<void> beds(Levels levels, Scenes scenes, {double seconds = 2.4});

  /// Plays a sound through; done when it has been heard.
  Future<void> once(String name, double level);

  /// Has sounds in memory before they are wanted.
  Future<void> ready(Iterable<String> names);
}

/// Talks to android/app/src/main/kotlin/net/branded4life/studybible/Sounds.kt.
class AndroidSounds implements SoundOut {
  static const _channel = MethodChannel('b4l/sound');

  @override
  Future<void> beds(Levels levels, Scenes scenes, {double seconds = 2.4}) =>
      _channel.invokeMethod('beds', {
        'levels': levels,
        'loops': {for (final name in levels.keys) name: scenes.loops[name]!},
        'lead': scenes.lead,
        'seconds': seconds,
      });

  @override
  Future<void> once(String name, double level) =>
      _channel.invokeMethod('once', {'name': name, 'level': level});

  @override
  Future<void> ready(Iterable<String> names) =>
      _channel.invokeMethod('ready', {'names': names.toList()});
}

/// Fetches the sounds the app does not carry as they are first wanted, and
/// plays what is there meanwhile.
class FetchedSounds implements SoundOut {
  FetchedSounds(this.out, this.extras);

  final SoundOut out;
  final Extras extras;

  /// Counts what was asked for, so that a late sound never comes in over
  /// something newer.
  var _turn = 0;

  /// After a failed download, when to try again: a reading asks at every
  /// verse, and there may be no connection.
  DateTime? _again;

  /// Has [names] on the phone; false if they could not be had.
  Future<bool> _get(Iterable<String> names) async {
    if (_again case final again? when DateTime.now().isBefore(again)) {
      return false;
    }
    try {
      await extras.getSounds(names);
      _again = null;
      return true;
    } on ExtraProblem catch (problem) {
      debugPrint('No sounds: $problem');
      _again = DateTime.now().add(const Duration(minutes: 1));
      return false;
    }
  }

  @override
  Future<void> beds(
    Levels levels,
    Scenes scenes, {
    double seconds = 2.4,
  }) async {
    final turn = ++_turn;
    final here = {
      for (final MapEntry(:key, :value) in levels.entries)
        if (extras.hasSound(key)) key: value,
    };
    await out.beds(here, scenes, seconds: seconds);
    if (here.length == levels.length) return;
    unawaited(
      _get(levels.keys).then((all) async {
        if (all && turn == _turn) {
          await out.beds(levels, scenes, seconds: seconds);
        }
      }),
    );
  }

  @override
  Future<void> once(String name, double level) async {
    if (extras.hasSound(name) || await _get([name])) {
      await out.once(name, level);
    }
  }

  @override
  Future<void> ready(Iterable<String> names) async {
    if (names.every(extras.hasSound)) return out.ready(names);
    // Not waited for: the reading goes on.
    unawaited(
      _get(names).then((all) async {
        if (all) await out.ready(names);
      }),
    );
  }
}

/// Cinema audio: keeps the sounds in step with the verse being read. The
/// player says where it has got to, and [Scenes] what belongs there.
class Cinema {
  Cinema(this.out, this.settings);

  final SoundOut out;
  final Settings settings;
  Scenes? _scenes;
  (String, int, double)? _last;
  Levels _now = const {};
  Levels _music = const {};

  /// The reading has got to [at] (see [Scenes]) in a chapter.
  Future<void> follow(String code, int chapter, double at) async {
    final mode = settings.cinema;
    if (mode == 'off') return rest();
    final from = switch (_last) {
      (final c, final n, final was) when c == code && n == chapter => was,
      _ => at - 0.001,
    };
    _last = (code, chapter, at);
    try {
      final scenes = _scenes ??= await Scenes.load();
      // Paused, or gone further, while the scenes were being read.
      if (_last != (code, chapter, at)) return;
      for (final hit in scenes.between(code, chapter, from, at, mode)) {
        out.once(hit.name, hit.level).catchError(_silent);
      }
      final (:levels, :seconds) = scenes.at(code, chapter, at, mode);
      if (!mapEquals(levels, _now)) {
        _now = levels;
        await _blend(seconds);
      }
      // What the next two verses need is read ahead of time.
      if (from.floor() != at.floor() || from == at - 0.001) {
        await out.ready({
          for (final on in const [1, 2])
            ...scenes
                .at(code, chapter, at.floorToDouble() + on, mode)
                .levels
                .keys,
          for (final hit in scenes.between(code, chapter, at, at + 1, mode))
            hit.name,
        });
      }
    } catch (error) {
      _silent(error);
    }
  }

  /// The reading paused or ended.
  Future<void> rest() async {
    _last = null;
    if (_now.isEmpty) return;
    _now = const {};
    await _blend(0.6);
  }

  /// Keeps to exactly these sounds, whatever verse is being read.
  Future<void> hold(Levels levels) async {
    if (mapEquals(levels, _now)) return;
    _now = levels;
    await _blend(2.4);
  }

  /// Music that plays on by itself, under whatever else is heard; null ends
  /// it.
  Future<void> music(String? sound, {double level = 0.8}) async {
    _music = sound == null ? const {} : {sound: level};
    await _blend(1.2);
  }

  Future<void> _blend(double seconds) async {
    try {
      final scenes = _scenes ??= await Scenes.load();
      await out.beds({..._now, ..._music}, scenes, seconds: seconds);
    } catch (error) {
      _silent(error);
    }
  }

  /// The sounds are extra; the reading goes on without them.
  void _silent(Object error) => debugPrint('No sounds: $error');
}
