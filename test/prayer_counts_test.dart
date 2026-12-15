import 'package:flutter_test/flutter_test.dart';
import 'package:b4l_study_bible/prayer/prayer_journal_screen.dart';

Prayer p(String id, String date, [String answered = '']) =>
    Prayer(id: id, text: id, date: date, answered: answered, at: 0);

void main() {
  test('counts days between dates', () {
    expect(daysFrom('2026-11-30', '2026-12-15'), 15);
    expect(daysFrom('', '2026-12-15'), 0);
  });

  test('counts waiting, answered, this year and the longest wait', () {
    final all = [p('a', '2026-01-01', '2026-03-01'), p('b', '2025-12-01', '2025-12-03'), p('c', '2026-12-01')];
    final c = countsOf(all, '2026-12-15');
    expect([c.waiting, c.answered, c.longest, c.thisYear], [1, 2, 59, 1]);
  });

  test('groups answered prayers by month, newest first', () {
    final all = [p('a', '2026-01-01', '2026-03-01'), p('b', '2026-02-01', '2026-03-20'), p('c', '2026-01-01', '2026-11-02'), p('d', '2026-01-01')];
    expect([for (final (m, ps) in answeredByMonth(all)) '$m:${ps.map((x) => x.id).join()}'], ['2026-11:c', '2026-03:ba']);
    expect(monthTitle('2026-03'), 'March 2026');
  });
}
