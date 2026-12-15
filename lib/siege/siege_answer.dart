/// Siege's answers as the app shows them, as on the website
/// (web/src/lib/siege/answer.ts): paragraphs, list items and headings, each a
/// run of plain text, bold and italic, verse chips ([[ROM.8.28]]), quoted
/// verses ([[q:JHN.3.16]]) and original words ([[w:G26]]).
library;

sealed class Part {
  const Part();
}

class TextPart extends Part {
  const TextPart(this.text, {this.bold = false, this.italic = false});
  final String text;
  final bool bold;
  final bool italic;
}

class RefPart extends Part {
  const RefPart(this.ref);
  final String ref;
}

class WordPart extends Part {
  const WordPart(this.strong);
  final String strong;
}

enum BlockKind { paragraph, item, heading, quote }

class Block {
  const Block(this.kind, {this.parts = const [], this.ref = ''});
  final BlockKind kind;
  final List<Part> parts;

  /// The passage of a quote block.
  final String ref;
}

final _token = RegExp(r'\[\[(q:|w:)?([^\]\n]{1,40})\]\]');
final _emphasis = RegExp(r'\*\*([^*]+)\*\*|\*([^*\s][^*]*)\*');

List<Part> _inline(String line) {
  final out = <Part>[];
  void text(String s) {
    var j = 0;
    for (final m in _emphasis.allMatches(s)) {
      if (m.start > j) out.add(TextPart(s.substring(j, m.start)));
      out.add(m[1] != null ? TextPart(m[1]!, bold: true) : TextPart(m[2]!, italic: true));
      j = m.end;
    }
    if (j < s.length) out.add(TextPart(s.substring(j)));
  }

  var at = 0;
  for (final m in _token.allMatches(line)) {
    if (m.start > at) text(line.substring(at, m.start));
    out.add(m[1] == 'w:' ? WordPart(m[2]!) : RefPart(m[2]!));
    at = m.end;
  }
  if (at < line.length) text(line.substring(at));
  return out;
}

List<Block> blocksOf(String text) {
  final out = <Block>[];
  var para = <String>[];
  final quoteToken = RegExp(r'\[\[q:([^\]\n]{1,40})\]\]');
  void flush() {
    final s = para.join(' ').trim();
    if (s.isNotEmpty) out.add(Block(BlockKind.paragraph, parts: _inline(s)));
    para = [];
  }

  for (final raw in text.split('\n')) {
    final line = raw.trim();
    final quotes = quoteToken.allMatches(line).toList();
    if (quotes.isNotEmpty && line.replaceAll(quoteToken, '').trim().isEmpty) {
      flush();
      for (final q in quotes) {
        out.add(Block(BlockKind.quote, ref: q[1]!));
      }
      continue;
    }
    if (line.isEmpty) {
      flush();
      continue;
    }
    final item = RegExp(r'^(?:[-*•]|\d+[.)])\s+(.*)$').firstMatch(line);
    final heading = RegExp(r'^#{1,4}\s+(.*)$').firstMatch(line);
    if (item != null || heading != null) {
      flush();
      // A quote inside a list item or heading shows as a chip.
      final body = (item ?? heading)![1]!.replaceAll('[[q:', '[[');
      out.add(Block(item != null ? BlockKind.item : BlockKind.heading, parts: _inline(body)));
      continue;
    }
    // A quote in the middle of a sentence: the sentence goes on, the verse follows it.
    if (quotes.isNotEmpty) {
      para.add(line.replaceAllMapped(quoteToken, (m) => '[[${m[1]}]]'));
      flush();
      for (final q in quotes) {
        out.add(Block(BlockKind.quote, ref: q[1]!));
      }
      continue;
    }
    para.add(line);
  }
  flush();
  return out;
}

/// A token such as "ROM.8.28-30" or "ROM.8.38-9.2" or "PSA.23".
typedef Ref = ({String code, int c1, int? v1, int c2, int? v2});

Ref? parseRef(String token) {
  final m = RegExp(r'^([1-4]?[A-Z]{2,4}[A-Z0-9]?)\.(\d+)(?:\.(\d+))?(?:-(\d+)(?:\.(\d+))?)?$').firstMatch(token.trim());
  if (m == null) return null;
  final c1 = int.parse(m[2]!);
  final v1 = m[3] == null ? null : int.parse(m[3]!);
  var c2 = c1;
  int? v2 = v1;
  if (m[4] != null) {
    if (m[5] != null) {
      c2 = int.parse(m[4]!);
      v2 = int.parse(m[5]!);
    } else if (v1 != null) {
      v2 = int.parse(m[4]!);
    } else {
      c2 = int.parse(m[4]!);
    }
  }
  return (code: m[1]!, c1: c1, v1: v1, c2: c2, v2: v2);
}

/// The answer as plain text, for copying and for sermon notes.
String plainTextOf(String text, String Function(String ref) name) => text
    .replaceAllMapped(RegExp(r'\[\[q:([^\]\n]{1,40})\]\]'), (m) => name(m[1]!))
    .replaceAllMapped(RegExp(r'\[\[w:([^\]\n]{1,40})\]\]'), (m) => m[1]!)
    .replaceAllMapped(RegExp(r'\[\[([^\]\n]{1,40})\]\]'), (m) => name(m[1]!))
    .replaceAllMapped(RegExp(r'\*\*([^*]+)\*\*'), (m) => m[1]!);
