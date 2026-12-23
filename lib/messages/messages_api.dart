/// Messages between accounts, the same as the website's (web/worker/messages.ts,
/// notes/MESSAGING.md): groups that stand on their own, joined by invite link,
/// and private conversations opened with a person's message link or from a
/// group both are in. Sent with the account's session token.
library;

import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart';

import '../i18n/i18n.dart';
import '../settings.dart';

const _host = 'branded4life.net';

enum Role { owner, admin, member }

Role _role(Object? s) => switch (s) {
  'owner' => Role.owner,
  'admin' => Role.admin,
  _ => Role.member,
};

class Person {
  const Person({required this.id, required this.name, this.colour = 0});

  final String id;
  final String name;
  final int colour;

  static Person fromJson(Object? json) {
    final m = json is Map ? json : const {};
    return Person(
      id: m['id'] as String? ?? '',
      name: m['name'] as String? ?? 'Someone',
      colour: m['colour'] as int? ?? 0,
    );
  }
}

class Member extends Person {
  const Member({
    required super.id,
    required super.name,
    super.colour,
    this.role = Role.member,
    this.you = false,
  });

  final Role role;
  final bool you;

  static Member fromJson(Object? json) {
    final p = Person.fromJson(json);
    final m = json is Map ? json : const {};
    return Member(
      id: p.id,
      name: p.name,
      colour: p.colour,
      role: _role(m['role']),
      you: m['you'] == true,
    );
  }
}

class Message {
  Message({
    required this.n,
    required this.from,
    required this.text,
    required this.at,
    this.prayer = false,
    this.mine = false,
    this.praying = 0,
    this.iPray = false,
  });

  final int n;
  final Person from;
  final String text;
  final DateTime at;
  final bool prayer;
  final bool mine;
  int praying;
  bool iPray;

  static Message? fromJson(Object? json) {
    if (json is! Map || json['n'] is! int || json['text'] is! String) {
      return null;
    }
    return Message(
      n: json['n'] as int,
      from: Person.fromJson(json['from']),
      text: json['text'] as String,
      at: DateTime.fromMillisecondsSinceEpoch(
        json['at'] is int ? json['at'] as int : 0,
      ),
      prayer: json['prayer'] == true,
      mine: json['mine'] == true,
      praying: json['praying'] is int ? json['praying'] as int : 0,
      iPray: json['iPray'] == true,
    );
  }
}

/// One row of the list of conversations.
class Summary {
  Summary.fromJson(Map json)
    : id = json['id'] as String? ?? '',
      group = json['kind'] == 'group',
      title = json['title'] as String? ?? '',
      about = json['about'] as String? ?? '',
      other = json['with'] == null ? null : Person.fromJson(json['with']),
      members = json['members'] as int? ?? 0,
      role = _role(json['role']),
      muted = json['muted'] == true,
      unread = json['unread'] as int? ?? 0,
      lastText = (json['last'] as Map?)?['text'] as String?,
      lastPrayer = (json['last'] as Map?)?['prayer'] == true,
      lastFrom = (json['last'] as Map?)?['from'] as String? ?? '',
      lastMine = (json['last'] as Map?)?['mine'] == true,
      lastAt = (json['last'] as Map?)?['at'] is int
          ? DateTime.fromMillisecondsSinceEpoch(
              (json['last'] as Map)['at'] as int,
            )
          : null,
      blocked = json['blocked'] == true;

  final String id;
  final bool group;
  final String title;
  final String about;

  /// The other person, in a private conversation.
  final Person? other;
  final int members;
  final Role role;
  final bool muted;
  final int unread;
  final String? lastText;
  final bool lastPrayer;
  final String lastFrom;
  final bool lastMine;
  final DateTime? lastAt;
  final bool blocked;
}

/// An open conversation: what it is, and who is in it.
class Convo {
  Convo.fromJson(Map json)
    : id = json['id'] as String? ?? '',
      group = json['kind'] == 'group',
      title = json['title'] as String? ?? '',
      about = json['about'] as String? ?? '',
      role = _role(json['role']),
      muted = json['muted'] == true,
      invite = json['invite'] as String?,
      blocked = json['blocked'] == true,
      other = json['with'] == null ? null : Member.fromJson(json['with']);

  final String id;
  final bool group;
  String title;
  String about;
  Role role;
  bool muted;
  String? invite;
  bool blocked;
  final Member? other;

  bool get lead => role == Role.owner || role == Role.admin;
}

class MessagesException implements Exception {
  const MessagesException(this.message, [this.status = 0]);

  final String message;
  final int status;

  @override
  String toString() => message;
}

/// What the screens need from the site; tests hand in their own.
abstract class MessagesApi {
  Future<({List<Summary> convos, int unread})> inbox();
  Future<int> unread();
  Future<({List<Message> messages, List<Member>? members, Convo? convo})> open(
    String id, {
    int after = 0,
  });
  Future<Message> send(String id, String text, {bool prayer = false});
  Future<void> takeBack(String id, int n);
  Future<({int praying, bool iPray})> pray(String id, int n);
  Future<void> report(String id, int n, String reason);
  Future<Summary?> change(
    String id, {
    String? title,
    String? about,
    bool? muted,
  });
  Future<String?> invite(String id, {required bool on});
  Future<List<Member>> setRole(String id, String user, Role role);
  Future<void> remove(String id, String user);
  Future<({String id, String invite})> makeGroup(String title, String about);
  Future<({String id, String title, String about, int members, bool member})>
  peek(String code);
  Future<String> join(String code);
  Future<String> directByCode(String code);
  Future<String> directTo(String user);
  Future<String> myLink({bool fresh = false});
  Future<List<Person>> blocked();
  Future<void> block(String user, {required bool on});
}

// What the server can answer, so the reader sees it in their language.
final serverTexts = [
  msg('Sign in to use messages.'),
  msg('Messages are not on yet.'),
  msg('This invite link does not work any more.'),
  msg('This message link does not work any more. Ask them for a new one.'),
  msg('This message link does not work any more.'),
  msg(
    'You can message someone from a group you are both in, or with their message link.',
  ),
  msg('That is your own message link.'),
  msg('This group is full.'),
  msg('Give the group a name.'),
  msg('Write something first.'),
  msg('You cannot message this person.'),
  msg('Too many messages. Wait a while and try again.'),
  msg('Too many new groups. Wait an hour and try again.'),
  msg('Too many groups joined. Wait an hour and try again.'),
  msg('Only the group’s owner and admins can change it.'),
  msg('Only the group’s owner and admins can change the invite link.'),
  msg('Only the group’s owner and admins can remove people.'),
  msg('Only the owner can remove an admin.'),
  msg('Only the group’s owner can do that.'),
  msg('Only the person who wrote this can take it back.'),
  msg('That message is gone.'),
  msg('That is your own message.'),
  msg('This conversation is not open to you.'),
  msg('They are not in this conversation.'),
];

class SiteMessages implements MessagesApi {
  SiteMessages(this.settings);

  final Settings settings;

  Future<Map> _call(
    String method,
    String path, {
    Object? body,
    Map<String, String>? query,
  }) async {
    final client = HttpClient()
      ..userAgent = 'Branded4Life'
      ..connectionTimeout = const Duration(seconds: 8);
    try {
      final HttpClientResponse response;
      final String text;
      try {
        final request = await client.openUrl(
          method,
          Uri.https(_host, '/StudyBible/api/messages$path', query),
        );
        request.headers
          ..set('x-b4l', '1')
          ..set('x-b4l-client', 'app');
        final token = settings.accountToken;
        if (token.isNotEmpty) {
          request.headers.set('authorization', 'Bearer $token');
        }
        if (body != null) {
          final bytes = utf8.encode(jsonEncode(body));
          request.headers.contentType = ContentType.json;
          request.contentLength = bytes.length;
          request.add(bytes);
        }
        response = await request.close().timeout(const Duration(seconds: 15));
        text = await response.transform(utf8.decoder).join();
      } on Object {
        throw MessagesException(
          msg('This needs a connection. Try again when you are online.'),
        );
      }
      Object? data;
      try {
        data = text.isEmpty ? null : jsonDecode(text);
      } on FormatException {
        data = null;
      }
      if (response.statusCode >= 400) {
        throw MessagesException(
          data is Map && data['error'] is String
              ? data['error'] as String
              : msg('That did not work. Try again.'),
          response.statusCode,
        );
      }
      return data is Map ? data : const {};
    } finally {
      client.close(force: true);
    }
  }

  @override
  Future<({List<Summary> convos, int unread})> inbox() async {
    final data = await _call('GET', '');
    return (
      convos: [
        for (final c in (data['convos'] as List?) ?? const [])
          if (c is Map) Summary.fromJson(c),
      ],
      unread: data['unread'] as int? ?? 0,
    );
  }

  @override
  Future<int> unread() async =>
      (await _call('GET', '/unread'))['unread'] as int? ?? 0;

  @override
  Future<({List<Message> messages, List<Member>? members, Convo? convo})> open(
    String id, {
    int after = 0,
  }) async {
    final data = await _call(
      'GET',
      '/c/$id',
      query: after > 0 ? {'after': '$after'} : null,
    );
    return (
      messages: [
        for (final m in (data['messages'] as List?) ?? const [])
          ?Message.fromJson(m),
      ],
      members: data['members'] is List
          ? [for (final m in data['members'] as List) Member.fromJson(m)]
          : null,
      convo: data['convo'] is Map ? Convo.fromJson(data['convo'] as Map) : null,
    );
  }

  @override
  Future<Message> send(String id, String text, {bool prayer = false}) async {
    final data = await _call(
      'POST',
      '/c/$id',
      body: {'text': text, 'prayer': prayer},
    );
    final m = Message.fromJson(data['message']);
    if (m == null) {
      throw MessagesException(msg('That did not work. Try again.'));
    }
    return m;
  }

  @override
  Future<void> takeBack(String id, int n) => _call('DELETE', '/c/$id/m/$n');

  @override
  Future<({int praying, bool iPray})> pray(String id, int n) async {
    final data = await _call('POST', '/c/$id/m/$n/praying');
    return (
      praying: data['praying'] as int? ?? 0,
      iPray: data['iPray'] == true,
    );
  }

  @override
  Future<void> report(String id, int n, String reason) =>
      _call('POST', '/c/$id/m/$n/report', body: {'reason': reason});

  @override
  Future<Summary?> change(
    String id, {
    String? title,
    String? about,
    bool? muted,
  }) async {
    final data = await _call(
      'PATCH',
      '/c/$id',
      body: {'title': ?title, 'about': ?about, 'muted': ?muted},
    );
    return data['convo'] is Map ? Summary.fromJson(data['convo'] as Map) : null;
  }

  @override
  Future<String?> invite(String id, {required bool on}) async =>
      (await _call(on ? 'POST' : 'DELETE', '/c/$id/invite'))['invite']
          as String?;

  @override
  Future<List<Member>> setRole(String id, String user, Role role) async {
    final data = await _call(
      'PUT',
      '/c/$id/members/$user',
      body: {'role': role.name},
    );
    return [
      for (final m in (data['members'] as List?) ?? const [])
        Member.fromJson(m),
    ];
  }

  @override
  Future<void> remove(String id, String user) =>
      _call('DELETE', '/c/$id/members/$user');

  @override
  Future<({String id, String invite})> makeGroup(
    String title,
    String about,
  ) async {
    final data = await _call(
      'POST',
      '/groups',
      body: {'title': title, 'about': about},
    );
    return (
      id: (data['convo'] as Map?)?['id'] as String? ?? '',
      invite: data['invite'] as String? ?? '',
    );
  }

  @override
  Future<({String id, String title, String about, int members, bool member})>
  peek(String code) async {
    final data = await _call('GET', '/join/$code');
    return (
      id: data['id'] as String? ?? '',
      title: data['title'] as String? ?? '',
      about: data['about'] as String? ?? '',
      members: data['members'] as int? ?? 0,
      member: data['member'] == true,
    );
  }

  String _convoId(Map data) =>
      (data['convo'] as Map?)?['id'] as String? ??
      (throw MessagesException(msg('That did not work. Try again.')));

  @override
  Future<String> join(String code) async =>
      _convoId(await _call('POST', '/join/$code'));

  @override
  Future<String> directByCode(String code) async =>
      _convoId(await _call('POST', '/direct', body: {'code': code}));

  @override
  Future<String> directTo(String user) async =>
      _convoId(await _call('POST', '/direct', body: {'user': user}));

  @override
  Future<String> myLink({bool fresh = false}) async =>
      (await _call(fresh ? 'POST' : 'GET', '/me'))['code'] as String? ?? '';

  @override
  Future<List<Person>> blocked() async => [
    for (final p
        in ((await _call('GET', '/blocked'))['blocked'] as List?) ?? const [])
      Person.fromJson(p),
  ];

  @override
  Future<void> block(String user, {required bool on}) =>
      _call(on ? 'PUT' : 'DELETE', '/blocked/$user');
}

/// A group's invite link, and a person's message link.
String inviteLink(String code) =>
    'https://$_host/StudyBible/messages/join/$code';
String messageLink(String code) => 'https://$_host/StudyBible/messages/u/$code';

/// The code in a pasted invite or message link, or a bare code.
String? codeFrom(String text) => RegExp(
  r'([a-z0-9]{10})\s*/?\s*$',
).firstMatch(text.trim().toLowerCase())?[1];

/// What a branded4life.net messages link opens: ('join', code), ('u', code),
/// or ('c', id) for a conversation a notification is about.
(String, String)? messagesLinkIn(String text) {
  final m = RegExp(
    r'branded4life\.net/StudyBible/messages/(join|u)/([a-z0-9]{10})\b',
  ).firstMatch(text);
  if (m != null) return (m[1]!, m[2]!);
  final c = RegExp(
    r'branded4life\.net/StudyBible/messages/([a-z0-9]{12})\b',
  ).firstMatch(text);
  return c == null ? null : ('c', c[1]!);
}

/// Unread messages, for the count on Together. Asked once a minute while
/// the app is open and signed in, and when it comes back.
class Unread extends ChangeNotifier {
  Unread(this.api, {required this.signedIn});

  final MessagesApi api;
  final bool Function() signedIn;
  int count = 0;

  Future<void> refresh() async {
    if (!signedIn()) {
      if (count != 0) {
        count = 0;
        notifyListeners();
      }
      return;
    }
    try {
      final now = await api.unread();
      if (now != count) {
        count = now;
        notifyListeners();
      }
    } on Object {
      // Offline: keep the last count.
    }
  }
}
