/// The quick wins, as the website's lib/moments: small pages for one moment
/// or one question. What they show is in assets/moments.json, written by
/// tool/build_moments.py; verses are named there and read from the app's own
/// Bible. This file holds the content and the reckoning, without any pages.
library;

import 'dart:convert';
import 'dart:math' as math;

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

import '../data/bible_repository.dart';
import '../data/refs.dart';
import '../sound/listening.dart' show Instrument;

typedef Breath = ({String ref, String into, String out});
typedef Sos = ({String id, String line, List<String> refs, String prayer});
typedef TalkStep = ({String title, String ref, String ask, int seconds});
typedef Price = ({
  String title,
  String ref,
  String price,
  double? days,
  String about,
});
typedef DayWord = ({
  String strong,
  String lemma,
  String say,
  String gloss,
  String why,
});
typedef NameMeaning = ({String name, String means, String story, String ref});
typedef Walk = ({
  String title,
  String from,
  String to,
  String ref,
  String about,
});
typedef City = ({String name, double lat, double lon});
typedef Acrostic = ({String ref, String about, List<(int, String)> letters});
typedef Sticker = ({String ref, String words});

/// A date in history. [kind] is b for a Bible date worked out by scholars, c
/// for church history and t for the traditional date.
typedef HistoryDay = ({
  int month,
  int day,
  String year,
  String what,
  String kind,
  String? ref,
});

/// An ancient measure: a length (m), a weight (g), an amount (l) or a day's
/// pay (day). [one] is in metres, grams or litres; [money] in days of work.
class Measure {
  const Measure(
    this.id,
    this.match,
    this.kind,
    this.one,
    this.about, [
    this.money,
  ]);

  final String id;
  final String match;
  final String kind;
  final double one;
  final String about;
  final double? money;
}

class Moments {
  Moments._(this._data);

  factory Moments.read(String text) =>
      Moments._(jsonDecode(text) as Map<String, dynamic>);

  final Map<String, dynamic> _data;

  /// Null until [load] has finished, which the app starts as it opens.
  static Moments? now;
  static Future<Moments>? _loading;

  static Future<Moments> load() => _loading ??= rootBundle
      .loadString('assets/moments.json')
      .then((text) => now = Moments.read(text));

  @visibleForTesting
  static void debugUse(Moments? moments) {
    now = moments;
    _loading = moments == null ? null : SynchronousFuture(moments);
  }

  static double _d(Object? n) => (n! as num).toDouble();
  static List<String> _strings(Object? list) => (list! as List).cast<String>();
  List<Map<String, dynamic>> _maps(String key) =>
      (_data[key] as List).cast<Map<String, dynamic>>();

  late final nightPsalms = _strings((_data['night'] as Map)['psalms']);
  late final nightPrayers = _strings((_data['night'] as Map)['prayers']);
  late final rest = _strings(_data['rest']);
  late final letterNames = _strings(_data['letterNames']);
  late final List<int> coloring = (_data['coloring'] as List).cast<int>();
  late final lost = (_data['lost'] as Map).cast<String, String>();
  late final Map<String, dynamic> _siege =
      _data['siege'] as Map<String, dynamic>;
  String siegeAsk(String tool) => _siege[tool] as String;
  late final siegeTopics = _strings(_siege['topics']);

  late final List<Breath> breathe = [
    for (final b in _maps('breathe'))
      (ref: b['ref'], into: b['in'], out: b['out']),
  ];
  late final List<Sos> sos = [
    for (final s in _maps('sos'))
      (
        id: s['id'],
        line: s['line'],
        refs: _strings(s['refs']),
        prayer: s['prayer'],
      ),
  ];
  late final List<TalkStep> talk = [
    for (final s in _maps('talk'))
      (title: s['title'], ref: s['ref'], ask: s['ask'], seconds: s['seconds']),
  ];
  late final List<Measure> measures = [
    for (final m in _maps('measures'))
      Measure(
        m['id'] as String,
        m['match'] as String,
        m['kind'] as String,
        _d(m['one']),
        m['about'] as String,
        m['money'] == null ? null : _d(m['money']),
      ),
  ];
  late final Map<String, List<(double, String)>> like = {
    for (final e in (_data['like'] as Map).entries)
      e.key as String: [
        for (final each in e.value as List) (_d(each[0]), each[1] as String),
      ],
  };
  late final Map<String, String> hours = {
    for (final each in _data['hours'] as List)
      each[0] as String: each[1] as String,
  };
  late final List<Price> cost = [
    for (final c in _maps('cost'))
      (
        title: c['title'],
        ref: c['ref'],
        price: c['price'],
        days: c['days'] == null ? null : _d(c['days']),
        about: c['about'],
      ),
  ];
  late final List<DayWord> words = [
    for (final w in _data['words'] as List)
      (strong: w[0], lemma: w[1], say: w[2], gloss: w[3], why: w[4]),
  ];
  late final List<NameMeaning> names = [
    for (final n in _maps('names'))
      (name: n['name'], means: n['means'], story: n['story'], ref: n['ref']),
  ]..sort((a, b) => a.name.compareTo(b.name));
  late final Map<String, (double, double)> places = {
    for (final e in (_data['places'] as Map).entries)
      e.key as String: (_d(e.value[0]), _d(e.value[1])),
  };
  late final List<Walk> walks = [
    for (final w in _maps('walks'))
      (
        title: w['title'],
        from: w['from'],
        to: w['to'],
        ref: w['ref'],
        about: w['about'],
      ),
  ];
  late final List<City> cities = [
    for (final c in _data['cities'] as List)
      (name: c[0], lat: _d(c[1]), lon: _d(c[2])),
  ];
  late final List<HistoryDay> history = [
    for (final h in _maps('history'))
      (
        month: h['month'],
        day: h['day'],
        year: '${h['year']}',
        what: h['what'],
        kind: h['kind'],
        ref: h['ref'],
      ),
  ];
  late final List<Acrostic> acrostics = [
    for (final a in _maps('acrostics'))
      (
        ref: a['ref'],
        about: a['about'],
        letters: [
          for (final each in a['letters'] as List)
            (each[0] as int, each[1] as String),
        ],
      ),
  ];
  late final List<Sticker> stickers = [
    for (final s in _maps('stickers')) (ref: s['ref'], words: s['words']),
  ];

  /// How long a book takes to read, in minutes; null where it isn't known.
  int? minutesFor(int book) =>
      ((_data['minutes'] as Map)['$book'] as num?)?.toInt();

  // Tap any number.

  late final _units = measures.map((m) => m.match).join('|');
  late final _find = RegExp(
    '(?<![\\w,-])(?:(?:(an?|one|two|three)[ -]'
    '(half|third|quarter|fourth|fifth|sixth|tenth)s? of an? |'
    '(half an?|a quarter|a half|half) |'
    '($_num(?:(?:[ -]| and )$_num)*(?: and a half)?) |(an?) )($_units)|'
    '(${hours.keys.join('|')})( of the night)?|'
    "(Sabbath day[’']s journey))\\b",
    caseSensitive: false,
  );
  final _cut = <String, List<Tapped>>{};

  /// Text cut into plain pieces and measures that can be tapped.
  List<Tapped> measuresIn(String text) {
    if (_cut[text] case final known?) return known;
    if (_cut.length > 600) _cut.clear();
    return _cut[text] = _measuresIn(text);
  }

  List<Tapped> _measuresIn(String text) {
    final out = <Tapped>[];
    var from = 0;
    for (final m in _find.allMatches(text)) {
      final all = m[0]!;
      Tapped? piece;
      if (m[7] case final hour?) {
        final said = hours[hour.toLowerCase()]!;
        piece = Tapped(
          all,
          hour: m[8] == null
              ? said
              : said.replaceFirst('in the morning', 'at night'),
        );
      } else if (m[9] != null) {
        piece = Tapped(all, measure: _journey, amount: 1);
      } else {
        final unit = m[6]!;
        final measure = measures.firstWhere(
          (x) =>
              RegExp('^(?:${x.match})\$', caseSensitive: false).hasMatch(unit),
        );
        if (m[5] != null && _needsNumber.contains(measure.id)) continue;
        final amount = m[1] != null
            ? (_small[m[1]!.toLowerCase()] ?? 1) * _part[m[2]!.toLowerCase()]!
            : m[3] != null
            ? (m[3]!.toLowerCase().contains('quarter') ? 0.25 : 0.5)
            : m[4] != null
            ? numberOf(m[4]!)
            : 1.0;
        if (amount != null && amount > 0) {
          piece = Tapped(all, measure: measure, amount: amount.toDouble());
        }
      }
      if (piece == null) continue;
      if (m.start > from) out.add(Tapped(text.substring(from, m.start)));
      out.add(piece);
      from = m.end;
    }
    if (from < text.length) out.add(Tapped(text.substring(from)));
    return out;
  }

  /// What a measure comes to today, in [book].
  Reckoned reckon(Measure m, double amount, int book) {
    // Talents and minas are money in the New Testament.
    final money = m.money != null && book >= 55 && book <= 81;
    if (m.kind == 'day' || money) {
      return Reckoned(days: amount * (m.kind == 'day' ? 1 : m.money!));
    }
    final base = amount * m.one;
    Amount pick(List<(double, String, double)> steps) {
      final (_, unit, per) = steps.firstWhere((s) => base >= s.$1);
      return Amount(unit, base / per);
    }

    final us = pick(switch (m.kind) {
      'm' => [
        (1609, 'mile', 1609.34),
        (0.6, 'foot', 0.3048),
        (0, 'inch', 0.0254),
      ],
      'g' => [
        (907185, 'ton', 907185),
        (453, 'pound', 453.59),
        (0, 'ounce', 28.35),
      ],
      _ => [(3.7, 'gallon', 3.785), (0, 'cup', 0.2366)],
    });
    final metric = pick(switch (m.kind) {
      'm' => [(1000, 'km', 1000), (1, 'm', 1), (0, 'cm', 0.01)],
      'g' => [(1000, 'kg', 1000), (0, 'g', 1)],
      _ => [(1, 'l', 1), (0, 'ml', 0.001)],
    });
    (String, double)? near;
    for (final (size, what) in like[m.kind]!) {
      if (base >= size * 0.8) near = (what, base / size);
    }
    return Reckoned(us: us, metric: metric, like: near);
  }

  /// The city in the list nearest a place, if one is close.
  City? nearestCity((double, double) at, double within) {
    City? best;
    var least = within;
    for (final city in cities) {
      final (km, _) = between(at, (city.lat, city.lon));
      if (km <= least) {
        least = km;
        best = city;
      }
    }
    return best;
  }

  /// Today's date in history, or the next one coming, and in how many days.
  (HistoryDay, int) historyFor(DateTime now) {
    final today = DateTime.utc(now.year, now.month, now.day);
    var best = (history.first, 1000);
    for (final entry in history) {
      var when = DateTime.utc(now.year, entry.month, entry.day);
      if (when.isBefore(today)) {
        when = DateTime.utc(now.year + 1, entry.month, entry.day);
      }
      final days = when.difference(today).inDays;
      if (days < best.$2) best = (entry, days);
    }
    return best;
  }
}

/// A piece of a verse, with what it measures if it can be tapped.
class Tapped {
  const Tapped(
    this.text, {
    this.measure,
    this.amount = 1,
    this.hour,
    this.instrument,
  });

  final String text;
  final Measure? measure;
  final double amount;
  final String? hour;
  final Instrument? instrument;

  bool get plain => measure == null && hour == null && instrument == null;
}

/// A size in one unit: mile, foot, inch, ton, pound, ounce, gallon, cup, or
/// a metric sign.
class Amount {
  const Amount(this.unit, this.value);

  final String unit;
  final double value;
}

class Reckoned {
  const Reckoned({this.us, this.metric, this.days, this.like});

  final Amount? us;
  final Amount? metric;

  /// Days of work, for money.
  final double? days;

  /// An everyday thing of about this size, and how many of them.
  final (String, double)? like;
}

const _journey = Measure(
  'journey',
  '',
  'm',
  914,
  'As far as the rabbis let anyone walk on the Sabbath: 2,000 cubits.',
);

/// "A log" is firewood and "a bath" is a wash, so these need a number.
const _needsNumber = {'log', 'bath', 'span', 'cor'};

const _small = <String, int>{
  'one': 1, 'two': 2, 'three': 3, 'four': 4, 'five': 5, 'six': 6, //
  'seven': 7, 'eight': 8, 'nine': 9, 'ten': 10, 'eleven': 11, 'twelve': 12,
  'thirteen': 13, 'fourteen': 14, 'fifteen': 15, 'sixteen': 16,
  'seventeen': 17, 'eighteen': 18, 'nineteen': 19, 'twenty': 20,
  'thirty': 30, 'forty': 40, 'fifty': 50, 'sixty': 60, 'seventy': 70,
  'eighty': 80, 'ninety': 90,
};
const _part = <String, double>{
  'half': 1 / 2, 'third': 1 / 3, 'quarter': 1 / 4, 'fourth': 1 / 4, //
  'fifth': 1 / 5, 'sixth': 1 / 6, 'tenth': 1 / 10,
};
final _num = '(?:[\\d,]*\\d|${_small.keys.join('|')}|hundred|thousand)';

/// The number in words or figures: "three hundred" is 300, "two and a half"
/// 2.5; null if it isn't one.
double? numberOf(String words) {
  final figures = words.replaceAll(',', '');
  if (RegExp(r'^\d+$').hasMatch(figures)) return double.parse(figures);
  var total = 0.0;
  var part = 0.0;
  var any = false;
  for (final w in words.toLowerCase().split(RegExp(r'[\s-]+'))) {
    if (w == 'and' || w == 'a' || w == 'an') continue;
    any = true;
    if (_small[w] case final n?) {
      part += n;
    } else if (RegExp(r'^[\d,]+$').hasMatch(w)) {
      part += double.parse(w.replaceAll(',', ''));
    } else if (w == 'hundred') {
      part = (part == 0 ? 1 : part) * 100;
    } else if (w == 'thousand') {
      total += (part == 0 ? 1 : part) * 1000;
      part = 0;
    } else if (w == 'half') {
      part += 0.5;
    } else {
      return null;
    }
  }
  return any ? total + part : 1;
}

// Verses.

/// The words of a verse named "PSA 23:1", on one line.
String wordsAt(BibleRepository repository, String ref) {
  final p = resolveRef(repository, ref);
  return p?.verse == null ? '' : oneLine(repository.verseText(p!));
}

String oneLine(String text) => text.replaceAll(RegExp(r'\s+'), ' ').trim();

/// The numbered verses of a chapter that have words.
List<Verse> versesOf(BibleRepository repository, Passage chapter) => [
  for (final v in repository.chapter(chapter))
    if (v.number > 0 && v.english.trim().isNotEmpty) v,
];

/// Late enough that the 3 a.m. page is the first thing to offer.
bool smallHours(DateTime now) => now.hour >= 22 || now.hour < 5;

/// Minutes offered by "How long do you have?".
const readingTimes = [5, 15, 30, 60];

/// Days of work as days, months of 26 working days, or years.
(String, double) payFor(double days) => days >= 300
    ? ('year', days / 313)
    : days >= 52
    ? ('month', days / 26)
    : ('day', days);

/// Rounded the way people say it: 45, 4.5, 0.4.
num tidy(double n) {
  if (n >= 100) {
    final step = math.pow(10, (math.log(n) / math.ln10).floor() - 1);
    return (n / step).round() * step;
  }
  if (n >= 10) return n.round();
  final tenth = (n * 10).round() / 10;
  final near = tenth == 0 ? (n * 100).round() / 100 : tenth;
  return near == near.roundToDouble() ? near.round() : near;
}

// The Bible over my city.

const _rad = math.pi / 180;

/// The distance in kilometres and the bearing in degrees between two places.
(double, double) between((double, double) a, (double, double) b) {
  final (p1, p2, dl) = (a.$1 * _rad, b.$1 * _rad, (b.$2 - a.$2) * _rad);
  final h =
      math.pow(math.sin((p2 - p1) / 2), 2) +
      math.cos(p1) * math.cos(p2) * math.pow(math.sin(dl / 2), 2);
  final bearing =
      math.atan2(
        math.sin(dl) * math.cos(p2),
        math.cos(p1) * math.sin(p2) -
            math.sin(p1) * math.cos(p2) * math.cos(dl),
      ) /
      _rad;
  return (12742 * math.asin(math.sqrt(h)), (bearing + 360) % 360);
}

/// Where a walk of that length and direction ends when it starts from [here].
(double, double) land((double, double) here, double km, double bearing) {
  final (p, d, b) = (here.$1 * _rad, km / 6371, bearing * _rad);
  final p2 = math.asin(
    math.sin(p) * math.cos(d) + math.cos(p) * math.sin(d) * math.cos(b),
  );
  final l2 =
      here.$2 * _rad +
      math.atan2(
        math.sin(b) * math.sin(d) * math.cos(p),
        math.cos(d) - math.sin(p) * math.sin(p2),
      );
  return (p2 / _rad, (l2 / _rad + 540) % 360 - 180);
}

/// Which of the eight winds, from north round by east.
int wind(double bearing) => (bearing / 45).round() % 8;

// The pace reader.

/// How long a word stays lit at [wpm]: longer at a comma, longer still at the
/// end of a sentence.
Duration paceOf(String word, int wpm) {
  final beat = 60000 / wpm;
  final long = math.max(0, word.length - 7) * beat * 0.06;
  final end = RegExp('[.!?][”’"\')\\]]*\$').hasMatch(word)
      ? beat * 1.6
      : RegExp('[,;:—][”’"\')\\]]*\$').hasMatch(word)
      ? beat * 0.9
      : 0;
  return Duration(milliseconds: (beat + long + end).round());
}

// The last page.

/// Whether every chapter of [book] is in [read].
bool bookDone(Map<(int, int), int> read, Book book) => [
  for (var c = 1; c <= book.chapters; c++) read.containsKey((book.id, c)),
].every((each) => each);

/// Days from the first chapter read to the last, both counted. [read] holds
/// day numbers.
int bookDays(Map<(int, int), int> read, Book book) {
  final days = [for (var c = 1; c <= book.chapters; c++) ?read[(book.id, c)]];
  return days.isEmpty ? 0 : days.reduce(math.max) - days.reduce(math.min) + 1;
}

// The thank you jar.

typedef Thanks = ({int at, String text});

List<Thanks> readThanks(String text) {
  try {
    return [
      for (final each in jsonDecode(text.isEmpty ? '[]' : text) as List)
        (at: each['at'] as int, text: each['text'] as String),
    ];
  } on Object {
    return const [];
  }
}

String writeThanks(List<Thanks> all) => jsonEncode([
  for (final each in all) {'at': each.at, 'text': each.text},
]);

/// One from the jar, not the one just shown when there is another.
Thanks? shake(List<Thanks> all, int? last, math.Random random) {
  final others = all.length > 1
      ? [
          for (final each in all)
            if (each.at != last) each,
        ]
      : all;
  return others.isEmpty ? null : others[random.nextInt(others.length)];
}
