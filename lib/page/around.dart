/// Read around it: for a hundred verses quoted by themselves, who each was
/// said to and what stands before and after it (assets/around.json, from
/// tool/daily/build_daily.py). The website has a copy.
library;

import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

import '../i18n/i18n.dart';

/// Who is speaking and to whom, what stands just before, and just after.
typedef Around = ({String who, String before, String after});

class AroundIt {
  AroundIt.read(String text) : _all = jsonDecode(text) as Map<String, dynamic>;

  final Map<String, dynamic> _all;

  /// Null until [load] has finished.
  static final now = ValueNotifier<AroundIt?>(null);
  static Future<void>? _loading;

  static Future<void> load() => _loading ??= rootBundle
      .loadString('assets/around.json')
      .then((text) => now.value = AroundIt.read(text));

  int get length => _all.length;

  /// The lines for a verse such as "JER 29:11", in the menus' language.
  Around? of(String ref) {
    final said = _all[ref] as Map<String, dynamic>?;
    if (said == null) return null;
    final lines = ((said[Menus.code] ?? said['en']) as List).cast<String>();
    return (who: lines[0], before: lines[1], after: lines[2]);
  }
}

/// The lines with their headings.
List<(String, String)> aroundLines(Around a) => [
  (t('Who is speaking, and to whom'), a.who),
  (t('Just before'), a.before),
  (t('Just after'), a.after),
];

/// The same, to go with a verse that is shared.
String aroundText(Around a) =>
    [for (final (head, line) in aroundLines(a)) '$head: $line'].join('\n');
