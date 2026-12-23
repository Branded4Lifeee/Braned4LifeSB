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
    this.voice,
    this.media,
    this.link,
    this.call,
    this.ask,
    this.re,
  });

  final int n;
  final Person from;
  final String text;
  final DateTime at;
  final bool prayer;
  final bool mine;
  int praying;
  bool iPray;

  /// Seconds of speech, for a voice note.
  final int? voice;

  /// A photo, GIF or video.
  final Media? media;

  /// A card for the first link in the words.
  final LinkCard? link;

  /// A call that has ended, said in the conversation.
  final CallNote? call;

  /// A Siege answer someone wants a person's word on.
  final SiegeAsk? ask;

  /// The Siege answer this replies to, and the quick reply chosen.
  final ({int n, ReKind? kind})? re;

  /// The words under a photo or video, without the "📷 Photo: " label.
  String get caption {
    if (media == null) return text;
    final i = text.indexOf(': ');
    return i >= 0 && i < 12 ? text.substring(i + 2) : '';
  }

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
      voice: json['voice'] is int ? json['voice'] as int : null,
      media: Media.fromJson(json['media']),
      link: LinkCard.fromJson(json['link']),
      call: CallNote.fromJson(json['call']),
      ask: SiegeAsk.fromJson(json['ask']),
      re: switch (json['re']) {
        {'n': final int n, 'kind': final Object? kind} => (
          n: n,
          kind: ReKind.of(kind),
        ),
        _ => null,
      },
    );
  }
}

/// The quick replies to a Siege answer.
enum ReKind {
  agree,
  add,
  talk;

  /// In English; t() it.
  String get label => switch (this) {
    agree => msg('I agree'),
    add => msg('I’d add'),
    talk => msg('Let’s talk'),
  };

  static ReKind? of(Object? name) =>
      values.where((k) => k.name == name).firstOrNull;
}

/// A Siege answer sent to someone: "Is this right?" (notes/BESIDE.md).
class SiegeAsk {
  const SiegeAsk({
    required this.key,
    required this.question,
    required this.answer,
    this.refs = const [],
  });

  /// The conversation with Siege and the answer in it.
  final String key;
  final String question;
  final String answer;
  final List<String> refs;

  Map<String, Object?> toJson() => {
    'key': key,
    'q': question,
    'a': answer,
    'refs': refs,
  };

  static SiegeAsk? fromJson(Object? json) {
    if (json is! Map || json['q'] is! String || json['a'] is! String) {
      return null;
    }
    return SiegeAsk(
      key: json['key'] as String? ?? '',
      question: json['q'] as String,
      answer: json['a'] as String,
      refs: [
        for (final r in (json['refs'] as List?) ?? const [])
          if (r is String) r,
      ],
    );
  }
}

typedef AskReply = ({String from, ReKind? kind, String text, DateTime at});

/// A Siege answer I sent, and what people said.
class Asked {
  const Asked(this.key, this.convo, this.replies);

  final String key;
  final String convo;
  final List<AskReply> replies;

  Map<String, Object?> toJson() => {
    'key': key,
    'convo': convo,
    'replies': [
      for (final r in replies)
        {
          'from': r.from,
          'kind': r.kind?.name,
          'text': r.text,
          'at': r.at.millisecondsSinceEpoch,
        },
    ],
  };

  static Asked? fromJson(Object? json) {
    if (json is! Map || json['key'] is! String) return null;
    return Asked(json['key'] as String, json['convo'] as String? ?? '', [
      for (final r in (json['replies'] as List?) ?? const [])
        if (r is Map)
          (
            from: r['from'] as String? ?? '',
            kind: ReKind.of(r['kind']),
            text: r['text'] as String? ?? '',
            at: DateTime.fromMillisecondsSinceEpoch(r['at'] as int? ?? 0),
          ),
    ]);
  }
}

enum MediaKind { image, gif, video }

class Media {
  const Media(this.kind, {this.width, this.height});

  final MediaKind kind;
  final int? width;
  final int? height;

  double? get ratio =>
      width != null && height != null && width! > 0 && height! > 0
      ? width! / height!
      : null;

  static Media? fromJson(Object? json) {
    if (json is! Map) return null;
    final kind = switch (json['kind']) {
      'image' => MediaKind.image,
      'gif' => MediaKind.gif,
      'video' => MediaKind.video,
      _ => null,
    };
    if (kind == null) return null;
    return Media(
      kind,
      width: json['w'] is int ? json['w'] as int : null,
      height: json['h'] is int ? json['h'] as int : null,
    );
  }
}

class LinkCard {
  const LinkCard({
    required this.url,
    required this.title,
    this.about = '',
    this.site = '',
    this.image = false,
  });

  final String url;
  final String title;
  final String about;
  final String site;
  final bool image;

  static LinkCard? fromJson(Object? json) {
    if (json is! Map || json['url'] is! String || json['title'] is! String) {
      return null;
    }
    return LinkCard(
      url: json['url'] as String,
      title: json['title'] as String,
      about: json['about'] as String? ?? '',
      site: json['site'] as String? ?? '',
      image: json['image'] == true,
    );
  }
}

class CallNote {
  const CallNote({required this.video, this.seconds, this.missed = false});

  final bool video;
  final int? seconds;
  final bool missed;

  static CallNote? fromJson(Object? json) {
    if (json is! Map) return null;
    return CallNote(
      video: json['video'] == true,
      seconds: json['seconds'] is int ? json['seconds'] as int : null,
      missed: json['missed'] == true,
    );
  }
}

/// A call someone is ringing you with now.
class Ringing {
  const Ringing({
    required this.convo,
    required this.title,
    required this.group,
    required this.video,
    required this.started,
    required this.from,
    this.pray = false,
  });

  /// Someone is ringing their prayer circle.
  final bool pray;
  final String convo;
  final String title;
  final bool group;
  final bool video;
  final int started;
  final Person from;

  String get key => '$convo-$started';

  static Ringing? fromJson(Object? json) {
    if (json is! Map || json['convo'] is! String) return null;
    return Ringing(
      convo: json['convo'] as String,
      title: json['title'] as String? ?? '',
      group: json['group'] == true,
      video: json['video'] == true,
      started: json['started'] is int ? json['started'] as int : 0,
      from: Person.fromJson(json['from']),
      pray: json['pray'] == true,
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
      circle = json['circle'] as String?,
      other = json['with'] == null ? null : Member.fromJson(json['with']);

  final String id;
  final bool group;
  String title;
  String about;
  Role role;
  bool muted;
  String? invite;
  bool blocked;

  /// A prayer circle's call: the private conversation to go to afterwards,
  /// empty for the one who rang.
  final String? circle;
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

  /// Unread messages and the calls ringing now, in one ask.
  Future<({int unread, List<Ringing> calls})> check();
  Future<({List<Message> messages, List<Member>? members, Convo? convo})> open(
    String id, {
    int after = 0,
  });
  Future<Message> send(
    String id,
    String text, {
    bool prayer = false,
    SiegeAsk? ask,
    int? re,
    ReKind? kind,
  });

  /// The Siege answers I sent to people, and what they said.
  Future<List<Asked>> asks();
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

  /// Sends a photo, GIF or video; [progress] goes from 0 to 1.
  Future<Message> sendMedia(
    String id,
    List<int> bytes,
    String type, {
    int? width,
    int? height,
    String text = '',
    bool prayer = false,
    void Function(double)? progress,
  });

  /// Sends a voice note (AAC in MP4).
  Future<Message> sendVoice(
    String id,
    List<int> bytes,
    int seconds, {
    bool prayer = false,
  });

  /// Starts a call, or finds the one going on.
  Future<({bool video, bool mine})> startCall(String id, {required bool video});
  Future<void> declineCall(String id);
  Future<List<Map<String, Object?>>> iceServers();

  /// Where a message's photo, video, voice note or link picture is, and the
  /// header it needs.
  Uri fileUri(String id, int n, String what);
  Map<String, String> get fileHeaders;

  /// The call room's address, opened as a WebSocket.
  Uri callUri(String id, {required bool video});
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
  msg('Photos and videos are not on yet.'),
  msg('Too many photos and videos. Wait a while and try again.'),
  msg('That file is empty.'),
  msg('That kind of file cannot be sent. Send a photo, a GIF or a video.'),
  msg('That video is too big. Send one under 60 MB.'),
  msg('That picture is too big. Send one under 12 MB.'),
  msg('That recording cannot be sent.'),
  msg('Calls are not on yet.'),
  msg('Too many calls. Wait a while and try again.'),
  msg('This call has ended.'),
  msg('Calls are for groups of up to 50 members, with 8 on a call at once.'),
];

/// Asks the site, at `/StudyBible/api` and [path]. Throws a
/// [MessagesException] with words for the reader.
Future<Map> siteCall(
  String method,
  String path, {
  String token = '',
  Map<String, String> headers = const {},
  Object? body,
  Map<String, String>? query,
  List<int>? bytes,
  String? type,
  void Function(double)? progress,
  Duration wait = const Duration(seconds: 15),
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
        Uri.https(_host, '/StudyBible/api$path', query),
      );
      request.headers
        ..set('x-b4l', '1')
        ..set('x-b4l-client', 'app');
      headers.forEach(request.headers.set);
      if (token.isNotEmpty) {
        request.headers.set('authorization', 'Bearer $token');
      }
      if (bytes != null) {
        request.headers.set('content-type', type ?? 'application/octet-stream');
        request.contentLength = bytes.length;
        const step = 64 * 1024;
        for (var at = 0; at < bytes.length; at += step) {
          request.add(
            bytes.sublist(
              at,
              at + step > bytes.length ? bytes.length : at + step,
            ),
          );
          await request.flush();
          progress?.call((at + step).clamp(0, bytes.length) / bytes.length);
        }
      } else if (body != null) {
        final bytes = utf8.encode(jsonEncode(body));
        request.headers.contentType = ContentType.json;
        request.contentLength = bytes.length;
        request.add(bytes);
      }
      response = await request.close().timeout(wait);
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

class SiteMessages implements MessagesApi {
  SiteMessages(this.settings);

  final Settings settings;

  Future<Map> _call(
    String method,
    String path, {
    Object? body,
    Map<String, String>? query,
    List<int>? bytes,
    String? type,
    void Function(double)? progress,
    Duration wait = const Duration(seconds: 15),
  }) => siteCall(
    method,
    '/messages$path',
    token: settings.accountToken,
    body: body,
    query: query,
    bytes: bytes,
    type: type,
    progress: progress,
    wait: wait,
  );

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
  Future<({int unread, List<Ringing> calls})> check() async {
    final data = await _call('GET', '/unread');
    return (
      unread: data['unread'] as int? ?? 0,
      calls: [
        for (final c in (data['calls'] as List?) ?? const [])
          ?Ringing.fromJson(c),
      ],
    );
  }

  Message _message(Map data) =>
      Message.fromJson(data['message']) ??
      (throw MessagesException(msg('That did not work. Try again.')));

  @override
  Future<Message> sendMedia(
    String id,
    List<int> bytes,
    String type, {
    int? width,
    int? height,
    String text = '',
    bool prayer = false,
    void Function(double)? progress,
  }) async => _message(
    await _call(
      'POST',
      '/c/$id/media',
      bytes: bytes,
      type: type,
      progress: progress,
      wait: const Duration(minutes: 3),
      query: {
        if (width != null && height != null && width > 0 && height > 0) ...{
          'w': '$width',
          'h': '$height',
        },
        if (text.isNotEmpty) 'text': text,
        if (prayer) 'prayer': '1',
      },
    ),
  );

  @override
  Future<Message> sendVoice(
    String id,
    List<int> bytes,
    int seconds, {
    bool prayer = false,
  }) async => _message(
    await _call(
      'POST',
      '/c/$id/voice',
      bytes: bytes,
      type: 'audio/mp4',
      wait: const Duration(minutes: 1),
      query: {'seconds': '$seconds', 'prayer': prayer ? '1' : '0'},
    ),
  );

  @override
  Future<({bool video, bool mine})> startCall(
    String id, {
    required bool video,
  }) async {
    final c = (await _call(
      'POST',
      '/c/$id/call',
      body: {'video': video},
    ))['call'];
    return (
      video: c is Map && c['video'] == true,
      mine: c is Map && c['mine'] == true,
    );
  }

  @override
  Future<void> declineCall(String id) => _call('DELETE', '/c/$id/call');

  @override
  Future<List<Map<String, Object?>>> iceServers() async => [
    for (final s
        in ((await _call('GET', '/ice'))['iceServers'] as List?) ?? const [])
      if (s is Map) s.cast<String, Object?>(),
  ];

  @override
  Uri fileUri(String id, int n, String what) =>
      Uri.https(_host, '/StudyBible/api/messages/c/$id/m/$n/$what');

  @override
  Map<String, String> get fileHeaders => {
    if (settings.accountToken.isNotEmpty)
      'authorization': 'Bearer ${settings.accountToken}',
  };

  @override
  Uri callUri(String id, {required bool video}) => Uri(
    scheme: 'wss',
    host: _host,
    path: '/StudyBible/api/messages/c/$id/call',
    query: video ? 'video=1' : null,
  );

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
  Future<List<Asked>> asks() async => [
    for (final a
        in ((await _call('GET', '/asks'))['asks'] as List?) ?? const [])
      ?Asked.fromJson(a),
  ];

  @override
  Future<Message> send(
    String id,
    String text, {
    bool prayer = false,
    SiegeAsk? ask,
    int? re,
    ReKind? kind,
  }) async {
    final data = await _call(
      'POST',
      '/c/$id',
      body: {
        'text': text,
        'prayer': prayer,
        'ask': ?ask?.toJson(),
        're': ?re,
        'kind': ?kind?.name,
      },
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
    r'(?:^|/)messages/([a-z0-9]{12})(?:\?call=(\w+))?(?:$|[/#&\s])',
  ).firstMatch(text);
  if (c == null) return null;
  return (
    c[2] == null
        ? 'c'
        : c[2] == 'video'
        ? 'video'
        : 'call',
    c[1]!,
  );
}

/// Unread messages, for the count on Together, and calls ringing now. Asked
/// every 15 seconds while the app is open and signed in, and when it comes back.
class Unread extends ChangeNotifier {
  Unread(this.api, {required this.signedIn});

  final MessagesApi api;
  final bool Function() signedIn;
  int count = 0;

  /// Calls ringing now.
  List<Ringing> calls = const [];

  Future<void> refresh() async {
    if (!signedIn()) {
      if (count != 0 || calls.isNotEmpty) {
        count = 0;
        calls = const [];
        notifyListeners();
      }
      return;
    }
    try {
      final now = await api.check();
      final ringing = [for (final c in now.calls) c.key].join(',');
      if (now.unread != count ||
          ringing != [for (final c in calls) c.key].join(',')) {
        count = now.unread;
        calls = now.calls;
        notifyListeners();
      }
    } on Object {
      // Offline: keep the last count.
    }
  }
}
