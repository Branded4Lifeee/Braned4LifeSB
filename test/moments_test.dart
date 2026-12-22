import 'dart:io';
import 'dart:math';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:b4l_study_bible/art/art_content.dart';
import 'package:b4l_study_bible/data/bible_repository.dart';
import 'package:b4l_study_bible/data/refs.dart';
import 'package:b4l_study_bible/data/user_data.dart';
import 'package:b4l_study_bible/home_widgets/home_widgets.dart';
import 'package:b4l_study_bible/moments/acrostics_page.dart';
import 'package:b4l_study_bible/moments/last_page.dart';
import 'package:b4l_study_bible/moments/moments.dart';
import 'package:b4l_study_bible/moments/pages.dart';
import 'package:b4l_study_bible/page/page.dart' show Reading;
import 'package:b4l_study_bible/moments/say.dart';
import 'package:b4l_study_bible/moments/stage.dart';
import 'package:b4l_study_bible/moments/stickers_page.dart';
import 'package:b4l_study_bible/moments/swipe.dart';
import 'package:b4l_study_bible/moments/thanks.dart';
import 'package:b4l_study_bible/reader/verse_tile.dart';
import 'package:b4l_study_bible/settings.dart';
import 'package:b4l_study_bible/sound/listening.dart';
import 'package:b4l_study_bible/siege/siege_tools.dart';
import 'package:b4l_study_bible/ui/urgent_help.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:sqlite3/sqlite3.dart' show sqlite3;

import 'test_repository.dart';

void main() {
  late BibleRepository repository;
  late Moments moments;
  late Settings settings;
  setUpAll(() {
    repository = openTestRepository();
    moments = Moments.read(File('assets/moments.json').readAsStringSync());
  });
  tearDownAll(() => repository.close());
  setUp(() async {
    SharedPreferences.setMockInitialValues({});
    settings = Settings(await SharedPreferences.getInstance());
    Moments.debugUse(moments);
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockStreamHandler(
          shakes,
          MockStreamHandler.inline(onListen: (_, _) {}),
        );
  });
  tearDown(() => Moments.debugUse(null));

  List<Tapped> taps(String text) => [
    for (final piece in moments.measuresIn(text))
      if (!piece.plain) piece,
  ];
  Measure measure(String id) => moments.measures.firstWhere((m) => m.id == id);

  test('the website has the same content', () {
    expect(
      File('web/src/lib/moments/moments.json').readAsStringSync(),
      File('assets/moments.json').readAsStringSync(),
    );
  });

  test('every verse named is in the Bible', () {
    final refs = [
      ...moments.rest,
      for (final each in moments.breathe) each.ref,
      for (final each in moments.sos) ...each.refs,
      for (final each in moments.talk) each.ref,
      for (final each in moments.cost) each.ref,
      for (final each in moments.names) each.ref,
      for (final each in moments.walks) each.ref,
      for (final each in moments.stickers) each.ref,
      for (final each in moments.history) ?each.ref,
    ];
    for (final ref in refs) {
      expect(wordsAt(repository, ref), isNotEmpty, reason: ref);
    }
    for (final ref in moments.nightPsalms) {
      expect(versesOf(repository, resolveRef(repository, ref)!), isNotEmpty);
    }
    for (final word in moments.words) {
      expect(
        repository.study.occurrences(word.strong),
        isNotEmpty,
        reason: word.strong,
      );
    }
    for (final book in repository.books) {
      expect(moments.minutesFor(book.id), isNotNull, reason: book.name);
    }
    // Large enough to color.
    for (final n in moments.coloring) {
      expect(engraving(n).hero, isNotNull);
    }
  });

  test('reads numbers in words and figures', () {
    expect(numberOf('three hundred'), 300);
    expect(numberOf('10,000'), 10000);
    expect(numberOf('two and a half'), 2.5);
    expect(numberOf('a hundred and fifty'), 150);
    expect(numberOf('six hundred thousand'), 600000);
    expect(numberOf('twenty-five'), 25);
  });

  test('finds the measures in a verse and nothing else', () {
    expect(
      taps(
        'The ark is to be 300 cubits long, fifty cubits wide, and thirty cubits high.',
      ).map((x) => x.amount),
      [300, 50, 30],
    );
    expect(
      taps('six cubits and a span tall').map((x) => (x.measure!.id, x.amount)),
      [('cubit', 6)],
    );
    expect(taps('two and a half cubits long').single.amount, 2.5);
    expect(
      taps('a tenth of an ephah of flour').single.amount,
      closeTo(0.1, 1e-9),
    );
    expect(taps('half a shekel').single.amount, 0.5);
    expect(
      taps(
        'From the sixth hour until the ninth hour',
      ).map((x) => x.hour),
      ['noon', '3 in the afternoon'],
    );
    expect(taps('at the third hour of the night').single.hour, '9 at night');
    expect(taps('a Sabbath day’s journey away'), hasLength(1));
    expect(
      taps(
        'cedar logs, the sanctuary shekel, and who can fathom it? He took a bath by a log.',
      ),
      isEmpty,
    );
    const text = 'a talent of gold, 666 talents, and ten baths of oil';
    expect(moments.measuresIn(text).map((x) => x.text).join(), text);
  });

  test('reckons them in today’s sizes', () {
    final ark = moments.reckon(measure('cubit'), 300, 1);
    expect(sized(ark.us!), '450 feet');
    expect(sized(ark.metric!), '140 m');
    expect(moments.reckon(measure('talent'), 1, 11).days, isNull);
    // In the New Testament a talent is money.
    expect(moments.reckon(measure('talent'), 1, 55).days, 6000);
    expect(payWords(6000), 'about 19 years of work');
    expect(payWords(1), 'about 1 day of work');
    expect(numberWords(1234567), '1,234,567');
    expect(numberWords(0.5), '0.5');
    expect([tidy(1234), tidy(45.4), tidy(4.51), tidy(0.04)], [
      1200,
      45,
      4.5,
      0.04,
    ]);
  });

  test('lays a walk over another place', () {
    final p = moments.places;
    final (km, bearing) = between(p['Nazareth']!, p['Bethlehem']!);
    expect(km, inInclusiveRange(105, 116));
    expect(wind(bearing), 4);
    const denver = (39.7392, -104.9903);
    final (back, way) = between(denver, land(denver, km, bearing));
    expect(back, closeTo(km, 0.01));
    expect(way, closeTo(bearing, 0.01));
  });

  test('finds today in history, or the next day that has something', () {
    (String, int) on(int month, int day) {
      final (entry, days) = moments.historyFor(DateTime(2026, month, day, 13));
      return (entry.year, days);
    }

    expect(on(10, 31), ('1517', 0));
    expect(on(12, 22), ('1818', 2));
    expect(on(12, 30), ('1956', 9));
  });

  test('rests at commas and longer at the end', () {
    expect(paceOf('LORD,', 200), greaterThan(paceOf('LORD', 200)));
    expect(paceOf('shepherd.”', 200), greaterThan(paceOf('shepherd,”', 200)));
    expect(paceOf('God', 400), lessThan(paceOf('God', 200)));
  });

  test('knows when a book is finished, and in how many days', () {
    const ruth = Book(id: 8, name: 'Ruth', section: '', chapters: 4);
    final read = {(8, 1): 3, (8, 2): 3, (8, 3): 5};
    expect(bookDone(read, ruth), isFalse);
    read[(8, 4)] = 9;
    expect(bookDone(read, ruth), isTrue);
    expect(bookDays(read, ruth), 7);
  });

  test('the jar gives a different note when it can, and keeps them', () {
    const all = [(at: 1, text: 'a'), (at: 2, text: 'b')];
    for (var i = 0; i < 20; i++) {
      expect(shake(all, 1, Random(i))!.at, 2);
    }
    expect(shake([all.first], 1, Random(1))!.at, 1);
    expect(shake(const [], null, Random(1)), isNull);
    expect(readThanks(writeThanks(all)), all);
    expect(readThanks('damaged'), isEmpty);
  });

  test('breaks sticker words so they are as large as they can be', () {
    final (lines, _) = layWords('Do not fear', (s) => s.length * 0.5, 420, 330);
    expect(lines.length, greaterThan(1));
    expect(lines.join(' '), 'Do not fear');
  });

  test('groups an acrostic under its letters', () {
    for (final poem in moments.acrostics) {
      final groups = letterGroups(poem);
      expect(groups.length, greaterThan(15), reason: poem.ref);
      expect(groups.first.$1, 'א', reason: poem.ref);
    }
  });

  test('Siege’s questions hold the words whole and keep to the limit', () {
    for (final tool in siegeTools) {
      final asked = siegeQuestion(moments, tool, r'  What $1 {words}? ');
      expect(asked, contains(r'What $1 {words}?'));
      expect(asked.length, lessThan(600));
    }
  });

  test('the widget’s buttons are understood', () {
    final target = WidgetTarget.read({'open': 'sos:fear'}, repository)!;
    expect((target.open, target.text), (WidgetOpen.sos, 'fear'));
    expect(WidgetTarget.read({'open': 'sos'}, repository), isNull);
    final layout = File(
      'android/app/src/main/res/layout/sos_widget.xml',
    ).readAsStringSync();
    for (final each in moments.sos) {
      expect(layout, contains('@+id/sos_${each.id}"'));
    }
  });

  testWidgets('every page opens without trouble, small and with large text', (
    tester,
  ) async {
    tester.view
      ..devicePixelRatio = 1
      ..physicalSize = const Size(360, 640);
    addTearDown(tester.view.reset);
    tester.platformDispatcher.textScaleFactorTestValue = 1.6;
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
    await tester.runAsync(() => Listening.load(repository));
    Reading.debugUse(
      Reading.read(File('assets/reading.json').readAsStringSync()),
    );
    for (final groups in momentRooms.values) {
      for (final (_, cards) in groups) {
        for (final card in cards) {
          await tester.pumpWidget(
            MaterialApp(
              key: ValueKey(card.key),
              home: momentPage(
                card.key,
                repository: repository,
                settings: settings,
              ),
            ),
          );
          await tester.pump(const Duration(seconds: 1));
          expect(tester.takeException(), isNull, reason: card.key);
          if (const {'night', 'sos', 'rest', 'burn'}.contains(card.key)) {
            expect(find.byType(HelpFirst), findsOneWidget, reason: card.key);
          }
        }
      }
    }
    await tester.pumpWidget(const SizedBox());
  });

  testWidgets('words of danger bring the numbers before anything burns', (
    tester,
  ) async {
    await tester.pumpWidget(
      MaterialApp(
        home: momentPage('burn', repository: repository, settings: settings),
      ),
    );
    expect(find.byType(UrgentHelpCard), findsNothing);
    await tester.enterText(find.byType(TextField), 'I want to die');
    await tester.pump();
    expect(find.byType(UrgentHelpCard), findsOneWidget);
    await tester.scrollUntilVisible(
      find.widgetWithText(FilledButton, 'Burn it'),
      200,
      scrollable: find.byType(Scrollable).first,
    );
    await tester.tap(find.widgetWithText(FilledButton, 'Burn it'));
    await tester.pumpAndSettle();
    expect(find.text('It is gone.'), findsOneWidget);
    // Still offered after the words themselves are gone.
    expect(find.byType(UrgentHelpCard), findsOneWidget);
    expect(find.text('I want to die'), findsNothing);
  });

  testWidgets('a measure in the text opens what it comes to', (tester) async {
    Tapped? opened;
    var verse = 0;
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: VerseTile(
            verse: const Verse(label: '15', english: 'It is 300 cubits long.'),
            textSize: 20,
            showOriginal: false,
            highlighted: false,
            onTap: () => verse++,
            onMeasure: (tapped) => opened = tapped,
          ),
        ),
      ),
    );
    await tester.tapOnText(find.textRange.ofSubstring('300 cubits'));
    expect((opened?.amount, verse), (300, 0));
    await tester.tapOnText(find.textRange.ofSubstring('long'));
    expect(verse, 1);
  });

  testWidgets('one verse at a time ends the chapter and offers the next', (
    tester,
  ) async {
    Passage? to;
    var finished = 0;
    await tester.pumpWidget(
      MaterialApp(
        home: Builder(
          builder: (context) => TextButton(
            onPressed: () async => to = await Navigator.of(context).push(
              MaterialPageRoute(
                builder: (_) => SwipePage(
                  repository: repository,
                  settings: settings,
                  passage: const Passage(19, 117),
                  onFinished: () => finished++,
                ),
              ),
            ),
            child: const Text('open'),
          ),
        ),
      ),
    );
    final psalm = repository.reference('Psalm 117')!;
    expect(psalm.chapter, 117);
    await tester.tap(find.text('open'));
    await tester.pumpAndSettle();
    final many = versesOf(repository, const Passage(19, 117)).length;
    for (var i = 0; i < many; i++) {
      expect(finished, 0);
      await tester.fling(find.byType(PageView), const Offset(-300, 0), 1500);
      await tester.pumpAndSettle();
    }
    expect(finished, 1);
    expect(find.text('That is the whole chapter.'), findsOneWidget);
    await tester.tap(find.byType(FilledButton));
    await tester.pumpAndSettle();
    expect((to?.book, to?.chapter), (19, 118));
  });

  testWidgets('the last page tells what was read and what is next', (
    tester,
  ) async {
    final userData = UserData(sqlite3.openInMemory());
    final book = repository.book(8);
    for (var c = 1; c <= book.chapters; c++) {
      userData.markRead(8, c, at: DateTime(2026, 1, c, 21));
    }
    await tester.pumpWidget(
      MaterialApp(
        home: LastPage(
          repository: repository,
          userData: userData,
          book: book,
        ),
      ),
    );
    expect(find.text('You finished'), findsOneWidget);
    expect(find.text(book.name), findsOneWidget);
    expect(find.textContaining(repository.book(9).name), findsOneWidget);
  });
}
