import 'dart:io';
import 'dart:typed_data';

import 'package:b4l_study_bible/offline/give_screen.dart';
import 'package:b4l_study_bible/offline/hand_over.dart';
import 'package:b4l_study_bible/ui/backdrop.dart';
import 'package:crypto/crypto.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

String print32(List<int> bytes) =>
    sha256.convert(bytes).toString().substring(0, 32);

void main() {
  late Directory giver, taker;
  late HandOver from, to;
  final sound = List.generate(5000, (i) => i * 7 % 256);
  final times = List.generate(40, (i) => i);
  final list = {
    'voice/af_heart/JHN/3': print32([...sound, ...times]),
    'picture/art/creation': print32([1, 2, 3, 4, 5]),
    'extra/bible/asv': print32([9, 9, 9]),
  };

  File put(Directory base, String path, List<int> bytes) =>
      File('${base.path}/$path')
        ..createSync(recursive: true)
        ..writeAsBytesSync(bytes);

  setUp(() {
    final base = Directory.systemTemp.createTempSync('hand');
    addTearDown(() => base.deleteSync(recursive: true));
    giver = Directory('${base.path}/giver')..createSync();
    taker = Directory('${base.path}/taker')..createSync();
    from = HandOver(folder: () async => giver, list: () async => list);
    to = HandOver(folder: () async => taker, list: () async => list);
    put(giver, 'voices/af_heart/JHN/3.ogg', sound);
    put(giver, 'voices/af_heart/JHN/3.times', times);
    put(giver, 'pictures/art/creation/0.webp', [1, 2]);
    put(giver, 'pictures/art/creation/1.webp', [3, 4, 5]);
    put(giver, 'pictures/art/creation/done', '2'.codeUnits);
    put(giver, 'extras/bible/asv.db', [9, 9, 9]);
    // Nothing the app knows, so never offered.
    put(giver, 'voices/af_heart/JHN/99.ogg', [1]);
    put(giver, 'voices/af_heart/JHN/99.times', [1]);
  });

  test('a pack carries everything over, once', () async {
    final packs = await from.here();
    expect(packs.map((pack) => pack.id), [
      'voice-af_heart',
      'pictures-art',
      'bible-asv',
    ]);
    final pack = File('${giver.path}/out.b4lpack');
    await from.write(pack, packs);
    expect(await to.take(pack), 3);
    expect(
      File('${taker.path}/voices/af_heart/JHN/3.ogg').readAsBytesSync(),
      sound,
    );
    expect(
      File('${taker.path}/voices/af_heart/JHN/3.times').readAsBytesSync(),
      times,
    );
    expect(
      File('${taker.path}/pictures/art/creation/done').readAsStringSync(),
      '2',
    );
    expect((await to.here()).length, 3);
    expect(await to.take(pack), 0);
  });

  test('a changed Bible is refused', () async {
    final pack = File('${giver.path}/out.b4lpack');
    put(giver, 'extras/bible/asv.db', [9, 9, 8]);
    await from.write(pack, [
      for (final each in await from.here())
        if (each.id == 'bible-asv') each,
    ]);
    await expectLater(to.take(pack), throwsA(isA<PackProblem>()));
    expect(File('${taker.path}/extras/bible/asv.db').existsSync(), isFalse);
  });

  test('a cut or foreign file is refused, and no name leads outside', () async {
    final pack = File('${giver.path}/out.b4lpack');
    await from.write(pack, await from.here());
    final whole = pack.readAsBytesSync();
    pack.writeAsBytesSync(Uint8List.sublistView(whole, 0, whole.length - 2));
    await expectLater(to.take(pack), throwsA(isA<PackProblem>()));
    pack.writeAsStringSync('hello');
    await expectLater(to.take(pack), throwsA(isA<PackProblem>()));
    final sly = HandOver(
      folder: () async => taker,
      list: () async => {
        'extra/../../evil': print32([1]),
      },
    );
    await from.write(pack, [
      Pack('x', 'x', [
        (
          name: 'extra/../../evil',
          files: [
            put(giver, 'evil', [1]),
          ],
        ),
      ], 1),
    ]);
    await expectLater(sly.take(pack), throwsA(isA<PackProblem>()));
  });

  test('the app carries the fingerprints of what it can download', () {
    final all = HandOver.read(
      gzip.decode(File('assets/genuine.txt.gz').readAsBytesSync()),
    );
    expect(all, contains('voice/af_heart/GEN/1'));
    expect(all, contains('extra/bible/asv'));
    expect(
      all.keys.where((name) => name.startsWith('picture/stories/')),
      hasLength(50),
    );
    expect(
      all.keys.where((name) => name.startsWith('picture/art/')),
      hasLength(100),
    );
  });

  testWidgets('the page lists what can be given', (tester) async {
    Backdrop.animate = false;
    tester.view
      ..physicalSize = const Size(360, 1800)
      ..devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.runAsync(() async {
      await tester.pumpWidget(MaterialApp(home: GiveScreen(handOver: from)));
      await Future<void>.delayed(const Duration(milliseconds: 300));
    });
    await tester.pump();
    expect(find.text('Large engravings'), findsOneWidget);
    expect(find.text('Choose what to give'), findsOneWidget);
    await tester.tap(find.text('Large engravings'));
    await tester.pump();
    expect(find.textContaining('Give these'), findsOneWidget);
  });
}
