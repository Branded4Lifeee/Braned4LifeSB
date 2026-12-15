import '../settings.dart';
import 'user_data.dart';

/// Reading streaks, as web/src/lib/streak.ts: a day counts when the reader
/// stays on a chapter for a while or marks one read. The days are kept on the
/// phone in [Settings.readingDays], and the days chapters were first read
/// count too, so a streak is there from the start.

/// A local day as YYYY-MM-DD.
String dayKey(DateTime d) =>
    '${d.year}-${'${d.month}'.padLeft(2, '0')}-${'${d.day}'.padLeft(2, '0')}';

/// Notes that the reader read today.
void noteReadingDay(Settings settings, {DateTime? now}) {
  final day = dayKey(now ?? DateTime.now());
  final days = settings.readingDays;
  if (days.contains(day)) return;
  final all = [...days, day]..sort();
  settings.readingDays = all.length > 800 ? all.sublist(all.length - 800) : all;
}

/// Every day with reading.
Set<String> readingDays(Settings settings, UserData userData) => {
  ...settings.readingDays,
  for (final at in userData.chaptersRead().values)
    if (at > 0) dayKey(DateTime.fromMillisecondsSinceEpoch(at)),
};

class Streak {
  const Streak({
    required this.current,
    required this.best,
    required this.readToday,
    required this.week,
  });

  /// Days in a row up to today, or up to yesterday while today is still open.
  final int current;
  final int best;
  final bool readToday;

  /// The last seven days, oldest first: read or not.
  final List<bool> week;
}

String _shift(String day, int by) {
  final [y, m, d] = [for (final p in day.split('-')) int.parse(p)];
  return dayKey(DateTime(y, m, d + by));
}

Streak streakOf(Set<String> days, DateTime now) {
  final today = dayKey(now);
  final readToday = days.contains(today);
  var current = 0;
  for (var d = readToday ? today : _shift(today, -1);
      days.contains(d);
      d = _shift(d, -1)) {
    current++;
  }
  var best = 0;
  var run = 0;
  String? prev;
  for (final d in days.toList()..sort()) {
    run = prev != null && _shift(prev, 1) == d ? run + 1 : 1;
    if (run > best) best = run;
    prev = d;
  }
  return Streak(
    current: current,
    best: best > current ? best : current,
    readToday: readToday,
    week: [for (var i = 0; i < 7; i++) days.contains(_shift(today, i - 6))],
  );
}

/// The longest run of days in a row within one year.
int bestRunIn(Set<String> days, int year) => streakOf(
  {for (final d in days) if (d.startsWith('$year-')) d},
  DateTime(year),
).best;
