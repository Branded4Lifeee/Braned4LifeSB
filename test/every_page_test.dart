import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:b4l_study_bible/app.dart';
import 'package:b4l_study_bible/data/bible_repository.dart';
import 'package:b4l_study_bible/data/user_data.dart';
import 'package:b4l_study_bible/guide/guide.dart';
import 'package:b4l_study_bible/rooms/rooms.dart';
import 'package:b4l_study_bible/settings.dart';
import 'package:b4l_study_bible/ui/backdrop.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:sqlite3/sqlite3.dart';

import 'test_repository.dart';

/// Every page of the app at twice the text size on a narrow phone: nothing
/// runs over its edge, and every button has a name for a screen reader. The
/// rooms are web pages, looked at in the same way on the website.
void main() {
  late BibleRepository repository;
  setUpAll(() {
    Backdrop.animate = false;
    repository = openTestRepository();
  });
  tearDownAll(() => repository.close());

  final rooms = {
    for (final MapEntry(key: wing, value: groups) in roomWings.entries)
      for (final (_, cards) in groups)
        for (final card in cards) '$wing/${card.key}',
  };

  for (final part in [0, 1, 2]) {
    testWidgets('large text and names, part ${part + 1}', (tester) async {
      tester.view.physicalSize = const Size(360, 760);
      tester.view.devicePixelRatio = 1;
      tester.platformDispatcher.textScaleFactorTestValue = 2;
      addTearDown(tester.view.reset);
      addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
      SharedPreferences.setMockInitialValues({'tourSeen': true});
      final settings = Settings(await SharedPreferences.getInstance());
      await tester.pumpWidget(
        B4LStudyBibleApp(
          repository: repository,
          settings: settings,
          userData: UserData(sqlite3.openInMemory()),
        ),
      );
      await tester.pumpAndSettle();
      final names = tester.ensureSemantics();
      final home = tester.element(find.byType(Scaffold).first);
      final wrong = <String>[];
      final views = [
        for (final view in [
          ...Guide.now.value!.everyPage,
          ...['today', 'explore', 'mine', 'together', 'settings'],
          ...['app/marks', 'app/lists', 'app/access'],
        ])
          if (!rooms.contains(view) &&
              view != 'games' &&
              !view.startsWith('live/') &&
              Guide.has(view))
            view,
      ];
      for (final (i, view) in views.indexed) {
        if (i % 3 != part) continue;
        Guide.open!(home, view);
        for (var n = 0; n < 6; n++) {
          await tester.pump(const Duration(milliseconds: 200));
        }
        for (
          Object? error = tester.takeException();
          error != null;
          error = tester.takeException()
        ) {
          wrong.add('$view: ${'$error'.split('\n').first}');

        }
        final named = await labeledTapTargetGuideline.evaluate(tester);
        if (!named.passed) {
          wrong.add('$view: ${named.reason!.split('\n').take(2).join(' ')}');
        }
        Navigator.of(home).popUntil((route) => route.isFirst);
        for (var n = 0; n < 3; n++) {
          await tester.pump(const Duration(milliseconds: 300));
        }
        while (tester.takeException() != null) {}
      }
      names.dispose();
      expect(wrong, isEmpty);
      await tester.pumpWidget(const SizedBox());
      await tester.pump(const Duration(seconds: 20));
    });
  }
}
