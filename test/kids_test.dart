import 'dart:math';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:b4l_study_bible/data/bible_repository.dart';
import 'package:b4l_study_bible/kids/kids.dart';
import 'package:b4l_study_bible/kids/kids_home.dart';
import 'package:b4l_study_bible/settings.dart';
import 'package:b4l_study_bible/stories/story_data.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'test_repository.dart';

void main() {
  late BibleRepository repository;
  setUpAll(() => repository = openTestRepository());
  tearDownAll(() => repository.close());

  test('a new story each day, the same all day', () {
    final morning = DateTime(2026, 12, 16, 7);
    final night = DateTime(2026, 12, 16, 23, 59);
    final tomorrow = DateTime(2026, 12, 17, 0, 1);
    expect(storyOfDay(50, morning), storyOfDay(50, night));
    expect(storyOfDay(50, tomorrow), (storyOfDay(50, morning) + 1) % 50);
    expect(storyOfDay(0, morning), 0);
    expect(dayNumber(DateTime(2000, 1, 2)), 1);
  });

  test('every verse to remember is in the 66 books and can be found', () {
    for (final (book, chapter, verse) in kidVerses) {
      expect(book <= 39 || (book >= 55 && book <= 81), isTrue);
      expect(
        repository
            .chapter(Passage(book, chapter))
            .where((v) => v.label == '$verse'),
        isNotEmpty,
        reason: '$book $chapter:$verse',
      );
    }
  });

  testWidgets('the kids home opens the story of the day and asks Siege', (
    tester,
  ) async {
    int? opened;
    String? asked;
    Passage? went;
    final now = DateTime(2026, 12, 16, 9);
    // Read once outside the test's clock, so the home finds them ready.
    final stories = (await tester.runAsync(() => Stories.load()))!;
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: KidsHome(
            repository: repository,
            now: now,
            onGo: (p) => went = p,
            onStory: (stories, index) => opened = index,
            onBook: (stories, book) {},
            onAsk: (q) => asked = q,
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Good morning!'), findsOneWidget);
    await tester.tap(find.byKey(const ValueKey('kids.story')));
    expect(opened, storyOfDay(stories.all.length, now));

    final (vb, vc, vv) = verseOfDay(now);
    await tester.scrollUntilVisible(
      find.text('${repository.book(vb).name} $vc:$vv'),
      200,
      scrollable: find.byType(Scrollable).first,
    );
    final reference = find.text('${repository.book(vb).name} $vc:$vv');
    await tester.ensureVisible(reference);
    await tester.pumpAndSettle();
    await tester.tap(reference);
    expect((went?.book, went?.chapter, went?.verse), (vb, vc, vv));

    await tester.scrollUntilVisible(
      find.text('What is prayer?'),
      200,
      scrollable: find.byType(Scrollable).first,
    );
    await tester.ensureVisible(find.text('What is prayer?'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('What is prayer?'));
    expect(asked, 'What is prayer?');
  });

  testWidgets('kids mode turns on at once and off only with the sum', (
    tester,
  ) async {
    SharedPreferences.setMockInitialValues({});
    final settings = Settings(await SharedPreferences.getInstance());
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: ListenableBuilder(
            listenable: settings,
            builder: (_, _) =>
                KidsModeTile(settings: settings, random: Random(1)),
          ),
        ),
      ),
    );
    await tester.tap(find.byKey(const ValueKey('kids.mode')));
    await tester.pumpAndSettle();
    expect(settings.kidsMode, isTrue);

    await tester.tap(find.byKey(const ValueKey('kids.mode')));
    await tester.pumpAndSettle();
    await tester.enterText(find.byKey(const ValueKey('kids.sum')), '1');
    await tester.tap(find.byKey(const ValueKey('kids.off')));
    await tester.pumpAndSettle();
    expect(settings.kidsMode, isTrue);
    expect(find.text('Not quite. Here is another one.'), findsOneWidget);

    final sum = grownUpSum(
      Random(1)
        ..nextInt(7)
        ..nextInt(7),
    );
    await tester.enterText(
      find.byKey(const ValueKey('kids.sum')),
      '${sum.a * sum.b}',
    );
    await tester.tap(find.byKey(const ValueKey('kids.off')));
    await tester.pumpAndSettle();
    expect(settings.kidsMode, isFalse);
  });
}
