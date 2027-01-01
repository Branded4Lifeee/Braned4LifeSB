import 'dart:io';

import 'package:b4l_study_bible/device/device.dart';
import 'package:b4l_study_bible/share/creation.dart';
import 'package:b4l_study_bible/share/share_sheet.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('a text becomes a picture only where it suits one', () {
    final verse = creationOf('Jesus wept.\n— John 11:35')!;
    expect((verse.words, verse.reference), ('Jesus wept.', 'John 11:35'));
    final title = creationOf('Ruth\nhttps://branded4life.net/s/aB3')!;
    expect((title.words, title.link), ('Ruth', 'https://branded4life.net/s/aB3'));
    expect(
      creationOf('Ruth\nListen to this one:\nhttps://b.net/x')!.words,
      'Ruth. Listen to this one',
    );
    for (final text in [
      'Milk\nBread',
      '4821-77',
      'https://b.net/x',
      'Puzzle 4/6\n🟩⬛\nhttps://b.net/x',
      '${'word ' * 80}\nhttps://b.net/x',
    ]) {
      expect(creationOf(text), isNull, reason: text);
    }
  });

  testWidgets('the sheet sends the picture chosen, or only the words', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(1080, 2220);
    tester.view.devicePixelRatio = 3;
    addTearDown(tester.view.reset);
    final calls = <MethodCall>[];
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
      Device.channel,
      (call) async {
        calls.add(call);
        return null;
      },
    );
    final folder = Directory.systemTemp.createTempSync('share');
    addTearDown(() => folder.deleteSync(recursive: true));
    var clips = 0;
    Future<void> open() async {
      await tester.pumpWidget(
        MaterialApp(
          home: Builder(
            builder: (context) => Scaffold(
              body: TextButton(
                child: const Text('open'),
                onPressed: () => showModalBottomSheet<void>(
                  context: context,
                  isScrollControlled: true,
                  builder: (_) => ShareSheet(
                    device: const Device(),
                    creation: const Creation(
                      'Jesus wept.',
                      reference: 'John 11:35',
                      text: 'Jesus wept.\n— John 11:35',
                      link: 'https://branded4life.net/s/aB3',
                    ),
                    art: const AssetImage('assets/art/hero/006.webp'),
                    onStudio: () {},
                    onClip: () => clips++,
                    folder: () async => folder,
                  ),
                ),
              ),
            ),
          ),
        ),
      );
      await tester.tap(find.text('open'));
      await tester.pumpAndSettle();
    }

    await open();
    expect(tester.takeException(), isNull);
    await tester.drag(find.byType(PageView), const Offset(-250, 0));
    await tester.pumpAndSettle();
    expect(find.text('Embers  ·  2 / 7'), findsOneWidget);
    await tester.runAsync(() async {
      await tester.tap(find.byKey(const ValueKey('share.picture')));
      for (var i = 0; i < 100 && calls.isEmpty; i++) {
        await Future<void>.delayed(const Duration(milliseconds: 50));
      }
    });
    await tester.pumpAndSettle();
    expect(calls.single.method, 'sharePicture');
    expect(calls.single.arguments, {
      'name': 'verse.png',
      'text': 'https://branded4life.net/s/aB3',
    });
    expect(File('${folder.path}/share/verse.png').existsSync(), isTrue);
    expect(find.byType(ShareSheet), findsNothing);

    await open();
    await tester.tap(find.byKey(const ValueKey('share.words')));
    await tester.pumpAndSettle();
    expect(calls.last.method, 'share');
    await open();
    await tester.tap(find.byKey(const ValueKey('share.video')));
    await tester.pumpAndSettle();
    expect(clips, 1);
  });
}
