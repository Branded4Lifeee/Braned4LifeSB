import 'dart:convert';

import 'package:b4l_study_bible/live/live_page.dart';
import 'package:b4l_study_bible/live/push.dart';
import 'package:b4l_study_bible/messages/messages_api.dart';
import 'package:b4l_study_bible/settings.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

class _Window implements LiveWindow {
  _Window(this.heard, this.loaded);

  final void Function(String message) heard;
  final void Function(bool ok) loaded;
  final opened = <Uri>[];

  @override
  Widget view() => const SizedBox.expand();

  @override
  Future<void> open(Uri page) async {
    opened.add(page);
    loaded(opened.length > 1);
  }

  @override
  Future<void> run(String script) async {}

  @override
  Future<bool> back() async => false;
}

void main() {
  test('links from notifications and friends find their page', () {
    const site = 'https://branded4life.net';
    expect(livePathIn('$site/StudyBible/live/room-K7F3M'), 'live/room-K7F3M');
    expect(livePathIn('$site/live'), 'live');
    expect(livePathIn('$site/StudyBible/messages/abcdefghij12'), isNull);
    expect(messagesLinkIn('$site/StudyBible/messages/abcdefghij12'), (
      'c',
      'abcdefghij12',
    ));
    expect(messagesLinkIn('$site/StudyBible/messages/join/abcdefghij'), (
      'join',
      'abcdefghij',
    ));
  });

  testWidgets('a live page tries again, and sends the reader on', (
    tester,
  ) async {
    SharedPreferences.setMockInitialValues({});
    final settings = Settings(await SharedPreferences.getInstance());
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
      Push.channel,
      (_) async => null,
    );
    late _Window window;
    LiveChoice? choice;
    await tester.pumpWidget(
      MaterialApp(
        home: Builder(
          builder: (context) => TextButton(
            onPressed: () async => choice = await Navigator.of(context).push(
              MaterialPageRoute<LiveChoice>(
                builder: (_) => LivePage(
                  settings: settings,
                  path: 'live/hour',
                  open: (heard, loaded) => window = _Window(heard, loaded),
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
    expect(window.opened.single.path, '/StudyBible/live/hour');
    await tester.tap(find.text('Try again'));
    await tester.pumpAndSettle();
    window.heard(
      jsonEncode({
        'what': 'open',
        'value': {'book': 43, 'chapter': 3, 'verse': 16},
      }),
    );
    await tester.pumpAndSettle();
    expect((choice! as LiveRead).passage.verse, 16);
  });
}
