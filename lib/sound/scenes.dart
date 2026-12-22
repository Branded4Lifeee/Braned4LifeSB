/// Which sounds lie under a verse in cinema audio
/// (tool/sounds/build_scenes.py, web/src/lib/sound/scenes.ts). A place in a
/// chapter is the verse's number from zero with how much of it has been said:
/// 3.5 is halfway through the fourth.
library;

import 'dart:convert';
import 'dart:math';

import 'package:flutter/services.dart';

typedef Levels = Map<String, double>;
typedef _Span = ({double from, double to, Levels beds, bool cut});
typedef _Hit = ({double at, String name, double level});

class Scenes {
  Scenes._(this.lead, this.loops, this._under, this._kinds, this._chapters);

  factory Scenes.parse(String text) {
    final data = jsonDecode(text) as Map<String, dynamic>;
    Levels levels(Object? map) => {
      for (final MapEntry(:key, :value) in (map as Map).entries)
        key as String: (value as num).toDouble(),
    };
    return Scenes._(
      (data['lead'] as num).toDouble(),
      levels(data['loops']),
      {
        for (final MapEntry(:key, :value) in (data['under'] as Map).entries)
          key as String: levels(value),
      },
      (data['kinds'] as Map).cast<String, String>(),
      {
        for (final MapEntry(:key, :value) in (data['chapters'] as Map).entries)
          key as String: (
            spans: [
              for (final span in (value['spans'] as List).cast<List>())
                (
                  from: (span[0] as num).toDouble(),
                  to: (span[1] as num).toDouble(),
                  beds: levels(span[2]),
                  cut: span.length > 3,
                ),
            ],
            hits: [
              for (final hit in (value['hits'] as List).cast<List>())
                (
                  at: (hit[0] as num).toDouble(),
                  name: hit[1] as String,
                  level: (hit[2] as num).toDouble(),
                ),
            ],
          ),
      },
    );
  }

  static Future<Scenes>? _loading;
  static Future<Scenes> load() => _loading ??= rootBundle
      .loadString('assets/scenes.json')
      .then(Scenes.parse);

  /// Where a loop's repeating part begins in its file, in seconds.
  final double lead;

  /// How long each loop is, in seconds.
  final Levels loops;
  final Map<String, Levels> _under;
  final Map<String, String> _kinds;
  final Map<String, ({List<_Span> spans, List<_Hit> hits})> _chapters;

  // How loud everything is beside the voice, and what stands in its way most.
  // The same as the website's.
  static double _bed(String mode) => mode == 'dramatic' ? 0.34 : 0.11;
  static double _once(String mode) => mode == 'dramatic' ? 0.5 : 0.13;
  static const _trim = {
    'shout': 0.7,
    'murmur': 0.8,
    'birds': 0.8,
    'night': 0.8,
  };

  /// Whether a chapter has sounds of its own, not only a quiet background.
  bool has(String code, int chapter) => _chapters.containsKey('$code $chapter');

  /// The sounds that should be heard at a place, how loud, and how many
  /// seconds to take getting there.
  ({Levels levels, double seconds}) at(
    String code,
    int chapter,
    double at,
    String mode,
  ) {
    final spans = _chapters['$code $chapter']?.spans ?? const [];
    final beds = <String, double>{};
    var here = false;
    for (final span in spans) {
      if (at < span.from || at >= span.to) continue;
      here = true;
      span.beds.forEach((name, n) => beds[name] = max(beds[name] ?? 0, n));
    }
    if (!here) beds.addAll(_under[_kinds[code] ?? 'story']!);
    return (
      levels: {
        for (final MapEntry(key: name, value: n) in beds.entries)
          // The low drone is for drama only.
          if (name != 'drone' || mode == 'dramatic')
            name: n * _bed(mode) * (_trim[name] ?? 1),
      },
      seconds: spans.any((s) => s.cut && at >= s.to && at - s.to < 0.2)
          ? 0.5
          : 2.4,
    );
  }

  /// What sounds once between two places a moment apart. Jumping about sets
  /// nothing off.
  List<({String name, double level})> between(
    String code,
    int chapter,
    double from,
    double to,
    String mode,
  ) => to <= from || to - from > 1.01
      ? const []
      : [
          for (final hit in _chapters['$code $chapter']?.hits ?? const <_Hit>[])
            if (hit.at > from && hit.at <= to)
              (name: hit.name, level: hit.level * _once(mode)),
        ];
}
