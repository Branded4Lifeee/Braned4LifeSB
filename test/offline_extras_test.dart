import 'dart:io';
import 'dart:typed_data';

import 'package:b4l_study_bible/data/bible_repository.dart';
import 'package:b4l_study_bible/data/meaning.dart';
import 'package:b4l_study_bible/data/merge_writings.dart';
import 'package:b4l_study_bible/study/tyndale_views.dart';
import 'package:b4l_study_bible/offline/downloads.dart';
import 'package:b4l_study_bible/offline/extras.dart';
import 'package:b4l_study_bible/offline/offline_screen.dart';
import 'package:b4l_study_bible/reader/display_sheet.dart';
import 'package:b4l_study_bible/settings.dart';
import 'package:b4l_study_bible/sound/scenes.dart';
import 'package:b4l_study_bible/sound/sounds.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:sqlite3/sqlite3.dart';

import 'sound_test.dart' show FakeSounds;

void main() {
  late Directory release;
  late File bible;
  late File kjv;
  late Directory folder;
  var online = true;
  var damaged = false;
  final asked = <String>[];

  // The real pack, and a repository that carries only the King James.
  setUpAll(() {
    release = Directory.systemTemp.createTempSync('extras');
    final run = Process.runSync(
      'python3',
      ['tool/build_extras.py', release.path],
      environment: {'PYTHONDONTWRITEBYTECODE': '1'},
    );
    expect(run.exitCode, 0, reason: '${run.stderr}');
    File unpack(String name) => File(
      '${release.path}/$name',
    )..writeAsBytesSync(gzip.decode(File('assets/$name.gz').readAsBytesSync()));
    bible = unpack('bible.db');
    mergeWritings(bible.path, unpack('writings.db').path);
    kjv = unpack('kjv.db');
  });
  tearDownAll(() => release.deleteSync(recursive: true));

  setUp(() {
    folder = Directory.systemTemp.createTempSync('phone');
    online = true;
    damaged = false;
    asked.clear();
  });
  tearDown(() => folder.deleteSync(recursive: true));

  Future<Uint8List?> fetch(
    Uri address, {
    int? from,
    int? length,
    void Function(int received, int? total)? onProgress,
  }) async {
    asked.add(address.pathSegments.last);
    expect(address.path, contains('/releases/download/extras-2/'));
    if (!online) throw const SocketException('offline');
    final bytes = File(
      '${release.path}/${address.pathSegments.last}',
    ).readAsBytesSync();
    if (from == null) return bytes;
    final part = Uint8List.fromList(bytes.sublist(from, from + length!));
    if (damaged) part[0] ^= 1;
    return part;
  }

  Extras extras() => Extras(folder: () async => folder, fetch: fetch);

  BibleRepository open() => BibleRepository(
    sqlite3.open(bible.path, mode: OpenMode.readOnly),
    sqlite3.open(kjv.path, mode: OpenMode.readOnly),
  );

  test('every sound is either in the app or in the pack', () {
    final all = {
      for (final file in Directory('assets/sounds').listSync())
        if (file.path.endsWith('.mp3'))
          file.uri.pathSegments.last.replaceFirst('.mp3', ''),
    };
    expect({...Extras.soundsInApp, ...Extras.sounds}, all);
    expect(Extras.soundsInApp.intersection(Extras.sounds), isEmpty);
    final carried = RegExp(
      r'- assets/sounds/([a-z0-9-]+)\.mp3',
    ).allMatches(File('pubspec.yaml').readAsStringSync());
    expect({for (final each in carried) each[1]}, Extras.soundsInApp);
  });

  test('a translation is read once fetched, and let go when removed', () async {
    final store = extras();
    final repository = open()..extras = store;
    addTearDown(repository.close);
    final john = Passage(
      repository.books.firstWhere((book) => book.code == 'JHN').id,
      3,
      16,
    );
    expect(repository.carries(Translation.kjv), isTrue);
    expect(repository.translated(Translation.kjv, john)[16], isNotEmpty);
    expect(repository.has(Translation.german), isFalse);
    expect(repository.translated(Translation.german, john), isEmpty);

    await store.get('bible/german');
    expect(repository.has(Translation.german), isTrue);
    expect(
      repository.translated(Translation.german, john)[16],
      startsWith('Also hat Gott die Welt geliebt'),
    );
    // Opened again without a connection, it is still there.
    online = false;
    final later = extras();
    await later.scan();
    final again = open()..extras = later;
    addTearDown(again.close);
    expect(again.has(Translation.german), isTrue);

    await store.remove(['bible/german']);
    expect(repository.has(Translation.german), isFalse);
    expect(repository.translated(Translation.german, john), isEmpty);
  });

  test('the parts of study are used once fetched', () async {
    final store = extras();
    final repository = open()..extras = store;
    addTearDown(repository.close);
    int book(String code) =>
        repository.books.firstWhere((book) => book.code == code).id;
    final john = Passage(book('JHN'), 3, 16);
    final study = repository.study;
    expect(StudyExtra.values.where(repository.canFetch), StudyExtra.values);
    expect(study.fuller(john), isNull);
    expect(study.define('Aaron').map((e) => e.source), ['Easton']);
    expect(repository.tyndale.notesAt(john), isEmpty);
    expect(repository.page.oldVerse('tyndale', john), isEmpty);
    // Without its file, the search by meaning is not there, and says so.
    MeaningIndex.extras = store;
    addTearDown(() => MeaningIndex.extras = null);
    online = false;
    expect(await MeaningIndex.shared(), isNull);
    online = true;
    expect(await MeaningIndex.shared(fetch: false), isNull);

    for (final each in StudyExtra.values) {
      final bytes = await store.get(each.file);
      expect(await bytes.length(), greaterThan(1000000));
    }
    expect(StudyExtra.values.where(repository.canFetch), isEmpty);
    expect(study.fuller(john), isNotEmpty);
    expect(study.define('Aaron').map((e) => e.source), ['Easton', 'Smith']);
    final terms = study.dictionary('aa');
    expect(terms.map((e) => e.source).toSet(), {'Easton', 'Smith'});
    expect(repository.tyndale.notesAt(john), isNotEmpty);
    expect(repository.page.oldVerse('tyndale', john), isNotEmpty);
    expect(await MeaningIndex.shared(fetch: false), isNotNull);

    await store.remove([for (final each in StudyExtra.values) each.file]);
    expect(study.fuller(john), isNull);
    expect(repository.tyndale.notesAt(john), isEmpty);
  });

  testWidgets('a page fetches what it needs, and says when it cannot', (
    tester,
  ) async {
    final repository = open()..extras = extras();
    addTearDown(repository.close);
    online = false;
    await tester.pumpWidget(
      MaterialApp(home: ArticlesScreen(repository: repository)),
    );
    Future<void> settle() async {
      await tester.runAsync(
        () => Future<void>.delayed(const Duration(seconds: 1)),
      );
      await tester.pump();
    }

    await settle();
    expect(find.textContaining('needs the internet'), findsOneWidget);
    online = true;
    await tester.runAsync(() async {
      await tester.tap(find.text('Try again'));
      await Future<void>.delayed(const Duration(seconds: 1));
    });
    await tester.pump();
    expect(find.textContaining('needs the internet'), findsNothing);
    expect(find.textContaining('articles from the Tyndale'), findsOneWidget);
  });

  test('nothing is kept from a failed or damaged download', () async {
    final store = extras();
    online = false;
    await expectLater(store.get('sound/rain'), throwsA(isA<ExtraProblem>()));
    online = true;
    damaged = true;
    await expectLater(store.get('sound/rain'), throwsA(isA<ExtraProblem>()));
    expect(store.hasSound('rain'), isFalse);
    damaged = false;
    await store.get('sound/rain');
    expect(store.hasSound('rain'), isTrue);
    expect(
      await store.here('sound/rain')!.readAsBytes(),
      File('assets/sounds/rain.mp3').readAsBytesSync(),
    );
  });

  test('a loop comes in when it has been fetched, unless it is late', () async {
    final scenes = Scenes.parse(File('assets/scenes.json').readAsStringSync());
    final out = FakeSounds();
    final store = extras();
    final sounds = FetchedSounds(out, store);
    await sounds.beds({'rain': 0.5}, scenes);
    expect(out.now, isEmpty);
    await store.get('sound/rain');
    await pumpEventQueue();
    expect(out.now, {'rain': 0.5});

    await sounds.beds({'wind': 0.5}, scenes);
    await sounds.beds({}, scenes);
    await store.get('sound/wind');
    await pumpEventQueue();
    expect(out.now, isEmpty);
  });

  testWidgets('choosing a translation fetches it, then shows it', (
    tester,
  ) async {
    SharedPreferences.setMockInitialValues({});
    final settings = Settings(await SharedPreferences.getInstance());
    final repository = open()..extras = extras();
    addTearDown(repository.close);
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: DisplaySheet(settings: settings, repository: repository),
        ),
      ),
    );
    Future<void> choose() async {
      final chip = find.text('German: Luther 1912');
      await tester.ensureVisible(chip);
      await tester.runAsync(() async {
        await tester.tap(chip);
        await Future<void>.delayed(const Duration(seconds: 1));
      });
      await tester.pump();
    }

    online = false;
    await choose();
    expect(settings.beside, isNull);
    expect(find.textContaining("Couldn't download"), findsOneWidget);
    online = true;
    await choose();
    expect(settings.beside, Translation.german);
    expect(find.textContaining("Couldn't download"), findsNothing);
  });

  testWidgets('the downloads page lists them', (tester) async {
    final store = extras();
    final repository = open()..extras = store;
    addTearDown(repository.close);
    await tester.runAsync(() => store.get('bible/french'));
    await tester.pumpWidget(
      MaterialApp(
        home: OfflineScreen(
          repository: repository,
          downloads: Downloads(extras: store),
        ),
      ),
    );
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 300)),
    );
    await tester.pump();
    await tester.scrollUntilVisible(
      find.text('Sounds and hymns'),
      200,
      scrollable: find.byType(Scrollable).first,
    );
    expect(find.text('Remove'), findsOneWidget);
  });
}
