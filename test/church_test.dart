import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:b4l_study_bible/church/church_screen.dart';
import 'package:b4l_study_bible/church/service.dart';
import 'package:b4l_study_bible/data/bible_repository.dart';
import 'package:b4l_study_bible/settings.dart';
import 'package:b4l_study_bible/study/sermon_presenter.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'test_repository.dart';

void main() {
  late BibleRepository repository;
  setUpAll(() => repository = openTestRepository());
  tearDownAll(() => repository.close());

  Future<Settings> fresh() async {
    SharedPreferences.setMockInitialValues({});
    return Settings(await SharedPreferences.getInstance());
  }

  Service advent() => Service(
    title: 'Advent Sunday',
    date: '2026-12-20',
    parts: [
      Part(PartKind.song, title: 'O Come', text: 'O come, O come\n\nRejoice!'),
      Part(PartKind.reading, title: 'John 3:16-17'),
      Part(PartKind.prayer),
      Part(PartKind.sermon, title: 'Light in the dark'),
    ],
  );

  test('plans for the coming Sunday', () {
    expect(nextSunday(DateTime(2026, 12, 16)), '2026-12-20');
    expect(nextSunday(DateTime(2026, 12, 20)), '2026-12-20');
    expect(Service.planned(DateTime(2026, 12, 16)).parts.map((p) => p.kind), [
      PartKind.song,
      PartKind.reading,
      PartKind.prayer,
      PartKind.sermon,
      PartKind.song,
    ]);
  });

  test('each part goes on the screen, with each verse of a reading', () {
    final slides = serviceSlides(repository, advent());
    expect(slides.first, const SermonSlide(SlideKind.title, 'Advent Sunday'));
    expect(slides[1], const SermonSlide(SlideKind.title, 'Song: O Come'));
    expect(slides[2], const SermonSlide(SlideKind.note, 'O come, O come'));
    expect(slides[3], const SermonSlide(SlideKind.note, 'Rejoice!'));
    expect(slides[4].text, 'Reading: John 3:16-17');
    expect(slides[5].label, 'John 3:16');
    expect(slides[6].label, 'John 3:17');
    expect(slides.last.text, 'Sermon: Light in the dark');
    expect(slides.where((s) => s.text.startsWith('Prayer')), isEmpty);
  });

  test('services are kept, and only the order is shared', () async {
    final settings = await fresh();
    final s = advent();
    saveService(settings, s);
    saveService(
      settings,
      Service(date: '2026-12-27', parts: [Part(PartKind.song)]),
    );
    final kept = loadServices(settings);
    expect(kept.map((x) => x.date), ['2026-12-27', '2026-12-20']);
    expect(kept.last.parts.map((p) => p.title), [
      'O Come',
      'John 3:16-17',
      '',
      'Light in the dark',
    ]);
    final body = s.toShare();
    expect((body['items'] as List).length, 3);
    expect(body.toString(), isNot(contains('id')));
    final back = Service.shared('Advent Sunday', body)!;
    expect(back.parts.map((p) => p.kind), [
      PartKind.song,
      PartKind.reading,
      PartKind.sermon,
    ]);
    expect(Service.shared('x', null), isNull);
    deleteService(settings, s.id);
    expect(loadServices(settings), hasLength(1));
  });

  testWidgets('a service is planned, kept and put on the screen', (
    tester,
  ) async {
    final settings = await fresh();
    await tester.pumpWidget(
      MaterialApp(
        home: ChurchScreen(
          repository: repository,
          settings: settings,
          now: DateTime(2026, 12, 16),
        ),
      ),
    );
    await tester.tap(find.byKey(const ValueKey('church.new')));
    await tester.pumpAndSettle();
    await tester.enterText(
      find.byKey(const ValueKey('church.title')),
      'Advent Sunday',
    );
    await tester.enterText(find.byType(TextField).at(3), 'John 3:16');
    await tester.tap(find.byKey(const ValueKey('church.present')));
    await tester.pumpAndSettle();
    expect(find.byType(SermonPresenterScreen), findsOneWidget);
    final shown = tester.widget<SermonPresenterScreen>(
      find.byType(SermonPresenterScreen),
    );
    expect(shown.slides.first.text, 'Advent Sunday');
    expect(shown.slides.any((s) => s.label == 'John 3:16'), isTrue);
    expect(loadServices(settings).single.title, 'Advent Sunday');
  });
}
