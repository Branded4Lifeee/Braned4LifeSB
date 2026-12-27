import 'dart:async';
import 'dart:io';
import 'dart:math' as math;

import 'package:flutter/foundation.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:b4l_study_bible/siege/voice/clean.dart';
import 'package:b4l_study_bible/siege/voice/gravel.dart';
import 'package:b4l_study_bible/siege/voice/gravel_maker.dart';
import 'package:b4l_study_bible/siege/voice/gravel_store.dart';
import 'package:b4l_study_bible/siege/voice/spoken.dart';

final look = Lookups(
  name: (r) => r == '1CO.13.4-7' ? '1 Corinthians 13:4–7' : 'John 3:16',
  verse: (_) => 'For God so loved the world.',
  word: (_) => 'agape',
);

class FakeStore extends GravelStore {
  FakeStore(this.at, {this.here = true}) : super(folder: () async => at);
  final Directory at;
  bool here;
  @override
  Future<bool> kept() async => here;
  @override
  Future<void> fetch(void Function(double got) told) async {
    told(0.5);
    here = true;
  }
}

class FakeMaker implements GravelMaker {
  final asked = <String>[];
  Completer<void>? hold;
  bool closed = false;
  @override
  Future<Float32List> make(String text) async {
    asked.add(text);
    await hold?.future;
    if (text == 'Broken.') throw StateError('no');
    return Float32List(24000)..fillRange(0, 24000, 0.1);
  }

  @override
  void close() => closed = true;
}

class FakeOut implements SpeechOut {
  final played = <int>[];
  int stopped = 0;
  Completer<void>? going;
  bool wait = false;
  @override
  Future<void> play(String path) async {
    played.add(await File(path).length());
    if (wait) await (going = Completer<void>()).future;
  }

  @override
  Future<void> stop() async {
    stopped++;
    going?.complete();
  }
}

void main() {
  // The same as web/tests/siege-voice.test.ts, "Gravel".
  test('each sentence is said whole, in words, with a stop after it', () {
    final list = piecesOf(
      '## Love\n**Paul** says so in [[1CO.13.4-7]]. The word is [[w:G26]]. He wrote it about 55, to “the church”—all of it!\n[[q:JHN.3.16]]',
      look,
    );
    expect(list.map((p) => p.text), [
      'Love.',
      'Paul says so in First Corinthians thirteen, verses four to seven.',
      'The word is agape.',
      'He wrote it about fifty-five, to the church, all of it!',
      'John three, verse sixteen.',
      'For God so loved the world.',
    ]);
    expect(list.map((p) => p.rest).reduce(math.min), 0.6);
  });

  test('only what is too long is cut, and no digits or marks are left', () {
    final list = piecesOf(
      '${'He walked on the water, and looked at the wind, ' * 12}and sank (3 times).',
      look,
    );
    expect(list.map((p) => p.text.length).reduce(math.max), lessThan(173));
    expect(list.first.rest, 0.26);
    for (final p in list) {
      expect(p.text, matches(RegExp(r'^[A-Z][^\d*#()"“”]*[.!?]$')));
    }
  });

  test('numbers are read as words', () {
    expect(
      inWords(
        'In 1611, 2,000 men; the 21st day, 3.5 cubits, 40-50%, 1905, 1000 years',
      ),
      'In sixteen eleven, two thousand men; the twenty-first day, three point five cubits, forty to fifty percent, nineteen oh five, one thousand years',
    );
    expect(
      inWords('1200 years, 603,550 men, the 12th'),
      'one thousand two hundred years, six hundred three thousand five hundred fifty men, the twelfth',
    );
    expect(
      sentences('St. Paul wrote it. Then he left.'),
      ['St. Paul wrote it.', 'Then he left.'],
    );
  });

  test('a breath is taken out of a pause, and a comma given its time', () {
    Float32List tone(double s) => Float32List.fromList([
      for (var i = 0; i < s * gravelRate; i++)
        0.3 * math.sin(2 * math.pi * 110 * i / gravelRate),
    ]);
    final random = math.Random(1);
    Float32List noise(double s, double by) => Float32List.fromList([
      for (var i = 0; i < s * gravelRate; i++)
        by * (random.nextDouble() * 2 - 1),
    ]);
    Float32List join(List<Float32List> all) =>
        Float32List.fromList([for (final each in all) ...each]);
    final y = cleanSpeech(
      join([
        noise(0.3, 0.0002),
        tone(1),
        noise(0.1, 0.0002),
        noise(0.3, 0.02),
        noise(0.1, 0.0002),
        tone(1),
        noise(0.2, 0.0002),
      ]),
      'One.',
    );
    expect(y.length / gravelRate, closeTo(2.56, 0.05));
    final middle = y.sublist((gravelRate * 1.15).round(), (gravelRate * 1.4).round());
    expect(middle.reduce(math.max), lessThan(0.0001));
    final short = join([tone(1), noise(0.12, 0.0001), tone(1)]);
    expect(
      (cleanSpeech(short, 'One, two.').length -
              cleanSpeech(short, 'One two.').length) /
          gravelRate,
      closeTo(0.14, 0.005),
    );
    expect(cleanSpeech(Float32List(0), 'x'), isEmpty);
    expect(wavOf(Float32List(24000), 0.5).length, 44 + 36000 * 2);
  });

  group('speaking', () {
    late Directory folder;
    late FakeMaker maker;
    late FakeOut out;
    late Gravel gravel;
    setUp(() async {
      folder = await Directory.systemTemp.createTemp('gravel');
      maker = FakeMaker();
      out = FakeOut();
      gravel = Gravel(
        store: FakeStore(folder, here: false),
        wake: (_) async => maker,
        out: out,
        temporary: () async => folder,
      );
    });
    tearDown(() => folder.delete(recursive: true));
    List<File> left() =>
        Directory('${folder.path}/siege-voice').listSync().cast<File>();

    test('it is fetched once, then says every sentence in order', () async {
      final states = <String>[];
      gravel.addListener(() {
        if (states.lastOrNull != gravel.state) states.add(gravel.state);
      });
      await gravel.say(const [
        (text: 'One.', rest: 0.5),
        (text: 'Broken.', rest: 0.5),
        (text: 'Three.', rest: 1),
      ]);
      expect(states, ['off', 'fetching', 'waking', 'ready']);
      expect(maker.asked, ['One.', 'Broken.', 'Three.']);
      expect(out.played, [44 + 72000, 44 + 96000]);
      expect(gravel.heard, isFalse);
      expect(left(), isEmpty);
      gravel.close();
      expect(maker.closed, isTrue);
    });

    test('stopping ends it at once and nothing more is made', () async {
      out.wait = true;
      final said = gravel.say([
        for (var i = 0; i < 4; i++) (text: 'Line $i.', rest: 0.6),
      ]);
      while (out.going == null) {
        await Future<void>.delayed(const Duration(milliseconds: 5));
      }
      expect(gravel.line, 'Line 0.');
      gravel.hush();
      await said;
      expect(out.stopped, 1);
      expect(out.played, hasLength(1));
      await Future<void>.delayed(const Duration(milliseconds: 50));
      expect(left(), isEmpty);
    });

    test('stopping while the first sentence is made', () async {
      maker.hold = Completer();
      final said = gravel.say(const [(text: 'One.', rest: 0.6), (text: 'Two.', rest: 0.6)]);
      while (maker.asked.isEmpty) {
        await Future<void>.delayed(const Duration(milliseconds: 5));
      }
      gravel.hush();
      maker.hold!.complete();
      await said;
      expect(out.played, isEmpty);
      expect(maker.asked, ['One.']);
    });

    test('a voice that cannot speak says so', () async {
      await expectLater(
        gravel.say(const [(text: 'Broken.', rest: 0.6)]),
        throwsStateError,
      );
      final broken = Gravel(
        store: FakeStore(folder),
        wake: (_) async => throw StateError('no engine'),
        out: out,
      );
      await expectLater(
        broken.say(const [(text: 'One.', rest: 0.6)]),
        throwsStateError,
      );
      expect(broken.state, 'failed');
      expect(broken.why, contains('no engine'));
    });
  });

  test('the files are fetched whole or not kept', () async {
    final server = await HttpServer.bind(InternetAddress.loopbackIPv4, 0);
    addTearDown(() => server.close(force: true));
    var spoil = true;
    server.listen((r) {
      r.response.add(utf8Bytes(spoil && r.uri.path.endsWith('b') ? 'xxx' : 'abc'));
      r.response.close();
    });
    final folder = await Directory.systemTemp.createTemp('gravel');
    addTearDown(() => folder.delete(recursive: true));
    const abc = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';
    final store = GravelStore(
      folder: () async => folder,
      site: Uri.parse('http://${server.address.host}:${server.port}/v/'),
      files: const [
        (name: 'a', bytes: 3, sha256: abc),
        (name: 'b', bytes: 3, sha256: abc),
      ],
    );
    final told = <double>[];
    await expectLater(store.fetch(told.add), throwsA(isA<HttpException>()));
    expect(told, [0.5]);
    expect(await store.kept(), isFalse);
    spoil = false;
    await store.fetch(told.add);
    expect(told.last, 1);
    expect(await store.kept(), isTrue);
    await store.remove();
    expect(await store.kept(), isFalse);
  });
}

List<int> utf8Bytes(String s) => s.codeUnits;
