/// The optional account, the same one as on the website
/// (notes/ACCOUNTS_DESIGN.md): a name, the ways in (passkeys, an email address
/// for sign-in codes) and, unless turned off on this phone, the reader's notes,
/// kept in the account so every device where they sign in has the same.
/// Everything in the app works without it.
library;

import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

import '../i18n/i18n.dart';
import '../settings.dart';
import '../sync/sync_service.dart';
import 'sync_wrap.dart' show codeCheck;

// What the server can answer (web/worker/account.ts), so it is shown in the
// reader's language.
final serverTexts = [
  msg('Too many tries. Wait an hour and try again.'),
  msg('Too many changes. Wait an hour and try again.'),
  msg('Choose a name of 2 to 40 letters.'),
  msg('Accounts are for people aged 13 and over.'),
  msg('This account has as many passkeys as it can have.'),
  msg('That took too long. Try again.'),
  msg('Sign in again first.'),
  msg('The passkey could not be checked. Try again.'),
  msg('That passkey is already in use.'),
  msg(
    'This passkey is not linked to an account here. It may have been removed.',
  ),
  msg(
    'This is the only way into your account, so it cannot be removed. Delete the account instead.',
  ),
  msg('Not signed in.'),
  msg('Email codes are not ready yet. Use a passkey for now.'),
  msg('Type a whole email address, such as name@example.com.'),
  msg('Too many codes. Wait an hour and try again.'),
  msg('The email could not be sent. Check the address and try again.'),
  msg('That code has run out. Ask for a new one.'),
  msg('Too many wrong codes. Ask for a new one.'),
  msg('That code is not right. Check it and try again.'),
  msg('That email is already used by another account.'),
  msg(
    'This is the only way into your account, so it cannot be removed. Add a passkey first, or delete the account.',
  ),
];

class AccountException implements Exception {
  const AccountException(this.message);

  final String message;

  @override
  String toString() => message;
}

/// What the account service answered.
typedef AccountReply = ({int status, Map<String, dynamic> body});

/// The account service: branded4life.net, or a stand-in in tests.
abstract class AccountServer {
  Future<AccountReply> call(
    String method,
    String path, {
    String? token,
    Object? body,
  });
}

class HttpAccountServer implements AccountServer {
  const HttpAccountServer({this.host = 'branded4life.net'});

  final String host;

  @override
  Future<AccountReply> call(
    String method,
    String path, {
    String? token,
    Object? body,
  }) async {
    final client = HttpClient()
      ..userAgent = 'Branded4Life'
      ..connectionTimeout = const Duration(seconds: 10);
    try {
      final request = await client.openUrl(
        method,
        Uri.https(host, '/StudyBible/api/account$path'),
      );
      request.headers
        ..set('x-b4l', '1')
        ..set('x-b4l-client', 'app');
      if (token != null && token.isNotEmpty) {
        request.headers.set('authorization', 'Bearer $token');
      }
      if (body != null) {
        final bytes = utf8.encode(jsonEncode(body));
        request.headers.contentType = ContentType.json;
        request.contentLength = bytes.length;
        request.add(bytes);
      }
      final response = await request.close().timeout(
        const Duration(seconds: 30),
      );
      final text = await response.transform(utf8.decoder).join();
      Map<String, dynamic> data;
      try {
        final decoded = jsonDecode(text);
        data = decoded is Map<String, dynamic> ? decoded : {};
      } on FormatException {
        data = {};
      }
      return (status: response.statusCode, body: data);
    } finally {
      client.close(force: true);
    }
  }
}

/// Making and using passkeys: Android's Credential Manager
/// (android_kotlin/Passkeys.kt), or a stand-in in tests. Both take and give the
/// WebAuthn JSON the website uses.
abstract class PasskeyDevice {
  Future<bool> supported();
  Future<String> create(String requestJson);
  Future<String> get(String requestJson);
}

class ChannelPasskeys implements PasskeyDevice {
  const ChannelPasskeys();

  static const _channel = MethodChannel('gecko/passkeys');

  @override
  Future<bool> supported() async {
    try {
      return await _channel.invokeMethod<bool>('supported') ?? false;
    } on Object {
      return false;
    }
  }

  @override
  Future<String> create(String requestJson) => _ask('create', requestJson);

  @override
  Future<String> get(String requestJson) => _ask('get', requestJson);

  Future<String> _ask(String method, String json) async {
    try {
      final answer = await _channel.invokeMethod<String>(method, {
        'json': json,
      });
      if (answer == null) {
        throw AccountException(
          msg(
            'The passkey did not work here. Try again, or try another device.',
          ),
        );
      }
      return answer;
    } on PlatformException catch (e) {
      throw AccountException(switch (e.code) {
        'cancelled' => msg('Cancelled.'),
        'none' => msg(
          'There is no passkey for this account on this phone yet. Make an account, or add a passkey from a device that is signed in.',
        ),
        _ => msg(
          'The passkey did not work here. Try again, or try another device.',
        ),
      });
    } on MissingPluginException {
      throw AccountException(
        msg('This phone cannot use passkeys, so it cannot sign in.'),
      );
    }
  }
}

class AccountInfo {
  AccountInfo.fromJson(Map<String, dynamic> json)
    : id = (json['account'] as Map?)?['id'] as String? ?? '',
      name = (json['account'] as Map?)?['name'] as String? ?? '',
      colour = (json['account'] as Map?)?['colour'] as int? ?? 0,
      email = (json['account'] as Map?)?['email'] as String?,
      syncLinked = json['syncLinked'] == true,
      passkeys = [
        for (final k in (json['passkeys'] as List?) ?? const [])
          (
            id: k['id'] as String,
            label: k['label'] as String,
            used: k['used'] as int,
          ),
      ],
      sessions = [
        for (final s in (json['sessions'] as List?) ?? const [])
          (
            id: s['id'] as String,
            label: s['label'] as String,
            seen: s['seen'] as int,
            current: s['current'] == true,
          ),
      ];

  final String id;
  final String name;
  final int colour;

  /// The address sign-in codes go to, if the account has one.
  final String? email;
  final bool syncLinked;
  final List<({String id, String label, int used})> passkeys;
  final List<({String id, String label, int seen, bool current})> sessions;
}

enum AccountStatus { unknown, signedOut, signedIn, unavailable }

class Account extends ChangeNotifier {
  Account({
    required this.settings,
    required this.sync,
    AccountServer? server,
    PasskeyDevice? passkeys,
  }) : server = server ?? const HttpAccountServer(),
       passkeys = passkeys ?? const ChannelPasskeys() {
    sync.onSignedOut = _signedOutHere;
  }

  final Settings settings;
  final Sync sync;
  final AccountServer server;
  final PasskeyDevice passkeys;

  AccountStatus status = AccountStatus.unknown;
  AccountInfo? info;
  bool busy = false;

  /// Whether this phone keeps its notes in the account.
  bool get notesOn => !settings.accountNotesOff;

  bool get signedIn => status == AccountStatus.signedIn;

  Future<Map<String, dynamic>> _call(
    String method,
    String path, [
    Object? body,
  ]) async {
    final AccountReply reply;
    try {
      reply = await server.call(
        method,
        path,
        token: settings.accountToken,
        body: body,
      );
    } on Object {
      throw AccountException(
        msg('This needs a connection. Try again when you are online.'),
      );
    }
    if (reply.status == 401) {
      _signedOutHere();
      throw AccountException(
        reply.body['error'] as String? ?? msg('Not signed in.'),
      );
    }
    if (reply.status == 503) {
      status = AccountStatus.unavailable;
      notifyListeners();
      throw AccountException(msg('Accounts are not ready yet.'));
    }
    if (reply.status >= 300) {
      throw AccountException(
        reply.body['error'] as String? ?? msg('That did not work. Try again.'),
      );
    }
    return reply.body;
  }

  void _signedIn(Map<String, dynamic> body) {
    if (body['token'] case final String token) settings.accountToken = token;
    info = AccountInfo.fromJson(body);
    settings.accountName = info!.name;
    status = AccountStatus.signedIn;
    notifyListeners();
  }

  void _signedOutHere() {
    settings.accountToken = '';
    settings.accountName = '';
    sync.stopAccountNotes();
    info = null;
    status = AccountStatus.signedOut;
    notifyListeners();
  }

  /// Asks the server who is signed in, if this phone signed in before.
  Future<void> load() async {
    if (settings.accountToken.isEmpty) {
      status = AccountStatus.signedOut;
      notifyListeners();
      return;
    }
    try {
      _signedIn(await _call('GET', ''));
      await notesAfterSignIn();
    } on AccountException {
      if (status == AccountStatus.unknown) {
        status = AccountStatus.signedOut;
        notifyListeners();
      }
    }
  }

  /// The request for the phone, and its answer, as WebAuthn JSON.
  String _request(Map<String, dynamic> options) => jsonEncode(options);
  Map<String, dynamic> _answer(String json) =>
      Map<String, dynamic>.from(jsonDecode(json) as Map);

  Future<void> _work(Future<void> Function() fn) async {
    busy = true;
    notifyListeners();
    try {
      await fn();
    } finally {
      busy = false;
      notifyListeners();
    }
  }

  Future<void> signUp(String name) => _work(() async {
    final o = await _call('POST', '/register/options', {
      'name': name,
      'adult': true,
    });
    final response = _answer(
      await passkeys.create(_request(o['options'] as Map<String, dynamic>)),
    );
    _signedIn(
      await _call('POST', '/register/verify', {
        'id': o['id'],
        'response': response,
        'label': 'Android app',
      }),
    );
    await notesAfterSignIn();
  });

  Future<void> signIn() => _work(() async {
    final o = await _call('POST', '/login/options', {});
    final response = _answer(
      await passkeys.get(_request(o['options'] as Map<String, dynamic>)),
    );
    _signedIn(
      await _call('POST', '/login/verify', {
        'id': o['id'],
        'response': response,
        'label': 'Android app',
      }),
    );
    await notesAfterSignIn();
  });

  Future<void> addPasskey() => _work(() async {
    final o = await _call('POST', '/register/options', {});
    final response = _answer(
      await passkeys.create(_request(o['options'] as Map<String, dynamic>)),
    );
    _signedIn(
      await _call('POST', '/register/verify', {
        'id': o['id'],
        'response': response,
        'label': 'Android app',
      }),
    );
  });

  Future<void> rename(String name) =>
      _work(() async => _signedIn(await _call('PATCH', '', {'name': name})));

  Future<void> setColour(int colour) => _work(
    () async => _signedIn(await _call('PATCH', '', {'colour': colour})),
  );

  Future<void> removePasskey(String id) => _work(
    () async => _signedIn(
      await _call('DELETE', '/passkeys/${Uri.encodeComponent(id)}'),
    ),
  );

  Future<void> signOutDevice(String id) => _work(() async {
    final current = info?.sessions.any((s) => s.current && s.id == id) ?? false;
    final body = await _call('DELETE', '/sessions/${Uri.encodeComponent(id)}');
    if (current) {
      _signedOutHere();
    } else {
      _signedIn(body);
    }
  });

  Future<void> signOut() => _work(() async {
    try {
      await _call('POST', '/logout', {});
    } on AccountException {
      // Signed out here anyway.
    }
    _signedOutHere();
  });

  /// Everything the account holds, as JSON text to save or share.
  Future<String> download() async =>
      const JsonEncoder.withIndent(' ').convert(await _call('GET', '/export'));

  Future<void> deleteAccount() => _work(() async {
    await _call('DELETE', '', {'confirm': 'delete'});
    _signedOutHere();
  });

  // Notes kept in the account, as on the website (account.svelte.ts).

  /// Keeps this phone's notes in the account, unless turned off here. A sync
  /// code this account carried before (the old locked sync) is synced one
  /// last time and retired, since the account now keeps the notes itself.
  Future<void> notesAfterSignIn() async {
    final account = info;
    if (!signedIn || account == null || !notesOn) return;
    if (sync.on && account.syncLinked) {
      try {
        final body = await _call('GET', '/sync');
        final here = codeCheck(sync.code);
        final linked = [
          for (final w in (body['wraps'] as List?) ?? const [])
            w['check'] as String,
        ].contains(here);
        if (linked) {
          await sync.syncNow();
          if (sync.state == SyncState.done) {
            await sync.turnOffEverywhere();
            await _call('DELETE', '/sync');
          }
        }
      } on Object {
        // The code keeps going until the next sign-in; nothing is lost.
      }
    }
    await sync.startAccountNotes(account.id);
    notifyListeners();
  }

  /// Turns keeping notes in the account on or off for this phone. The notes
  /// here stay either way.
  Future<void> setNotes(bool on) => _work(() async {
    settings.accountNotesOff = !on;
    if (on) {
      await notesAfterSignIn();
    } else {
      sync.stopAccountNotes();
    }
  });

  // Email codes: for people without a passkey on this phone, or to get back in
  // after losing one. The address is kept only to send codes.

  /// Whether branded4life.net can send email codes yet.
  bool emailReady = false;

  Future<void> loadEmailReady() async {
    try {
      emailReady = (await _call('GET', '/email'))['ready'] == true;
    } on AccountException {
      emailReady = false;
    }
    notifyListeners();
  }

  /// Sends a 6-digit code to [email]; gives the id to check it with.
  Future<String> sendEmailCode(String email) async {
    busy = true;
    notifyListeners();
    try {
      final body = await _call('POST', '/email/start', {
        'email': email,
        'lang': Menus.code,
      });
      return body['id'] as String;
    } finally {
      busy = false;
      notifyListeners();
    }
  }

  /// Signs in (or, with [name], makes the account) with the code from the
  /// email. False when no account has this address yet and a name is needed.
  Future<bool> signInWithCode(
    String id,
    String code, {
    String? name,
    bool adult = false,
  }) async {
    var done = false;
    await _work(() async {
      final body = await _call('POST', '/email/verify', {
        'id': id,
        'code': code,
        'label': 'Android app',
        if (name != null) ...{'name': name, 'adult': adult},
      });
      if (body['needName'] == true) return;
      _signedIn(body);
      done = true;
      await notesAfterSignIn();
    });
    return done;
  }

  /// Adds the address the code was sent to, to the account signed in here.
  Future<void> addEmail(String id, String code) => _work(
    () async => _signedIn(
      await _call('POST', '/email/verify', {'id': id, 'code': code}),
    ),
  );

  Future<void> removeEmail() =>
      _work(() async => _signedIn(await _call('DELETE', '/email')));
}
