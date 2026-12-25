import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart' hide Path, Step;
import 'package:flutter_test/flutter_test.dart';
import 'package:inside/bible.dart';
import 'package:inside/keep.dart';
import 'package:inside/main.dart';
import 'package:inside/vault.dart';
import 'package:inside/voice.dart';
import 'package:sqlite3/sqlite3.dart';

void main() {
  late Directory folder;
  late Bible bible;
  final paths = [
    for (final file in Directory('paths').listSync().whereType<File>())
      Path(jsonDecode(file.readAsStringSync()) as Map<String, Object?>),
  ]..sort((a, b) => a.title.compareTo(b.title));

  setUpAll(() {
    final base = Directory.systemTemp.createTempSync('inside');
    final db = File('${base.path}/inside.db')
      ..writeAsBytesSync(
        gzip.decode(File('assets/inside.db.gz').readAsBytesSync()),
      );
    bible = Bible(sqlite3.open(db.path));
  });
  setUp(() => folder = Directory.systemTemp.createTempSync('inside'));

  test('the whole Bible, its notes and every verse of the paths are here', () {
    expect(bible.books, hasLength(66));
    expect(bible.verse(bible.place('JHN 11:35')), 'Jesus wept.');
    expect(bible.notes(bible.place('JHN 3:16')), isNotEmpty);
    expect(
      bible.search('jesus wept').map((each) => '${each.at}'),
      contains('John 11:35'),
    );
    expect(bible.after(bible.place('MAL 4:1')).toString(), 'Matthew 1');
    expect(paths, hasLength(4));
    for (final path in paths) {
      for (final step in path.steps) {
        expect(bible.verse(bible.place(step.ref)), isNotEmpty);
      }
    }
  });

  test('the journal opens to its PIN alone', () async {
    var now = DateTime(2026);
    final vault = Vault(folder, work: 16, now: () => now);
    await vault.begin('1234');
    vault.entries.add(Entry('For my son', now));
    vault.answer('anger/0', 'Being talked down to');
    await vault.save();
    vault.lock();
    expect(vault.entries, isEmpty);
    for (final file in folder.listSync().whereType<File>()) {
      expect(latin1.decode(file.readAsBytesSync()), isNot(contains('my son')));
    }
    final again = Vault(folder, work: 16, now: () => now);
    for (var i = 0; i < 4; i++) {
      expect(await again.unlock('0000'), Opened.wrong);
    }
    expect(await again.unlock('0000'), Opened.wait);
    expect(await again.unlock('1234'), Opened.wait);
    now = now.add(const Duration(seconds: 31));
    expect(await again.unlock('1234'), Opened.yes);
    expect(again.entries.single.text, 'For my son');
    expect(again.answers['anger/0'], 'Being talked down to');
    await again.changePin('5678');
    again.lock();
    expect(await again.unlock('1234'), Opened.wrong);
    expect(await again.unlock('5678'), Opened.yes);
    await again.erase();
    expect(again.exists, isFalse);
  });

  test('nothing in the app can reach a network', () {
    for (final file in Directory('lib').listSync().whereType<File>()) {
      expect(
        RegExp(
          'HttpClient|Socket|url_launcher|package:http|https?://',
        ).hasMatch(file.readAsStringSync()),
        isFalse,
        reason: file.path,
      );
    }
    final manifest = File(
      'android/app/src/main/AndroidManifest.xml',
    ).readAsStringSync();
    for (final line in manifest.split('\n')) {
      if (line.contains('uses-permission')) {
        expect(line, contains('tools:node="remove"'));
      }
    }
  });

  testWidgets('every page opens', (tester) async {
    tester.view
      ..physicalSize = const Size(400, 850)
      ..devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    // Made outside the test's own clock, which its saves would wait on.
    final vault = (await tester.runAsync(
      () async => Vault(folder, work: 16),
    ))!;
    await tester.pumpWidget(
      InsideApp(
        bible: bible,
        paths: paths,
        keep: Keep(folder),
        vault: vault,
        voice: Voice(bible),
      ),
    );
    expect(find.text('Keep reading'), findsOneWidget);
    await tester.tap(find.text('Bible'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('John'));
    await tester.pumpAndSettle();
    expect(find.text('About this book'), findsOneWidget);
    await tester.tap(find.text('3'));
    await tester.pumpAndSettle();
    expect(find.text('Jesus and Nicodemus'), findsOneWidget);
    await tester.tap(
      find.textContaining('Now there was a man', findRichText: true),
    );
    await tester.pumpAndSettle();
    expect(find.text('King James Version'), findsOneWidget);
    Navigator.of(
      tester.element(find.text('King James Version')),
    ).popUntil((page) => page.isFirst);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Paths'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('When anger comes'));
    await tester.pumpAndSettle();
    expect(find.textContaining('go to staff'), findsOneWidget);
    await tester.scrollUntilVisible(
      find.text('Next day'),
      200,
      scrollable: find.byType(Scrollable).first,
    );
    await tester.ensureVisible(find.text('Next day'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Next day'));
    await tester.pumpAndSettle();
    expect(find.text('Slow'), findsOneWidget);
    Navigator.of(tester.element(find.text('Slow'))).pop();
    await tester.pumpAndSettle();
    await tester.tap(find.text('Journal'));
    await tester.pumpAndSettle();
    expect(find.text('Choose a PIN'), findsOneWidget);
    await tester.runAsync(() => vault.begin('1234'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Write a prayer'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField), 'For my mother');
    await tester.runAsync(() async {
      await tester.pump(const Duration(seconds: 1));
      await Future<void>.delayed(const Duration(milliseconds: 100));
    });
    await tester.pump();
    expect(find.text('God answered this'), findsOneWidget);
    // Leaving the app shuts the journal and the page with it.
    vault.lock();
    await tester.pumpAndSettle();
    expect(find.text('Your PIN'), findsOneWidget);
  });
}
