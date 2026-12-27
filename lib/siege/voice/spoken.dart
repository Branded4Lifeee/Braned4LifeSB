/// One of Siege's answers as Gravel says it, the same as on the website
/// (web/src/lib/siege/voice/spoken.ts and numbers.ts): verse chips become
/// spoken names, quoted verses are read in full, numbers become words, and
/// each sentence stands alone, as he says them best.
library;

import '../siege_answer.dart';

/// [rest] is the quiet after it, in seconds.
typedef Piece = ({String text, double rest});

/// The words Siege's voice needs that are not in the answer itself.
class Lookups {
  const Lookups({required this.name, required this.verse, required this.word});

  /// "John 3:16" for "JHN.3.16".
  final String Function(String ref) name;

  /// The words of a passage, or ''.
  final String Function(String ref) verse;

  /// How an original word sounds, or ''.
  final String Function(String strong) word;
}

const _ones = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', //
  'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen',
  'sixteen', 'seventeen', 'eighteen', 'nineteen',
];
const _tens = [
  '', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', //
  'eighty', 'ninety',
];
const _odd = {
  'one': 'first',
  'two': 'second',
  'three': 'third',
  'five': 'fifth',
  'eight': 'eighth',
  'nine': 'ninth',
  'twelve': 'twelfth',
};

String numberWords(int n) {
  if (n < 20) return _ones[n];
  if (n < 100) return _tens[n ~/ 10] + (n % 10 > 0 ? '-${_ones[n % 10]}' : '');
  if (n < 1000) {
    return '${_ones[n ~/ 100]} hundred${n % 100 > 0 ? ' ${numberWords(n % 100)}' : ''}';
  }
  final (size, name) = n >= 1000000000
      ? (1000000000, 'billion')
      : n >= 1000000
      ? (1000000, 'million')
      : (1000, 'thousand');
  return '${numberWords(n ~/ size)} $name${n % size > 0 ? ' ${numberWords(n % size)}' : ''}';
}

/// 1611 as sixteen eleven, 1905 as nineteen oh five.
String _yearWords(int n) {
  final b = n % 100;
  return '${numberWords(n ~/ 100)} ${b == 0
      ? 'hundred'
      : b < 10
      ? 'oh ${_ones[b]}'
      : numberWords(b)}';
}

String _orderWords(int n) {
  final words = numberWords(n);
  final last = words.split(RegExp('[ -]')).last;
  return words.substring(0, words.length - last.length) +
      (_odd[last] ??
          (last.endsWith('y')
              ? '${last.substring(0, last.length - 1)}ieth'
              : '${last}th'));
}

String _digits(String s) => s.split('').map((d) => _ones[int.parse(d)]).join(' ');

/// Gravel trips on digits.
String inWords(String s) => s
    .replaceAllMapped(RegExp(r'(\d),(?=\d{3}(?!\d))'), (m) => m[1]!)
    .replaceAllMapped(RegExp(r'\d{13,}'), (m) => _digits(m[0]!))
    .replaceAllMapped(
      RegExp(r'(\d+)(st|nd|rd|th)\b'),
      (m) => _orderWords(int.parse(m[1]!)),
    )
    .replaceAllMapped(RegExp(r'(\d+)%'), (m) => '${m[1]} percent')
    .replaceAllMapped(
      RegExp(r'(\d+)\.(\d+)'),
      (m) => '${numberWords(int.parse(m[1]!))} point ${_digits(m[2]!)}',
    )
    .replaceAllMapped(RegExp(r'(\d+)\s*[–-]\s*(?=\d)'), (m) => '${m[1]} to ')
    .replaceAllMapped(
      RegExp(
        r'\b1[1-9]\d\d\b(?! (?:years|people|men|cubits|talents|shekels))',
      ),
      (m) => _yearWords(int.parse(m[0]!)),
    )
    .replaceAllMapped(RegExp(r'(\d+)(?=\p{L})', unicode: true), (m) => '${m[1]} ')
    .replaceAllMapped(RegExp(r'\d+'), (m) => numberWords(int.parse(m[0]!)));

/// "1 Corinthians 13:4–7" as "First Corinthians thirteen, verses four to
/// seven".
String spokenName(String name) => inWords(
  name
      .replaceFirstMapped(
        RegExp(r'(\d+):(\d+)\s*–\s*(\d+):(\d+)'),
        (m) => '${m[1]}, verse ${m[2]}, to ${m[3]}, verse ${m[4]}',
      )
      .replaceFirstMapped(
        RegExp(r'(\d+):(\d+)\s*–\s*(\d+)'),
        (m) => '${m[1]}, verses ${m[2]} to ${m[3]}',
      )
      .replaceFirstMapped(
        RegExp(r'(\d+):(\d+)'),
        (m) => '${m[1]}, verse ${m[2]}',
      )
      .replaceFirstMapped(
        RegExp('^([1-4]) '),
        (m) =>
            '${const ['First', 'Second', 'Third', 'Fourth'][int.parse(m[1]!) - 1]} ',
      )
      .replaceAll(RegExp(r'\s*–\s*'), ' to '),
);

const _most = 170;

/// Quiet after a sentence, and where one had to be cut: the owner's choice by
/// ear.
const _stop = 0.6;
const _part = 0.26;

List<String> _cut(String s) {
  final out = <String>[];
  var rest = s.trim();
  while (rest.length > _most) {
    final part = rest.substring(0, _most + 1);
    final at = [
      for (final mark in const ['; ', ', ', ': ', '— ']) part.lastIndexOf(mark),
    ].reduce((a, b) => a > b ? a : b);
    final space = part.lastIndexOf(' ');
    final end = at > _most * 0.3
        ? at + 1
        : space > 0
        ? space
        : _most;
    out.add(rest.substring(0, end).trim());
    rest = rest.substring(end).trim();
  }
  if (rest.isNotEmpty) out.add(rest);
  return out;
}

/// Sentences, not broken after "St." or an initial.
List<String> sentences(String s) {
  final out = <String>[];
  for (final p in s.split(
    RegExp('(?<=[.!?…]["”’\')]*)\\s+(?=["“‘\'(¿¡]*[A-ZÁÉÍÓÚÑ0-9])'),
  )) {
    if (out.isNotEmpty &&
        RegExp(
          r'(^|\s)(?:[A-Z]|St|Dr|Mr|Mrs|Ms|vs|cf|ch|v)\.$',
        ).hasMatch(out.last)) {
      out.last += ' $p';
    } else {
      out.add(p);
    }
  }
  return [
    for (final x in out)
      if (RegExp(r'[\p{L}\p{N}]', unicode: true).hasMatch(x)) x.trim(),
  ];
}

/// Words only, a capital first and a stop at the end.
String _whole(String s) {
  final plain =
      inWords(
            s
                .replaceAll(RegExp('[“”"‘*_#()[\\]]'), ' ')
                .replaceAll('’', "'")
                .replaceAll(RegExp(r'\s*[—–]\s*'), ', ')
                .replaceAll('…', '.'),
          )
          .replaceAllMapped(RegExp(r'\s+([.,;:!?])'), (m) => m[1]!)
          .replaceAllMapped(RegExp('([,;:])[,;:.]+'), (m) => m[1]!)
          .replaceAll(RegExp(r'\s+'), ' ')
          .replaceFirst(RegExp(r'^[\s,;:.]+'), '')
          .trim();
  if (!RegExp(r'\p{L}', unicode: true).hasMatch(plain)) return '';
  final said = plain[0].toUpperCase() + plain.substring(1);
  return RegExp(r'[.!?]$').hasMatch(said)
      ? said
      : '${said.replaceFirst(RegExp(r'[,;:]$'), '')}.';
}

List<Piece> piecesOf(String answer, Lookups look) {
  final out = <Piece>[];
  void add(String text, double after) {
    for (final s in sentences(text)) {
      final list = [
        for (final part in _cut(s))
          if (_whole(part) case final said when said.isNotEmpty) said,
      ];
      for (final (i, said) in list.indexed) {
        out.add((text: said, rest: i < list.length - 1 ? _part : _stop));
      }
    }
    if (out.isNotEmpty && after > _stop) {
      out.last = (text: out.last.text, rest: after);
    }
  }

  for (final b in blocksOf(answer)) {
    if (b.kind == BlockKind.quote) {
      add('${spokenName(look.name(b.ref))}.', 0);
      add(look.verse(b.ref).trim(), 0.7);
      continue;
    }
    final s = [
      for (final p in b.parts)
        switch (p) {
          TextPart(:final text) => text,
          RefPart(:final ref) => spokenName(look.name(ref)),
          WordPart(:final strong) => look.word(strong),
        },
    ].join();
    add(
      s
          .replaceAll(RegExp(r'\(\s*\)'), '')
          .replaceAllMapped(RegExp(r'\s+([.,;:!?])'), (m) => m[1]!)
          .replaceAll(RegExp(r'\s+'), ' ')
          .trim(),
      0,
    );
  }
  return out;
}
