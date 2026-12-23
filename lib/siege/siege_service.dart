/// Siege, the Bible teacher, in the app: the same server as the website
/// (branded4life.net/StudyBible/api/siege, web/worker/siege). Questions and
/// sermon plans come back as a stream of events; conversations are kept on
/// the phone, and in the account when signed in.
library;

import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:math';

import 'package:flutter/foundation.dart';

import '../i18n/i18n.dart';
import '../settings.dart';
import 'siege_brain.dart';
import 'siege_study.dart';

/// One thing said in a conversation.
/// Up to three suggested questions from a Siege answer.
List<String> nextQuestions(Object? json) => [
  for (final q in json is List ? json : const [])
    if (q is String && q.trim().isNotEmpty) q.trim(),
].take(3).toList();

/// The texts in a list, whatever else is in it.
List<String> stringsOf(Object? json) => [
  for (final x in json is List ? json : const [])
    if (x is String) x,
];

/// An answer put into another language, with the words of the verses it quotes.
class InAnother {
  const InAnother(this.lang, this.text, this.verses);
  final String lang;
  final String text;
  final Map<String, String> verses;

  Map<String, Object?> toJson() => {
    'lang': lang,
    'text': text,
    'verses': verses,
  };

  static InAnother? fromJson(Object? json) {
    if (json is! Map || json['lang'] is! String || json['text'] is! String)
      return null;
    final verses = json['verses'];
    return InAnother(json['lang'] as String, json['text'] as String, {
      if (verses is Map)
        for (final MapEntry(:key, :value) in verses.entries)
          if (value is String) '$key': value,
    });
  }
}

/// Why something made by Siege's studio did not come.
class StudioError implements Exception {
  const StudioError(this.why, {this.crisis = false});
  final SiegeError why;

  /// The words sounded like someone in danger: the helplines are shown.
  final bool crisis;
}

class Said {
  Said({
    required this.role,
    required this.content,
    required this.at,
    this.credits = const [],
    this.crisis = false,
    this.sermon = false,
    List<Proposal>? proposals,
    this.next = const [],
    this.lite = false,
    this.device = false,
    this.refs = const [],
    this.card,
    this.other,
  }) : proposals = proposals ?? [];

  final String role;
  final String content;
  final int at;
  final List<String> credits;

  /// The answer came with the helpline card.
  final bool crisis;

  /// This exchange is a sermon plan (the user line holds the passage and topic).
  final bool sermon;

  /// Facts Siege asked to remember: kept only if the person taps Keep.
  final List<Proposal> proposals;

  /// Questions Siege suggests asking next, shown as buttons under the answer.
  final List<String> next;

  /// Answered offline by Siege lite, from what is on this phone.
  final bool lite;

  /// Written on the phone by offline Siege, the optional download.
  final bool device;

  /// The passages it uses.
  final List<String> refs;

  /// A question about this answer, asked again another day (siege_study.dart).
  StudyCard? card;

  /// The answer in a second language.
  InAnother? other;

  bool get mine => role == 'user';

  Map<String, Object?> toJson() => {
    'role': role,
    'content': content,
    'at': at,
    if (credits.isNotEmpty) 'credits': credits,
    if (crisis) 'crisis': true,
    if (sermon) 'sermon': true,
    if (proposals.isNotEmpty)
      'proposals': [for (final p in proposals) p.toJson()],
    if (next.isNotEmpty) 'next': next,
    if (lite) 'lite': true,
    if (device) 'device': true,
    if (refs.isNotEmpty) 'refs': refs,
    'card': ?card?.toJson(),
    'other': ?other?.toJson(),
  };

  static Said? fromJson(Object? json) {
    if (json is! Map) return null;
    final role = json['role'];
    final content = json['content'];
    if ((role != 'user' && role != 'assistant') || content is! String)
      return null;
    final at = json['at'];
    return Said(
      role: role as String,
      content: content,
      at: at is int ? at : 0,
      credits: [
        for (final c
            in json['credits'] is List ? json['credits'] as List : const [])
          if (c is String) c,
      ],
      crisis: json['crisis'] == true,
      sermon: json['sermon'] == true,
      proposals: [
        for (final p
            in json['proposals'] is List ? json['proposals'] as List : const [])
          ?Proposal.fromJson(p),
      ],
      next: nextQuestions(json['next']),
      lite: json['lite'] == true,
      device: json['device'] == true,
      refs: stringsOf(json['refs']),
      card: StudyCard.fromJson(json['card']),
      other: InAnother.fromJson(json['other']),
    );
  }
}

class Proposal {
  Proposal(this.id, this.text, [this.state]);
  final String id;
  final String text;

  /// 'kept' or 'dropped' once answered.
  String? state;

  Map<String, Object?> toJson() => {'id': id, 'text': text, 'state': ?state};

  static Proposal? fromJson(Object? json) {
    if (json is! Map || json['id'] is! String || json['text'] is! String)
      return null;
    final state = json['state'];
    return Proposal(
      json['id'] as String,
      json['text'] as String,
      state is String ? state : null,
    );
  }
}

class Conversation {
  Conversation({
    required this.id,
    required this.title,
    required this.at,
    List<Said>? said,
  }) : said = said ?? [];
  final String id;
  String title;
  int at;
  final List<Said> said;

  Map<String, Object?> toJson() => {
    'id': id,
    'title': title,
    'at': at,
    'said': [for (final s in said) s.toJson()],
  };

  static Conversation? fromJson(Object? json) {
    if (json is! Map ||
        json['id'] is! String ||
        json['title'] is! String ||
        json['said'] is! List)
      return null;
    final at = json['at'];
    return Conversation(
      id: json['id'] as String,
      title: json['title'] as String,
      at: at is int ? at : 0,
      said: [for (final s in json['said'] as List) ?Said.fromJson(s)],
    );
  }
}

/// What is left today. Nothing runs out for a fully unlocked account.
typedef Allowance = ({int asks, int sermons, bool unlimited});

/// Why a question got no answer.
enum SiegeError { limit, resting, offline, server, empty, signIn, locked }

/// The church traditions Siege can keep in mind, with their names.
final traditions = [
  ('catholic', msg('Catholic')),
  ('orthodox', msg('Orthodox')),
  ('lutheran', msg('Lutheran')),
  ('reformed', msg('Reformed')),
  ('wesleyan', msg('Methodist or Wesleyan')),
  ('baptist', msg('Baptist')),
  ('pentecostal', msg('Pentecostal')),
  ('anglican', msg('Anglican')),
  ('nondenominational', msg('Non-denominational')),
];

/// Who a sermon is for, with their names.
final audiences = [
  ('church', msg('Sunday church')),
  ('youth', msg('Youth group')),
  ('small group', msg('Small group')),
  ('children', msg('Children')),
  ('outreach', msg('Outreach, people new to faith')),
];

/// Lines the server shows while Siege looks things up
/// (web/worker/siege/tools.ts statusLine), here so they are translated.
final statusLines = [
  msg('Reading {ref}…'),
  msg('Searching the Bible for “{words}”…'),
  msg('Looking up the topic “{words}”…'),
  msg('Checking cross-references for {ref}…'),
  msg('Looking at the Greek of {ref}…'),
  msg('Looking at the Hebrew of {ref}…'),
  msg('Studying the word {words}…'),
  msg('Reading study notes on {ref}…'),
  msg('Reading the introduction to {words}…'),
  msg('Looking up “{words}”…'),
  msg('Looking up {words}…'),
  msg('Looking things up…'),
  msg('Writing the answer…'),
  msg('Checking every verse…'),
];

/// The server: branded4life.net, or a stand-in in tests.
abstract class SiegeServer {
  /// A plain call; null when it failed.
  Future<({int status, Map<String, dynamic> body})?> call(
    String method,
    String path, {
    String? token,
    Object? body,
  });

  /// A call that Siege may need up to two minutes for, or one that sends a
  /// file: [json], or [bytes] of that [type]. Null when it failed.
  Future<({int status, Map<String, dynamic> body})?> post(
    String path, {
    Object? json,
    Uint8List? bytes,
    String type = 'application/octet-stream',
    Map<String, String>? query,
    String? token,
  });

  /// A call that answers as events; the first item is the status code.
  Stream<Object> events(String path, Object body, {String? token});
}

class HttpSiegeServer implements SiegeServer {
  const HttpSiegeServer({this.host = 'branded4life.net'});
  final String host;

  Future<HttpClientRequest> _open(
    HttpClient client,
    String method,
    String path,
    String? token,
    Object? body, {
    String? job,
    Map<String, String>? query,
  }) async {
    final request = await client.openUrl(
      method,
      Uri.https(host, '/StudyBible/api/siege$path', query),
    );
    request.headers.set('x-b4l-client', 'app');
    if (job != null) request.headers.set('x-siege-job', job);
    if (token != null && token.isNotEmpty)
      request.headers.set('authorization', 'Bearer $token');
    if (body != null) {
      final bytes = utf8.encode(jsonEncode(body));
      request.headers.contentType = ContentType.json;
      request.contentLength = bytes.length;
      request.add(bytes);
    }
    return request;
  }

  @override
  Future<({int status, Map<String, dynamic> body})?> call(
    String method,
    String path, {
    String? token,
    Object? body,
  }) async {
    final client = HttpClient()
      ..userAgent = 'Branded4Life'
      ..connectionTimeout = const Duration(seconds: 10);
    try {
      final response = await (await _open(
        client,
        method,
        path,
        token,
        body,
      )).close().timeout(const Duration(seconds: 30));
      final text = await response.transform(utf8.decoder).join();
      Object? decoded;
      try {
        decoded = jsonDecode(text);
      } on FormatException {
        decoded = null;
      }
      return (
        status: response.statusCode,
        body: decoded is Map<String, dynamic> ? decoded : <String, dynamic>{},
      );
    } on Exception {
      return null;
    } finally {
      client.close(force: true);
    }
  }

  @override
  Future<({int status, Map<String, dynamic> body})?> post(
    String path, {
    Object? json,
    Uint8List? bytes,
    String type = 'application/octet-stream',
    Map<String, String>? query,
    String? token,
  }) async {
    final client = HttpClient()
      ..userAgent = 'Branded4Life'
      ..connectionTimeout = const Duration(seconds: 10);
    try {
      final request = await _open(
        client,
        'POST',
        path,
        token,
        json,
        query: query,
      );
      if (bytes != null) {
        request.headers.set('content-type', type);
        request.contentLength = bytes.length;
        request.add(bytes);
      }
      final response = await request.close().timeout(
        const Duration(minutes: 2),
      );
      final text = await response.transform(utf8.decoder).join();
      Object? decoded;
      try {
        decoded = jsonDecode(text);
      } on FormatException {
        decoded = null;
      }
      return (
        status: response.statusCode,
        body: decoded is Map<String, dynamic> ? decoded : <String, dynamic>{},
      );
    } on Exception {
      return null;
    } finally {
      client.close(force: true);
    }
  }

  /// A random id for one question or plan, which is also the key to pick its answer up again.
  static String _jobKey() => List.generate(
    20,
    (_) => '0123456789abcdefghijklmnopqrstuvwxyz'[Siege._random.nextInt(36)],
  ).join();

  /// Reads server-sent events, counting them in [seen].
  Stream<Map> _read(HttpClientResponse response, void Function() seen) async* {
    var buffer = '';
    await for (final piece
        in response
            .transform(utf8.decoder)
            .timeout(const Duration(minutes: 5))) {
      buffer += piece;
      int i;
      while ((i = buffer.indexOf('\n\n')) >= 0) {
        final chunk = buffer.substring(0, i);
        buffer = buffer.substring(i + 2);
        if (!chunk.startsWith('data: ')) continue;
        seen();
        try {
          final event = jsonDecode(chunk.substring(6));
          if (event is Map) yield event;
        } on FormatException {
          // A broken event is skipped.
        }
      }
    }
  }

  /// The server runs each question or plan to the end on its own, so when the
  /// connection drops (the phone locks, another app opens) this asks for the
  /// rest, from the last event seen, until the answer is in.
  @override
  Stream<Object> events(String path, Object body, {String? token}) async* {
    final job = _jobKey();
    var count = 0;
    void seen() => count++;
    var client = HttpClient()
      ..userAgent = 'Branded4Life'
      ..connectionTimeout = const Duration(seconds: 10);
    try {
      final response = await (await _open(
        client,
        'POST',
        path,
        token,
        body,
        job: job,
      )).close().timeout(const Duration(seconds: 60));
      yield response.statusCode;
      if (response.statusCode != 200) {
        final text = await response.transform(utf8.decoder).join();
        try {
          final decoded = jsonDecode(text);
          if (decoded is Map) yield decoded;
        } on FormatException {
          // Nothing to read.
        }
        return;
      }
      HttpClientResponse? next = response;
      for (var tries = 0; tries < 40; tries++) {
        if (next != null) {
          try {
            await for (final event in _read(next, seen)) {
              tries = 0;
              yield event;
              if (event['type'] == 'done' || event['type'] == 'error') return;
            }
          } on Exception {
            // Lost the connection; ask again below.
          }
        }
        await Future<void>.delayed(
          Duration(milliseconds: min(500 * (tries + 1), 4000)),
        );
        client.close(force: true);
        client = HttpClient()
          ..userAgent = 'Branded4Life'
          ..connectionTimeout = const Duration(seconds: 10);
        try {
          final again = await (await _open(
            client,
            'GET',
            '/job/$job',
            token,
            null,
            query: {'from': '$count'},
          )).close().timeout(const Duration(seconds: 30));
          if (again.statusCode == 404)
            throw const SocketException('The answer is gone');
          next = again.statusCode == 200 ? again : null;
        } on SocketException catch (e) {
          if (e.message == 'The answer is gone') rethrow;
          next = null;
        } on Exception {
          next = null;
        }
      }
      throw const SocketException('Lost the connection');
    } finally {
      client.close(force: true);
    }
  }
}

class Siege extends ChangeNotifier {
  Siege({required this.settings, this.server = const HttpSiegeServer()}) {
    _load();
  }

  /// The one Siege of the running app, so the verse bar on any page can open it.
  static Siege? current;

  final Settings settings;
  final SiegeServer server;

  static const _mostKept = 30;
  static const _mostHistory = 12;

  /// The server has Siege on, as last seen, so Siege lite still opens
  /// offline.
  late bool on = settings.siegeOn;

  /// Siege lite: answers a question from what is on this phone when the
  /// server can't be reached (lib/siege/siege_lite.dart). Set by the shell.
  Future<String?> Function(String question)? lite;

  /// Offline Siege, when downloaded (lib/siege/offline_siege.dart): the
  /// answer so far on each step, or null when it is not there. Set by the
  /// shell.
  Stream<String>? Function(String question)? offline;
  bool signedIn = false;

  /// The owner unlocked Siege for this account: the heavy model, "go deeper" and sermon plans.
  bool unlocked = false;
  bool rich = false;
  bool resting = false;
  Allowance? left;

  List<Conversation> conversations = [];
  String? currentId;

  /// The passage Siege was opened from: a token such as "JHN.3.16", and its name.
  ({String ref, String name})? from;

  bool busy = false;

  /// What Siege is doing now: a line with {placeholders}, and their values.
  ({String text, Map<String, String> values})? status;
  String partial = '';

  /// Everything Siege did for this question, in order: each thread lights its
  /// own areas of the brain.
  List<Fired> fired = [];

  /// The same for a sermon being planned.
  List<Fired> planFired = [];

  /// How often Siege has used each path of its brain on this phone, so worn
  /// paths show stronger.
  late final Map<String, int> paths = _readPaths();

  Map<String, int> _readPaths() {
    try {
      final kept = jsonDecode(
        settings.siegePaths.isEmpty ? '{}' : settings.siegePaths,
      );
      return {
        if (kept is Map)
          for (final MapEntry(:key, :value) in kept.entries)
            if (value is int) '$key': value,
      };
    } on FormatException {
      return {};
    }
  }

  void keepPaths() {
    final now = jsonEncode(paths);
    if (now != settings.siegePaths && paths.isNotEmpty)
      settings.siegePaths = now;
  }

  bool crisis = false;
  SiegeError? error;

  // Settings, kept on the phone.
  String? tradition;
  String length = 'normal';
  bool memory = true;

  /// The books Siege may use: 'bible', 'apocrypha' or 'all'.
  String library = 'bible';

  /// Some answers leave a question to ask again another day.
  bool study = true;

  /// The second language answers were last put into.
  String? second;

  /// Signed in: what Siege remembers, once loaded.
  List<({String id, String text})>? memories;

  String? get _token =>
      settings.accountToken.isEmpty ? null : settings.accountToken;

  Conversation? get conversation =>
      conversations.where((c) => c.id == currentId).firstOrNull;

  void _load() {
    try {
      final list = jsonDecode(
        settings.siegeConversations.isEmpty
            ? '[]'
            : settings.siegeConversations,
      );
      if (list is List)
        conversations = [for (final c in list) ?Conversation.fromJson(c)];
    } on FormatException {
      conversations = [];
    }
    try {
      final s = jsonDecode(
        settings.siegeSettings.isEmpty ? '{}' : settings.siegeSettings,
      );
      if (s is Map) {
        tradition = s['tradition'] is String ? s['tradition'] as String : null;
        length = s['length'] is String ? s['length'] as String : 'normal';
        memory = s['memory'] != false;
        library = s['library'] is String ? s['library'] as String : 'bible';
        study = s['study'] != false;
        second = s['second'] is String ? s['second'] as String : null;
      }
    } on FormatException {
      // Defaults.
    }
  }

  void _keep() {
    conversations.sort((a, b) => b.at.compareTo(a.at));
    if (conversations.length > _mostKept)
      conversations = conversations.sublist(0, _mostKept);
    settings.siegeConversations = jsonEncode([
      for (final c in conversations) c.toJson(),
    ]);
  }

  void saveSettings({
    String? tradition,
    bool clearTradition = false,
    String? length,
    bool? memory,
    String? library,
    bool? study,
    String? second,
  }) {
    if (clearTradition) this.tradition = null;
    if (tradition != null) this.tradition = tradition;
    if (length != null) this.length = length;
    if (memory != null) this.memory = memory;
    if (library != null) this.library = library;
    if (study != null) this.study = study;
    if (second != null) this.second = second;
    settings.siegeSettings = jsonEncode({
      ..._settingsJson,
      'second': this.second,
    });
    notifyListeners();
  }

  Map<String, Object?> get _settingsJson => {
    'tradition': tradition,
    'length': length,
    'memory': memory,
    'library': library,
    'study': study,
  };

  Future<void> loadStatus() async {
    final r = await server.call('GET', '/status', token: _token);
    if (r == null || r.status != 200) return;
    final b = r.body;
    on = b['on'] == true;
    if (settings.siegeOn != on) settings.siegeOn = on;
    signedIn = b['signedIn'] == true;
    unlocked = b['unlocked'] == true;
    rich = b['rich'] == true;
    final support = b['support'];
    final page = support is String && support.startsWith('https://ko-fi.com/')
        ? support
        : '';
    if (settings.supportPage != page) settings.supportPage = page;
    resting = b['resting'] == true;
    left = _allowance(b['left']) ?? left;
    notifyListeners();
    if (signedIn) unawaited(pullConversations());
  }

  static Allowance? _allowance(Object? json) {
    if (json is! Map) return null;
    final a = json['asks'];
    final s = json['sermons'];
    return (
      asks: a is int ? a : 0,
      sermons: s is int ? s : 0,
      unlimited: json['unlimited'] == true,
    );
  }

  void open({({String ref, String name})? from}) {
    this.from = from;
    error = null;
    if (from != null) currentId = null;
    notifyListeners();
  }

  void newConversation() {
    currentId = null;
    from = null;
    error = null;
    crisis = false;
    notifyListeners();
  }

  void choose(String id) {
    currentId = id;
    from = null;
    error = null;
    notifyListeners();
  }

  void deleteConversation(String id) {
    conversations.removeWhere((c) => c.id == id);
    if (currentId == id) currentId = null;
    _keep();
    notifyListeners();
    if (signedIn) unawaited(server.call('DELETE', '/convs/$id', token: _token));
  }

  void deleteAll() {
    conversations = [];
    currentId = null;
    _keep();
    notifyListeners();
    if (signedIn) unawaited(server.call('DELETE', '/convs', token: _token));
  }

  static final _random = Random.secure();
  static String newId() => List.generate(
    12,
    (_) => '0123456789abcdefghijklmnopqrstuvwxyz'[_random.nextInt(36)],
  ).join();

  Future<void> ask(String question, {bool deeper = false}) async {
    final text = question.trim();
    if (text.isEmpty || busy) return;
    var c = conversation;
    if (c == null) {
      c = Conversation(
        id: newId(),
        title: text.length > 80 ? text.substring(0, 80) : text,
        at: DateTime.now().millisecondsSinceEpoch,
      );
      conversations.insert(0, c);
      currentId = c.id;
    }
    c.said.add(
      Said(
        role: 'user',
        content: text,
        at: DateTime.now().millisecondsSinceEpoch,
      ),
    );
    c.at = DateTime.now().millisecondsSinceEpoch;
    _keep();
    busy = true;
    status = null;
    fired = [];
    partial = '';
    crisis = false;
    error = null;
    notifyListeners();
    var gotCrisis = false;
    try {
      final history = c.said.length > _mostHistory
          ? c.said.sublist(c.said.length - _mostHistory)
          : c.said;
      await for (final event in server.events('/ask', {
        'messages': [
          for (final s in history) {'role': s.role, 'content': s.content},
        ],
        'mode': deeper ? 'deeper' : 'ask',
        'from': from?.ref,
        'lang': Menus.code,
        'settings': {..._settingsJson, 'kids': settings.kidsMode},
      }, token: _token)) {
        if (event is int) {
          if (event != 200) error = SiegeError.server;
          continue;
        }
        final e = event as Map;
        if (error != null) {
          // The refusal's reason.
          error = e['error'] == 'limit'
              ? SiegeError.limit
              : e['error'] == 'locked'
              ? SiegeError.locked
              : e['error'] == 'resting'
              ? SiegeError.resting
              : SiegeError.server;
          left = _allowance(e['left']) ?? left;
          continue;
        }
        switch (e['type']) {
          case 'thread':
            fired.add(Fired.of(e));
          case 'crisis':
            crisis = gotCrisis = true;
          case 'status':
            status = (
              text: '${e['text'] ?? ''}',
              values: {
                for (final MapEntry(:key, :value)
                    in ((e['values'] as Map?) ?? {}).entries)
                  '$key': '$value',
              },
            );
          case 'delta':
            status = null;
            partial += '${e['text'] ?? ''}';
          case 'done':
            c.said.add(
              Said(
                role: 'assistant',
                content: '${e['text'] ?? partial}',
                at: DateTime.now().millisecondsSinceEpoch,
                credits: [
                  for (final x in (e['credits'] as List?) ?? const [])
                    if (x is String) x,
                ],
                crisis: gotCrisis,
                proposals: [
                  for (final p in (e['proposals'] as List?) ?? const [])
                    ?Proposal.fromJson(p),
                ],
                next: nextQuestions(e['next']),
                refs: stringsOf(e['refs']),
                card: StudyCard.fresh(
                  e['card'],
                  DateTime.now().millisecondsSinceEpoch,
                ),
              ),
            );
            left = _allowance(e['left']) ?? left;
            _keep();
            _push(c);
          case 'error':
            error = e['code'] == 'resting'
                ? SiegeError.resting
                : e['code'] == 'empty'
                ? SiegeError.empty
                : SiegeError.server;
            if (e['code'] == 'resting') resting = true;
        }
        notifyListeners();
      }
    } on Exception {
      if (await _offline(c, text)) return;
      final answer = await _lite(text);
      if (answer == null) {
        error = SiegeError.offline;
      } else {
        c.said.add(
          Said(
            role: 'assistant',
            content: answer,
            at: DateTime.now().millisecondsSinceEpoch,
            lite: true,
          ),
        );
        _keep();
      }
    } finally {
      busy = false;
      status = null;
      partial = '';
      notifyListeners();
    }
  }

  /// Offline Siege writes the answer; false when it is not downloaded or
  /// could not.
  Future<bool> _offline(Conversation c, String question) async {
    final stream = offline?.call(question);
    if (stream == null) return false;
    try {
      await for (final text in stream) {
        status = null;
        partial = text;
        notifyListeners();
      }
    } on Object {
      partial = '';
      return false;
    }
    if (partial.trim().isEmpty) return false;
    c.said.add(
      Said(
        role: 'assistant',
        content: partial,
        at: DateTime.now().millisecondsSinceEpoch,
        device: true,
      ),
    );
    _keep();
    return true;
  }

  Future<String?> _lite(String question) async {
    final answer = lite;
    if (answer == null) return null;
    try {
      return await answer(question);
    } on Object {
      return null;
    }
  }

  /// The last question again, after an error.
  Future<void> retry() async {
    final c = conversation;
    final last = c?.said.lastOrNull;
    if (c == null || last == null || !last.mine) return;
    c.said.removeLast();
    await ask(last.content);
  }

  // The studio: courses, arguing, weighing, pictures and sermons.

  /// Asks for one thing made by Siege. Throws a [StudioError].
  Future<Map<String, dynamic>> make(
    String what,
    Map<String, Object?> body,
  ) async => _made(
    await server.post(
      '/$what',
      json: {...body, 'lang': Menus.code},
      token: _token,
    ),
  );

  /// Sends a picture or a sound. Throws a [StudioError].
  Future<Map<String, dynamic>> show(
    String what,
    Uint8List bytes,
    String type,
  ) async => _made(
    await server.post(
      '/$what',
      bytes: bytes,
      type: type,
      query: {'lang': Menus.code},
      token: _token,
    ),
  );

  Map<String, dynamic> _made(
    ({int status, Map<String, dynamic> body})? answer,
  ) {
    if (answer == null) throw const StudioError(SiegeError.offline);
    final b = answer.body;
    if (_allowance(b['left']) case final now?) {
      left = now;
      notifyListeners();
    }
    if (answer.status == 200) return b;
    throw StudioError(switch (b['error']) {
      'limit' => SiegeError.limit,
      'resting' => SiegeError.resting,
      'empty' => SiegeError.empty,
      _ => SiegeError.server,
    }, crisis: b['error'] == 'crisis');
  }

  /// Puts an answer into another language, and keeps it with the answer.
  /// Throws a [StudioError].
  Future<void> inAnother(Said said, String to) async {
    final d = _made(
      await server.post(
        '/translate',
        json: {'text': said.content, 'to': to},
        token: _token,
      ),
    );
    said.other = InAnother.fromJson(d);
    if (said.other == null) throw const StudioError(SiegeError.server);
    _changed(said);
  }

  /// A question from an earlier answer was asked again.
  void markCard(Said said, bool knew) {
    said.card = said.card?.marked(knew, DateTime.now().millisecondsSinceEpoch);
    _changed(said);
  }

  /// Something kept with [said] changed. Its conversation is a moment newer,
  /// so other devices take it, but keeps its place in the list.
  void _changed(Said said) {
    final c = conversations.where((c) => c.said.contains(said)).firstOrNull;
    if (c != null) c.at++;
    _keep();
    if (c != null) _push(c);
    notifyListeners();
  }

  void _push(Conversation c) {
    if (!signedIn) return;
    unawaited(
      server.call(
        'PUT',
        '/convs/${c.id}',
        token: _token,
        body: {
          'title': c.title,
          'at': c.at,
          'said': [for (final s in c.said) s.toJson()],
        },
      ),
    );
  }

  /// Signed in: brings in conversations from the account that this phone
  /// lacks or has older, and sends up the ones only this phone has.
  Future<void> pullConversations() async {
    final r = await server.call('GET', '/convs', token: _token);
    final list = r?.body['conversations'];
    if (list is! List) return;
    final here = {for (final c in conversations) c.id: c};
    var changed = false;
    for (final item in list.take(_mostKept)) {
      if (item is! Map || item['id'] is! String) continue;
      final id = item['id'] as String;
      final at = item['at'] is int ? item['at'] as int : 0;
      if ((here[id]?.at ?? -1) >= at) continue;
      final one = await server.call('GET', '/convs/$id', token: _token);
      final c = one == null
          ? null
          : Conversation.fromJson({...one.body, 'id': id});
      if (c == null) continue;
      here[id] = c;
      changed = true;
    }
    final known = {
      for (final item in list)
        if (item is Map) item['id'],
    };
    for (final c in conversations) {
      if (!known.contains(c.id)) _push(c);
    }
    if (changed) {
      conversations = here.values.toList();
      _keep();
      notifyListeners();
    }
  }

  Future<void> loadMemories() async {
    final r = await server.call('GET', '/memory', token: _token);
    final list = r?.body['memories'];
    if (list is List) {
      memories = [
        for (final m in list)
          if (m is Map && m['id'] is String && m['text'] is String)
            (id: m['id'] as String, text: m['text'] as String),
      ];
      notifyListeners();
    }
  }

  Future<void> forgetMemory(String id) async {
    memories = [...?memories?.where((m) => m.id != id)];
    notifyListeners();
    await server.call('DELETE', '/memory/$id', token: _token);
  }

  Future<void> forgetAll() async {
    memories = [];
    notifyListeners();
    await server.call('DELETE', '/memory', token: _token);
  }

  /// Keep or No thanks, under an answer.
  Future<void> answerProposal(Said said, Proposal p, bool yes) async {
    if (p.state != null) return;
    p.state = yes ? 'kept' : 'dropped';
    notifyListeners();
    final r = await server.call(
      'POST',
      '/memory/${p.id}/${yes ? 'keep' : 'drop'}',
      token: _token,
    );
    if ((r == null || r.status != 200) && yes) p.state = null;
    if (yes) memories = null;
    _keep();
    final c = conversations.where((c) => c.said.contains(said)).firstOrNull;
    if (c != null) _push(c);
    notifyListeners();
  }

  // Sermon plans.

  bool planning = false;
  String plan = '';
  List<String> planCredits = const [];
  SiegeError? planError;
  ({String text, Map<String, String> values})? planStatus;

  /// A finished sermon plan goes into Siege's history, so it opens again like any conversation.
  void _rememberPlan(
    String topic,
    String passage,
    String text,
    List<String> credits,
  ) {
    final what = [
      passage.trim(),
      topic.trim(),
    ].where((x) => x.isNotEmpty).join(' · ');
    final heading = RegExp(
      r'^##\s*(.+)$',
      multiLine: true,
    ).firstMatch(text)?.group(1)?.replaceAll('**', '').trim();
    final title = heading == null || heading.isEmpty ? what : heading;
    final now = DateTime.now().millisecondsSinceEpoch;
    final c = Conversation(
      id: newId(),
      title: title.length > 80 ? title.substring(0, 80) : title,
      at: now,
    );
    c.said.add(Said(role: 'user', content: what, at: now, sermon: true));
    c.said.add(
      Said(
        role: 'assistant',
        content: text,
        at: now + 1,
        credits: credits,
        sermon: true,
      ),
    );
    conversations.insert(0, c);
    _keep();
    _push(c);
  }

  Future<void> planSermon({
    required String topic,
    required String passage,
    required String audience,
    required int minutes,
    bool richer = false,
    bool group = false,
  }) async {
    if (planning || (topic.trim().isEmpty && passage.trim().isEmpty)) return;
    planning = true;
    plan = '';
    planCredits = const [];
    planError = null;
    planStatus = null;
    planFired = [];
    notifyListeners();
    var refused = false;
    var partialPlan = '';
    try {
      await for (final event in server.events('/sermon', {
        'topic': topic,
        'passage': passage,
        'audience': audience,
        'minutes': minutes,
        'rich': richer,
        if (group) 'kind': 'group',
        'lang': Menus.code,
        'settings': _settingsJson,
      }, token: _token)) {
        if (event is int) {
          if (event == 401) planError = SiegeError.signIn;
          refused = event != 200;
          if (refused) planError ??= SiegeError.server;
          continue;
        }
        final e = event as Map;
        if (refused) {
          if (planError != SiegeError.signIn) {
            planError = e['error'] == 'limit'
                ? SiegeError.limit
                : e['error'] == 'locked'
                ? SiegeError.locked
                : e['error'] == 'resting'
                ? SiegeError.resting
                : SiegeError.server;
          }
          left = _allowance(e['left']) ?? left;
          continue;
        }
        switch (e['type']) {
          case 'thread':
            planFired.add(Fired.of(e));
          case 'status':
            planStatus = (
              text: '${e['text'] ?? ''}',
              values: {
                for (final MapEntry(:key, :value)
                    in ((e['values'] as Map?) ?? {}).entries)
                  '$key': '$value',
              },
            );
          case 'delta':
            planStatus = null;
            partialPlan += '${e['text'] ?? ''}';
          case 'done':
            plan = '${e['text'] ?? partialPlan}';
            planCredits = [
              for (final x in (e['credits'] as List?) ?? const [])
                if (x is String) x,
            ];
            left = _allowance(e['left']) ?? left;
            _rememberPlan(topic, passage, plan, planCredits);
          case 'error':
            planError = e['code'] == 'resting'
                ? SiegeError.resting
                : e['code'] == 'empty'
                ? SiegeError.empty
                : SiegeError.server;
        }
        notifyListeners();
      }
    } on Exception {
      planError = SiegeError.offline;
    } finally {
      planning = false;
      planStatus = null;
      notifyListeners();
    }
  }

  /// Questions from Teach it back go into the history too, each asked again
  /// from tomorrow.
  void keepCards(String title, List<({String q, String a, String ref})> cards) {
    if (cards.isEmpty) return;
    final now = DateTime.now().millisecondsSinceEpoch;
    final c = Conversation(
      id: newId(),
      title: title.length > 80 ? title.substring(0, 80) : title,
      at: now,
    );
    for (final (i, card) in cards.indexed) {
      c.said
        ..add(Said(role: 'user', content: card.q, at: now + i * 2))
        ..add(
          Said(
            role: 'assistant',
            content: '${card.a} [[${card.ref}]]',
            at: now + i * 2 + 1,
            refs: [card.ref],
            card: StudyCard.fresh({
              'q': card.q,
              'a': card.a,
              'ref': card.ref,
            }, now),
          ),
        );
    }
    conversations.insert(0, c);
    _keep();
    _push(c);
    notifyListeners();
  }

  void clearPlan() {
    plan = '';
    planError = null;
    notifyListeners();
  }
}
