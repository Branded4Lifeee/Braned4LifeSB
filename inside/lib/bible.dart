import 'dart:convert';
import 'dart:io';
import 'dart:isolate';

import 'package:flutter/services.dart';
import 'package:sqlite3/sqlite3.dart';

class Book {
  const Book(this.id, this.code, this.name, this.old, this.chapters);

  final int id;
  final String code;
  final String name;
  final bool old;
  final int chapters;
}

/// A place in the Bible. No [verse] is the head of the chapter.
class Place {
  const Place(this.book, this.chapter, [this.verse]);

  final Book book;
  final int chapter;
  final int? verse;

  @override
  String toString() {
    final name = book.code == 'PSA' ? 'Psalm' : book.name;
    final whole = book.chapters == 1 ? name : '$name $chapter';
    return verse == null
        ? whole
        : book.chapters == 1
        ? '$name $verse'
        : '$whole:$verse';
  }
}

typedef Verse = ({int number, String? heading, String text, String? kjv});
typedef Note = ({int verse, String last, String body});

/// The words, the study notes and the introductions, all in one file
/// (tool/gather.py).
class Bible {
  Bible(this._db)
    : books = [
        for (final row in _db.select('select * from book order by id'))
          Book(
            row['id'] as int,
            row['code'] as String,
            row['name'] as String,
            row['old'] == 1,
            row['chapters'] as int,
          ),
      ];

  final Database _db;
  final List<Book> books;

  /// Opens the Bible in [folder], unpacking it the first time and again when
  /// the app has brought a different one.
  static Future<Bible> open(Directory folder) async {
    final data = await rootBundle.load('assets/inside.db.gz');
    final packed = data.buffer.asUint8List(
      data.offsetInBytes,
      data.lengthInBytes,
    );
    final path = '${folder.path}/inside-${packed.length}.db';
    if (!await File(path).exists()) {
      await for (final file in folder.list()) {
        if (file is File && file.path.contains('/inside-')) await file.delete();
      }
      await Isolate.run(() {
        File('$path.part').writeAsBytesSync(gzip.decode(packed), flush: true);
        File('$path.part').renameSync(path);
      });
    }
    return Bible(sqlite3.open(path, mode: OpenMode.readOnly));
  }

  /// Such as "JHN 3:16", as the paths write it.
  Place place(String ref) {
    final [code, at] = ref.split(' ');
    final [chapter, verse] = at.split(':');
    return Place(
      books.firstWhere((book) => book.code == code),
      int.parse(chapter),
      int.parse(verse),
    );
  }

  List<Verse> chapter(Place at) => [
    for (final row in _db.select(
      'select * from verse where book = ? and chapter = ? order by number',
      [at.book.id, at.chapter],
    ))
      (
        number: row['number'] as int,
        heading: row['heading'] as String?,
        text: row['text'] as String? ?? '',
        kjv: row['kjv'] as String?,
      ),
  ];

  String verse(Place at) =>
      _db.select(
            'select text from verse where book = ? and chapter = ? and number = ?',
            [at.book.id, at.chapter, at.verse],
          ).first['text']
          as String;

  List<Note> notes(Place at) => [
    for (final row in _db.select(
      'select * from note where book = ? and chapter = ? order by verse, rowid',
      [at.book.id, at.chapter],
    ))
      (
        verse: row['verse'] as int,
        last: row['last'] as String,
        body: row['body'] as String,
      ),
  ];

  String? intro(Book book) =>
      _db.select('select body from intro where book = ?', [
            book.id,
          ]).firstOrNull?['body']
          as String?;

  /// Verses that hold every word of [words], in either translation.
  List<({Place at, String text})> search(String words, {int most = 200}) {
    final each = words
        .split(RegExp(r'\s+'))
        .where((word) => word.isNotEmpty)
        .map((word) => '%${word.replaceAll(RegExp(r'[%_\\]'), '')}%')
        .toList();
    if (each.isEmpty) return const [];
    String all(String column) =>
        each.map((_) => '$column like ?').join(' and ');
    return [
      for (final row in _db.select(
        'select book, chapter, number, text from verse '
        'where (${all('text')}) or (${all('kjv')}) limit $most',
        [...each, ...each],
      ))
        (
          at: Place(
            books.firstWhere((book) => book.id == row['book']),
            row['chapter'] as int,
            row['number'] as int,
          ),
          text: row['text'] as String? ?? '',
        ),
    ];
  }

  Place? after(Place at) {
    if (at.chapter < at.book.chapters) return Place(at.book, at.chapter + 1);
    final next = books.indexOf(at.book) + 1;
    return next < books.length ? Place(books[next], 1) : null;
  }

  Place? before(Place at) {
    if (at.chapter > 1) return Place(at.book, at.chapter - 1);
    final last = books.indexOf(at.book) - 1;
    return last < 0 ? null : Place(books[last], books[last].chapters);
  }
}

typedef Step = ({String? title, String ref, String text, String? ask});

/// One of the ready paths in paths/, the same words as on paper
/// (tool/print.py).
class Path {
  Path(Map<String, Object?> from)
    : id = from['id'] as String,
      title = from['title'] as String,
      about = from['about'] as String,
      each = from['each'] as String,
      art = from['art'] as int,
      first = from['first'] as String,
      steps = [
        for (final step in (from['steps'] as List).cast<Map<String, Object?>>())
          (
            title: step['t'] as String?,
            ref: step['ref'] as String,
            text: step['x'] as String,
            ask: step['do'] as String?,
          ),
      ];

  final String id;
  final String title;
  final String about;

  /// What a step is called: Day, Reading or Step.
  final String each;
  final int art;

  /// What has to be said before anything else; empty for most.
  final String first;
  final List<Step> steps;

  static const _files = ['1-recovery', '2-anger', '3-grief', '4-home'];

  static Future<List<Path>> all() async => [
    for (final file in _files)
      Path(
        jsonDecode(await rootBundle.loadString('paths/$file.json'))
            as Map<String, Object?>,
      ),
  ];
}
