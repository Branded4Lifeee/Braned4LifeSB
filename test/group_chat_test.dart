import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:b4l_study_bible/plans/group_chat.dart';
import 'package:b4l_study_bible/plans/group_chat_screen.dart';
import 'package:b4l_study_bible/settings.dart';
import 'package:shared_preferences/shared_preferences.dart';

class FakeChat implements ChatApi {
  final all = <ChatMessage>[];
  final asked = <int>[];
  var next = 1;

  ChatMessage add(
    String name,
    String text, {
    bool prayer = false,
    bool mine = false,
  }) {
    final m = ChatMessage(
      n: next++,
      name: name,
      text: text,
      at: DateTime(2026, 12, 16, 9),
      prayer: prayer,
      mine: mine,
    );
    all.add(m);
    return m;
  }

  @override
  Future<List<ChatMessage>> messages(String group, {int after = 0}) async {
    asked.add(after);
    return [
      for (final m in all)
        if (m.n > after) m,
    ];
  }

  @override
  Future<ChatMessage> post(
    String group,
    String name,
    String text, {
    bool prayer = false,
  }) async => add(name, text, prayer: prayer, mine: true);

  @override
  Future<void> takeBack(String group, int n) async =>
      all.removeWhere((m) => m.n == n);

  final praying = <int, bool>{};

  @override
  Future<({int praying, bool iPray})> pray(String group, int n) async {
    praying[n] = !(praying[n] ?? false);
    return (praying: praying[n]! ? 1 : 0, iPray: praying[n]!);
  }
}

void main() {
  Future<Settings> fresh([Map<String, Object> values = const {}]) async {
    SharedPreferences.setMockInitialValues(values);
    return Settings(await SharedPreferences.getInstance());
  }

  test('reads a message, and skips what is not one', () {
    final m = ChatMessage.fromJson({
      'n': 3,
      'name': 'Ann',
      'text': 'Pray for my mum',
      'prayer': true,
      'at': 0,
      'praying': 2,
      'iPray': true,
    })!;
    expect(
      [m.n, m.prayer, m.praying, m.iPray, m.mine],
      [3, true, 2, true, false],
    );
    expect(ChatMessage.fromJson({'n': 'x'}), isNull);
  });

  testWidgets('asks for a name before talking', (tester) async {
    final settings = await fresh();
    final chat = FakeChat()..add('Ann', 'Hello all');
    final saved = <String>[];
    await tester.pumpWidget(
      MaterialApp(
        home: GroupChatScreen(
          settings: settings,
          group: 'abcdefghij',
          title: 'Psalms in a month',
          day: 3,
          api: chat,
          saveName: (n) async {
            saved.add(n);
            settings.setGroupName('abcdefghij', n);
          },
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Hello all'), findsOneWidget);
    expect(find.text('Day 4'), findsOneWidget);
    expect(find.text('Join the chat'), findsOneWidget);
    await tester.enterText(find.byType(TextField), 'Dee');
    await tester.pump();
    await tester.tap(find.text('Join the chat'));
    await tester.pumpAndSettle();
    expect(saved, ['Dee']);
    expect(find.text('Write to the group'), findsOneWidget);
    expect(settings.chatSeen('abcdefghij'), 1);
  });

  testWidgets('posts, asks for prayer, prays and takes back', (tester) async {
    final settings = await fresh({'groupName.abcdefghij': 'Dee'});
    final chat = FakeChat()..add('Ann', 'Please pray for my mum', prayer: true);
    await tester.pumpWidget(
      MaterialApp(
        home: GroupChatScreen(
          settings: settings,
          group: 'abcdefghij',
          title: 'Psalms in a month',
          api: chat,
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('PRAYER REQUEST'), findsOneWidget);

    await tester.tap(find.text('I’m praying'));
    await tester.pumpAndSettle();
    expect(find.text('Praying · 1'), findsOneWidget);

    await tester.tap(find.byTooltip('Ask the group to pray'));
    await tester.pump();
    expect(find.text('What should the group pray for?'), findsOneWidget);
    await tester.enterText(find.byType(TextField), 'Keep me going');
    await tester.pump();
    await tester.tap(find.byTooltip('Send'));
    await tester.pumpAndSettle();
    expect(chat.all.last.text, 'Keep me going');
    expect(chat.all.last.prayer, isTrue);
    expect(find.text('Keep me going'), findsOneWidget);
    expect(find.text('Write to the group'), findsOneWidget);

    await tester.tap(find.text('Take back').first);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Take back').last);
    await tester.pumpAndSettle();
    expect(find.text('Keep me going'), findsNothing);
    expect(chat.all, hasLength(1));
  });

  testWidgets('new messages arrive while it is open', (tester) async {
    final settings = await fresh({'groupName.abcdefghij': 'Dee'});
    final chat = FakeChat()..add('Ann', 'First');
    await tester.pumpWidget(
      MaterialApp(
        home: GroupChatScreen(
          settings: settings,
          group: 'abcdefghij',
          title: 'Psalms',
          api: chat,
          every: const Duration(seconds: 1),
        ),
      ),
    );
    await tester.pumpAndSettle();
    chat.add('Ben', 'Second');
    await tester.pump(const Duration(seconds: 1));
    await tester.pumpAndSettle();
    expect(find.text('Second'), findsOneWidget);
    expect(chat.asked.last, 1);
    expect(settings.chatSeen('abcdefghij'), 2);
  });
}
