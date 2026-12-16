import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:b4l_study_bible/account/account_service.dart';
import 'package:b4l_study_bible/data/user_data.dart';
import 'package:b4l_study_bible/messages/conversation_screen.dart';
import 'package:b4l_study_bible/messages/messages_api.dart';
import 'package:b4l_study_bible/messages/messages_screen.dart';
import 'package:b4l_study_bible/settings.dart';
import 'package:b4l_study_bible/sync/sync_service.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:sqlite3/sqlite3.dart';

class NoServer implements AccountServer {
  @override
  Future<AccountReply> call(
    String method,
    String path, {
    String? token,
    Object? body,
  }) async => (status: 503, body: <String, dynamic>{});
}

const ann = Person(id: 'ann', name: 'Ann', colour: 1);
const ben = Person(id: 'ben', name: 'Ben', colour: 3);

/// A stand-in for the site, holding one group and the people in it.
class FakeMessages implements MessagesApi {
  final all = <Message>[];
  final sent = <String>[];
  final reports = <String>[];
  final blockedIds = <String>{};
  final praying = <int>{};
  var next = 1;
  var unreadCount = 0;
  var joined = false;
  String? link = 'abcdefghij';
  var role = Role.owner;

  Message add(Person from, String text, {bool prayer = false}) {
    final m = Message(
      n: next++,
      from: from,
      text: text,
      at: DateTime(2026, 12, 16, 9),
      prayer: prayer,
      mine: from.id == 'ann',
    );
    all.add(m);
    return m;
  }

  Map<String, Object?> _group() => {
    'id': 'group0000001',
    'kind': 'group',
    'title': 'Tuesday study',
    'about': 'John this spring',
    'role': role.name,
    'muted': false,
    'invite': link,
    'blocked': false,
  };

  @override
  Future<({List<Summary> convos, int unread})> inbox() async => (
    convos: [
      Summary.fromJson({
        ..._group(),
        'members': 2,
        'unread': 2,
        'last': {
          'text': all.isEmpty ? 'hi' : all.last.text,
          'prayer': false,
          'at': 0,
          'from': 'Ben',
          'mine': false,
        },
      }),
      if (joined)
        Summary.fromJson({
          'id': 'group0000002',
          'kind': 'group',
          'title': 'Youth',
          'members': 5,
          'unread': 0,
        }),
    ],
    unread: unreadCount,
  );

  @override
  Future<int> unread() async => unreadCount;

  @override
  Future<({List<Message> messages, List<Member>? members, Convo? convo})> open(
    String id, {
    int after = 0,
  }) async => (
    messages: [
      for (final m in all)
        if (m.n > after && !blockedIds.contains(m.from.id)) m,
    ],
    members: after > 0
        ? null
        : [
            const Member(
              id: 'ann',
              name: 'Ann',
              colour: 1,
              role: Role.owner,
              you: true,
            ),
            const Member(id: 'ben', name: 'Ben', colour: 3),
          ],
    convo: after > 0 ? null : Convo.fromJson(_group()),
  );

  @override
  Future<Message> send(String id, String text, {bool prayer = false}) async {
    sent.add(text);
    return add(ann, text, prayer: prayer);
  }

  @override
  Future<void> takeBack(String id, int n) async =>
      all.removeWhere((m) => m.n == n);

  @override
  Future<({int praying, bool iPray})> pray(String id, int n) async {
    final on = praying.add(n) || !praying.remove(n);
    return (praying: on ? 1 : 0, iPray: on);
  }

  @override
  Future<void> report(String id, int n, String reason) async =>
      reports.add('$n $reason');

  @override
  Future<Summary?> change(
    String id, {
    String? title,
    String? about,
    bool? muted,
  }) async => null;

  @override
  Future<String?> invite(String id, {required bool on}) async =>
      link = on ? 'newcode001' : null;

  @override
  Future<List<Member>> setRole(String id, String user, Role role) async => [];

  @override
  Future<void> remove(String id, String user) async {}

  @override
  Future<({String id, String invite})> makeGroup(
    String title,
    String about,
  ) async => (id: 'group0000001', invite: 'abcdefghij');

  @override
  Future<({String id, String title, String about, int members, bool member})>
  peek(String code) async => (
    id: 'group0000002',
    title: 'Youth',
    about: 'Fridays',
    members: 4,
    member: false,
  );

  @override
  Future<String> join(String code) async {
    joined = true;
    return 'group0000002';
  }

  @override
  Future<String> directByCode(String code) async => 'direct000001';

  @override
  Future<String> directTo(String user) async => 'direct000001';

  @override
  Future<String> myLink({bool fresh = false}) async => 'mylink0001';

  @override
  Future<List<Person>> blocked() async => [];

  @override
  Future<void> block(String user, {required bool on}) async =>
      on ? blockedIds.add(user) : blockedIds.remove(user);
}

void main() {
  late Settings settings;
  late Account account;
  late Sync sync;
  late UserData userData;

  setUp(() async {
    SharedPreferences.setMockInitialValues({});
    settings = Settings(await SharedPreferences.getInstance());
    userData = UserData(sqlite3.openInMemory());
    sync = Sync(userData: userData, settings: settings);
    account = Account(settings: settings, sync: sync, server: NoServer());
  });
  tearDown(() {
    account.dispose();
    sync.dispose();
    userData.close();
  });

  test('links are read from shared text', () {
    expect(
      messagesLinkIn(
        'Join us https://branded4life.net/StudyBible/messages/join/abcdefghij',
      ),
      ('join', 'abcdefghij'),
    );
    expect(
      messagesLinkIn('branded4life.net/StudyBible/messages/u/k2k2k2k2k2'),
      ('u', 'k2k2k2k2k2'),
    );
    expect(messagesLinkIn('branded4life.net/StudyBible/group/abc'), isNull);
    expect(codeFrom(' https://x/messages/join/abcdefghij/ '), 'abcdefghij');
    expect(codeFrom('nothing'), isNull);
  });

  testWidgets('asks to sign in first', (tester) async {
    await tester.pumpWidget(
      MaterialApp(
        home: MessagesScreen(account: account, api: FakeMessages()),
      ),
    );
    expect(find.text('Messages need an account'), findsOneWidget);
    expect(find.text('Sign in or make an account'), findsOneWidget);
  });

  testWidgets('lists conversations and opens an invite link', (tester) async {
    tester.view
      ..physicalSize = const Size(500, 1400)
      ..devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    account.status = AccountStatus.signedIn;
    final api = FakeMessages()..add(ben, 'See you Tuesday');
    await tester.pumpWidget(
      MaterialApp(
        home: MessagesScreen(
          account: account,
          api: api,
          link: ('join', 'abcdefghij'),
          every: const Duration(hours: 1),
        ),
      ),
    );
    await tester.pumpAndSettle();
    // The invite is offered first.
    expect(find.text('Youth'), findsOneWidget);
    expect(find.text('4 members'), findsOneWidget);
    await tester.tap(find.text('Join the group'));
    await tester.pumpAndSettle();
    expect(api.joined, isTrue);
    expect(find.byType(ConversationScreen), findsOneWidget);
    await tester.pageBack();
    await tester.pumpAndSettle();
    expect(find.text('Tuesday study'), findsOneWidget);
    expect(find.text('Ben: See you Tuesday'), findsOneWidget);
    expect(find.text('Youth'), findsOneWidget);
  });

  testWidgets('talks, prays, reports and blocks in a group', (tester) async {
    final api = FakeMessages()
      ..add(ben, 'Day 3 hit me hard')
      ..add(ben, 'Pray for my dad', prayer: true);
    await tester.pumpWidget(
      MaterialApp(
        home: ConversationScreen(
          api: api,
          id: 'group0000001',
          every: const Duration(hours: 1),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Tuesday study'), findsOneWidget);
    expect(find.text('2 MEMBERS'), findsOneWidget);
    expect(find.text('Day 3 hit me hard'), findsOneWidget);

    await tester.tap(find.text('I’m praying'));
    await tester.pumpAndSettle();
    expect(find.text('Praying · 1'), findsOneWidget);

    await tester.enterText(find.byType(TextField), 'Praying for him');
    await tester.pump();
    await tester.tap(find.byTooltip('Send'));
    await tester.pumpAndSettle();
    expect(api.sent, ['Praying for him']);
    expect(find.text('Praying for him'), findsOneWidget);

    await tester.tap(find.text('Day 3 hit me hard'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Report this message'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField).last, 'Unkind');
    await tester.tap(find.text('Report'));
    await tester.pumpAndSettle();
    expect(api.reports, ['1 Unkind']);

    await tester.tap(find.text('Day 3 hit me hard'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Block Ben'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Block Ben').last);
    await tester.pumpAndSettle();
    expect(api.blockedIds, {'ben'});
    expect(find.text('Day 3 hit me hard'), findsNothing);
  });

  testWidgets('the owner sees the invite link and can turn it off', (
    tester,
  ) async {
    final api = FakeMessages();
    await tester.pumpWidget(
      MaterialApp(
        home: ConversationScreen(
          api: api,
          id: 'group0000001',
          every: const Duration(hours: 1),
        ),
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.byTooltip('About this conversation'));
    await tester.pumpAndSettle();
    expect(
      find.text('https://branded4life.net/StudyBible/messages/join/abcdefghij'),
      findsOneWidget,
    );
    expect(find.text('Make admin'), findsOneWidget);
    await tester.tap(find.text('Turn off'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Turn off').last);
    await tester.pumpAndSettle();
    expect(api.link, isNull);
    expect(find.text('Make an invite link'), findsOneWidget);
  });

  test('the unread count asks only when signed in', () async {
    final api = FakeMessages()..unreadCount = 3;
    var signedIn = false;
    final unread = Unread(api, signedIn: () => signedIn);
    await unread.refresh();
    expect(unread.count, 0);
    signedIn = true;
    await unread.refresh();
    expect(unread.count, 3);
  });
}
