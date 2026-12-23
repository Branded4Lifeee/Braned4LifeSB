/// The seasons with a door a day (web/src/rooms/easter.ts).
library;

/// Easter Sunday of [y] in the Western church (the anonymous Gregorian rule).
DateTime westernEaster(int y) {
  final a = y % 19, b = y ~/ 100, c = y % 100;
  final h =
      (19 * a + b - b ~/ 4 - (b - (b + 8) ~/ 25 + 1) ~/ 3 + 15) % 30;
  final l = (32 + 2 * (b % 4) + 2 * (c ~/ 4) - h - c % 4) % 7;
  final m = (a + 11 * h + 22 * l) ~/ 451;
  final n = h + l - 7 * m + 114;
  return DateTime.utc(y, n ~/ 31, n % 31 + 1);
}

/// Whether it is the Christmas season rather than Easter's, and the door open
/// on that day; null outside December and the days from Palm Sunday to Easter
/// Monday.
(bool christmas, int door)? seasonAt(DateTime time) {
  if (time.month == 12) return (true, time.day.clamp(1, 25));
  final day = DateTime.utc(
    time.year,
    time.month,
    time.day,
  ).difference(westernEaster(time.year)).inDays + 7;
  return day >= 0 && day < 9 ? (false, day + 1) : null;
}
