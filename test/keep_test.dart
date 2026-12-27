import 'dart:convert';

import 'package:b4l_study_bible/data/bible_repository.dart';
import 'package:b4l_study_bible/data/user_data.dart';
import 'package:b4l_study_bible/device/device.dart';
import 'package:b4l_study_bible/keep/keep.dart';
import 'package:b4l_study_bible/keep/voices.dart';
import 'package:b4l_study_bible/settings.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:sqlite3/sqlite3.dart';

import 'test_repository.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  late BibleRepository repository;
  setUpAll(() => repository = openTestRepository());
  tearDownAll(() => repository.close());

  test('a tap card opens its verse', () {
    Passage? at(String text) => tapPlaceIn(text, repository.books);
    final john = repository.books.firstWhere((b) => b.code == 'JHN').id;
    final verse = at('https://branded4life.net/t/JHN.3.16')!;
    expect((verse.book, verse.chapter, verse.verse), (john, 3, 16));
    expect(at('https://www.branded4life.net/t/jhn.3')!.verse, isNull);
    expect(at('https://branded4life.net/t/JHN.99'), isNull);
    expect(at('https://branded4life.net/s/abcdefghij'), isNull);
  });

  test('the rooms get what they ask of the app', () async {
    SharedPreferences.setMockInitialValues({});
    final settings = Settings(await SharedPreferences.getInstance());
    final userData = UserData(sqlite3.openInMemory());
    final john = repository.books.firstWhere((b) => b.code == 'JHN').id;
    userData.save(Passage(john, 3, 16), const Mark(highlight: 1, note: 'Yes'));
    userData.save(const Passage(1, 1, 1), const Mark(note: 'Other book'));
    Future<Object?> ask(String what, [Object? value]) => keepFound(
      what,
      value,
      repository: repository,
      settings: settings,
      userData: userData,
    );
    expect(await ask('marks', john), [
      {'chapter': 3, 'verse': 16, 'highlight': 1, 'note': 'Yes'},
    ]);
    expect((await ask('engravings'))! as List, hasLength(100));
    expect(await ask('asset', '../secrets.json'), isNull);
    final font = (await ask('asset', 'fonts/Spectral-Regular.ttf'))! as Map;
    expect(font['type'], 'font/ttf');
    // Posters, shirts and stickers draw with the large engravings.
    for (final size in ['thumb', 'hero']) {
      final picture = (await ask('asset', 'art/$size/063.webp'))! as Map;
      expect(picture['type'], 'image/webp');
      expect(picture['data'], isNotEmpty);
    }
    expect(await ask('links', {'book': john, 'chapter': 3, 'verse': 16}), isA<List>());

    Map<String, Object?> wall(String id, int at) => {
      'id': id,
      'title': 'My wall',
      'data': '{}',
      'at': at,
    };
    await ask('saveWall', wall('a', 1));
    await ask('saveWall', wall('b', 2));
    await ask('saveWall', wall('a', 3));
    expect(await ask('walls'), [wall('a', 3), wall('b', 2)]);
    await ask('dropWall', 'a');
    expect(jsonDecode(settings.walls), [wall('b', 2)]);
    // Without a phone to write with.
    expect(await ask('tag', 'https://branded4life.net/t/JHN.3.16'), 'none');
  });

  test('a card is written by the phone', () async {
    final heard = <MethodCall>[];
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(Device.channel, (call) async {
          heard.add(call);
          return 'done';
        });
    expect(await const Device().writeTag('https://x'), 'done');
    expect((heard.single.method, heard.single.arguments), ('tag', 'https://x'));
  });

  test('verses with a voice are lit once it is let in', () async {
    expect(
      Voices.versesIn({
        'said': [
          {'ok': true, 'book': 58, 'chapter': 3, 'verse': 16},
          {'ok': false, 'book': 58, 'chapter': 3, 'verse': 17},
          {'ok': true, 'book': 58, 'chapter': 4, 'verse': 1},
        ],
      }),
      {(58, 3, 16), (58, 4, 1)},
    );
    final real = Voices.fetch;
    addTearDown(() => Voices.fetch = real);
    var asked = 0;
    Voices.fetch = (_) async {
      asked++;
      return {(58, 3, 16)};
    };
    await Voices.refresh('token');
    await Voices.refresh('token');
    expect(asked, 1);
    expect(Voices.on(const Passage(58, 3)), {16});
    await Voices.refresh('');
    expect(Voices.on(const Passage(58, 3)), isEmpty);
  });
}
