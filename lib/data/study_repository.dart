import 'package:sqlite3/sqlite3.dart';

import '../study/greek_sound.dart';

import 'bible_repository.dart';

/// One Hebrew, Aramaic or Greek word in a verse.
class Word {
  const Word({
    required this.text,
    required this.translit,
    required this.gloss,
    required this.strong,
    required this.morph,
  });

  final String text;
  final String translit;
  final String gloss;
  final String strong;
  final String morph;
}

class LexiconEntry {
  const LexiconEntry({
    required this.lemma,
    required this.translit,
    required this.gloss,
    required this.definition,
  });

  final String lemma;
  final String translit;
  final String gloss;
  final String definition;
}

class DictionaryEntry {
  const DictionaryEntry(this.term, this.body, this.source);

  /// 'Easton' or 'Smith'.
  final String source;

  final String term;
  final String body;
}

/// The New Testament's forms of words, by spelling, once they have been read.
final _forms = Expando<Map<String, Word>>();

/// Word study, commentary and dictionary lookups.
class StudyRepository {
  StudyRepository(this._db);

  final Database _db;

  /// The Jamieson-Fausset-Brown commentary and Smith's dictionary where they
  /// were fetched (lib/offline/extras.dart). Up to 1.14.0 they were part of the
  /// main database.
  Database? fetched;

  late final _whole = _db
      .select("SELECT 1 FROM sqlite_master WHERE name = 'jfb'")
      .isNotEmpty;

  Database? get _more => _whole ? _db : fetched;

  /// Whether the fuller commentary and Smith's dictionary are on the phone.
  bool get hasMore => _more != null;

  List<Word> words(Passage passage) => [
    for (final row in _db.select(
      'SELECT text, translit, gloss, strong, morph FROM word '
      'WHERE book = ? AND chapter = ? AND verse = ? ORDER BY pos',
      [passage.book, passage.chapter, passage.verse],
    ))
      Word(
        text: row['text'] as String,
        translit: row['translit'] as String,
        gloss: row['gloss'] as String,
        strong: row['strong'] as String,
        morph: row['morph'] as String,
      ),
  ];

  /// The words of a Greek verse that is not tagged, such as one of the
  /// Apocrypha's. Each is matched by its spelling with a form in the New
  /// Testament, and given that word's meaning; one with no match has none.
  List<Word> wordsOfGreek(String greek) {
    final forms = _forms[this] ??= _formsOfNewTestament();
    return [
      for (final token in greek.split(RegExp(r'\s+')))
        if (plainGreek(token).isNotEmpty)
          if (forms[plainGreek(token)] case final known?)
            Word(
              text: token,
              translit: '',
              gloss: lexicon(known.strong)?.gloss ?? '',
              strong: known.strong,
              morph: known.morph,
            )
          else
            Word(text: token, translit: '', gloss: '', strong: '', morph: ''),
    ];
  }

  /// The commonest word and grammar of each spelling in the New Testament.
  Map<String, Word> _formsOfNewTestament() {
    final best = <String, (int, Word)>{};
    for (final row in _db.select(
      'SELECT text, strong, morph, COUNT(*) AS uses FROM word '
      'WHERE book >= 55 AND book <= 81 GROUP BY text, strong, morph',
    )) {
      final key = plainGreek(row['text'] as String);
      final uses = row['uses'] as int;
      if (key.isEmpty || (best[key]?.$1 ?? 0) >= uses) continue;
      best[key] = (
        uses,
        Word(
          text: row['text'] as String,
          translit: '',
          gloss: '',
          strong: row['strong'] as String,
          morph: row['morph'] as String,
        ),
      );
    }
    return {for (final entry in best.entries) entry.key: entry.value.$2};
  }

  LexiconEntry? lexicon(String strong) {
    final rows = _db.select(
      'SELECT lemma, translit, gloss, definition FROM lexicon '
      'WHERE strong = ?',
      [strong],
    );
    if (rows.isEmpty) return null;
    final row = rows.first;
    return LexiconEntry(
      lemma: row['lemma'] as String,
      translit: row['translit'] as String,
      gloss: row['gloss'] as String,
      definition: row['definition'] as String,
    );
  }

  /// Verses that use a word, in Bible order.
  List<Passage> occurrences(String strong) => [
    for (final row in _db.select(
      'SELECT DISTINCT book, chapter, verse FROM word '
      'WHERE strong = ? ORDER BY book, chapter, verse',
      [strong],
    ))
      Passage(row['book'] as int, row['chapter'] as int, row['verse'] as int),
  ];

  /// The comment covering a verse: the nearest one starting at or before it.
  String? commentary(Passage passage) {
    final rows = _db.select(
      'SELECT body FROM commentary WHERE book = ? AND chapter = ? '
      'AND verse <= ? ORDER BY verse DESC LIMIT 1',
      [passage.book, passage.chapter, passage.verse],
    );
    return rows.isEmpty ? null : rows.first['body'] as String;
  }

  /// The Jamieson-Fausset-Brown comment covering a verse.
  String? fuller(Passage passage) {
    final rows = _more?.select(
      'SELECT body FROM jfb WHERE book = ? AND chapter = ? AND verse <= ? '
      'ORDER BY verse DESC LIMIT 1',
      [passage.book, passage.chapter, passage.verse],
    );
    return rows?.firstOrNull?['body'] as String?;
  }

  List<DictionaryEntry> dictionary(String prefix, {int limit = 50}) {
    List<DictionaryEntry> from(Database? db, String table, String source) => [
      for (final row
          in db?.select(
                'SELECT term, body FROM $table WHERE term LIKE ? '
                'ORDER BY term COLLATE NOCASE LIMIT ?',
                ['${prefix.trim()}%', limit],
              ) ??
              const <Row>[])
        DictionaryEntry(row['term'] as String, row['body'] as String, source),
    ];
    final easton = from(_db, 'dictionary', 'Easton');
    final smith = from(_more, 'smith', 'Smith');
    if (smith.isEmpty) return easton;
    int compare(DictionaryEntry a, DictionaryEntry b) {
      final byTerm = a.term.toLowerCase().compareTo(b.term.toLowerCase());
      return byTerm != 0 ? byTerm : a.source.compareTo(b.source);
    }

    return ([...easton, ...smith]..sort(compare)).take(limit).toList();
  }

  /// Entries for exactly this word, from either dictionary.
  List<DictionaryEntry> define(String word) => [
    for (final (db, table, source) in [
      (_db, 'dictionary', 'Easton'),
      (_more, 'smith', 'Smith'),
    ])
      for (final row
          in db?.select(
                'SELECT term, body FROM $table WHERE term = ? COLLATE NOCASE',
                [word],
              ) ??
              const <Row>[])
        DictionaryEntry(row['term'] as String, row['body'] as String, source),
  ];

  static const _common = {
    'the',
    'and',
    'for',
    'but',
    'not',
    'you',
    'all',
    'was',
    'his',
    'her',
    'him',
    'she',
    'they',
    'them',
    'that',
    'this',
    'with',
    'from',
    'have',
    'who',
    'are',
    'one',
    'when',
    'then',
    'will',
    'shall',
    'say',
    'said',
  };

  /// Words of [text] that have a dictionary entry, in order.
  List<String> definable(String text) {
    final found = <String, String>{};
    for (final match in RegExp(r'[A-Za-z]+').allMatches(text)) {
      final word = match[0]!;
      final key = word.toLowerCase();
      if (key.length < 3 || _common.contains(key) || found.containsKey(key)) {
        continue;
      }
      if (define(key).isNotEmpty) found[key] = word;
    }
    return found.values.toList();
  }
}
