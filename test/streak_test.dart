import 'package:flutter_test/flutter_test.dart';
import 'package:b4l_study_bible/data/streak.dart';

void main() {
  final now = DateTime(2026, 12, 15, 9);

  test('counts days in a row up to today', () {
    final s = streakOf({'2026-12-13', '2026-12-14', '2026-12-15', '2026-12-10'}, now);
    expect([s.current, s.best, s.readToday], [3, 3, true]);
    expect(s.week, [false, true, false, false, true, true, true]);
  });

  test('keeps the streak alive until today is over', () {
    final s = streakOf({'2026-12-13', '2026-12-14'}, now);
    expect([s.current, s.readToday], [2, false]);
  });

  test('breaks after a missed day and remembers the best', () {
    final s = streakOf({'2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-13'}, now);
    expect([s.current, s.best], [0, 4]);
  });

  test('runs across month ends', () {
    expect(streakOf({'2026-11-30', '2026-12-01'}, DateTime(2026, 12, 1)).current, 2);
    expect(dayKey(DateTime(2026, 1, 5)), '2026-01-05');
  });

  test('the best run counts only days inside the year', () {
    expect(bestRunIn({'2025-12-30', '2025-12-31', '2026-01-01', '2026-01-02', '2026-05-01'}, 2026), 2);
  });
}
