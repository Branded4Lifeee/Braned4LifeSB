import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:b4l_study_bible/data/bible_repository.dart';
import 'package:b4l_study_bible/study/journey_screen.dart';
import 'package:b4l_study_bible/study/journeys.dart';

import 'test_repository.dart';

void main() {
  late BibleRepository repository;
  setUpAll(() => repository = openTestRepository());
  tearDownAll(() => repository.close());

  final journeys = readJourneys(
    File('assets/journeys.json').readAsStringSync(),
  );

  test('every stop names a verse in a book the app has', () {
    expect(journeys.length, greaterThanOrEqualTo(6));
    final codes = {for (final b in repository.books) b.code};
    for (final j in journeys) {
      for (final s in j.stops) {
        final r = refOf(s.ref);
        expect(r, isNotNull, reason: '${j.id} ${s.name}');
        expect(codes, contains(r!.code), reason: s.ref);
      }
    }
  });

  test('the light starts and ends on the stops and moves smoothly', () {
    final pts = journeys[3].points;
    expect(lightAt(pts, 0), pts.first);
    expect(lightAt(pts, pts.length - 1.0), pts.last);
    for (var p = 0.0; p < pts.length - 1; p += 0.01) {
      expect(
        (lightAt(pts, p + 0.01) - lightAt(pts, p)).distance,
        lessThan(0.5),
      );
      expect(
        (cameraAt(pts, p + 0.01).span - cameraAt(pts, p).span).abs(),
        lessThan(1.5),
      );
    }
    final o = overview(pts);
    for (final q in pts) {
      expect((q.dx - o.center.dx).abs(), lessThanOrEqualTo(o.span / 2));
      expect((q.dy - o.center.dy).abs(), lessThanOrEqualTo(o.span / 2));
    }
  });

  testWidgets('steps through the stops and opens a verse', (tester) async {
    tester.view.physicalSize = const Size(400, 1000);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final paul = journeys.firstWhere((j) => j.id == 'paul1');
    Passage? picked;
    await tester.pumpWidget(
      MaterialApp(
        home: Builder(
          builder: (context) => Scaffold(
            body: TextButton(
              onPressed: () async {
                picked = await Navigator.of(context).push<Passage>(
                  MaterialPageRoute(
                    builder: (_) => JourneyScreen(
                      repository: repository,
                      journey: paul,
                      lines: const {},
                      autoplay: false,
                    ),
                  ),
                );
              },
              child: const Text('open'),
            ),
          ),
        ),
      ),
    );
    await tester.tap(find.text('open'));
    await tester.pumpAndSettle();
    expect(find.text("Paul's first journey"), findsWidgets);
    expect(find.text('About AD 46 to 48'.toUpperCase()), findsOneWidget);

    await tester.tap(find.byTooltip('Next stop'));
    await tester.pumpAndSettle();
    expect(find.text('STOP 2 OF 11'), findsOneWidget);
    expect(find.text('Seleucia'), findsWidgets);

    await tester.ensureVisible(find.widgetWithText(ChoiceChip, 'Salamis'));
    await tester.pumpAndSettle();
    await tester.tap(find.widgetWithText(ChoiceChip, 'Salamis'));
    await tester.pumpAndSettle();
    expect(find.text('STOP 3 OF 11'), findsOneWidget);

    await tester.tap(find.textContaining('Read Acts 13:5'));
    await tester.pumpAndSettle();
    expect(
      [picked?.book, picked?.chapter, picked?.verse],
      [repository.books.firstWhere((b) => b.code == 'ACT').id, 13, 5],
    );
  });

  testWidgets('plays to the end', (tester) async {
    tester.view.physicalSize = const Size(400, 1000);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final abraham = journeys.first;
    await tester.pumpWidget(
      MaterialApp(
        home: JourneyScreen(
          repository: repository,
          journey: abraham,
          lines: const {},
          autoplay: false,
        ),
      ),
    );
    await tester.tap(find.byTooltip('Play'));
    for (var i = 0; i < 60; i++) {
      await tester.pump(const Duration(milliseconds: 500));
    }
    expect(
      find.text('STOP ${abraham.stops.length} OF ${abraham.stops.length}'),
      findsOneWidget,
    );
    expect(find.byTooltip('Play'), findsOneWidget);
    await tester.pumpAndSettle();
  });
}
