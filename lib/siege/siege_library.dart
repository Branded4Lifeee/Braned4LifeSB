/// The books an answer used from outside the 66, with what kind of book each
/// is, so nobody takes an old writing for Scripture. As
/// web/src/lib/siege/more/library.ts.
library;

import '../data/bible_repository.dart';
import '../i18n/i18n.dart';
import 'siege_answer.dart';

String? kindOfBook(Book b) {
  if (b.section == 'Old Testament' || b.section == 'New Testament') return null;
  if (b.code == '1EN' || b.code == 'JUB')
    return msg(
      'An old Jewish writing. Only Ethiopian Orthodox Christians hold it as Scripture.',
    );
  return switch (b.section) {
    'Apocrypha' when b.canons.isNotEmpty => msg(
      'Apocrypha: Scripture for Catholic or Orthodox Christians, not among the 66 books.',
    ),
    'Apocrypha' => msg(
      'Apocrypha: kept beside some Bibles, not among the 66 books.',
    ),
    'Josephus' => msg(
      'History by Josephus, a Jewish writer of the first century. Not Scripture.',
    ),
    'Apostolic Fathers' => msg('Written by the early church. Not Scripture.'),
    'Sayings & Gnostic' => msg(
      'A later writing the churches did not receive. Not Scripture.',
    ),
    _ => msg('An old writing from outside the Bible. Not Scripture.'),
  };
}

/// Each kind of outside book used, with the names of the books.
Map<String, Set<String>> fromOutside(
  List<String> refs,
  Book? Function(String code) book,
) {
  final out = <String, Set<String>>{};
  for (final ref in refs) {
    final b = book(parseRef(ref)?.code ?? '');
    final kind = b == null ? null : kindOfBook(b);
    if (kind != null) (out[kind] ??= {}).add(b!.name);
  }
  return out;
}
