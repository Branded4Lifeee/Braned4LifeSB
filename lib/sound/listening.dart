/// The Listen room's content (tool/sounds/build_listen.py), and filling a
/// drive with chapters. web/src/lib/sound/listen.ts is the website's.
library;

import 'dart:convert';

import 'package:flutter/services.dart';

import '../data/bible_repository.dart';
import 'scenes.dart';

/// A chapter, or some of its verses counted from zero.
class Part {
  const Part(this.passage, this.code, [this.from, this.to]);

  final Passage passage;
  final String code;
  final int? from;
  final int? to;
}

/// A list read through for one of the Listen room's pages.
class Session {
  Session({
    required this.name,
    required this.parts,
    this.round = false,
    this.beds,
    this.speed,
    this.volume = 1,
    this.whisper = false,
    this.until,
    this.arrive,
  });

  final String name;
  final List<Part> parts;

  /// Round and round, until it is stopped.
  final bool round;

  /// What is heard under it instead of cinema audio; empty for nothing.
  final Levels? beds;
  double? speed;
  final double volume;

  /// Whether the whispered voice is asked for first.
  bool whisper;

  /// When to stop; the sound dies away over the last minutes.
  final DateTime? until;

  /// When to have finished: the speed is kept to it.
  final DateTime? arrive;

  static const _fade = Duration(minutes: 3);

  /// 1, going down to 0 as the sleep timer runs out.
  double fadeAt(DateTime now) => until == null
      ? 1
      : (until!.difference(now).inMilliseconds / _fade.inMilliseconds).clamp(
          0.0,
          1.0,
        );

  double loudAt(DateTime now) => volume * fadeAt(now);
}

typedef Workout = ({String id, int bpm, List<Part> parts});
typedef BattleCry = ({String title, String when, String ref, Part part});
typedef Instrument = ({
  String id,
  String name,
  String hebrew,
  String about,
  List<String> refs,
  String words,
});

/// A prayer's steps: a part of the Bible, or something asked of the person
/// praying with that many seconds of quiet after it.
typedef GuidedPrayer = ({
  String id,
  String title,
  String ref,
  List<({Part? part, String say, int wait})> steps,
});
typedef Hymn = ({
  String id,
  String title,
  String by,
  String tune,
  String tuneName,
  Map<String, List<int>> on,
  List<List<String>> words,
});
typedef Beat = ({String id, String name, String about, String ref});

class Listening {
  Listening._(
    this.sleep,
    this.workout,
    this.battle,
    this.instruments,
    this.beats,
    this.prayers,
    this.morning,
    this.theater,
    this.hymns,
    this._hymnsFor,
    this._letters,
  );

  factory Listening.parse(String text, BibleRepository repository) {
    final data = jsonDecode(text) as Map<String, dynamic>;
    final ids = {for (final book in repository.books) book.code: book.id};
    Part part(Object? raw) {
      final [code as String, chapter as int, ...verses] = raw as List;
      return Part(
        Passage(ids[code]!, chapter),
        code,
        verses.isEmpty ? null : verses[0] as int,
        verses.isEmpty ? null : verses[1] as int,
      );
    }

    List<Map<String, dynamic>> maps(String key) =>
        (data[key] as List).cast<Map<String, dynamic>>();
    return Listening._(
      [for (final raw in data['sleep'] as List) part(raw)],
      [
        for (final w in maps('workout'))
          (
            id: w['id'] as String,
            bpm: w['bpm'] as int,
            parts: [for (final raw in w['parts'] as List) part(raw)],
          ),
      ],
      [
        for (final b in maps('battle'))
          (
            title: b['title'] as String,
            when: b['when'] as String,
            ref: b['ref'] as String,
            part: part(b['part']),
          ),
      ],
      [
        for (final i in maps('instruments'))
          (
            id: i['id'] as String,
            name: i['name'] as String,
            hebrew: i['hebrew'] as String,
            about: i['about'] as String,
            refs: (i['refs'] as List).cast<String>(),
            words: i['words'] as String,
          ),
      ],
      [
        for (final b in maps('beats'))
          (
            id: b['id'] as String,
            name: b['name'] as String,
            about: b['about'] as String,
            ref: b['ref'] as String,
          ),
      ],
      [
        for (final p in maps('prayers'))
          (
            id: p['id'] as String,
            title: p['title'] as String,
            ref: p['ref'] as String,
            steps: [
              for (final s in (p['steps'] as List).cast<Map>())
                (
                  part: s['part'] == null ? null : part(s['part']),
                  say: s['say'] as String? ?? '',
                  wait: s['wait'] as int? ?? 0,
                ),
            ],
          ),
      ],
      [for (final raw in data['morning'] as List) part(raw)],
      (data['theater'] as Map).cast<String, String>(),
      [
        for (final h in maps('hymns'))
          (
            id: h['id'] as String,
            title: h['title'] as String,
            by: h['by'] as String,
            tune: h['tune'] as String,
            tuneName: h['tuneName'] as String,
            on: {
              for (final MapEntry(:key, :value) in (h['on'] as Map).entries)
                key as String: (value as List).cast<int>(),
            },
            words: [
              for (final verse in h['words'] as List)
                (verse as List).cast<String>(),
            ],
          ),
      ],
      {
        for (final MapEntry(:key, :value) in (data['hymnsFor'] as Map).entries)
          key as String: (value as List).cast<String>(),
      },
      {
        for (final MapEntry(:key, :value) in (data['letters'] as Map).entries)
          key as String: (value as List).cast<int>(),
      },
    );
  }

  /// What was read, once it has been.
  static Listening? now;

  static Future<Listening> load(BibleRepository repository) async =>
      now ??= Listening.parse(
        await rootBundle.loadString('assets/listen.json'),
        repository,
      );

  final List<Part> sleep;
  final List<Workout> workout;
  final List<BattleCry> battle;
  final List<Instrument> instruments;
  final List<Beat> beats;
  final List<GuidedPrayer> prayers;

  /// What the verse alarm wakes to, one a day.
  final List<Part> morning;

  /// The sound behind each of the fifty stories.
  final Map<String, String> theater;
  final List<Hymn> hymns;
  final Map<String, List<String>> _hymnsFor;
  final Map<String, List<int>> _letters;

  /// The hymns that belong beside a chapter, or two that suit its book.
  ({List<Hymn> hymns, bool named}) hymnsFor(String code, int chapter) {
    final named = [
      for (final h in hymns)
        if (h.on[code]?.contains(chapter) ?? false) h,
    ];
    if (named.isNotEmpty) return (hymns: named, named: true);
    final all = _hymnsFor[code] ?? _hymnsFor['PSA']!;
    final ids = {
      for (final n in const [0, 1]) all[(chapter + n) % all.length],
    };
    return (
      hymns: [for (final id in ids) hymns.firstWhere((h) => h.id == id)],
      named: false,
    );
  }

  /// Letters read in a second at the usual speed, with the pauses between
  /// verses.
  static const _pace = 15.5;

  double secondsFor(Part part) =>
      (_letters[part.code]?.elementAtOrNull(part.passage.chapter - 1) ?? 0) /
      _pace;

  /// Chapters from [from] on that fill [minutes], with a psalm at the end if
  /// there is room left for one, and the speed that ends them on time.
  ({List<Part> parts, double seconds, double speed}) fillDrive(
    int minutes,
    Passage from,
    BibleRepository repository,
  ) {
    final want = minutes * 60.0;
    final parts = <Part>[];
    var total = 0.0;
    for (
      Passage? at = Passage(from.book, from.chapter);
      at != null;
      at = repository.adjacent(at, 1)
    ) {
      final part = Part(
        Passage(at.book, at.chapter),
        repository.book(at.book).code,
      );
      final n = secondsFor(part);
      if (n == 0 || total + n > want * 1.06) break;
      parts.add(part);
      total += n;
    }
    // The psalm that comes nearest to filling what is left.
    final left = want - total;
    final psalms = repository.books.firstWhere((book) => book.code == 'PSA');
    Part? best;
    var off = left;
    for (var chapter = 1; chapter <= psalms.chapters; chapter++) {
      final part = Part(Passage(psalms.id, chapter), 'PSA');
      final n = secondsFor(part);
      if (n == 0 || (left - n).abs() >= off) continue;
      if (parts.any((p) => p.code == 'PSA' && p.passage.chapter == chapter)) {
        continue;
      }
      best = part;
      off = (left - n).abs();
    }
    if (best != null) {
      parts.add(best);
      total += secondsFor(best);
    }
    return (
      parts: parts,
      seconds: total,
      speed: (total / want).clamp(0.9, 1.12),
    );
  }

  late final _named = RegExp(
    '\\b(?:${[for (final i in instruments) '(${i.words})'].join('|')})\\b',
    caseSensitive: false,
  );

  /// Text cut where it names an instrument.
  List<(String, Instrument?)> instrumentsIn(String text) {
    final out = <(String, Instrument?)>[];
    var from = 0;
    for (final m in _named.allMatches(text)) {
      if (m.start > from) out.add((text.substring(from, m.start), null));
      final which = [
        for (var i = 1; i <= m.groupCount; i++) m.group(i),
      ].indexWhere((group) => group != null);
      out.add((m[0]!, instruments[which]));
      from = m.end;
    }
    if (from < text.length) out.add((text.substring(from), null));
    return out;
  }
}
