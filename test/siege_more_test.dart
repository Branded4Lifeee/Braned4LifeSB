import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:b4l_study_bible/data/bible_repository.dart';
import 'package:b4l_study_bible/settings.dart';
import 'package:b4l_study_bible/siege/siege_courses.dart';
import 'package:b4l_study_bible/siege/siege_engine.dart';
import 'package:b4l_study_bible/siege/siege_library.dart';
import 'package:b4l_study_bible/siege/siege_map.dart';
import 'package:b4l_study_bible/siege/siege_screen.dart';
import 'package:b4l_study_bible/siege/siege_see.dart';
import 'package:b4l_study_bible/siege/siege_sermon.dart';
import 'package:b4l_study_bible/siege/siege_service.dart';
import 'package:b4l_study_bible/siege/siege_spar.dart';
import 'package:b4l_study_bible/siege/siege_study.dart';
import 'package:b4l_study_bible/siege/siege_talk.dart';
import 'package:b4l_study_bible/siege/siege_weigh.dart';
import 'package:b4l_study_bible/siege/voice/gravel.dart';
import 'package:b4l_study_bible/siege/voice/spoken.dart';
import 'package:b4l_study_bible/study/sermons_screen.dart';

import 'siege_test.dart' show FakeServer, freshSettings, still;
import 'test_repository.dart';

const day = 86400000;

/// A page out of sight that a test speaks for.
class FakeWindow implements EngineWindow {
  FakeWindow(this.told, this.lost);
  final void Function(String) told;
  final void Function() lost;
  final ran = <String>[];
  Uri? page;

  void tell(Map<String, Object?> what) => told(jsonEncode(what));

  @override
  Widget view() => const SizedBox.shrink();

  @override
  void open(Uri page) {
    this.page = page;
    if (page.scheme != 'https') return;
    tell({'open': true});
    tell({'voice': {'kept': true, 'state': 'off', 'got': 0, 'saying': null, 'heard': false, 'line': '', 'why': ''}});
    tell({'ready': true});
  }

  @override
  void run(String script) => ran.add(script);
}

Said answer(String text, int at, {List<String> refs = const [], StudyCard? card}) =>
    Said(role: 'assistant', content: text, at: at, refs: refs, card: card);
Conversation talk(String id, int at, String q, List<String> refs, {StudyCard? card}) => Conversation(
  id: id,
  title: q,
  at: at,
  said: [
    Said(role: 'user', content: q, at: at),
    answer('Yes.', at + 1, refs: refs, card: card),
  ],
);

const quiz = {
  'q': 'What is the gospel?',
  'options': ['A rule', 'The power of God', 'A story'],
  'right': 1,
  'why': 'Paul says so.',
  'ref': 'ROM.1.16',
};

void main() {
  test('a card waits longer each time it is known, and starts over when not', () {
    final card = StudyCard.fresh({'q': 'Who?', 'a': 'Ruth', 'ref': 'RUT.1.16'}, 0)!;
    expect(card.due, day);
    expect(card.marked(true, 0).due, 3 * day);
    expect(card.marked(true, 0).marked(true, 0).due, 7 * day);
    expect(card.marked(true, 0).marked(false, 0).due, day);
    expect(StudyCard.fromJson(card.toJson())!.ref, 'RUT.1.16');
    expect(StudyCard.fresh(null, 0), isNull);
    final now = DateTime(2026, 12, 23, 9);
    final later = StudyCard(q: 'a', a: 'b', due: DateTime(2026, 12, 23, 22).millisecondsSinceEpoch);
    final tomorrow = StudyCard(q: 'c', a: 'd', due: DateTime(2026, 12, 24, 1).millisecondsSinceEpoch);
    expect([for (final x in dueNow([talk('a', 1, 'x', [], card: later), talk('b', 1, 'y', [], card: tomorrow)], now)) x.of.id], ['a']);
  });

  test('a question answered wrong comes back the next day, a right one a week later', () {
    final c = Course.fromJson({
      'id': 'c1',
      'title': 'Romans',
      'days': [
        {'ref': 'ROM.1', 'title': 'One', 'aim': '', 'lesson': {'text': 'x', 'quiz': [quiz, quiz]}, 'picked': [1, 0], 'done': 0},
        {'ref': 'ROM.2', 'title': 'Two', 'aim': '', 'picked': []},
      ],
      'recalled': [],
    })!;
    expect(recall(c, 1, 1000), isNull);
    expect(recall(c, 1, day)!.key, '0.1');
    c.recalled.add('0.1');
    expect(recall(c, 1, day), isNull);
    expect(recall(c, 1, 7 * day)!.key, '0.0');
    expect(rightOf(c.days.first.quiz, c.days.first.picked), 1);
    expect(jsonEncode(Course.fromJson(jsonDecode(jsonEncode(c.toJson())))!.toJson()), jsonEncode(c.toJson()));
  });

  test('the map joins what belongs together, and nothing overlaps', () {
    final map = grow([
      talk('a', 1, 'How do I forgive my brother?', ['MAT.18.21']),
      talk('b', 2, 'Is forgiveness the same as trust?', ['MAT.18.35']),
      talk('c', 3, 'What did Ruth do for Naomi?', ['RUT.1.16']),
      talk('d', 4, 'Who was Boaz in the harvest?', ['RUT.2.4']),
      talk('e', 5, 'Why did Naomi return?', ['RUT.1.6']),
    ]);
    expect([for (final c in map.clusters) c.of.length]..sort(), [1, 2, 2]);
    for (final a in map.clusters) {
      for (final b in map.clusters) {
        if (a != b) expect((Offset(a.x, a.y) - Offset(b.x, b.y)).distance, greaterThan(a.r + b.r));
      }
    }
    expect(grow([]).clusters, isEmpty);
  });

  test('settings, the second language and the card go with a conversation', () async {
    final settings = await freshSettings();
    final server = FakeServer()
      ..answer = [
        200,
        {'type': 'done', 'text': 'Grace. [[EPH.2.8]]', 'refs': ['EPH.2.8'], 'card': {'q': 'Saved by what?', 'a': 'Grace', 'ref': 'EPH.2.8'}},
      ]
      ..made = {
        '/translate': (status: 200, body: {'lang': 'es', 'text': 'Gracia.', 'verses': {'EPH.2.8': 'Porque por gracia'}}),
        '/lesson': (status: 429, body: {'error': 'limit', 'left': {'asks': 0, 'sermons': 0}}),
        '/spar': (status: 400, body: {'error': 'crisis'}),
      };
    final siege = Siege(settings: settings, server: server)..saveSettings(library: 'all', study: true, second: 'es');
    await siege.ask('How are we saved?');
    final sent = (server.sent.first as Map)['settings'] as Map;
    expect(sent['library'], 'all');
    expect(sent['study'], isTrue);
    final said = siege.conversation!.said.last;
    await siege.inAnother(said, 'es');
    siege.markCard(said, true);
    final again = Siege(settings: settings, server: server);
    expect(again.library, 'all');
    expect(again.second, 'es');
    final kept = again.conversations.single.said.last;
    expect(kept.refs, ['EPH.2.8']);
    expect(kept.card!.step, 1);
    expect(kept.other!.verses['EPH.2.8'], 'Porque por gracia');
    await expectLater(siege.make('lesson', {}), throwsA(isA<StudioError>().having((e) => e.why, 'why', SiegeError.limit)));
    expect(siege.left!.asks, 0);
    await expectLater(siege.make('spar', {}), throwsA(isA<StudioError>().having((e) => e.crisis, 'crisis', isTrue)));
    await expectLater(siege.make('trial', {}), throwsA(isA<StudioError>().having((e) => e.why, 'why', SiegeError.offline)));
  });

  group('on screen', () {
    late BibleRepository repository;
    late SiegeBible bible;
    setUpAll(() {
      repository = openTestRepository();
      bible = SiegeBible(repository);
    });
    tearDownAll(() => repository.close());

    Future<(Siege, FakeServer)> open(WidgetTester tester, Widget Function(Siege) page, {Map<String, ({int status, Map<String, dynamic> body})> made = const {}, Settings? settings}) async {
      tester.view.physicalSize = const Size(1200, 4000);
      addTearDown(tester.view.reset);
      final server = FakeServer()..made = {...made};
      final siege = Siege(settings: settings ?? await freshSettings(), server: server);
      await tester.pumpWidget(MaterialApp(builder: still, home: page(siege)));
      await tester.pump();
      return (siege, server);
    }

    test('an old writing is never taken for Scripture', () {
      expect(kindOfBook(repository.books.firstWhere((b) => b.code == 'ROM')), isNull);
      expect(fromOutside(['ROM.1.1', 'NOPE.1.1'], bible.book), isEmpty);
      const enoch = Book(id: 1, code: '1EN', name: '1 Enoch', section: 'Pseudepigrapha', chapters: 108);
      expect(fromOutside(['1EN.22.3'], (_) => enoch).values.single, {'1 Enoch'});
    });

    testWidgets('a course is planned, taught and kept', (tester) async {
      final (siege, _) = await open(
        tester,
        (s) => CoursesScreen(siege: s, bible: bible, onGo: (_) {}),
        made: {
          '/course': (status: 200, body: {'title': 'Romans', 'intro': 'Good news.', 'days': [{'ref': 'ROM.1.16', 'title': 'Not ashamed', 'aim': 'See the power'}]}),
          '/lesson': (status: 200, body: {'text': 'Paul is not ashamed.', 'quiz': [quiz], 'credits': []}),
          '/exam': (status: 200, body: {'quiz': [quiz]}),
        },
      );
      await tester.tap(find.text('Teach me Romans'));
      await tester.pump();
      await tester.tap(find.text('Plan 7 days'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Start day 1'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('I have read it. Teach me'));
      await tester.pumpAndSettle();
      expect(find.textContaining('Paul is not ashamed.', findRichText: true), findsOneWidget);
      await tester.tap(find.text('The power of God'));
      await tester.pumpAndSettle();
      expect(find.textContaining('Right. Paul says so.'), findsOneWidget);
      await tester.tap(find.text('Finish day 1'));
      await tester.pumpAndSettle();
      final kept = Courses(siege.settings).list.single;
      expect(kept.finished, 1);
      await tester.tap(find.text('Take the final test'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('A rule'));
      await tester.pumpAndSettle();
      expect(find.text('right out of 1'), findsOneWidget);
    });

    testWidgets('two views are weighed, and nobody votes', (tester) async {
      Map<String, Object?> side(String name) => {'name': name, 'opening': 'We say $name.', 'evidence': [{'ref': 'ROM.5.8', 'says': 'Here.'}], 'cross': 'But why?', 'answer': 'Because.'};
      await open(
        tester,
        (s) => WeighScreen(siege: s, bible: bible, onGo: (_) {}),
        made: {'/trial': (status: 200, body: {'question': 'Free?', 'sides': [side('One'), side('Two')], 'common': 'God saves.', 'plain': 'Grace.', 'stake': 'Hope.'})},
      );
      await tester.tap(find.text('Can a saved person ever be lost?'));
      await tester.pump();
      await tester.tap(find.text('Show me both views'));
      await tester.pumpAndSettle();
      expect(find.text('We say One.'), findsOneWidget);
      await tester.tap(find.text('See the other view'));
      await tester.pumpAndSettle();
      expect(find.text('We say Two.'), findsOneWidget);
      await tester.tap(find.text('What they share').last);
      await tester.pumpAndSettle();
      expect(find.text('God saves.'), findsOneWidget);
    });

    testWidgets('what is confessed everywhere gets a straight answer', (tester) async {
      await open(
        tester,
        (s) => WeighScreen(siege: s, bible: bible, onGo: (_) {}),
        made: {'/trial': (status: 200, body: {'question': 'Is Jesus God?', 'core': 'Yes, He is.', 'evidence': [], 'stake': ''})},
      );
      await tester.enterText(find.byType(TextField), 'Is Jesus God?');
      await tester.pump();
      await tester.tap(find.text('Show me both views'));
      await tester.pumpAndSettle();
      expect(find.text('Yes, He is.'), findsOneWidget);
      expect(find.text('See the other view'), findsNothing);
    });

    testWidgets('an argument is answered and scored', (tester) async {
      final (_, server) = await open(
        tester,
        (s) => SparScreen(siege: s, bible: bible, onGo: (_) {}),
        made: {'/spar': (status: 200, body: {'text': 'Prove it.'})},
      );
      await tester.tap(find.text('The resurrection is just a legend'));
      await tester.pump();
      await tester.tap(find.text('Start'));
      await tester.pumpAndSettle();
      expect(find.text('Prove it.'), findsOneWidget);
      await tester.enterText(find.byType(TextField), 'Five hundred saw Him.');
      await tester.pump();
      await tester.tap(find.text('Answer'));
      await tester.pumpAndSettle();
      server.made['/spar'] = (status: 200, body: {'scripture': 8, 'scriptureWhy': 'Good.', 'kindness': 9, 'kindnessWhy': '', 'best': '', 'stronger': 'Say it slower.', 'verses': []});
      await tester.tap(find.text('Score me now'));
      await tester.pumpAndSettle();
      expect(find.text('Say it slower.'), findsOneWidget);
      // The skeptic's unanswered line is not sent to be scored.
      expect(((server.sent.last as Map)['said'] as List).last, {'who': 'me', 'text': 'Five hundred saw Him.'});
    });

    testWidgets('a picture finds its verse', (tester) async {
      final dot = base64Decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==');
      await open(
        tester,
        (s) => SeeScreen(siege: s, bible: bible, onGo: (_) {}, take: (_) async => dot),
        made: {'/see': (status: 200, body: {'about': 'A sign', 'words': 'God so loved', 'found': [{'ref': 'JHN.3.16', 'text': 'x'}], 'sure': true})},
      );
      await tester.tap(find.text('Take a picture'));
      await tester.pumpAndSettle();
      expect(find.text('“God so loved”'), findsOneWidget);
      expect(find.textContaining('For God so loved the world', findRichText: true), findsOneWidget);
    });

    testWidgets('what was studied is asked again', (tester) async {
      final settings = await freshSettings();
      settings.siegeConversations = jsonEncode([talk('a', 1, 'Ruth?', ['RUT.1.16'], card: const StudyCard(q: 'Who stayed?', a: 'Ruth did.', due: 1)).toJson()]);
      final (siege, _) = await open(tester, (s) => StudyScreen(siege: s, bible: bible, onGo: (_) {}), settings: settings);
      expect(find.text('Ruth did.'), findsNothing);
      await tester.tap(find.text('Show the answer'));
      await tester.pumpAndSettle();
      expect(find.text('Ruth did.'), findsOneWidget);
      await tester.tap(find.text('I knew it'));
      await tester.pumpAndSettle();
      expect(find.text('1 of 1 remembered'), findsOneWidget);
      expect(siege.conversations.single.said.last.card!.step, 1);
    });

    testWidgets('the map opens what was said', (tester) async {
      final settings = await freshSettings();
      settings.siegeConversations = jsonEncode([talk('a', 1, 'How do I forgive?', ['MAT.18.21']).toJson()]);
      await open(tester, (s) => MapScreen(siege: s), settings: settings);
      await tester.tap(find.text('Forgive'));
      await tester.pump();
      expect(find.text('How do I forgive?'), findsOneWidget);
    });

    testWidgets('talking goes round: listen, think, speak, listen', (tester) async {
      tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(const MethodChannel('b4l/device'), (_) async => null);
      late FakeWindow window;
      final engine = SiegeEngine(window: (told, lost) => window = FakeWindow(told, lost), microphone: () async => true);
      final (siege, server) = await open(
        tester,
        (s) => Builder(builder: (context) => TextButton(onPressed: () => talkWithSiege(context, s, engine: engine), child: const Text('go'))),
        made: {'/hear': (status: 200, body: {'text': 'Who is Jesus?'})},
      );
      server.answer = [200, {'type': 'done', 'text': 'The Son of God.'}];
      await tester.tap(find.text('go'));
      await tester.pumpAndSettle();
      expect(window.ran, contains('window.siege.wake()'));
      window.tell({'voice': {'kept': true, 'state': 'ready', 'got': 1}});
      await tester.pumpAndSettle();
      expect(window.ran.last, 'window.siege.ask()');
      window.tell({'heard': base64Encode(Uint8List(8))});
      await tester.pumpAndSettle();
      expect(server.calls, containsAllInOrder(['POST /hear', 'POST /ask']));
      expect(window.ran.last, contains('The Son of God.'));
      final id = siege.conversation!.said.last.at;
      expect(engine.saying, id);
      window.tell({'said': id});
      await tester.pumpAndSettle();
      expect(window.ran.last, 'window.siege.ask()');
      // Nothing heard: it waits for a tap.
      window.tell({'heard': ''});
      await tester.pumpAndSettle();
      expect(find.text('Tap to talk'), findsOneWidget);
      await tester.tap(find.text('End'));
      await tester.pumpAndSettle();
      engine.close();
      expect(window.page!.scheme, 'about');
    });

    testWidgets('in English the app says the answer itself, with no page', (tester) async {
      final gravel = _Said();
      final engine = SiegeEngine(window: (_, _) => throw StateError('no page is wanted'), gravel: gravel);
      SiegeHooks.bible = bible.repository;
      addTearDown(() => SiegeHooks.bible = null);
      late BuildContext context;
      late bool ready;
      await tester.pumpWidget(MaterialApp(home: Scaffold(body: Builder(builder: (c) {
        context = c;
        return TextButton(onPressed: () async => ready = await readyToSpeak(context, engine), child: const Text('go'));
      }))));
      await tester.tap(find.text('go'));
      await tester.pumpAndSettle();
      expect(find.textContaining('126 MB'), findsOneWidget);
      await tester.tap(find.text('Get the voice'));
      await tester.pumpAndSettle();
      expect(ready, isTrue);
      var over = false;
      final said = engine.say(7, 'He says it in [[JHN.3.16]].').then((_) => over = true);
      await tester.pump();
      expect(engine.saying, 7);
      expect(gravel.said.single.text, 'He says it in John three, verse sixteen.');
      expect(over, isFalse);
      engine.hush();
      await said;
      expect(engine.saying, isNull);
      gravel.broken = true;
      await expectLater(engine.say(8, 'Yes.'), throwsA(isA<EngineLost>()));
      expect(engine.saying, isNull);
    });

    testWidgets('a sermon is heard, noted and saved', (tester) async {
      tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(const MethodChannel('b4l/device'), (_) async => null);
      late FakeWindow window;
      final engine = SiegeEngine(window: (told, lost) => window = FakeWindow(told, lost), microphone: () async => true);
      final (siege, _) = await open(
        tester,
        (s) => SermonListenScreen(siege: s, bible: bible, onGo: (_) {}, engine: engine),
        made: {'/outline': (status: 200, body: {'title': 'Eyes on Jesus', 'idea': 'Look up.', 'passage': 'JHN.3.16', 'points': [{'title': 'Step out', 'says': 'He called.', 'ref': null}], 'verses': [], 'live': ['Pray.'], 'ask': []})},
      );
      await tester.pumpAndSettle();
      await tester.tap(find.byType(Checkbox));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Start listening'));
      await tester.pumpAndSettle();
      expect(window.ran.last, 'window.siege.listen()');
      window.tell({'sermon': {'state': 'listening', 'kept': true, 'got': 1, 'behind': 0, 'words': 'Peter walked. ' * 30, 'problem': '', 'why': ''}});
      window.tell({'sermon': {'level': 0.4, 'heard': 125}});
      await tester.pump();
      expect(find.text('2:05'), findsOneWidget);
      // Leaving Siege does not end a sermon.
      engine.close();
      expect(engine.sermon, 'listening');
      window.tell({'sermon': {'state': 'off', 'kept': true, 'got': 1, 'behind': 0, 'words': 'Peter walked. ' * 30, 'problem': '', 'why': ''}});
      await tester.pumpAndSettle();
      await tester.tap(find.text('Make my notes'));
      await tester.pumpAndSettle();
      expect(find.text('Step out'), findsOneWidget);
      await tester.tap(find.text('Save to Sermon notes'));
      await tester.pumpAndSettle();
      expect(sermonsOf(siege.settings).single.text, contains('He called.'));
      engine.close();
    });

    testWidgets('no engine, no voice: Siege stays silent', (tester) async {
      final engine = SiegeEngine(window: (told, lost) => _Broken(lost), microphone: () async => true);
      late bool ready;
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(body: Builder(builder: (context) => TextButton(onPressed: () async => ready = await readyToSpeak(context, engine), child: const Text('go')))),
        ),
      );
      await tester.tap(find.text('go'));
      await tester.pump();
      await tester.pump();
      expect(ready, isFalse);
      expect(find.text('Siege’s voice needs a connection the first time.'), findsOneWidget);
    });
  });
}

class _Said extends Gravel {
  List<Piece> said = const [];
  bool broken = false;
  Completer<void>? _going;
  @override
  Future<void> look() async {}
  @override
  Future<void> say(List<Piece> pieces) async {
    if (broken) throw StateError('no');
    said = pieces;
    await (_going = Completer<void>()).future;
  }

  @override
  void hush() => _going?.complete();
}

class _Broken implements EngineWindow {
  _Broken(this.lost);
  final void Function() lost;
  @override
  void open(Uri page) {
    if (page.scheme == 'https') lost();
  }

  @override
  void run(String script) {}

  @override
  Widget view() => const SizedBox.shrink();
}
