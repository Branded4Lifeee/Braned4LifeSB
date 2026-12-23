import 'dart:convert';
import 'dart:io';

import 'package:b4l_study_bible/data/bible_repository.dart';
import 'package:b4l_study_bible/data/user_data.dart';
import 'package:b4l_study_bible/page/around.dart';
import 'package:b4l_study_bible/rooms/daily.dart';
import 'package:b4l_study_bible/rooms/rooms_page.dart';
import 'package:b4l_study_bible/settings.dart';
import 'package:b4l_study_bible/today/day_start.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:sqlite3/sqlite3.dart';

import 'test_repository.dart';

class _Window implements RoomsWindow {
  _Window(this.heard);

  final void Function(String message) heard;
  final ran = <String>[];

  @override
  Future<void> close() async {}

  @override
  Widget view() => const SizedBox.expand();

  @override
  Future<Object?> run(String script) async {
    ran.add(script);
    return false;
  }
}

void main() {
  late BibleRepository repository;
  late Settings settings;
  late UserData userData;
  setUpAll(() => repository = openTestRepository());
  tearDownAll(() => repository.close());
  setUp(() async {
    SharedPreferences.setMockInitialValues({});
    settings = Settings(await SharedPreferences.getInstance());
    userData = UserData(sqlite3.openInMemory());
  });
  tearDown(() => userData.close());

  final now = DateTime(2026, 12, 23, 19);
  Future<Object?> ask(String what, [Object? value]) => dailyFound(
    what,
    value,
    repository: repository,
    settings: settings,
    userData: userData,
    now: now,
  );
  void take(String day) => settings.rooms = jsonEncode({
    'letter': 1,
    'deed': {
      'now': {'what': 'Ring one person', 'ref': 'RUT 1:16', 'day': day},
      'done': <Object>[],
    },
  });

  test('the app has the same hundred verses as the website', () {
    final ours = File('assets/around.json').readAsStringSync();
    expect(AroundIt.read(ours).length, 100);
    expect(
      jsonDecode(ours),
      jsonDecode(File('web/src/lib/page/around.json').readAsStringSync()),
    );
    expect(AroundIt.read(ours).of('JER 29:11')!.who, isNotEmpty);
  });

  test(
    'the rooms can ask for the reading, the verses and the streak',
    () async {
      expect(await ask('reading'), {
        'plan': null,
        'chapters': [
          {
            'book': settings.lastPassage.book,
            'chapter': settings.lastPassage.chapter,
          },
        ],
      });
      expect(await ask('due'), isEmpty);
      await ask('learn', [
        {'book': 1, 'chapter': 1, 'verse': 1},
        {'book': 1},
      ]);
      expect(userData.memories(), hasLength(1));
      await ask('practised', {
        'book': 1,
        'chapter': 1,
        'verse': 1,
        'knew': true,
      });
      expect(userData.memories().single.passage.verse, 1);
      await ask('read', {'book': 1, 'chapter': 1});
      expect(userData.chaptersRead().keys, contains((1, 1)));
      expect(await ask('streak'), 1);
      expect(await ask('praying'), isEmpty);
    },
  );

  test('one thing is done, waits a day or is let go', () {
    take('2026-12-23');
    answerDeed(settings, 'tomorrow', now: now);
    expect(deedNow(settings)!.day, '2026-12-24');
    answerDeed(settings, 'done', now: now);
    expect(deedNow(settings), isNull);
    expect(deedsIn(settings, 2026), 1);
    expect(deedsIn(settings, 2025), 0);
    expect((jsonDecode(settings.rooms) as Map)['letter'], 1);
    take('2026-12-23');
    answerDeed(settings, 'drop', now: now);
    expect(deedNow(settings), isNull);
    // Nothing taken up: an old notification changes nothing.
    answerDeed(settings, 'done', now: now);
    expect(deedsIn(settings, 2026), 0);
  });

  testWidgets('Today asks how it went, and starts the day', (tester) async {
    take('2026-12-23');
    final opened = <(String, int?)>[];
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: ListenableBuilder(
            listenable: settings,
            builder: (_, _) => DayStart(
              settings: settings,
              now: now,
              onOpen: (key, {minutes}) async => opened.add((key, minutes)),
            ),
          ),
        ),
      ),
    );
    expect(find.text('How did it go?'), findsOneWidget);
    await tester.tap(find.text('Done'));
    await tester.pumpAndSettle();
    expect(find.text('Ring one person'), findsNothing);
    await tester.tap(find.text('Start my day'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('5'));
    expect(opened, [('begin', 5)]);
  });

  testWidgets('a room is told what it was opened with', (tester) async {
    late _Window window;
    await tester.pumpWidget(
      MaterialApp(
        home: RoomsPage(
          'begin',
          repository: repository,
          settings: settings,
          userData: userData,
          given: const RoomGiven(minutes: 10, place: Passage(1, 2)),
          open: (heard, _) => window = _Window(heard),
        ),
      ),
    );
    window.heard(jsonEncode({'what': 'ready', 'value': null, 'id': null}));
    await tester.pumpAndSettle();
    expect(window.ran.join(), contains('"minutes":10'));
    expect(window.ran.join(), contains('"place":{"book":1,"chapter":2}'));
  });
}
