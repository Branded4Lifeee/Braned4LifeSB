import 'dart:io';

import 'package:b4l_study_bible/data/bible_repository.dart';
import 'package:b4l_study_bible/data/user_data.dart';
import 'package:b4l_study_bible/page/aside_sheet.dart';
import 'package:b4l_study_bible/page/bare_view.dart';
import 'package:b4l_study_bible/page/chat_view.dart';
import 'package:b4l_study_bible/page/heartbeat.dart';
import 'package:b4l_study_bible/page/lens_sheet.dart';
import 'package:b4l_study_bible/page/look.dart';
import 'package:b4l_study_bible/page/page.dart';
import 'package:b4l_study_bible/page/scroll_view.dart';
import 'package:b4l_study_bible/page/sky.dart';
import 'package:b4l_study_bible/page/xray.dart';
import 'package:b4l_study_bible/reader/reader_screen.dart';
import 'package:b4l_study_bible/settings.dart';
import 'package:b4l_study_bible/voice/player.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:sqlite3/sqlite3.dart';

import 'test_repository.dart';
import 'voice_test.dart' show FakeSpeech;

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  final repository = openTestRepository();
  final reading = Reading.read(File('assets/reading.json').readAsStringSync());
  late Settings settings;
  late UserData userData;

  setUp(() async {
    Reading.debugUse(reading);
    SharedPreferences.setMockInitialValues({});
    settings = Settings(await SharedPreferences.getInstance());
    userData = UserData(sqlite3.openInMemory());
  });

  test('the website shows the same content', () {
    expect(
      File('web/src/lib/page/reading.json').readAsStringSync(),
      File('assets/reading.json').readAsStringSync(),
    );
  });

  test('a look has the same code as on the website, and slips are noticed', () {
    const look = (
      page: 100 / 255,
      light: 200 / 255,
      strength: 30 / 63,
      dark: true,
    );
    expect(lookCode(look), 'B4L-DE3B7F');
    expect(lookCode(lookOf('b4l de3b7f')!), 'B4L-DE3B7F');
    expect(lookOf('B4L-DE3B7G'), isNull);
    settings.wear(look);
    expect(settings.appearance, Appearance.mine);
    expect(lookCode(settings.own!), 'B4L-DE3B7F');
  });

  test('who speaks is known, and no word is lost in the chat', () {
    final facts = repository.page.facts(58, 3);
    final voices = repository.page.voices;
    String? at(int verse) =>
        voices[facts.said.where((s) => s.verse == verse).firstOrNull?.voice]
            ?.name;
    expect(at(2), 'Nicodemus');
    expect(at(3), 'Jesus');
    final verses = repository.chapter(const Passage(58, 3));
    String bare(String s) => s.replaceAll(RegExp(r'\s'), '');
    expect(
      bare(bubblesOf(verses, facts).map((b) => b.text).join()),
      bare(verses.map((v) => v.english).join()),
    );
    // The pieces of a verse put together are the verse.
    for (final v in verses) {
      final parts = partsOf(facts, v.number, v.english, 0, (
        voices: true,
        kinds: true,
        who: true,
      ));
      expect(parts.map((p) => p.text).join(), v.english);
    }
    expect(
      repository.page.oldVerse('tyndale', const Passage(58, 3, 16)),
      isNotEmpty,
    );
  });

  test('notes come back when they are old enough', () {
    const at = Passage(58, 3, 16);
    final now = DateTime.now();
    userData.save(
      at,
      const Mark(note: 'Remember this'),
      at: now.subtract(const Duration(days: 380)),
    );
    expect(userData.oldNotes(at, now.subtract(ghostAge)), hasLength(1));
    // A highlight leaves the note's own day alone; new words start again.
    userData.save(at, const Mark(note: 'Remember this', highlight: 1));
    expect(userData.oldNotes(at, now.subtract(ghostAge)), hasLength(1));
    userData.save(at, const Mark(note: 'New words'));
    expect(userData.oldNotes(at, now.subtract(ghostAge)), isEmpty);
  });

  testWidgets('the reader with everything on', (tester) async {
    settings
      ..rememberPassage(const Passage(58, 3))
      ..voices = true
      ..kinds = true
      ..who = true
      ..sky = true
      ..heart = true
      ..lights = true;
    await tester.pumpWidget(
      MaterialApp(
        home: ReaderScreen(
          repository: repository,
          settings: settings,
          userData: userData,
          player: ReadingPlayer(
            repository: repository,
            settings: settings,
            speech: FakeSpeech(),
          ),
          onListen: (_, _) {},
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.byType(Heartbeat), findsOneWidget);
    expect(tester.widget<SkyLayer>(find.byType(SkyLayer)).sky, isNotEmpty);
    expect(find.byType(AsideRow), findsWidgets);
    await tester.tap(find.byTooltip('More'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('See it differently').last);
    await tester.pumpAndSettle();
    expect(find.byType(LensSheet), findsOneWidget);
    await tester.tap(find.text('Chat view'));
    await tester.pumpAndSettle();
    expect(find.byType(ChatView), findsOneWidget);
    expect(tester.takeException(), isNull);
    await tester.pumpWidget(const SizedBox());
    await tester.pump(const Duration(seconds: 90));
  });

  testWidgets('the views over the page open', (tester) async {
    for (final (name, page) in [
      (
        'scroll',
        ParchmentPage(repository: repository, passage: const Passage(1, 1)),
      ),
      ('bare', BarePage(repository: repository, passage: const Passage(58, 3))),
      (
        'xray',
        XrayPage(repository: repository, passage: const Passage(58, 3, 16)),
      ),
    ]) {
      await tester.pumpWidget(MaterialApp(key: ValueKey(name), home: page));
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull, reason: name);
    }
  });
}
