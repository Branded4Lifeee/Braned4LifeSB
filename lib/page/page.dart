/// The smarter page, as the website's lib/page: who speaks, who "he" is, what
/// kind of sentence it is, how a chapter feels, its weather and what stands in
/// its margin. The facts are in assets/page.db.gz and the content in
/// assets/reading.json, both made by tool/page. See notes/SMARTER_PAGE.md.
library;

import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:sqlite3/sqlite3.dart';

import '../data/bible_repository.dart';
import '../data/refs.dart';
import 'around.dart';

/// Someone who speaks. [kind] is g for God, j for Jesus, f for a woman and m
/// for anyone else.
typedef Voice = ({int id, String name, String kind});

/// Spoken words of a verse, from and to places in its English, and whose.
typedef Said = ({int verse, int from, int to, int voice});
typedef Person = ({String name, int chapter, int verse});

/// A pronoun, whether it is certain, and who it may be, likeliest first.
typedef Pronoun = ({
  int verse,
  int from,
  int to,
  bool sure,
  List<Person> names,
});

/// A promise (p), command (c), question (q) or warning (w).
typedef Kind = ({int verse, int from, int to, String kind});

/// How strongly a verse feels, 0 to 9, and whether it is glad (1), sad (-1) or
/// neither.
typedef Beat = ({int verse, int force, int tone});

/// A verse quoting an older book, and the verses it quotes.
typedef Quoting = ({int verse, Passage from, int last});

class PageFacts {
  const PageFacts({
    this.said = const [],
    this.pronouns = const [],
    this.kinds = const [],
    this.beats = const [],
    this.quoting = const [],
  });

  factory PageFacts.read(String text) {
    final data = jsonDecode(text) as Map<String, dynamic>;
    List<List<dynamic>> rows(String key) =>
        (data[key] as List? ?? const []).cast<List<dynamic>>();
    return PageFacts(
      said: [
        for (final r in rows('s'))
          (
            verse: r[0] as int,
            from: r[1] as int,
            to: r[2] as int,
            voice: r[3] as int,
          ),
      ],
      pronouns: [
        for (final r in rows('p'))
          (
            verse: r[0] as int,
            from: r[1] as int,
            to: r[2] as int,
            sure: r[3] == 1,
            names: [
              for (final n in (r[4] as List).cast<List<dynamic>>())
                (
                  name: n[0] as String,
                  chapter: n[1] as int,
                  verse: n[2] as int,
                ),
            ],
          ),
      ],
      kinds: [
        for (final r in rows('k'))
          (
            verse: r[0] as int,
            from: r[1] as int,
            to: r[2] as int,
            kind: r[3] as String,
          ),
      ],
      beats: [
        for (final r in rows('h'))
          (verse: r[0] as int, force: r[1] as int, tone: r[2] as int),
      ],
      quoting: [
        for (final r in rows('e'))
          (
            verse: r[0] as int,
            from: Passage(r[1] as int, r[2] as int, r[3] as int),
            last: r[4] as int,
          ),
      ],
    );
  }

  static const none = PageFacts();

  final List<Said> said;
  final List<Pronoun> pronouns;
  final List<Kind> kinds;
  final List<Beat> beats;
  final List<Quoting> quoting;
}

/// The oldest English Bibles: code, name and year.
const oldBibles = [
  ('wycliffe', 'Wycliffe', '1395'),
  ('tyndale', 'Tyndale', '1526'),
  ('geneva', 'Geneva Bible', '1599'),
];

/// Reads page.db and old.db; empty where they were not unpacked.
class PageRepository {
  PageRepository(this._page, this._carriedOld);

  final Database? _page;

  /// The oldest English Bibles as the app carried them, up to 1.14.0, and as
  /// fetched since (lib/offline/extras.dart).
  final Database? _carriedOld;
  Database? fetchedOld;

  Database? get _old => fetchedOld ?? _carriedOld;

  bool get hasOld => _old != null;

  late final Map<int, Voice> voices = {
    for (final row
        in _page?.select('SELECT id, name, kind FROM voice') ?? const <Row>[])
      row['id'] as int: (
        id: row['id'] as int,
        name: row['name'] as String,
        kind: row['kind'] as String,
      ),
  };

  PageFacts facts(int book, int chapter) {
    final rows = _page?.select(
      'SELECT data FROM page WHERE book = ? AND chapter = ?',
      [book, chapter],
    );
    return rows == null || rows.isEmpty
        ? PageFacts.none
        : PageFacts.read(rows.first['data'] as String);
  }

  /// Every verse a voice speaks, in reading order.
  List<Passage> saidBy(int voice) => [
    for (final row
        in _page?.select(
              'SELECT book, chapter, data FROM page WHERE data LIKE ? '
              'ORDER BY book, chapter',
              ['%,$voice]%'],
            ) ??
            const <Row>[])
      for (final verse in {
        for (final s in PageFacts.read(row['data'] as String).said)
          if (s.voice == voice) s.verse,
      })
        Passage(row['book'] as int, row['chapter'] as int, verse),
  ];

  /// A verse in one of [oldBibles], or an empty string.
  String oldVerse(String code, Passage at) {
    final rows = _old?.select(
      'SELECT text FROM verse WHERE code = ? AND book = ? AND chapter = ? '
      'AND number = ?',
      [code, at.book, at.chapter, at.verse ?? 1],
    );
    return rows == null || rows.isEmpty ? '' : rows.first['text'] as String;
  }

  void close() {
    _page?.close();
    _carriedOld?.close();
  }
}

// Colours. God is gold and Jesus red; everyone else takes the next colour in
// the order they first speak, so neighbours in a talk never share one. The
// website has the same (--voice-* in web/src/app.css).

const _dark = [
  Color(0xFFE5B04A),
  Color(0xFFF07F6E),
  Color(0xFF7FB8E6),
  Color(0xFF8FCE8A),
  Color(0xFFD59BE0),
  Color(0xFFF0A35E),
  Color(0xFF6FD0C5),
  Color(0xFFE68FB4),
  Color(0xFFB3B0F2),
  Color(0xFFC9C66A),
];
const _light = [
  Color(0xFF8A5A00),
  Color(0xFFB3261E),
  Color(0xFF1C5F99),
  Color(0xFF2C6E2F),
  Color(0xFF82339A),
  Color(0xFF9A4A08),
  Color(0xFF0C6A62),
  Color(0xFFA02A60),
  Color(0xFF4C47A8),
  Color(0xFF64600A),
];

Map<int, Color> voiceColors(
  PageFacts facts,
  Map<int, Voice> voices, {
  required bool dark,
}) {
  final colors = dark ? _dark : _light;
  final out = <int, Color>{};
  var next = 0;
  for (final s in facts.said) {
    if (out.containsKey(s.voice)) continue;
    out[s.voice] = switch (voices[s.voice]?.kind) {
      'g' => colors[0],
      'j' => colors[1],
      _ => colors[2 + next++ % 8],
    };
  }
  return out;
}

const kindColors = {
  'p': Color(0xFFD9A63A),
  'c': Color(0xFF4F9D69),
  'q': Color(0xFF4A8FD0),
  'w': Color(0xFFD0543F),
};

/// Which of the page's marks are on.
typedef PageMarks = ({bool voices, bool kinds, bool who});

/// A piece of a verse that is all one voice, one kind and one pronoun.
/// [opens] marks the first words of a voice after someone else, or after the
/// story.
typedef Part = ({
  String text,
  int? voice,
  bool opens,
  String? kind,
  Pronoun? who,
});

/// One stretch of a verse, from [at] in its English, cut where a voice, a
/// pronoun or a kind begins or ends.
List<Part> partsOf(
  PageFacts facts,
  int verse,
  String text,
  int at,
  PageMarks on,
) {
  final end = at + text.length;
  bool here(int v, int a, int b) => v == verse && a < end && b > at;
  final said = [
    if (on.voices)
      for (final s in facts.said)
        if (here(s.verse, s.from, s.to)) s,
  ];
  final kinds = [
    if (on.kinds)
      for (final k in facts.kinds)
        if (here(k.verse, k.from, k.to)) k,
  ];
  final who = [
    if (on.who)
      for (final p in facts.pronouns)
        if (here(p.verse, p.from, p.to)) p,
  ];
  if (said.isEmpty && kinds.isEmpty && who.isEmpty) {
    return [(text: text, voice: null, opens: false, kind: null, who: null)];
  }
  final cuts = {
    at,
    end,
    for (final s in said) ...[s.from, s.to],
    for (final k in kinds) ...[k.from, k.to],
    for (final p in who) ...[p.from, p.to],
  }.where((x) => x >= at && x <= end).toList()..sort();
  return [
    for (var i = 0; i + 1 < cuts.length; i++)
      () {
        final (from, to) = (cuts[i], cuts[i + 1]);
        bool holds(int a, int b) => a <= from && b >= to;
        final s = said.where((x) => holds(x.from, x.to)).firstOrNull;
        return (
          text: text.substring(from - at, to - at),
          voice: s?.voice,
          opens: s != null && s.from == from && _opens(facts, s),
          kind: kinds.where((x) => holds(x.from, x.to)).firstOrNull?.kind,
          who: who.where((x) => holds(x.from, x.to)).firstOrNull,
        );
      }(),
  ];
}

bool _opens(PageFacts facts, Said piece) {
  final i = facts.said.indexOf(piece);
  if (i <= 0) return true;
  final before = facts.said[i - 1];
  return before.voice != piece.voice || piece.verse - before.verse > 1;
}

// A chapter as a talk.

/// Words of one voice, or null for the story between them.
class Bubble {
  Bubble(this.voice, this.text, this.verse) : last = verse;

  final int? voice;
  String text;
  final int verse;
  int last;
}

/// The whole chapter, untouched, as a message thread.
List<Bubble> bubblesOf(List<Verse> verses, PageFacts facts) {
  final out = <Bubble>[];
  void add(int? voice, String text, int verse) {
    final words = text.replaceAll(RegExp(r'\s+'), ' ').trim();
    if (words.isEmpty) return;
    final last = out.lastOrNull;
    if (last != null &&
        last.voice == voice &&
        (voice != null || last.text.length + words.length < 260) &&
        verse - last.last <= 1 &&
        last.text.length < 520) {
      last
        ..text = '${last.text} $words'
        ..last = verse;
    } else {
      out.add(Bubble(voice, words, verse));
    }
  }

  for (final v in verses) {
    if (v.label == '0') continue;
    final n = v.number;
    var at = 0;
    final here = facts.said.where((s) => s.verse == n).toList()
      ..sort((a, b) => a.from - b.from);
    for (final s in here) {
      if (s.from < at || s.to > v.english.length) continue;
      add(null, v.english.substring(at, s.from), n);
      add(s.voice, v.english.substring(s.from, s.to), n);
      at = s.to;
    }
    add(null, v.english.substring(at), n);
  }
  return out;
}

/// Whose words sit on the right: Jesus, then God, then whoever says the most.
int? rightOf(List<Bubble> bubbles, Map<int, Voice> voices) {
  final size = <int, int>{};
  for (final b in bubbles) {
    if (b.voice case final v?) size[v] = (size[v] ?? 0) + b.text.length;
  }
  final all = size.keys.toList()..sort((a, b) => size[b]! - size[a]!);
  int? of(String kind) => all.where((v) => voices[v]?.kind == kind).firstOrNull;
  return of('j') ?? of('g') ?? all.firstOrNull;
}

// The content, from assets/reading.json.

typedef Untranslatable = ({
  String strong,
  String word,
  String letters,
  String say,
  String about,
  List<String> english,
  List<String> refs,
});
typedef Pun = ({String ref, String one, String two, String about});
typedef FamilyWord = ({
  String strong,
  String word,
  String letters,
  String means,
  String ref,
});
typedef Family = ({String written, String means, List<FamilyWord> words});

/// A moment of the harmony: chapter, first and last verse in each Gospel.
typedef Moment = ({String title, List<(int, int, int)?> four});
typedef Claim = ({
  String title,
  Passage at,
  String words,
  List<String> refs,
  String about,
});
typedef Story = ({
  String ref,
  String title,
  Passage at,
  String words,
  String about,
});
typedef Letter = ({
  String code,
  String from,
  String when,
  String to,
  String wrong,
  String hear,
  String start,
});
typedef Witness = ({String name, int voice, int verses});
typedef Shelf = ({
  String letter,
  String name,
  String about,
  List<(String, List<String>)> groups,
});

class Reading {
  Reading.read(String text) : _data = jsonDecode(text) as Map<String, dynamic>;

  final Map<String, dynamic> _data;

  /// Null until [load] has finished.
  static Reading? now;
  static Future<Reading>? _loading;

  static Future<Reading> load() => _loading ??= rootBundle
      .loadString('assets/reading.json')
      .then((text) => now = Reading.read(text));

  @visibleForTesting
  static void debugUse(Reading? reading) {
    now = reading;
    _loading = reading == null ? null : SynchronousFuture(reading);
  }

  static List<String> _strings(Object? list) => (list! as List).cast<String>();
  static int _int(Object? n) => n is int ? n : int.parse('$n'.split('-').first);
  List<Map<String, dynamic>> _maps(String key) =>
      (_data[key] as List).cast<Map<String, dynamic>>();
  List<List<dynamic>> _lists(String key) =>
      (_data[key] as List).cast<List<dynamic>>();
  static String _s(Map<String, dynamic> m, String key) => m[key] as String;
  static Passage _at(Map<String, dynamic> m) =>
      Passage(m['book'] as int, m['chapter'] as int, _int(m['verse']));

  late final untranslatable = <Untranslatable>[
    for (final m in _maps('untranslatable'))
      (
        strong: _s(m, 'strong'),
        word: _s(m, 'word'),
        letters: _s(m, 'letters'),
        say: _s(m, 'say'),
        about: _s(m, 'about'),
        english: _strings(m['english']),
        refs: _strings(m['refs']),
      ),
  ];
  late final puns = <Pun>[
    for (final m in _maps('puns'))
      (
        ref: _s(m, 'ref'),
        one: _s(m, 'one'),
        two: _s(m, 'two'),
        about: _s(m, 'about'),
      ),
  ];
  late final families = <Family>[
    for (final m in _maps('families'))
      (
        written: _s(m, 'written'),
        means: _s(m, 'means'),
        words: [
          for (final w in (m['words'] as List).map(_strings))
            (strong: w[0], word: w[1], letters: w[2], means: w[3], ref: w[4]),
        ],
      ),
  ];
  late final gospels = <Moment>[
    for (final m in _lists('gospels'))
      (
        title: m[0] as String,
        four: [
          for (final r in m[1] as List)
            r == null
                ? null
                : ((r as List)[0] as int, r[1] as int, r[2] as int),
        ],
      ),
  ];
  late final claims = <Claim>[
    for (final m in _maps('claims'))
      (
        title: _s(m, 'title'),
        at: _at(m),
        words: _s(m, 'words'),
        refs: _strings(m['refs']),
        about: _s(m, 'about'),
      ),
  ];
  late final josephus = <Story>[
    for (final m in _maps('josephus'))
      (
        ref: _s(m, 'ref'),
        title: _s(m, 'title'),
        at: _at(m),
        words: _s(m, 'words'),
        about: _s(m, 'about'),
      ),
  ];
  late final letters = <Letter>[
    for (final m in _maps('letters'))
      (
        code: _s(m, 'code'),
        from: _s(m, 'from'),
        when: _s(m, 'when'),
        to: _s(m, 'to'),
        wrong: _s(m, 'wrong'),
        hear: _s(m, 'hear'),
        start: _s(m, 'start'),
      ),
  ];

  /// A verse, and what people often ask there.
  late final questions = [
    for (final q in _lists('questions')) (q[0] as String, q[1] as String),
  ];

  /// Title, chapter and a line under it.
  late final chats = [
    for (final c in _lists('chats'))
      (c[0] as String, c[1] as String, c[2] as String),
  ];
  late final threads = [
    for (final m in _maps('threads')) (_s(m, 'title'), _strings(m['refs'])),
  ];
  late final travel = _strings(_data['travel']);
  late final witnesses = <Witness>[
    for (final w in _lists('witnesses'))
      (name: w[0] as String, voice: w[1] as int, verses: w[2] as int),
  ];
  late final canons = <Shelf>[
    for (final m in _maps('canons'))
      (
        letter: _s(m, 'letter'),
        name: _s(m, 'name'),
        about: _s(m, 'about'),
        groups: [
          for (final g in m['groups'] as List)
            ((g as List)[0] as String, _strings(g[1])),
        ],
      ),
  ];

  /// What is asked of Siege: detective, witness, thread or margin.
  String siege(String key) => (_data['siege'] as Map)[key] as String;

  /// The weather of a chapter: from which verse, and what kind.
  List<(int, String)> sky(String code, int chapter) => [
    for (final s
        in ((_data['sky'] as Map)['$code $chapter'] as List? ?? const []))
      ((s as List)[0] as int, s[1] as String),
  ];

  /// The moment of the harmony a place belongs to, or null.
  int? momentAt(String code, int chapter, [int verse = 1]) {
    final g = gospelCodes.indexOf(code);
    if (g < 0) return null;
    int? first;
    for (final (i, m) in gospels.indexed) {
      final r = m.four[g];
      if (r == null || r.$1 != chapter) continue;
      if (verse >= r.$2 && verse <= r.$3) return i;
      first ??= i;
    }
    return first;
  }
}

const gospelCodes = ['MAT', 'MRK', 'LUK', 'JHN'];

/// The weather at a verse; empty for none.
String skyAt(List<(int, String)> sky, int verse) {
  var now = '';
  for (final (from, kind) in sky) {
    if (from <= verse) now = kind;
  }
  return now;
}

// Notes beside a verse.

sealed class Aside {
  const Aside(this.verse);

  final int verse;
}

class AroundAside extends Aside {
  const AroundAside(super.verse, this.around);

  final Around around;
}

class PunAside extends Aside {
  const PunAside(super.verse, this.pun);

  final Pun pun;
}

class JosephusAside extends Aside {
  const JosephusAside(super.verse, this.story);

  final Story story;
}

class QuestionAside extends Aside {
  const QuestionAside(super.verse, this.question);

  final String question;
}

class EchoAside extends Aside {
  const EchoAside(super.verse, this.from, {required this.read});

  final Passage from;

  /// Whether the chapter quoted has been read already.
  final bool read;
}

class GhostAside extends Aside {
  const GhostAside(super.verse, this.note, this.years);

  final String note;
  final int years;
}

class WhoAside extends Aside {
  const WhoAside(super.verse, this.word, this.who);

  final String word;
  final Pronoun who;
}

/// What stands beside the verses of a chapter, by verse.
Map<int, List<Aside>> asidesOf(
  Reading reading,
  Book book,
  int chapter,
  PageFacts facts, {
  required bool Function(int book, int chapter) read,
  required bool margins,
  required bool lights,
}) {
  final out = <int, List<Aside>>{};
  void add(Aside a) => out.putIfAbsent(a.verse, () => []).add(a);
  final start = '${book.code} $chapter:';
  int? at(String ref) =>
      ref.startsWith(start) ? int.tryParse(ref.substring(start.length)) : null;
  if (lights) {
    for (final (ref, question) in reading.questions) {
      if (at(ref) case final verse?) add(QuestionAside(verse, question));
    }
  }
  if (margins) {
    if (AroundIt.now.value case final all?) {
      for (var verse = 1; verse <= 180; verse++) {
        if (all.of('$start$verse') case final around?) {
          add(AroundAside(verse, around));
        }
      }
    }
    for (final q in facts.quoting) {
      add(EchoAside(q.verse, q.from, read: read(q.from.book, q.from.chapter)));
    }
    for (final pun in reading.puns) {
      if (at(pun.ref) case final verse?) add(PunAside(verse, pun));
    }
    for (final story in reading.josephus) {
      if (at(story.ref) case final verse?) add(JosephusAside(verse, story));
    }
  }
  return out;
}

/// Old enough to drift back: ten months or more, so last year's Advent
/// returns this Advent.
const ghostAge = Duration(days: 300);

int yearsSince(DateTime then, DateTime now) {
  final years = (now.difference(then).inHours / 24 / 365.25).round();
  return years < 1 ? 1 : years;
}

const _plainGreek = {
  'ΆἈἉἊἋἌἍἎἏᾈᾉᾊᾋᾌᾍᾎᾏᾸᾹᾺΆᾼἀἁἂἃἄἅἆἇὰάᾀᾁᾂᾃᾄᾅᾆᾇᾰᾱᾲᾳᾴᾶᾷά': 'Α',
  'ΈἘἙἚἛἜἝῈΈἐἑἒἓἔἕὲέέ': 'Ε',
  'ΉἨἩἪἫἬἭἮἯᾘᾙᾚᾛᾜᾝᾞᾟῊΉῌἠἡἢἣἤἥἦἧὴήᾐᾑᾒᾓᾔᾕᾖᾗῂῃῄῆῇή': 'Η',
  'ΊΪἸἹἺἻἼἽἾἿῘῙῚΊἰἱἲἳἴἵἶἷὶίῐῑῒΐῖῗίϊΐ': 'Ι',
  'ΌὈὉὊὋὌὍῸΌὀὁὂὃὄὅὸόό': 'Ο',
  'ΎΫὙὛὝὟῨῩῪΎὐὑὒὓὔὕὖὗὺύῠῡῢΰῦῧύϋΰ': 'Υ',
  'ΏὨὩὪὫὬὭὮὯᾨᾩᾪᾫᾬᾭᾮᾯῺΏῼὠὡὢὣὤὥὦὧὼώᾠᾡᾢᾣᾤᾥᾦᾧῲῳῴῶῷώ': 'Ω',
  'ῤῥῬ': 'Ρ',
};
final _bare = {
  for (final MapEntry(:key, :value) in _plainGreek.entries)
    for (final letter in key.split('')) letter: value,
};

/// Greek as it first looked: capitals with no spaces, accents or stops. The
/// round sigma of the old books is drawn with a C, which every phone has.
String greekAsWritten(String text) => text
    .replaceAll(
      RegExp('[\u0300-\u036f\\s.,;:·;’ʼ᾽᾿‘\'“”"()\\[\\]\\-—–⸀⸁⸂⸃⸄⸅]'),
      '',
    )
    .split('')
    .map((c) => _bare[c] ?? c.toUpperCase())
    .join()
    .replaceAll('Σ', 'C');

/// Hebrew as it first looked: no vowels or accents.
String hebrewAsWritten(String text) => text
    .replaceAll(
      RegExp('[\u0591-\u05bd\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7]'),
      '',
    )
    .replaceAll(RegExp('[\u05be\u05c0\u05c3]'), ' ');

/// The places of [refs] this Bible has.
List<Passage> placesOf(BibleRepository repository, List<String> refs) => [
  for (final ref in refs) ?resolveRef(repository, ref),
];
