import 'dart:math';

import '../i18n/i18n.dart';

/// Kids mode (web/src/lib/kids.ts on the website): a story a day from the
/// picture story books, a short verse to remember, questions to ask Siege,
/// and a grown-up check before kids mode is turned off.

/// Short verses children can learn, as (book id, chapter, verse).
const kidVerses = [
  (19, 56, 3),
  (58, 3, 16),
  (65, 4, 13),
  (6, 1, 9),
  (19, 118, 24),
  (77, 4, 19),
  (64, 4, 32),
  (20, 3, 5),
  (19, 23, 1),
  (55, 19, 14),
  (1, 1, 1),
  (75, 5, 7),
  (19, 119, 105),
  (58, 8, 12),
  (57, 6, 31),
  (23, 41, 10),
];

/// Questions a child might ask, to start Siege off. Each is passed to t().
final kidQuestions = [
  msg('Who made the stars?'),
  msg('Why did Jesus tell stories?'),
  msg('What is prayer?'),
  msg('Is God with me when I am scared?'),
  msg('Who was David?'),
  msg('Why do we go to church?'),
];

/// Days since 1 January 2000 in local time, so the pick changes at midnight.
int dayNumber(DateTime now) => DateTime.utc(
  now.year,
  now.month,
  now.day,
).difference(DateTime.utc(2000)).inDays;

/// Today's story, 0 to [count] - 1, a new one each day.
int storyOfDay(int count, DateTime now) =>
    count == 0 ? 0 : dayNumber(now) % count;

/// Today's verse to remember, the same all day.
(int, int, int) verseOfDay(DateTime now) =>
    kidVerses[dayNumber(now) % kidVerses.length];

/// A sum a grown-up can do at once and a young child probably cannot.
({int a, int b}) grownUpSum([Random? random]) {
  final r = random ?? Random();
  return (a: 6 + r.nextInt(7), b: 6 + r.nextInt(7));
}
