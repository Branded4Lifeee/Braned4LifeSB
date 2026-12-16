import 'package:flutter/widgets.dart';

import 'settings.dart';
import 'settings_scope.dart';
import 'theme.dart';

/// The typeface the text of the Bible is set in: the one the person chose,
/// or the app's own serif where nothing has been chosen.
String readingFamily(BuildContext context) =>
    SettingsScope.maybeOf(context)?.easyReading ?? false
    ? clearFont
    : switch (SettingsScope.maybeOf(context)?.readingFont) {
        ReadingFont.clear => 'AtkinsonHyperlegible',
        _ => serif,
      };

/// How much farther apart than usual the lines are set, 1 for as designed.
/// Easy reading sets them at least a quarter apart.
double readingSpacing(BuildContext context) {
  final settings = SettingsScope.maybeOf(context);
  final chosen = settings?.lineSpacing ?? 1;
  return settings?.easyReading ?? false
      ? (chosen < 1.25 ? 1.25 : chosen)
      : chosen;
}

/// Room added between letters and between words, as a share of the text size,
/// when the reader asked for wider letters; zero otherwise.
({double letters, double words}) readingRoom(BuildContext context) =>
    (SettingsScope.maybeOf(context)?.widerLetters ?? false) ||
        (SettingsScope.maybeOf(context)?.easyReading ?? false)
    ? (letters: 0.06, words: 0.22)
    : (letters: 0, words: 0);
