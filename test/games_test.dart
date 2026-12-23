import 'dart:convert';
import 'dart:io';

import 'package:b4l_study_bible/data/bible_repository.dart';
import 'package:b4l_study_bible/data/user_data.dart';
import 'package:b4l_study_bible/games/games_page.dart';
import 'package:b4l_study_bible/settings.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:sqlite3/sqlite3.dart';

class _Window implements GamesWindow {
  _Window(this.heard);

  final void Function(String message) heard;
  final ran = <String>[];
  var inside = true;
  var closed = false;

  @override
  Future<void> close() async => closed = true;

  void tell(String what, [Object? value]) =>
      heard(jsonEncode({'what': what, 'value': value}));

  @override
  Widget view() => const SizedBox.expand();

  @override
  Future<Object?> run(String script) async {
    ran.add(script);
    return inside;
  }
}

void main() {
  test('the page the app carries finds its pictures, sounds and letters', () {
    final page = File('assets/games/index.html').readAsStringSync();
    expect(page, contains('b4lStart'));
    for (final each in RegExp(r'\.\./fonts/[\w-]+\.ttf').allMatches(page)) {
      expect(File('assets/games/${each[0]}').existsSync(), isTrue);
    }
  });

  testWidgets('the games keep what was won, and send the reader on', (
    tester,
  ) async {
    SharedPreferences.setMockInitialValues({});
    final settings = Settings(await SharedPreferences.getInstance());
    final userData = UserData(sqlite3.openInMemory());
    addTearDown(userData.close);
    late _Window window;
    Passage? picked;
    await tester.pumpWidget(
      MaterialApp(
        home: Builder(
          builder: (context) => TextButton(
            onPressed: () async => picked = await Navigator.of(context).push(
              MaterialPageRoute<Passage>(
                builder: (_) => GamesPage(
                  settings: settings,
                  userData: userData,
                  open: (heard) => window = _Window(heard),
                ),
              ),
            ),
            child: const Text('go'),
          ),
        ),
      ),
    );
    await tester.tap(find.text('go'));
    await tester.pumpAndSettle();
    window.tell('ready');
    await tester.pump();
    expect(window.ran.single, startsWith('window.b4lStart({"lang":"en"'));
    window.tell('save', '{"v":1}');
    expect(settings.games, '{"v":1}');

    // Nobody is signed in, so there is no purse to ask for.
    window.tell('api', {
      'id': 1,
      'method': 'GET',
      'path': '/coins',
      'body': null,
    });
    await tester.pump();
    expect(window.ran.last, 'window.b4lApi(1,401,null);1');

    // Back steps out of a game first.
    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();
    expect(find.byType(GamesPage), findsOneWidget);

    window.tell('sound', 'stone');
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 200)),
    );
    expect(window.ran.last, startsWith('window.b4lSound("stone","'));

    window.tell('open', {'book': 1, 'chapter': 6, 'verse': 14});
    await tester.pumpAndSettle();
    expect(find.byType(GamesPage), findsNothing);
    // Nothing goes on sounding behind the reader.
    expect(window.ran.last, startsWith('window.b4lEnd()'));
    expect(window.closed, isTrue);
    expect((picked?.book, picked?.chapter, picked?.verse), (1, 6, 14));
  });
}
