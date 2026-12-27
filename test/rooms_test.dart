import 'dart:convert';
import 'dart:io';

import 'package:b4l_study_bible/data/bible_repository.dart';
import 'package:b4l_study_bible/device/device.dart';
import 'package:b4l_study_bible/rooms/rest_screen.dart';
import 'package:b4l_study_bible/rooms/rooms.dart';
import 'package:b4l_study_bible/rooms/rooms_page.dart';
import 'package:b4l_study_bible/rooms/rooms_store.dart';
import 'package:b4l_study_bible/rooms/season.dart';
import 'package:b4l_study_bible/settings.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'test_repository.dart';

class _Window implements RoomsWindow {
  _Window(this.heard);

  final void Function(String message) heard;
  final ran = <String>[];
  var inside = false;

  void tell(String what, [Object? value, int? id]) =>
      heard(jsonEncode({'what': what, 'value': value, 'id': id}));

  /// What the page was last told for the question [id].
  Object? answer(int id) {
    final start = 'window.b4lAnswer($id,';
    final script = ran.lastWhere((each) => each.startsWith(start));
    return jsonDecode(script.substring(start.length, script.length - 3));
  }

  @override
  Future<void> close() async {}

  @override
  Widget view() => const SizedBox.expand();

  @override
  Future<Object?> run(String script) async {
    ran.add(script);
    return inside;
  }
}

void main() {
  late BibleRepository repository;
  setUpAll(() => repository = openTestRepository());
  tearDownAll(() => repository.close());

  test('the rooms are the same ones as on the website', () {
    final site = File('web/src/rooms/list.ts').readAsStringSync();
    final theirs = {
      for (final m in RegExp(
        r"^  (world|life|home|daily|sight|make|sober|heart|dads|easy|giveout|wear|parish|tongues|riders|giveback|onair)\('(\w+)', msg\('([^']*)'\), msg\('([^']*)'\)",
        multiLine: true,
      ).allMatches(site))
        '${m[1]}/${m[2]}': (m[3], m[4]),
    };
    final ours = {
      for (final MapEntry(key: wing, value: groups) in roomWings.entries)
        for (final (_, cards) in groups)
          for (final card in cards)
            '$wing/${card.key}': (card.title, card.under),
    };
    expect(ours.length, 220);
    expect(ours, theirs);
  });

  test('the page the app carries finds its pictures and letters', () {
    final page = File('assets/rooms/index.html').readAsStringSync();
    expect(page, contains('b4lRooms'));
    for (final each in RegExp(r'\.\./fonts/[\w-]+\.ttf').allMatches(page)) {
      expect(File('assets/rooms/${each[0]}').existsSync(), isTrue);
    }
  });

  test('a door is open in December and from Palm Sunday', () {
    expect(westernEaster(2027), DateTime.utc(2027, 3, 28));
    expect(seasonAt(DateTime(2026, 12, 3)), (true, 3));
    expect(seasonAt(DateTime(2026, 12, 30)), (true, 25));
    expect(seasonAt(DateTime(2026, 3, 29, 22)), (false, 1));
    expect(seasonAt(DateTime(2026, 4, 6)), (false, 9));
    expect(seasonAt(DateTime(2026, 4, 7)), isNull);
  });

  test('a picture is kept once it has come', () async {
    final folder = Directory.systemTemp.createTempSync('sight');
    addTearDown(() => folder.deleteSync(recursive: true));
    File('${folder.path}/sight/then-1-s.webp')
      ..createSync(recursive: true)
      ..writeAsBytesSync([1, 2]);
    final store = RoomsStore(folder: () async => folder, host: 'nowhere.invalid');
    expect((await store.sight('then-1-s.webp'))!.type, 'image/webp');
    expect(await store.sight('then-2-s.webp'), isNull);
    expect(await store.sight('../settings.json'), isNull);
    // A scene kept before they were mixed again is fetched anew.
    final old = File('${folder.path}/sight/2-scene-sea.mp3')..writeAsBytesSync([1]);
    expect(await store.sight('scene-sea.mp3'), isNull);
    expect(old.existsSync(), isFalse);
    File('${folder.path}/sight/3-scene-sea.mp3').writeAsBytesSync([1, 2]);
    expect((await store.sight('scene-sea.mp3'))!.type, 'audio/mpeg');
  });

  test('a recording is kept with its kind, and dropped', () async {
    final folder = Directory.systemTemp.createTempSync('rooms');
    addTearDown(() => folder.deleteSync(recursive: true));
    final store = RoomsStore(folder: () async => folder);
    await store.keep('voice-1', (
      type: 'audio/webm',
      bytes: Uint8List.fromList([1, 2]),
    ));
    final kept = await store.kept('voice-1');
    expect(kept!.type, 'audio/webm');
    expect(kept.bytes, [1, 2]);
    await store.drop('voice-1');
    expect(await store.kept('voice-1'), isNull);
    expect(() => store.kept('../settings'), throwsFormatException);
    // Nothing but the stories is ever asked of the server.
    expect((await store.api('GET', '/account/me'))['status'], 404);
  });

  test('a recorded story is on the children’s first page', () {
    expect(lastTape(''), isNull);
    expect(lastTape('{"tonight":{"links":[],"tapes":[]}}'), isNull);
    expect(
      lastTape(
        '{"tonight":{"tapes":[{"id":"a","by":"Oma","story":"07"},{"id":"b","by":"Opa","story":"08"}]}}',
      ),
      ('Oma', '07', 'tonight'),
    );
    expect(
      lastTape(
        '{"dad":{"shelf":[{"id":"a","by":"Dad","story":""}]},"tonight":{"tapes":[]}}',
      ),
      ('Dad', '35', 'shelf'),
    );
    expect(
      lastTape(
        '{"dad":{"shelf":[],"nights":[{"by":"Dad","from":""},{"by":"Pop","from":"2026-12-26"}]}}',
      ),
      ('Pop', '35', 'away'),
    );
  });

  testWidgets('a room asks the app, keeps its state and sends the reader on', (
    tester,
  ) async {
    SharedPreferences.setMockInitialValues({
      'prayers':
          '[{"text":"rain","answered":"2026-05-02"},{"text":"sun","answered":""}]',
    });
    final settings = Settings(await SharedPreferences.getInstance());
    final asked = <MethodCall>[];
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
      Device.channel,
      (call) async {
        asked.add(call);
        return switch (call.method) {
          'allowNotifications' => true,
          'steps' => 512,
          _ => null,
        };
      },
    );
    late _Window window;
    Passage? picked;
    await tester.pumpWidget(
      DeviceScope(
        device: const Device(),
        child: MaterialApp(
          home: Builder(
            builder: (context) => TextButton(
              onPressed: () async => picked = await Navigator.of(context).push(
                MaterialPageRoute<Passage>(
                  builder: (_) => RoomsPage(
                    'letters',
                    repository: repository,
                    settings: settings,
                    open: (heard, _) => window = _Window(heard),
                  ),
                ),
              ),
              child: const Text('go'),
            ),
          ),
        ),
      ),
    );
    await tester.tap(find.text('go'));
    await tester.pumpAndSettle();
    window.tell('ready');
    await tester.pump();
    expect(window.ran.single, startsWith('window.b4lRooms({"page":"letters"'));

    final john = repository.books.firstWhere((b) => b.code == 'JHN').id;
    window.tell('verses', {'book': john, 'chapter': 11}, 1);
    window.tell('answered', null, 2);
    window.tell('steps', null, 3);
    window.tell('remind', {
      'key': 'letter-1',
      'at': 1800000000000,
      'title': 'A letter opens today',
      'words': 'x',
    }, 4);
    window.tell('unknown', null, 5);
    await tester.pumpAndSettle();
    final verses = window.answer(1)! as List;
    expect(verses.length, 57);
    expect(verses[34], {'n': 35, 'text': 'Jesus wept.', 'o': 34});
    expect(window.answer(2), [
      {'text': 'rain', 'day': '2026-05-02'},
    ]);
    expect(window.answer(3), 512);
    expect(window.answer(4), true);
    expect(window.answer(5), isNull);
    expect(asked.map((c) => c.method), contains('note'));

    window.tell('save', '{"letters":{}}');
    expect(settings.rooms, '{"letters":{}}');
    window.tell('sabbath', 11510000000000);
    expect(resting(settings), isTrue);
    window.tell('sabbath');
    expect(resting(settings), isFalse);

    // Back closes what covers the room first, and then the room.
    window.inside = true;
    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();
    expect(find.text('go'), findsNothing);
    window.inside = false;
    window.tell('open', {'book': john, 'chapter': 11, 'verse': 35});
    await tester.pumpAndSettle();
    expect(find.text('go'), findsOneWidget);
    expect((picked!.book, picked!.chapter, picked!.verse), (john, 11, 35));
  });

  testWidgets('the rest screen can be ended early', (tester) async {
    SharedPreferences.setMockInitialValues({'sabbath': 4000000000000});
    final settings = Settings(await SharedPreferences.getInstance());
    var read = false;
    await tester.pumpWidget(
      MaterialApp(
        home: Material(
          child: RestScreen(
            repository: repository,
            settings: settings,
            onRead: () => read = true,
          ),
        ),
      ),
    );
    await tester.tap(find.text('Read'));
    expect(read, isTrue);
    await tester.tap(find.text('End the rest early'));
    expect(resting(settings), isFalse);
  });

  test('a room may ask for every part of the site it asks for', () {
    final asks = RegExp(
      '''host\\.(?:api|fetchFile)\\((?:'(?:GET|POST|DELETE)', *)?[`'"](/[a-z]+)''',
    );
    final parts = {
      for (final file in Directory('web/src/rooms').listSync(recursive: true))
        if (file is File && RegExp(r'\.(svelte|ts)$').hasMatch(file.path))
          for (final m in asks.allMatches(file.readAsStringSync())) m[1]!,
    };
    expect(parts, containsAll(['/films', '/tales', '/way']));
    expect(parts.where((part) => !RoomsStore.mayAsk(part)), isEmpty);
    expect(RoomsStore.mayAsk('/films/shown'), isTrue);
    expect(RoomsStore.mayAsk('/account'), isFalse);
  });
}
