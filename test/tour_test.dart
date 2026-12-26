import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:b4l_study_bible/app.dart';
import 'package:b4l_study_bible/data/bible_repository.dart';
import 'package:b4l_study_bible/data/user_data.dart';
import 'package:b4l_study_bible/guide/guide.dart';
import 'package:b4l_study_bible/rooms/rooms_page.dart';
import 'package:b4l_study_bible/settings.dart';
import 'package:b4l_study_bible/ui/backdrop.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:sqlite3/sqlite3.dart';

import 'test_repository.dart';

void main() {
  late BibleRepository repository;
  late UserData userData;
  setUpAll(() {
    Backdrop.animate = false;
    repository = openTestRepository();
  });
  tearDownAll(() => repository.close());

  final ask = find.byKey(const ValueKey('tour-ask'));
  final card = find.byKey(const ValueKey('tour-card'));
  Finder onCard(String text) =>
      find.descendant(of: card, matching: find.text(text));

  Future<Settings> open(
    WidgetTester tester, {
    bool seen = false,
    double textScale = 1,
  }) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1;
    tester.platformDispatcher.textScaleFactorTestValue = textScale;
    addTearDown(tester.view.reset);
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
    SharedPreferences.setMockInitialValues({if (seen) 'tourSeen': true});
    final settings = Settings(await SharedPreferences.getInstance());
    userData = UserData(sqlite3.openInMemory());
    await tester.runAsync(Guide.load);
    await tester.pumpWidget(
      B4LStudyBibleApp(
        repository: repository,
        settings: settings,
        userData: userData,
        showTour: true,
      ),
    );
    await tester.pumpAndSettle();
    return settings;
  }

  Future<void> press(WidgetTester tester, String label) async {
    await tester.ensureVisible(find.text(label).last);
    await tester.tap(find.text(label).last);
    await tester.pumpAndSettle();
  }

  testWidgets('a newcomer is asked once, and can look around alone', (
    tester,
  ) async {
    final settings = await open(tester);
    expect(ask, findsOneWidget);
    await press(tester, 'Just let me look around');
    expect(ask, findsNothing);
    expect(card, findsNothing);
    expect(settings.tourSeen, isTrue);
  });

  testWidgets('it stays away once seen', (tester) async {
    await open(tester, seen: true);
    expect(ask, findsNothing);
  });

  testWidgets('a verse that is kept counts as done', (tester) async {
    final settings = await open(tester);
    final path = Guide.now.value!.pathOf('new')!;
    await press(tester, path.title);
    expect(settings.why, 'new');
    expect(onCard(path.stops.first.title), findsOneWidget);
    expect(find.text('Luke 15'), findsWidgets);
    await press(tester, 'Next');
    expect(onCard(path.stops[1].title), findsOneWidget);
    expect(onCard('Done. Next'), findsNothing);
    userData.save(const Passage(1, 1, 1), const Mark(highlight: 1));
    await tester.pumpAndSettle();
    expect(onCard('Done. Next'), findsOneWidget);
  });

  for (final scale in [1.0, 2.0]) {
    testWidgets('every tour gets to its end at text size $scale', (
      tester,
    ) async {
      final settings = await open(tester, textScale: scale);
      expect(tester.takeException(), isNull);
      final path = Guide.now.value!.pathOf('new')!;
      await press(tester, path.title);
      for (final (i, stop) in path.stops.indexed) {
        expect(onCard(stop.title), findsOneWidget);
        if (find.byType(RoomsPage).evaluate().isEmpty) {
          expect(tester.takeException(), isNull, reason: stop.title);
          await press(
            tester,
            i + 1 == path.stops.length ? 'Finish' : 'Next',
          );
        } else {
          // There is no web view in a test.
          expect('${tester.takeException()}', contains('webview_flutter'));
          await tester.tap(onCard('Next'));
          await tester.pumpAndSettle();
        }
      }
      await press(tester, 'Done');
      expect(card, findsNothing);
      expect(settings.tourSeen, isTrue);
    });
  }

  testWidgets('every page the guide names is in the app', (tester) async {
    await open(tester, seen: true);
    final guide = Guide.now.value!;
    final gone = [
      for (final view in guide.everyPage)
        if (!Guide.has(view) || guide.leaf(view) == null) view,
    ];
    // Only the iPhone page is not for this app, and the radio needs a player.
    expect(gone.toSet().difference({'discover/iphone', 'radio'}), isEmpty);
    for (final view in guide.everyPage) {
      expect(guide.helpFor(view), hasLength(3), reason: view);
    }
    for (final path in [...guide.paths, guide.leader]) {
      for (final stop in path.stops) {
        if (stop.open case final view?) {
          expect(Guide.has(view), isTrue, reason: view);
        }
      }
    }
  });

  testWidgets('needs and questions find their page', (tester) async {
    await open(tester, seen: true);
    final guide = Guide.now.value!;
    expect(guide.pagesFor('cant sleep').first.view, 'now/night');
    expect(guide.pagesFor('my dad died').first.view, 'life/grief');
    expect(guide.pagesFor('xyzzy'), isEmpty);
    expect(guide.howTo('How do I print a book?'), 'make/print');
    expect(guide.howTo('How do I forgive my father?'), isNull);
    expect(guide.howTo('Who was Moses?'), isNull);
  });

  testWidgets('Explore: six doors, a page behind one, and the shelf', (
    tester,
  ) async {
    final settings = await open(tester, seen: true);
    await tester.tap(find.text('Explore').last);
    await tester.pumpAndSettle();
    final guide = Guide.now.value!;
    for (final door in guide.doors) {
      expect(find.text(door.title), findsWidgets);
    }
    await press(tester, guide.doors.first.title);
    expect(tester.takeException(), isNull);
    // The tips of a door are shown once.
    expect(settings.tipsSeen, [guide.doors.first.key]);
    final page = guide.cardsOf(guide.doors.first.sections.first).first;
    await tester.ensureVisible(find.byKey(ValueKey(page.view)));
    await tester.pumpAndSettle();
    await tester.tap(find.byTooltip('Keep ${page.title} on my shelf'));
    await tester.pumpAndSettle();
    expect(settings.pins, [page.view]);
  });

  testWidgets('what is deleted can be brought back', (tester) async {
    final settings = await open(tester, seen: true);
    const at = Passage(1, 1, 1);
    userData.save(at, const Mark(note: 'Light'));
    userData.save(at, const Mark());
    expect(settings.bin.single['text'], 'Light');
    settings.prayers = '[{"id":"a","text":"Mom"}]';
    settings.prayers = '[]';
    expect(settings.bin.first['what'], 'prayer');
    settings.unbin(settings.bin.first['id']! as String);
    expect(settings.prayers, contains('Mom'));
    expect(settings.bin, hasLength(1));
  });
}
