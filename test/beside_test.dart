import 'dart:convert';

import 'package:b4l_study_bible/live/live_page.dart';
import 'package:b4l_study_bible/live/pairs.dart';
import 'package:b4l_study_bible/live/push.dart';
import 'package:b4l_study_bible/messages/conversation_screen.dart';
import 'package:b4l_study_bible/messages/messages_api.dart';
import 'package:b4l_study_bible/messages/pray_panel.dart';
import 'package:b4l_study_bible/prayer/prayer_journal_screen.dart';
import 'package:b4l_study_bible/report/problems.dart';
import 'package:b4l_study_bible/report/report_sheet.dart';
import 'package:b4l_study_bible/settings.dart';
import 'package:b4l_study_bible/siege/person.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'messages_test.dart' show FakeMessages, ann, ben;
import 'test_repository.dart';

class _Window implements LiveWindow {
  _Window(this.heard, this.loaded);

  final void Function(String message) heard;
  final void Function(bool ok) loaded;

  @override
  Widget view() => const SizedBox.expand();

  @override
  Future<void> open(Uri page) async => loaded(true);

  @override
  Future<void> run(String script) async {}

  @override
  Future<bool> back() async => false;
}

void main() {
  late Settings settings;
  late SharedPreferences store;

  setUp(() async {
    SharedPreferences.setMockInitialValues({'account.token': 'x'});
    store = await SharedPreferences.getInstance();
    settings = Settings(store);
  });

  test('a kept error leaves out what the reader wrote', () {
    expect(
      Problems.plain(const FormatException('Unexpected character', 'my note')),
      isNot(contains('my note')),
    );
    expect(
      Problems.plain(
        'SqliteException(19): failed, Causing statement: INSERT, parameters: my prayer',
      ),
      isNot(contains('my prayer')),
    );
    expect(
      Problems.plain(
        'Bad state: "a long private sentence" at https://x.y/a/b.dart?q=1',
      ),
      allOf(
        contains('b.dart'),
        isNot(contains('private')),
        isNot(contains('q=1')),
      ),
    );
  });

  testWidgets('the report shows all it sends', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(body: ReportSheet(page: 'reader/43/3')),
      ),
    );
    expect(find.text('reader/43/3'), findsOneWidget);
    expect(find.text(Problems.version), findsOneWidget);
    FilledButton send() =>
        tester.widget(find.widgetWithText(FilledButton, 'Send'));
    expect(send().onPressed, isNull);
    await tester.enterText(find.byType(TextField), 'Nothing played');
    await tester.pump();
    expect(send().onPressed, isNotNull);
  });

  testWidgets('the pair card says who to pray for, and that you did', (
    tester,
  ) async {
    Map data({int? prayed}) => {
      'closing': false,
      'pairs': [
        {
          'id': 'p1',
          'mine': {'request': '', 'changed': '', 'prayed': prayed},
          'with': [
            {'id': 'ben', 'name': 'Ben', 'request': 'My exam'},
          ],
        },
      ],
    };
    final asked = <String>[];
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: PairCard(
            settings: settings,
            call: (method, path) async {
              asked.add('$method $path');
              return data(
                prayed: method == 'POST'
                    ? DateTime.now().millisecondsSinceEpoch
                    : null,
              );
            },
          ),
        ),
      ),
    );
    await tester.pump();
    expect(find.text('My exam'), findsOneWidget);
    expect(find.text('Tell them what to pray for'), findsOneWidget);
    await tester.tap(find.text('Prayed'));
    await tester.pump();
    expect(asked, ['GET /pairs', 'POST /pairs/p1/prayed']);
    expect(find.text('You prayed today. They were told.'), findsOneWidget);
  });

  testWidgets('a Siege answer gets a person’s word', (tester) async {
    final api = FakeMessages();
    api.all.add(
      Message(
        n: 1,
        from: ben,
        text: 'Is this right?',
        at: DateTime(2026, 12, 23),
        ask: const SiegeAsk(
          key: 'c:1',
          question: 'Who wrote Hebrews?',
          answer: 'No one knows.',
        ),
      ),
    );
    api.next = 2;
    await tester.pumpWidget(
      MaterialApp(
        home: ConversationScreen(api: api, id: 'group0000001'),
      ),
    );
    await tester.pump();
    expect(find.text('Who wrote Hebrews?'), findsOneWidget);
    await tester.tap(find.text('I agree'));
    await tester.pump();
    expect(api.about.last, (1, ReKind.agree, null));
    await tester.tap(find.text('I’d add'));
    await tester.pump();
    await tester.enterText(find.byType(TextField), 'Read Hebrews 13');
    await tester.pump();
    await tester.tap(find.byTooltip('Send'));
    await tester.pump();
    expect(api.sent.last, 'Read Hebrews 13');
    expect(api.about.last.$2, ReKind.add);
    await tester.pumpWidget(const SizedBox());
  });

  test('what people said is kept beside the answer', () async {
    final api = FakeMessages()
      ..asked = [
        Asked('c:1', 'd', [
          (
            from: ann.name,
            kind: ReKind.add,
            text: 'See 13:23',
            at: DateTime(2026),
          ),
        ]),
      ];
    await Asks(settings, api: api).load();
    // A new start, with no connection yet.
    final kept = Asks(settings, api: FakeMessages());
    expect(kept.of('c:1').single.replies.single.text, 'See 13:23');
  });

  testWidgets('an answered request goes into the prayer list', (tester) async {
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
      Push.channel,
      (_) async => null,
    );
    late _Window window;
    await tester.pumpWidget(
      MaterialApp(
        home: LivePage(
          settings: settings,
          path: 'live/pairs',
          open: (heard, loaded) => window = _Window(heard, loaded),
        ),
      ),
    );
    await tester.pump();
    window.heard(
      jsonEncode({
        'what': 'answered',
        'value': {'text': 'My exam', 'note': 'Passed'},
      }),
    );
    final kept = prayersIn(settings).single;
    expect(
      (kept.text, kept.note, kept.answered.isNotEmpty),
      ('My exam', 'Passed', true),
    );
    expect(LiveMessages('').link, isNull);
    expect(LiveMessages('abc?call=voice').link, ('call', 'abc'));
  });

  testWidgets('the psalm for two, and turning to another', (tester) async {
    final bible = openTestRepository();
    int? chosen;
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: PrayPanel(bible: bible, psalm: 23, onChoose: (n) => chosen = n),
        ),
      ),
    );
    expect(find.text('Psalm 23'), findsOneWidget);
    await tester.tap(find.text('27'));
    expect(chosen, 27);
  });
}
