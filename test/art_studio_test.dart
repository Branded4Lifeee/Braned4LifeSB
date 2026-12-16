import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:b4l_study_bible/device/device.dart';
import 'package:b4l_study_bible/study/art_studio.dart';

const _verse =
    'For God so loved the world, that he gave his only begotten Son, that '
    'whosoever believeth in him should not perish, but have everlasting life.';

void main() {
  test('the words are numbered the way they are lit', () {
    expect(artWords('  For God\nso   loved '), ['For', 'God', 'so', 'loved']);
  });

  test('long verses start smaller, and stories larger', () {
    expect(
      artStartSize(400, ArtFrame.post),
      lessThan(artStartSize(40, ArtFrame.post)),
    );
    expect(
      artStartSize(100, ArtFrame.story),
      greaterThan(artStartSize(100, ArtFrame.square)),
    );
  });

  test('every backdrop, shape and layout makes its own picture', () async {
    final seen = <String>{};
    for (final backdrop in ArtBackdrop.values.where((b) => b.paint != null)) {
      for (final layout in ArtLayout.values) {
        final bytes = await artPicture(
          ArtDesign(
            verse: _verse,
            reference: 'John 3:16',
            backdrop: backdrop,
            layout: layout,
            bright: const {3},
          ),
        );
        expect(bytes.sublist(1, 4), 'PNG'.codeUnits);
        expect(seen.add(bytes.join(',')), isTrue, reason: '$backdrop $layout');
      }
    }
    for (final frame in ArtFrame.values) {
      final bytes = await artPicture(
        ArtDesign(verse: _verse, reference: 'John 3:16', frame: frame),
      );
      // The PNG's own width and height, after its 16-byte header.
      final data = ByteData.sublistView(bytes);
      expect(data.getUint32(16), frame.size.width.toInt());
      expect(data.getUint32(20), frame.size.height.toInt());
    }
  });

  testWidgets('the studio lights words, changes shape and shares', (
    tester,
  ) async {
    final calls = <MethodCall>[];
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
      Device.channel,
      (call) async {
        calls.add(call);
        return null;
      },
    );
    final folder = Directory.systemTemp.createTempSync('studio');
    addTearDown(() => folder.deleteSync(recursive: true));
    await tester.pumpWidget(
      MaterialApp(
        home: ArtStudioScreen(
          verse: _verse,
          reference: 'John 3:16',
          device: const Device(),
          folder: () async => folder,
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Verse art studio'), findsOneWidget);

    await tester.tap(find.byKey(const ValueKey('studio.frame.1')));
    await tester.pumpAndSettle();
    final ratio = tester.widget<AspectRatio>(find.byType(AspectRatio));
    expect(ratio.aspectRatio, closeTo(1080 / 1920, 0.001));

    await tester.scrollUntilVisible(
      find.byKey(const ValueKey('studio.word.3')),
      200,
      scrollable: find.byType(Scrollable).first,
    );
    await tester.tap(find.byKey(const ValueKey('studio.word.3')));
    await tester.pumpAndSettle();
    final chip = tester.widget<FilterChip>(
      find.byKey(const ValueKey('studio.word.3')),
    );
    expect(chip.selected, isTrue);

    await tester.runAsync(() async {
      await tester.tap(find.byKey(const ValueKey('studio.share')));
      for (var i = 0; i < 100 && calls.isEmpty; i++) {
        await Future<void>.delayed(const Duration(milliseconds: 50));
      }
    });
    await tester.pumpAndSettle();
    expect(calls.single.method, 'sharePicture');
    expect(File('${folder.path}/share/verse.png').existsSync(), isTrue);
  });
}
