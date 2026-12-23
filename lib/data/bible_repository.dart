import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:path_provider/path_provider.dart';
import 'package:sqlite3/sqlite3.dart';

import '../offline/extras.dart';
import '../page/page.dart' show PageRepository;
import 'layout.dart';
import 'merge_writings.dart';
import 'omitted_verses.dart';
import 'peshitta.dart';
import 'region.dart';
import 'study_repository.dart';
import 'topics.dart';
import 'prayerbook.dart';
import 'tyndale.dart';

class Book {
  const Book({
    required this.id,
    this.code = '',
    required this.name,
    required this.section,
    required this.chapters,
    this.intro = '',
    this.canons = '',
    this.date = '',
    this.from,
    this.to,
  });

  final int id;

  /// A short fixed name such as "GEN" or "1EN".
  final String code;
  final String name;
  final String section;
  final int chapters;
  final String intro;

  /// When it was probably written. An estimate, not an established fact.
  final String date;

  /// First and last likely year of writing, BC negative; null if unknown.
  final int? from;
  final int? to;

  /// Letters of the [Canon]s that include this book.
  final String canons;

  bool inCanon(Canon canon) => canons.contains(canon.letter);
}

enum Canon {
  jewish('J', 'Jewish'),
  protestant('P', 'Protestant'),
  catholic('C', 'Catholic'),
  orthodox('O', 'Orthodox'),
  ethiopian('E', 'Ethiopian');

  const Canon(this.letter, this.title);

  final String letter;
  final String title;
}

/// Where a place is thought to have been.
class Place {
  const Place(this.latitude, this.longitude);

  final double latitude;
  final double longitude;
}

/// A person, place or other proper name.
class Name {
  const Name(this.id, this.name, this.kind, this.summary, [this.place]);

  final Place? place;

  final int id;
  final String name;
  final String kind;
  final String summary;
}

/// A place named in a chapter and where it is thought to have been.
class ChapterPlace {
  ChapterPlace(this.name, {required this.matched});

  final Name name;

  /// True when only the spelling ties this verse's word to the Bible's place.
  final bool matched;

  /// Numbers of the verses that name it.
  final Set<int> verses = {};
}

class SearchResult {
  const SearchResult(this.target, this.label, this.text);

  final Passage target;
  final String label;
  final String text;
}

/// A chapter, optionally pointing at one verse in it.
class Passage {
  const Passage(this.book, this.chapter, [this.verse]);

  final int book;
  final int chapter;
  final int? verse;
}

enum OriginalLanguage {
  hebrew('he', TextDirection.rtl),
  aramaic('arc', TextDirection.rtl),
  greek('el', TextDirection.ltr);

  const OriginalLanguage(this.code, this.direction);

  final String code;
  final TextDirection direction;
}

class Verse {
  const Verse({
    required this.label,
    required this.english,
    this.ord = 0,
    this.heading,
    this.original,
    this.language,
  });

  /// Printed verse number. "0" is a psalm title; ranges look like "15-16".
  final String label;
  final String english;

  /// The verse's place in its chapter, from zero.
  final int ord;
  final String? heading;
  final String? original;
  final OriginalLanguage? language;

  int get number => int.parse(label.split(RegExp(r'\D')).first);
}

class CrossReference {
  const CrossReference(this.target, this.label, this.preview);

  final Passage target;
  final String label;
  final String preview;
}

/// A translation that can be read beside the main text: an older English one,
/// or a public-domain Bible in another language. The language ones follow the
/// main text's verse numbers; chapters numbered another way are left out.
enum Translation {
  kjv('KJV', 'King James'),
  asv('ASV', 'American Standard'),
  spanish('RV 1909', 'Spanish: Reina-Valera 1909'),
  german('Luther 1912', 'German: Luther 1912'),
  french('LSG 1910', 'French: Louis Segond 1910'),
  italian('Riveduta 1927', 'Italian: Riveduta 1927'),
  vietnamese('Vietnamese', 'Vietnamese: Cadman');

  const Translation(this.short, this.title);

  final String short;
  final String title;
}

/// The translation in each language the menus come in, other than English.
const menuTranslations = {
  'es': Translation.spanish,
  'de': Translation.german,
  'fr': Translation.french,
  'it': Translation.italian,
  'vi': Translation.vietnamese,
};

class BibleRepository {
  BibleRepository(
    this._db, [
    this._translations,
    this._layout,
    Database? topics,
    this._greek,
    Database? notes,
    Database? prayers,
    Database? peshitta,
    Database? page,
    Database? old,
  ]) : books = _loadBooks(_db),
       study = StudyRepository(_db),
       topics = TopicRepository(topics),
       tyndale = TyndaleRepository(notes),
       prayer = PrayerBookRepository(prayers),
       peshitta = PeshittaRepository(peshitta),
       page = PageRepository(page, old);

  /// The older translations that came with the app; null where they were not
  /// unpacked.
  final Database? _translations;

  /// The ones fetched since, each in a database of its own.
  final _fetched = <Translation, Database>{};

  /// Lines, paragraph gaps and footnotes; null where it was not unpacked.
  final Database? _layout;

  /// The Greek of the Apocrypha, which the main database has none of; null
  /// where it was not unpacked.
  final Database? _greek;

  /// Bump when layout.db.gz changes.
  static const layoutVersion = 1;

  /// Bump when greek_apocrypha.db.gz changes.
  static const greekVersion = 1;

  /// Bump when prayerbook.db.gz changes.
  static const prayerBookVersion = 2;

  /// Bump when peshitta.db.gz changes.
  static const peshittaVersion = 1;

  /// Bump when page.db.gz changes.
  static const pageVersion = 1;

  /// Bump when topics.db.gz changes.
  static const topicsVersion = 1;

  /// Bump when kjv.db.gz changes.
  static const kjvVersion = 1;

  /// Bump when either bundled database changes so devices unpack the new copy.
  static const contentVersion = 12;

  final Database _db;
  final List<Book> books;
  final StudyRepository study;

  /// Nave's topics; empty where the database was not unpacked.
  final TopicRepository topics;

  /// The Tyndale Open Study Notes; empty where the database was not unpacked.
  final TyndaleRepository tyndale;

  /// The Book of Common Prayer and the Daily Office lectionary; empty where the
  /// database was not unpacked.
  final PrayerBookRepository prayer;

  /// The Syriac New Testament with Murdock's English; empty where the database
  /// was not unpacked.
  final PeshittaRepository peshitta;

  /// Who speaks and the rest of the smarter page, and the oldest English
  /// Bibles; empty where the databases were not unpacked.
  final PageRepository page;

  static Future<BibleRepository> openBundled() async {
    final directory = await getApplicationSupportDirectory();

    /// One of the smaller databases, unpacked the first time.
    Future<File> ready(String name, int version, {String? asset}) async {
      final file = File('${directory.path}/$name-$version.db');
      if (!file.existsSync()) {
        final partial = File('${file.path}.partial');
        await _unpack('assets/${asset ?? name}.db.gz', partial);
        await partial.rename(file.path);
      }
      return file;
    }

    Future<File> main() async {
      final file = File('${directory.path}/bible-$contentVersion.db');
      if (file.existsSync()) return file;
      final partial = File('${file.path}.partial');
      final writings = File('${file.path}.writings');
      await Future.wait([
        _unpack('assets/bible.db.gz', partial),
        _unpack('assets/writings.db.gz', writings),
      ]);
      mergeWritings(partial.path, writings.path);
      await writings.delete();
      await partial.rename(file.path);
      // Copies unpacked by earlier versions are no longer read.
      for (final old in directory.listSync().whereType<File>()) {
        final name = old.uri.pathSegments.last;
        if (RegExp(r'^bible-\d+\.db$').hasMatch(name) &&
            old.path != file.path) {
          old.deleteSync();
        }
      }
      return file;
    }

    // Up to 1.14.0 the app carried every translation, the study notes and the
    // oldest English Bibles; a phone that had one of those keeps them.
    final all = File('${directory.path}/translations-2.db');
    final files = await Future.wait([
      main(),
      all.existsSync() ? Future.value(all) : ready('kjv', kjvVersion),
      ready('layout', layoutVersion),
      ready('topics', topicsVersion),
      ready('greek', greekVersion, asset: 'greek_apocrypha'),
      ready('prayerbook', prayerBookVersion),
      ready('peshitta', peshittaVersion),
      ready('page', pageVersion),
    ]);
    final [bible, ...rest] = [
      for (final file in files)
        sqlite3.open(file.path, mode: OpenMode.readOnly),
    ];
    Database? kept(String name) {
      final file = File('${directory.path}/$name.db');
      return file.existsSync()
          ? sqlite3.open(file.path, mode: OpenMode.readOnly)
          : null;
    }

    return BibleRepository(
      bible,
      rest[0],
      rest[1],
      rest[2],
      rest[3],
      kept('tyndale-1'),
      rest[4],
      rest[5],
      rest[6],
      kept('old-1'),
    );
  }

  Extras? _extras;

  /// What can be fetched and what has been, null where nothing can be. The
  /// translations among it are read as they come.
  Extras? get extras => _extras;

  set extras(Extras? value) {
    _extras?.removeListener(_match);
    _extras = value;
    value?.addListener(_match);
    _match();
  }

  /// Opens what has come and lets go of what was removed.
  void _match() {
    study.fetched = _matched(StudyExtra.commentary, study.fetched);
    tyndale.fetched = _matched(StudyExtra.notes, tyndale.fetched);
    page.fetchedOld = _matched(StudyExtra.old, page.fetchedOld);
    for (final each in Translation.values) {
      final file = _extras?.here('bible/${each.name}');
      if (file == null) {
        _fetched.remove(each)?.close();
      } else if (!_fetched.containsKey(each)) {
        try {
          _fetched[each] = sqlite3.open(file.path, mode: OpenMode.readOnly);
        } catch (error) {
          debugPrint('Could not open ${file.path}: $error');
        }
      }
    }
  }

  Database? _matched(StudyExtra extra, Database? open) {
    final file = _extras?.here(extra.file);
    if (file == null) {
      open?.close();
      return null;
    }
    try {
      return open ?? sqlite3.open(file.path, mode: OpenMode.readOnly);
    } catch (error) {
      debugPrint('Could not open ${file.path}: $error');
      return null;
    }
  }

  /// Whether [extra] is on the phone.
  bool hasStudy(StudyExtra extra) => switch (extra) {
    StudyExtra.commentary => study.hasMore,
    StudyExtra.notes => tyndale.available,
    StudyExtra.old => page.hasOld,
    StudyExtra.meaning => _extras?.here(extra.file) != null,
  };

  /// Whether [extra] is still to be fetched, and can be.
  bool canFetch(StudyExtra extra) => _extras != null && !hasStudy(extra);

  /// Whether [translation] is on the phone, rather than still to be fetched.
  bool has(Translation translation) =>
      _fetched.containsKey(translation) || carries(translation);

  /// Whether [translation] came with the app, and so cannot be removed.
  bool carries(Translation translation) => _carried.contains(translation);

  late final Set<Translation> _carried = {
    for (final each in Translation.values)
      if (_translations?.select('SELECT 1 FROM verse WHERE code = ? LIMIT 1', [
            each.name,
          ]).isNotEmpty ??
          false)
        each,
  };

  /// Whether the phone is in the United Kingdom. See region.dart.
  var inUk = false;

  /// The older translations on offer here.
  List<Translation> get translations => [
    for (final each in Translation.values)
      if (!inUk || !ukHeldTranslations.contains(each.name)) each,
  ];

  /// One chapter of an older translation, by verse number. Empty for books it
  /// does not have, and until it is on the phone.
  Map<int, String> translated(Translation translation, Passage passage) => {
    if (translations.contains(translation))
      for (final row
          in (_fetched[translation] ?? _translations)?.select(
                'SELECT number, text FROM verse '
                'WHERE code = ? AND book = ? AND chapter = ?',
                [translation.name, passage.book, passage.chapter],
              ) ??
              const <Row>[])
        row['number'] as int: row['text'] as String,
  };

  /// The verse numbers the main text skips in a chapter, because the oldest
  /// Greek manuscripts lack them. See omitted_verses.dart.
  List<int> omittedIn(int book, int chapter) =>
      omittedVerses[this.book(book).code]?[chapter] ?? const [];

  /// A skipped verse, read from the King James where it is offered here, and
  /// otherwise from Murdock's English of the Peshitta. Null if neither has it.
  OmittedText? omittedText(Passage passage) {
    final number = passage.verse;
    if (number == null) return null;
    final kjv = translated(Translation.kjv, passage)[number];
    if (kjv != null && kjv.trim().isNotEmpty) {
      return OmittedText(kjv, 'King James Version');
    }
    for (final verse in peshitta.chapter(passage.book, passage.chapter)) {
      final english = verse.english;
      if (verse.number == number && english != null && english.isNotEmpty) {
        return OmittedText(english, 'Murdock’s English of the Peshitta');
      }
    }
    return null;
  }

  /// How the verses of a chapter are set: lines, gaps and footnotes. Empty
  /// where the chapter is plain text or the layout is not to be had.
  ChapterSetting setting(Passage passage) {
    final layout = _layout;
    if (layout == null) return ChapterSetting.none;
    final starts = <int, List<(int, int)>>{};
    final gaps = <int>{};
    for (final row in layout.select(
      'SELECT ord, gap, lines FROM layout WHERE book = ? AND chapter = ?',
      [passage.book, passage.chapter],
    )) {
      final order = row['ord'] as int;
      if (row['gap'] == 1) gaps.add(order);
      final lines = row['lines'] as String;
      if (lines.isNotEmpty) {
        starts[order] = [
          for (final piece in lines.split(','))
            (int.parse(piece.split(':')[0]), int.parse(piece.split(':')[1])),
        ];
      }
    }
    final notes = <int, List<Footnote>>{};
    for (final row in layout.select(
      'SELECT ord, at, text FROM note WHERE book = ? AND chapter = ? '
      'ORDER BY ord, n',
      [passage.book, passage.chapter],
    )) {
      (notes[row['ord'] as int] ??= []).add(
        Footnote(row['at'] as int, row['text'] as String),
      );
    }
    return ChapterSetting({
      for (final order in {...gaps, ...starts.keys, ...notes.keys})
        order: VerseSetting(
          gap: gaps.contains(order),
          starts: starts[order] ?? const [],
          notes: notes[order] ?? const [],
        ),
    });
  }

  static const _unpacker = MethodChannel('b4l/unpack');

  static Future<void> _unpack(String asset, File target) async {
    if (Platform.isAndroid) {
      // Published builds pack these tighter than Dart can read (Unpack.kt).
      await _unpacker.invokeMethod<void>('unpack', {
        'asset': asset,
        'to': target.path,
      });
      return;
    }
    final packed = await rootBundle.load(asset);
    await target.writeAsBytes(
      gzip.decode(
        packed.buffer.asUint8List(packed.offsetInBytes, packed.lengthInBytes),
      ),
    );
  }

  static List<Book> _loadBooks(Database db) => [
    for (final row in db.select(
      'SELECT id, code, name, section, intro, canons, date, year_from, year_to, MAX(chapter) AS chapters '
      'FROM book JOIN verse ON verse.book = book.id '
      'LEFT JOIN book_info ON book_info.book = book.id '
      'GROUP BY id ORDER BY id',
    ))
      Book(
        id: row['id'] as int,
        code: row['code'] as String,
        name: row['name'] as String,
        section: row['section'] as String,
        chapters: row['chapters'] as int,
        intro: row['intro'] as String? ?? '',
        canons: row['canons'] as String? ?? '',
        date: row['date'] as String? ?? '',
        from: row['year_from'] as int?,
        to: row['year_to'] as int?,
      ),
  ];

  Book book(int id) => books.firstWhere((book) => book.id == id);

  List<Verse> chapter(Passage passage) {
    // The Apocrypha's Greek is kept apart, by the place of each verse.
    final greek = <int, String>{
      for (final row
          in _greek?.select(
                'SELECT ord, original FROM greek WHERE book = ? AND chapter = ?',
                [passage.book, passage.chapter],
              ) ??
              const <Row>[])
        row['ord'] as int: row['original'] as String,
    };
    return [
      for (final row in _query(
        'SELECT ord, label, heading, english, original, lang FROM verse '
        'WHERE book = ? AND chapter = ? ORDER BY ord',
        [passage.book, passage.chapter],
      ))
        Verse(
          label: row['label'] as String,
          ord: row['ord'] as int,
          heading: row['heading'] as String?,
          english: row['english'] as String,
          original: (row['original'] as String?) ?? greek[row['ord']],
          language: row['original'] == null && greek.containsKey(row['ord'])
              ? OriginalLanguage.greek
              : OriginalLanguage.values
                    .where((language) => language.code == row['lang'])
                    .firstOrNull,
        ),
    ];
  }

  static const _shortNames = {
    'mt': 'matthew',
    'mk': 'mark',
    'lk': 'luke',
    'jn': 'john',
    'jas': 'james',
    'php': 'philippians',
    'phm': 'philemon',
    'songofsongs': 'song',
    'songofsolomon': 'song',
  };

  /// Reads a typed reference such as "John 3:16" or "1 cor 13".
  Passage? reference(String text) {
    final match = RegExp(
      r'^\s*(.*?[A-Za-z])\.?\s*(\d+)(?:\s*[:.]\s*(\d+))?\s*$',
    ).firstMatch(text);
    if (match == null) return null;
    String plain(String name) => name.toLowerCase().replaceAll(' ', '');
    final typed = plain(match[1]!);
    final wanted = _shortNames[typed] ?? typed;
    final book =
        books.where((book) => plain(book.name) == wanted).firstOrNull ??
        books.where((book) => plain(book.name).startsWith(wanted)).firstOrNull;
    final chapter = int.tryParse(match[2]!);
    if (book == null || chapter == null) return null;
    if (chapter < 1 || chapter > book.chapters) return null;
    return Passage(book.id, chapter, int.tryParse(match[3] ?? ''));
  }

  /// People and places named in one verse.
  List<Name> names(Passage passage) => [
    for (final row in _query(
      'SELECT name.* FROM mention JOIN name ON name.id = mention.name '
      'WHERE book = ? AND chapter = ? AND verse = ? ORDER BY name.name',
      [passage.book, passage.chapter, passage.verse],
    ))
      _name(row),
  ];

  /// Names in the later books that match a Bible name by spelling only, so
  /// they may belong to someone else.
  List<Name> matchedNames(Passage passage) => [
    for (final row in _query(
      'SELECT name.* FROM guess JOIN name ON name.id = guess.name '
      'WHERE book = ? AND chapter = ? AND verse = ? ORDER BY name.name',
      [passage.book, passage.chapter, passage.verse],
    ))
      _name(row),
  ];

  /// The places named in a chapter that can be put on a map, by name.
  List<ChapterPlace> placesIn(Passage passage) {
    final found = <int, ChapterPlace>{};
    for (final table in const ['mention', 'guess']) {
      for (final row in _query(
        'SELECT $table.verse AS at, name.* FROM $table '
        'JOIN name ON name.id = $table.name '
        'WHERE book = ? AND chapter = ? AND name.latitude IS NOT NULL',
        [passage.book, passage.chapter],
      )) {
        found
            .putIfAbsent(
              row['id'] as int,
              () => ChapterPlace(_name(row), matched: table == 'guess'),
            )
            .verses
            .add(row['at'] as int);
      }
    }
    return found.values.toList()
      ..sort((a, b) => a.name.name.compareTo(b.name.name));
  }

  /// Every place that can be put on a map, the most often named first. The
  /// number is how many verses name it.
  List<(Name, int)> places() => [
    for (final row in _query(
      'SELECT name.*, COUNT(mention.name) AS uses FROM name '
      'LEFT JOIN mention ON mention.name = name.id '
      'WHERE name.latitude IS NOT NULL GROUP BY name.id '
      'ORDER BY uses DESC, name.name',
      [],
    ))
      (_name(row), row['uses'] as int),
  ];

  /// Every person and place, for searching what they are by meaning.
  List<Name> allNames() => [
    for (final row in _query('SELECT * FROM name ORDER BY id', [])) _name(row),
  ];

  /// Every place that can be put on a map with the verse of the Bible that
  /// first names it, in the order they are first named.
  List<(Name, Passage)> placeDebuts() => [
    for (final row in _query(
      'SELECT name.*, MIN(mention.book * 1000000 + mention.chapter * 1000 '
      '+ mention.verse) AS first FROM name '
      'JOIN mention ON mention.name = name.id '
      'WHERE name.latitude IS NOT NULL AND mention.book <= 83 '
      'GROUP BY name.id ORDER BY first, name.name',
      [],
    ))
      (
        _name(row),
        Passage(
          (row['first'] as int) ~/ 1000000,
          (row['first'] as int) % 1000000 ~/ 1000,
          (row['first'] as int) % 1000,
        ),
      ),
  ];

  /// People and places whose name starts with [text]: an exact name first,
  /// then the most often mentioned. The number is how many verses name them.
  List<(Name, int)> namesLike(String text, {int limit = 20}) {
    final typed = text.trim().replaceAll(RegExp(r'[%\\_]'), '');
    if (typed.isEmpty) return const [];
    return [
      for (final row in _query(
        'SELECT name.*, (SELECT COUNT(*) FROM mention '
        'WHERE mention.name = name.id) AS uses FROM name '
        "WHERE REPLACE(name.name, '_', ' ') LIKE ? "
        'ORDER BY name.name = ? COLLATE NOCASE DESC, uses DESC LIMIT ?',
        ['$typed%', typed, limit],
      ))
        (_name(row), row['uses'] as int),
    ];
  }

  Name _name(Row row) => Name(
    row['id'] as int,
    // The source marks namesakes with underscores, as in Beth-horon_Lower.
    (row['name'] as String).replaceAll('_', ' '),
    row['kind'] as String,
    row['summary'] as String,
    row['latitude'] == null
        ? null
        : Place(row['latitude'] as double, row['longitude'] as double),
  );

  /// The translators' and editors' footnotes on one verse.
  List<String> notes(Passage passage) => [
    for (final row in _query(
      'SELECT body FROM note WHERE book = ? AND chapter = ? AND verse = ?',
      [passage.book, passage.chapter, passage.verse],
    ))
      row['body'] as String,
  ];

  /// Every verse that mentions a name, in reading order.
  List<SearchResult> mentions(Name name) => [
    for (final row in _query(
      'SELECT verse.book, verse.chapter, label, english FROM mention '
      'JOIN verse ON verse.book = mention.book '
      'AND verse.chapter = mention.chapter '
      'AND verse.label = CAST(mention.verse AS TEXT) '
      'WHERE mention.name = ? ORDER BY verse.book, verse.chapter, ord',
      [name.id],
    ))
      _searchResult(row),
  ];

  /// The best matches for [text]. See [find].
  List<SearchResult> search(String text, {int limit = 200}) =>
      find(text, limit: limit).results;

  /// Verses containing every word of [text] (each at the start of a word), and
  /// how many there are. The exact phrase and whole words rank first, then
  /// reading order. Words inside "quotes" are kept together.
  ({List<SearchResult> results, int total}) find(
    String text, {
    int limit = 200,
    bool Function(Book book)? where,
  }) {
    final terms = [
      for (final match in RegExp(r'"([^"]+)"|([^\s"]+)').allMatches(text))
        (match[1] ?? match[2]!).trim(),
    ]..remove('');
    if (terms.isEmpty) return (results: const [], total: 0);
    RegExp pattern(String term, {bool whole = false}) {
      final starts = RegExp(r'^\w').hasMatch(term) ? r'(?<![A-Za-z])' : '';
      final ends = whole && RegExp(r'\w$').hasMatch(term)
          ? r'(?![A-Za-z])'
          : '';
      return RegExp('$starts${RegExp.escape(term)}$ends', caseSensitive: false);
    }

    final starts = [for (final term in terms) pattern(term)];
    final whole = [for (final term in terms) pattern(term, whole: true)];
    final phrase = terms.length > 1
        ? pattern(terms.join(' '), whole: true)
        : null;
    final like = List.filled(terms.length, r"english LIKE ? ESCAPE '\'");
    final allowed = where == null
        ? null
        : {for (final book in books.where(where)) book.id};
    final found = <(int, int, Row)>[];
    for (final row in _query(
      'SELECT book, chapter, label, english FROM verse '
      'WHERE ${like.join(' AND ')} ORDER BY book, chapter, ord',
      [
        for (final term in terms)
          '%${term.replaceAllMapped(RegExp(r'[\\%_]'), (m) => '\\${m[0]}')}%',
      ],
    )) {
      if (allowed != null && !allowed.contains(row['book'])) continue;
      final english = row['english'] as String;
      if (!starts.every((term) => term.hasMatch(english))) continue;
      var score = whole.where((term) => term.hasMatch(english)).length;
      if (phrase != null && phrase.hasMatch(english)) score += terms.length + 1;
      found.add((score, found.length, row));
    }
    found.sort((a, b) => a.$1 != b.$1 ? b.$1 - a.$1 : a.$2 - b.$2);
    return (
      results: [for (final each in found.take(limit)) _searchResult(each.$3)],
      total: found.length,
    );
  }

  /// The length of every chapter, used to balance reading plans.
  late final Map<(int, int), int> chapterLengths = {
    for (final row in _db.select(
      'SELECT book, chapter, SUM(LENGTH(english)) AS size FROM verse '
      'GROUP BY book, chapter',
    ))
      (row['book'] as int, row['chapter'] as int): row['size'] as int,
  };

  SearchResult _searchResult(Row row) {
    final label = row['label'] as String;
    final target = Passage(
      row['book'] as int,
      row['chapter'] as int,
      int.parse(label.split(RegExp(r'\D')).first),
    );
    return SearchResult(
      target,
      '${book(target.book).name} ${target.chapter}:$label',
      row['english'] as String,
    );
  }

  /// The tagged words of a verse. In the Apocrypha, whose Greek is not tagged,
  /// they are found by matching its spelling with the New Testament's.
  List<Word> wordsAt(Passage passage) {
    final tagged = study.words(passage);
    if (tagged.isNotEmpty || passage.book < 40 || passage.book > 54) {
      return tagged;
    }
    final verse = chapter(
      passage,
    ).where((each) => each.number == passage.verse).firstOrNull;
    final greek = verse?.language == OriginalLanguage.greek
        ? verse?.original
        : null;
    return greek == null ? const [] : study.wordsOfGreek(greek);
  }

  /// The text of one verse, or an empty string if there is no such verse.
  String verseText(Passage passage) {
    final rows = _query(
      'SELECT english FROM verse WHERE book = ? AND chapter = ? '
      'AND CAST(label AS INTEGER) = ? ORDER BY ord LIMIT 1',
      [passage.book, passage.chapter, passage.verse],
    );
    return rows.isEmpty ? '' : rows.first['english'] as String;
  }

  /// Related passages for one verse, strongest first.
  List<CrossReference> crossReferences(Passage passage, {int limit = 30}) => [
    for (final row in _query(
      'SELECT to_book, to_chapter, to_verse, to_end, english '
      'FROM xref JOIN verse ON verse.book = to_book '
      'AND verse.chapter = to_chapter '
      'AND verse.label = CAST(to_verse AS TEXT) '
      'WHERE xref.book = ? AND xref.chapter = ? AND xref.verse = ? '
      'ORDER BY votes DESC LIMIT ?',
      [passage.book, passage.chapter, passage.verse, limit],
    ))
      _crossReference(row),
    // Books outside the main collections have only the references their
    // editors printed, some for a verse and some for a whole chapter.
    ..._printedReferences(passage, limit),
  ];

  List<CrossReference> _printedReferences(Passage passage, int limit) {
    // A verse printed in two versions must not repeat its links.
    final found = <String, CrossReference>{};
    for (final row in _query(
      'SELECT to_book, to_chapter, to_verse, to_end, english, loose, '
      'link.verse = -1 AS whole '
      'FROM link JOIN verse ON verse.book = to_book '
      'AND verse.chapter = to_chapter '
      'AND verse.label = CAST(to_verse AS TEXT) '
      'WHERE link.book = ? AND link.chapter = ? AND link.verse IN (?, -1) '
      'ORDER BY whole, loose, to_book, to_chapter, to_verse',
      [passage.book, passage.chapter, passage.verse],
    )) {
      final key =
          '${row['to_book']}.${row['to_chapter']}.${row['to_verse']}'
          '.${row['to_end']}';
      found.putIfAbsent(key, () => _crossReference(row));
      if (found.length == limit) break;
    }
    return found.values.toList();
  }

  /// Passages in other ancient writings whose editors point to this verse.
  List<SearchResult> citedBy(Passage passage) {
    final found = <String, SearchResult>{};
    for (final row in _query(
      'SELECT verse.book, verse.chapter, label, english, '
      'link.verse = -1 AS whole FROM link '
      'JOIN verse ON verse.book = link.book '
      'AND verse.chapter = link.chapter '
      'AND CASE WHEN link.verse = -1 THEN verse.ord = 0 '
      'ELSE verse.label = CAST(link.verse AS TEXT) END '
      'WHERE to_book = ? AND to_chapter = ? '
      'AND ? BETWEEN to_verse AND IFNULL(to_end, to_verse) '
      'ORDER BY verse.book, verse.chapter, ord',
      [passage.book, passage.chapter, passage.verse],
    )) {
      var result = _searchResult(row);
      if (row['whole'] == 1) {
        final from = result.target;
        result = SearchResult(
          Passage(from.book, from.chapter),
          '${book(from.book).name} ${from.chapter} (whole chapter)',
          result.text,
        );
      }
      found.putIfAbsent(result.label, () => result);
    }
    return found.values.toList();
  }

  CrossReference _crossReference(Row row) {
    final target = Passage(
      row['to_book'] as int,
      row['to_chapter'] as int,
      row['to_verse'] as int,
    );
    // A number in one table and text in the other.
    final end = row['to_end']?.toString();
    return CrossReference(
      target,
      '${book(target.book).name} ${target.chapter}:${target.verse}'
      '${end == null ? '' : '–$end'}'
      '${row['whole'] == 1
          ? '  ·  for the whole chapter'
          : row['loose'] == 1
          ? '  ·  mentioned in a note'
          : ''}',
      row['english'] as String,
    );
  }

  /// The chapter before (-1) or after (+1), crossing book boundaries.
  Passage? adjacent(Passage passage, int step) {
    final index = books.indexWhere((book) => book.id == passage.book);
    final chapter = passage.chapter + step;
    if (chapter >= 1 && chapter <= books[index].chapters) {
      return Passage(passage.book, chapter);
    }
    final next = index + step;
    if (next < 0 || next >= books.length) return null;
    return Passage(books[next].id, step > 0 ? 1 : books[next].chapters);
  }

  ResultSet _query(String sql, List<Object?> parameters) =>
      _db.select(sql, parameters);

  void close() {
    _db.close();
    _extras?.removeListener(_match);
    _translations?.close();
    for (final each in [
      ..._fetched.values,
      ?study.fetched,
      ?tyndale.fetched,
      ?page.fetchedOld,
    ]) {
      each.close();
    }
    _layout?.close();
    _greek?.close();
    tyndale.close();
    prayer.close();
    peshitta.close();
    page.close();
  }
}
