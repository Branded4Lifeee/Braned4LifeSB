/// Siege lite, as web/src/lib/siege/lite.ts: with no connection, a question
/// is answered from what is already on this phone: the passages it names with
/// their study notes, the person it is about, and the verses closest in
/// meaning. Nothing is sent anywhere, and it is not the AI: the answer says
/// so, and asking again online gives the full one.
library;

import 'dart:math';

import '../data/bible_repository.dart';
import '../data/meaning.dart';
import '../i18n/i18n.dart';
import '../study/person_profile.dart';
import '../study/sermons_screen.dart' show findRefs;

const _mostNote = 420;

/// The token for a place, as Siege writes it: ROM.8.28 or ROM.8.28-30.
String liteToken(String code, int chapter, int? first, [int? last]) {
  if (first == null || first == 0) return '$code.$chapter';
  return last != null && last > first ? '$code.$chapter.$first-$last' : '$code.$chapter.$first';
}

/// The person a question is about: the longest name it says as a whole word.
String? personIn(String question, Iterable<({String title, bool isPerson})> people) {
  final q = ' ${question.toLowerCase().replaceAll(RegExp(r'[^\p{L}\s]', unicode: true), ' ')} ';
  String? best;
  for (final a in people) {
    if (!a.isPerson) continue;
    final name = a.title.toLowerCase();
    if (q.contains(' $name ') && (best == null || name.length > best.length)) best = a.title;
  }
  return best;
}

String _plain(String markup) => markup
    .replaceAll(RegExp(r'<[^>]*>'), '')
    .replaceAll('&amp;', '&')
    .replaceAll(RegExp(r'\s+'), ' ')
    .trim();

String _clip(String s, int most) {
  if (s.length <= most) return s;
  final cut = s.lastIndexOf(' ', most);
  return '${s.substring(0, cut > 0 ? cut : most)}…';
}

Future<String> liteAnswer(BibleRepository repository, String question) async {
  final out = <String>[];
  final seen = <String>{};
  String? code(int book) => repository.books.where((b) => b.id == book).firstOrNull?.code;

  // 1. The passages the question names, each with its first study notes.
  for (final f in findRefs(repository, question).take(3)) {
    final c = code(f.passage.book);
    if (c == null) continue;
    final tok = liteToken(c, f.passage.chapter, f.passage.verse, f.last);
    seen.add(tok);
    out.addAll(['## ${f.label}', '[[q:$tok]]']);
    final at = Passage(f.passage.book, f.passage.chapter, f.passage.verse ?? 1);
    for (final n in repository.tyndale.notesAt(at).take(2)) {
      out.add(_clip(_plain(n.body.split('\n').first), _mostNote));
    }
  }

  // 2. The person it is about.
  final articles = repository.tyndale.articles();
  final name = personIn(question, [for (final a in articles) (title: a.title, isPerson: a.isPerson)]);
  final person = name == null ? null : articles.where((a) => a.title == name).firstOrNull;
  if (person != null) {
    final body = repository.tyndale.body(person);
    out.add('## ${person.title}');
    final who = personWho(body);
    if (who.isNotEmpty) out.add(who);
    final chips = [
      for (final m in personMoments(body).take(6))
        if (code(m.book) case final c?) liteToken(c, m.chapter, m.verse),
    ];
    seen.addAll(chips);
    if (chips.isNotEmpty) out.add('${t('Where to read:')} ${chips.map((c) => '[[$c]]').join(' ')}');
  }

  // 3. The verses closest in meaning.
  final index = await MeaningIndex.shared(fetch: false);
  final close = [
    for (final h in index?.find(question, limit: 5) ?? const <MeaningHit>[])
      if (code(h.passage.book) case final c?) liteToken(c, h.passage.chapter, h.passage.verse),
  ].where((tok) => !seen.contains(tok)).toList();
  if (close.isNotEmpty) {
    out.add('## ${t('Verses close to your question')}');
    out.addAll([for (final tok in close) '[[q:$tok]]']);
  }

  if (out.isEmpty) {
    out.add(t('Nothing on this device answers that yet. Name a passage or a person, or ask again when you are online.'));
  }
  out.add('*${t('Siege lite: found on this device in the Bible and its study notes, without a connection. Ask again when you are online for a full answer.')}*');
  return out.join('\n\n');
}

/// What Siege lite finds, with every verse written out, for offline Siege to
/// read before it answers.
Future<String> liteContext(BibleRepository repository, String question) async {
  final found = await liteAnswer(repository, question);
  final lines = found.split('\n\n');
  // The closing line about Siege lite is for people, not for offline Siege.
  if (lines.isNotEmpty) lines.removeLast();
  return lines
      .join('\n')
      .replaceAllMapped(RegExp(r'\[\[(?:q:)?([^\]\n]{1,40})\]\]'), (m) {
        final text = tokenText(repository, m[1]!);
        return text.isEmpty ? '[[${m[1]}]]' : '[[${m[1]}]] "$text"';
      });
}

/// The words of a token such as ROM.8.28 or ROM.8.28-30 (five verses at most).
String tokenText(BibleRepository repository, String token) {
  final m = RegExp(r'^([1-4]?[A-Z]{2,4}[A-Z0-9]?)\.(\d+)\.(\d+)(?:-(\d+))?$').firstMatch(token);
  if (m == null) return '';
  final book = repository.books.where((b) => b.code == m[1]).firstOrNull;
  if (book == null) return '';
  final chapter = int.parse(m[2]!);
  final first = int.parse(m[3]!);
  final last = min(int.tryParse(m[4] ?? '') ?? first, first + 4);
  return [
    for (var v = first; v <= last; v++) repository.verseText(Passage(book.id, chapter, v)),
  ].where((s) => s.isNotEmpty).join(' ');
}
