/// What goes on a shared picture, and what goes beside it. The website does
/// the same in web/src/lib/share/creation.ts.
library;

class Creation {
  const Creation(
    this.words, {
    this.reference = '',
    required this.text,
    this.link,
  });

  /// The words on the picture.
  final String words;

  /// Set under the words; empty where there is none.
  final String reference;

  /// All of it as plain text, for "Just the words".
  final String text;

  /// Goes along beside the picture, so that it can still be tapped.
  final String? link;
}

final _link = RegExp(r'https?://\S+');

/// Reads a text that was going out by itself: a verse with its reference, or a
/// few words with a link. Null for what is better sent as it is: a list, a
/// code, a long letter, a puzzle's squares.
Creation? creationOf(String text) {
  final links = [for (final m in _link.allMatches(text)) m[0]!];
  final lines = [
    for (final line in text.replaceAll(_link, '').split('\n'))
      if (line.trim().isNotEmpty) line.trim(),
  ];
  if (lines.isEmpty || links.length > 1) return null;
  if (RegExp(
    '[\u{2B1B}\u{2B1C}\u{1F7E5}-\u{1F7EB}]',
    unicode: true,
  ).hasMatch(text)) {
    return null;
  }
  var reference = '';
  if (lines.length > 1 && lines.last.startsWith('— ')) {
    reference = lines.removeLast().substring(2);
  } else if (links.isEmpty) {
    return null;
  }
  if (lines.length > 2) return null;
  lines.last = lines.last.replaceFirst(RegExp(r'\s*:$'), '');
  final words = [
    for (final (i, line) in lines.indexed)
      i < lines.length - 1 &&
              RegExp(r'[\p{L}\p{N}]$', unicode: true).hasMatch(line)
          ? '$line.'
          : line,
  ].join(' ');
  if (words.length > 320 || !RegExp(r'\p{L}', unicode: true).hasMatch(words)) {
    return null;
  }
  return Creation(
    words,
    reference: reference,
    text: text,
    link: links.firstOrNull,
  );
}
