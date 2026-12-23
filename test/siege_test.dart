import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:b4l_study_bible/data/bible_repository.dart';
import 'package:b4l_study_bible/settings.dart';
import 'package:b4l_study_bible/siege/siege_answer.dart';
import 'package:b4l_study_bible/siege/siege_brain.dart';
import 'package:b4l_study_bible/siege/siege_screen.dart';
import 'package:b4l_study_bible/siege/siege_service.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'test_repository.dart';

/// A server that answers from a script.
class FakeServer implements SiegeServer {
  FakeServer({this.status = const {'on': true, 'signedIn': false, 'left': {'asks': 3, 'sermons': 0}}});

  Map<String, Object?> status;
  List<Object> answer = const [];
  final calls = <String>[];
  final sent = <Object>[];

  @override
  Future<({int status, Map<String, dynamic> body})?> call(String method, String path, {String? token, Object? body}) async {
    calls.add('$method $path');
    if (path == '/status') return (status: 200, body: Map<String, dynamic>.from(status));
    return (status: 200, body: <String, dynamic>{});
  }

  /// What a studio call answers, by its path.
  Map<String, ({int status, Map<String, dynamic> body})> made = {};

  @override
  Future<({int status, Map<String, dynamic> body})?> post(String path, {Object? json, Uint8List? bytes, String type = '', Map<String, String>? query, String? token}) async {
    calls.add('POST $path');
    if (json != null) sent.add(json);
    return made[path];
  }

  @override
  Stream<Object> events(String path, Object body, {String? token}) async* {
    calls.add('POST $path');
    sent.add(body);
    for (final e in answer) {
      yield e;
    }
  }
}

/// The brain keeps moving; with less motion asked for it stands still, so pages settle.
Widget still(BuildContext context, Widget? child) =>
    MediaQuery(data: MediaQuery.of(context).copyWith(disableAnimations: true), child: child!);

Future<Settings> freshSettings() async {
  SharedPreferences.setMockInitialValues({});
  return Settings(await SharedPreferences.getInstance());
}

void main() {
  test('suggested next questions are kept with the answer', () {
    expect(nextQuestions(['What is faith?', ' ', 3, 'Why?', 'How?', 'More?']), ['What is faith?', 'Why?', 'How?']);
    expect(nextQuestions(null), isEmpty);
    final said = Said(role: 'assistant', content: 'Grace.', at: 1, next: const ['What is faith?']);
    expect(Said.fromJson(said.toJson())!.next, ['What is faith?']);
    expect(Said.fromJson({'role': 'assistant', 'content': 'Old answer', 'at': 2})!.next, isEmpty);
  });


  group('answers read like the website', () {
    test('paragraphs, items, headings, chips and quotes', () {
      final blocks = blocksOf(
        '## Love\n'
        'God **so** loved the world [[JHN.3.16]].\n'
        '\n'
        '[[q:ROM.8.28-30]]\n'
        '- The word [[w:G26]]\n'
        '1. A second point',
      );
      expect([for (final b in blocks) b.kind], [
        BlockKind.heading,
        BlockKind.paragraph,
        BlockKind.quote,
        BlockKind.item,
        BlockKind.item,
      ]);
      expect(blocks[1].parts.whereType<RefPart>().single.ref, 'JHN.3.16');
      expect(blocks[1].parts.whereType<TextPart>().where((p) => p.bold).single.text, 'so');
      expect(blocks[2].ref, 'ROM.8.28-30');
      expect(blocks[3].parts.whereType<WordPart>().single.strong, 'G26');
    });

    test('a quote inside a sentence follows the sentence', () {
      final blocks = blocksOf('As Paul says [[q:ROM.8.28]] we know this.');
      expect(blocks.map((b) => b.kind), [BlockKind.paragraph, BlockKind.quote]);
      expect(blocks.first.parts.whereType<RefPart>().single.ref, 'ROM.8.28');
    });

    test('references, ranges and whole chapters', () {
      expect(parseRef('JHN.3.16'), (code: 'JHN', c1: 3, v1: 16, c2: 3, v2: 16));
      expect(parseRef('ROM.8.28-30'), (code: 'ROM', c1: 8, v1: 28, c2: 8, v2: 30));
      expect(parseRef('ROM.8.38-9.2'), (code: 'ROM', c1: 8, v1: 38, c2: 9, v2: 2));
      expect(parseRef('PSA.23'), (code: 'PSA', c1: 23, v1: null, c2: 23, v2: null));
      expect(parseRef('1CO.13.4'), (code: '1CO', c1: 13, v1: 4, c2: 13, v2: 4));
      expect(parseRef('John 3:16'), isNull);
    });

    test('plain text names the passages', () {
      expect(
        plainTextOf('See **this**: [[JHN.3.16]] and [[w:G26]]', (r) => r == 'JHN.3.16' ? 'John 3:16' : r),
        'See this: John 3:16 and G26',
      );
    });
  });

  group('the brain', () {
    test('lights the part for what Siege is doing', () {
      expect(brainStageOf(null), BrainStage.deciding);
      expect(brainStageOf('Reading {ref}…'), BrainStage.reading);
      expect(brainStageOf('Searching the Bible for “{words}”…'), BrainStage.searching);
      expect(brainStageOf('Looking at the Hebrew of {ref}…'), BrainStage.words);
      expect(brainStageOf('Checking cross-references for {ref}…'), BrainStage.checking);
      expect(brainStageOf('Reading {ref}…', writing: true), BrainStage.writing);
    });

    test('is the same brain as on the website', () {
      // What the website's code gives for the same seeds (web/src/lib/siege/brain.ts).
      final r = brainRandom(7);
      late ({Vec p, Vec n, double groove}) place;
      for (var i = 0; i <= 1234; i++) {
        place = brainPlace(r);
        r();
      }
      expect(place.p.$1, closeTo(-0.95386057, 1e-6));
      expect(place.p.$2, closeTo(0.25982969, 1e-6));
      expect(place.p.$3, closeTo(-0.10225046, 1e-6));
      final (area, weight, _, _) = brainAreasAt(place.p);
      expect(brainAreas[area].code, 'read');
      expect(weight, closeTo(0.51922475, 1e-6));
      final net = brainNeurons(320, 45);
      expect(net.nodes, hasLength(491));
      expect(net.branches.map((b) => b.links.length).take(6), [45, 45, 21, 28, 28, 38]);
      expect(brainTracts(), hasLength(69));
      expect(brainRoute(3, 19), [0, 39, 7]);
    });

    test('lights only the areas that work, and lets them fade', () {
      final mind = Mind()..setStage(BrainStage.deciding);
      String lit() => [for (final i in mind.lit(20)) brainAreas[i].code].join(' ');
      var now = 0.0;
      void run(double seconds) {
        for (final end = now + seconds; now < end; now += 0.05) {
          mind.step(now);
        }
      }

      run(1);
      expect(lit(), 'think');
      mind.fire(const Fired('t1', start: true, areas: ['words', 'grammar']));
      run(1.5);
      expect(lit(), 'think words grammar');
      mind.fire(const Fired('t2', start: true, areas: ['connect'], from: ['t1']));
      mind.fire(const Fired('t1', start: false));
      run(4);
      expect(lit(), 'think connect');
      expect(mind.used, isNotEmpty);
      mind
        ..fire(const Fired('t2', start: false))
        ..setStage(BrainStage.idle);
      run(6);
      expect(lit(), isEmpty);
    });

    test('an older server names no areas, so its line says which', () {
      expect(Fired.of({'id': 't1', 'state': 'start', 'text': 'Looking at the Hebrew of {ref}…'}).areas, ['words', 'grammar']);
      expect(Fired.of({'id': 't1', 'state': 'start', 'areas': ['whole', 'nothing']}).areas, ['whole']);
    });

    testWidgets('names every area at work', (tester) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(
            body: SiegeBrain(
              stage: BrainStage.deciding,
              fired: [
                Fired('t1', start: true, areas: ['read']),
                Fired('t2', start: true, areas: ['connect'], from: ['t1']),
              ],
            ),
          ),
        ),
      );
      for (var i = 0; i < 30; i++) {
        await tester.pump(const Duration(milliseconds: 100));
      }
      expect(find.bySemanticsLabel('Thinking · Reading · Connecting'), findsOneWidget);
      await tester.pumpWidget(const MaterialApp(home: Scaffold(body: SiegeBrain(stage: BrainStage.idle))));
      await tester.pump(const Duration(milliseconds: 500));
      expect(find.bySemanticsLabel(RegExp('Reading')), findsNothing);
    });
  });

  group('Siege on the phone', () {
    test('asks, keeps the answer and the count left', () async {
      final settings = await freshSettings();
      final server = FakeServer()
        ..answer = [
          200,
          {'type': 'status', 'text': 'Reading {ref}…', 'values': {'ref': 'John 3'}},
          {'type': 'delta', 'text': 'God loves'},
          {'type': 'done', 'text': 'God loves the world [[JHN.3.16]].', 'left': {'asks': 2, 'sermons': 0}, 'credits': ['KJV']},
        ];
      final siege = Siege(settings: settings, server: server);
      await siege.loadStatus();
      expect(siege.on, isTrue);
      siege.open(from: (ref: 'JHN.3.16', name: 'John 3:16'));
      await siege.ask('What does John 3:16 mean?');
      final said = siege.conversation!.said;
      expect(said.map((s) => s.role), ['user', 'assistant']);
      expect(said.last.content, contains('[[JHN.3.16]]'));
      expect(siege.left!.asks, 2);
      expect(siege.busy, isFalse);
      expect((server.sent.single as Map)['from'], 'JHN.3.16');

      // Kept on the phone for next time.
      final again = Siege(settings: settings, server: server);
      expect(again.conversations.single.said, hasLength(2));
    });

    test('a finished sermon plan is kept in the history', () async {
      final settings = await freshSettings();
      final server = FakeServer()
        ..answer = [
          200,
          {'type': 'delta', 'text': '## Love that '},
          {'type': 'done', 'text': '## Love that gives\nGod so loved the world [[JHN.3.16]].', 'credits': ['KJV']},
        ];
      final siege = Siege(settings: settings, server: server);
      await siege.planSermon(topic: 'Love', passage: 'John 3', audience: 'church', minutes: 25);
      final c = siege.conversations.single;
      expect(c.title, 'Love that gives');
      expect(c.said.map((s) => s.sermon), [true, true]);
      expect(c.said.first.content, 'John 3 · Love');

      // Kept on the phone for next time.
      final again = Siege(settings: settings, server: server);
      expect(again.conversations.single.said.first.sermon, isTrue);
      expect((server.sent.single as Map).containsKey('kind'), isFalse);
    });

    test('a small group guide is asked for by kind', () async {
      final settings = await freshSettings();
      final server = FakeServer()
        ..answer = [
          200,
          {'type': 'done', 'text': '## Hope that holds\n## Welcome\nWhat gives you hope?'},
        ];
      await Siege(settings: settings, server: server).planSermon(topic: 'Hope', passage: '', audience: 'small group', minutes: 60, group: true);
      expect((server.sent.single as Map)['kind'], 'group');
    });

    test('keeps what each thread did, for the brain', () async {
      final settings = await freshSettings();
      final server = FakeServer()
        ..answer = [
          200,
          {'type': 'thread', 'id': 't1', 'state': 'start', 'text': 'Reading {ref}…'},
          {'type': 'thread', 'id': 't2', 'state': 'start', 'text': '', 'areas': ['connect', 'whole'], 'from': ['t1']},
          {'type': 'thread', 'id': 't1', 'state': 'end'},
          {'type': 'done', 'text': 'Yes.'},
        ];
      final siege = Siege(settings: settings, server: server);
      await siege.ask('Two at once?');
      expect([for (final f in siege.fired) (f.id, f.start)], [('t1', true), ('t2', true), ('t1', false)]);
      expect(siege.fired[0].areas, ['read']);
      expect(siege.fired[1].areas, ['connect', 'whole']);
      expect(siege.fired[1].from, ['t1']);

      // The paths it used are kept on the phone.
      siege.paths['read-think'] = 3;
      siege.keepPaths();
      expect(Siege(settings: settings, server: server).paths, {'read-think': 3});
      final first = siege.fired;
      await siege.ask('And again?');
      expect(identical(siege.fired, first), isFalse);
    });

    test('a refusal at the limit says so', () async {
      final settings = await freshSettings();
      final server = FakeServer()
        ..answer = [
          429,
          {'error': 'limit', 'left': {'asks': 0, 'sermons': 0}},
        ];
      final siege = Siege(settings: settings, server: server);
      await siege.ask('One more?');
      expect(siege.error, SiegeError.limit);
      expect(siege.left!.asks, 0);
    });

    test('no connection is told apart from a server error', () async {
      final settings = await freshSettings();
      final siege = Siege(settings: settings, server: _Offline());
      await siege.ask('Hello?');
      expect(siege.error, SiegeError.offline);
    });

    test('with no connection, Siege lite answers from the phone', () async {
      final settings = await freshSettings();
      final siege = Siege(settings: settings, server: _Offline())..lite = (q) async => 'Lite: $q';
      await siege.ask('Who was Aaron?');
      expect(siege.error, isNull);
      final said = siege.conversation!.said;
      expect(said.last.lite, isTrue);
      expect(said.last.content, 'Lite: Who was Aaron?');
      expect(Said.fromJson(said.last.toJson())!.lite, isTrue);
    });

    test('with offline Siege downloaded, it writes the answer on the phone', () async {
      final settings = await freshSettings();
      final siege = Siege(settings: settings, server: _Offline())
        ..offline = ((q) => Stream.fromIterable(['Grace ', 'Grace is God’s gift [[EPH.2.8]].']))
        ..lite = (q) async => 'not used';
      await siege.ask('What is grace?');
      final last = siege.conversation!.said.last;
      expect(last.device, isTrue);
      expect(last.lite, isFalse);
      expect(last.content, 'Grace is God’s gift [[EPH.2.8]].');
      expect(Said.fromJson(last.toJson())!.device, isTrue);
    });

    test('if offline Siege fails, Siege lite answers instead', () async {
      final settings = await freshSettings();
      final siege = Siege(settings: settings, server: _Offline())
        ..offline = ((q) => Stream<String>.error(StateError('no')))
        ..lite = (q) async => 'Lite';
      await siege.ask('What is grace?');
      expect(siege.conversation!.said.last.lite, isTrue);
    });

    test('Siege stays on offline once the server said so', () async {
      final settings = await freshSettings();
      settings.siegeOn = true;
      expect(Siege(settings: settings, server: _Offline()).on, isTrue);
    });

    test('settings stay on the phone', () async {
      final settings = await freshSettings();
      Siege(settings: settings, server: FakeServer()).saveSettings(tradition: 'baptist', length: 'short', memory: false);
      final again = Siege(settings: settings, server: FakeServer());
      expect(again.tradition, 'baptist');
      expect(again.length, 'short');
      expect(again.memory, isFalse);
    });
  });

  group('on screen', () {
    late BibleRepository repository;
    setUpAll(() => repository = openTestRepository());
    tearDownAll(() => repository.close());

    testWidgets('an answer shows the real verse and opens the reader', (tester) async {
      final settings = await freshSettings();
      final server = FakeServer()
        ..answer = [
          200,
          {'type': 'done', 'text': 'He gave his Son.\n\n[[q:JHN.3.16]]\n\nSee also [[ROM.5.8]].', 'left': {'asks': 2, 'sermons': 0}},
        ];
      final siege = Siege(settings: settings, server: server);
      await siege.loadStatus();
      Passage? went;
      await tester.pumpWidget(
        MaterialApp(
          builder: still,
          home: SiegeScreen(siege: siege, repository: repository, onGo: (p) => went = p),
        ),
      );
      await tester.enterText(find.byType(TextField), 'Why did Jesus come?');
      await tester.tap(find.byTooltip('Send'));
      await tester.pumpAndSettle();

      expect(find.text('He gave his Son.'), findsOneWidget);
      // John 3:16 comes from the app's own Bible, not from the server.
      expect(find.textContaining('For God so loved the world', findRichText: true), findsOneWidget);
      expect(find.textContaining('Romans 5:8', findRichText: true), findsWidgets);
      expect(find.text('2 questions left today'), findsOneWidget);

      await tester.tap(find.text('John 3:16').first);
      await tester.pumpAndSettle();
      if (went == null) {
        await tester.tap(find.text('Open in reader'));
        await tester.pumpAndSettle();
      }
      expect(went?.chapter, 3);
    });

    testWidgets('the Ask Siege button shows only while Siege is on', (tester) async {
      final settings = await freshSettings();
      final server = FakeServer(status: {'on': false});
      final siege = Siege(settings: settings, server: server);
      Siege.current = siege;
      SiegeHooks.bible = repository;
      SiegeHooks.go = (_) {};
      addTearDown(() {
        Siege.current = null;
        SiegeHooks.bible = null;
        SiegeHooks.go = null;
      });
      await tester.pumpWidget(const MaterialApp(builder: still, home: Scaffold(body: AskSiegeButton())));
      expect(find.byTooltip('Ask Siege'), findsNothing);

      server.status = {'on': true};
      await siege.loadStatus();
      await tester.pump();
      await tester.tap(find.byTooltip('Ask Siege'));
      await tester.pumpAndSettle();
      expect(find.byType(SiegeScreen), findsOneWidget);
    });
  });
}

class _Offline implements SiegeServer {
  @override
  Future<({int status, Map<String, dynamic> body})?> post(String path, {Object? json, Uint8List? bytes, String type = '', Map<String, String>? query, String? token}) async => null;

  @override
  Future<({int status, Map<String, dynamic> body})?> call(String method, String path, {String? token, Object? body}) async => null;

  @override
  Stream<Object> events(String path, Object body, {String? token}) => Stream.error(const SocketExceptionLike());
}

class SocketExceptionLike implements Exception {
  const SocketExceptionLike();
}
