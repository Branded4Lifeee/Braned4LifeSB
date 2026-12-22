/// Sizes, days of work and dates, said in the language of the menus.
library;

import '../data/bible_repository.dart';
import '../data/refs.dart';
import '../i18n/i18n.dart';
import '../today/daily_light_screen.dart' show monthWord;
import 'moments.dart';

/// "1,250.5", with the marks the language of the menus uses.
String numberWords(num n) {
  final english = Menus.code == 'en';
  final [whole, ...part] = '$n'.split('.');
  final grouped = whole.replaceAllMapped(
    RegExp(r'\B(?=(\d{3})+$)'),
    (_) => english
        ? ','
        : Menus.code == 'fr'
        ? '\u202f'
        : '.',
  );
  return part.isEmpty || part.first == '0'
      ? grouped
      : '$grouped${english ? '.' : ','}${part.first}';
}

/// "450 feet", "137 m".
String sized(Amount size) {
  final n = tidy(size.value);
  final words = switch (size.unit) {
    'mile' => t('{n} miles'),
    'foot' => t('{n} feet'),
    'inch' => t('{n} inches'),
    'ton' => t('{n} tons'),
    'pound' => t('{n} pounds'),
    'ounce' => t('{n} ounces'),
    'gallon' => t('{n} gallons'),
    'cup' => t('{n} cups'),
    final sign => '{n} $sign',
  };
  return fill(words, {'n': numberWords(n)});
}

/// "about 8 months of work".
String payWords(double days) {
  if (days < 0.5) return t('a few minutes of work');
  final (unit, value) = payFor(days);
  final n = tidy(value);
  final time = switch (unit) {
    _ when n == 1 && unit == 'day' => t('1 day'),
    'day' => fill(t('{n} days'), {'n': numberWords(n)}),
    'month' => fill(t('{n} months'), {'n': numberWords(n)}),
    _ => fill(t('{n} years'), {'n': numberWords(n)}),
  };
  return fill(t('about {time} of work'), {'time': time});
}


/// "April 5", or the way the language says it.
String dayOf(int month, int day) => switch (Menus.code) {
  'en' => '${monthWord(month)} $day',
  'es' => '$day de ${monthWord(month)}',
  'de' => '$day. ${monthWord(month)}',
  'vi' => '$day ${monthWord(month)}',
  _ => '$day ${monthWord(month)}',
};

/// "Psalm 23:1": a place as people say it, where the book itself is called
/// Psalms.
String placed(BibleRepository repository, String ref) => spoken(
  repository,
  ref,
).replaceFirst(RegExp(r'^Psalms(?= )'), t('Psalm'));
