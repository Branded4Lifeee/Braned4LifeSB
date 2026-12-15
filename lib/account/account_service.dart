/// The optional account, the same one as on the website
/// (notes/ACCOUNTS_DESIGN.md): a name, the passkeys that sign in to it and an
/// optional email address for sign-in codes.
/// It holds nothing about the reader's notes; everything in the app works
/// without it. Signed in, sync turns on by itself and follows the reader to
/// every device where they sign in, locked with the passkey (sync_wrap.dart).
library;

import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

import '../i18n/i18n.dart';
import '../settings.dart';
import '../sync/sync_service.dart';
import 'sync_wrap.dart';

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

/// Where sync stands for this phone and account: [linked] (this phone syncs
/// with the account's code), [needCode] (the account has a code this passkey
/// cannot open: type it once), [off] (the account carries no sync yet).
enum AccountSync { unknown, linked, needCode, off }

class Account extends ChangeNotifier {
  Account({
    required this.settings,
    required this.sync,
    AccountServer? server,
    PasskeyDevice? passkeys,
  }) : server = server ?? const HttpAccountServer(),
       passkeys = passkeys ?? const ChannelPasskeys() {
    // Turning sync off everywhere also stops the account carrying it; turning
    // it on while signed in links it.
    sync.onTurnedOffEverywhere = syncTurnedOffEverywhere;
    sync.onTurnedOn = () => syncAfterSignIn().catchError((_) {});
  }

  final Settings settings;
  final Sync sync;
  final AccountServer server;
  final PasskeyDevice passkeys;

  AccountStatus status = AccountStatus.unknown;
  AccountInfo? info;
  AccountSync syncState = AccountSync.unknown;
  bool busy = false;

  /// The passkey's sync secret from this sign-in, kept only in memory.
  ({String passkey, Uint8List value})? _secret;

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
    _secret = null;
    info = null;
    status = AccountStatus.signedOut;
    syncState = AccountSync.unknown;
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
      await syncAfterSignIn();
    } on AccountException {
      if (status == AccountStatus.unknown) {
        status = AccountStatus.signedOut;
        notifyListeners();
      }
    }
  }

  /// The request for the phone, with the sync secret asked for too.
  String _request(Map<String, dynamic> options) {
    final o = Map<String, dynamic>.from(options);
    final extensions = Map<String, dynamic>.from(
      (o['extensions'] as Map?) ?? const {},
    );
    extensions['prf'] = {
      'eval': {'first': prfSalt},
    };
    o['extensions'] = extensions;
    return jsonEncode(o);
  }

  /// Reads the phone's answer and takes the sync secret out of it, so it is
  /// never sent anywhere.
  Map<String, dynamic> _answer(String json) {
    final response = Map<String, dynamic>.from(jsonDecode(json) as Map);
    final extensions = Map<String, dynamic>.from(
      (response['clientExtensionResults'] as Map?) ?? const {},
    );
    final prf = extensions.remove('prf');
    if (prf is Map &&
        prf['results'] is Map &&
        (prf['results'] as Map)['first'] is String) {
      _secret = (
        passkey: response['id'] as String,
        value: fromB64url((prf['results'] as Map)['first'] as String),
      );
    }
    response['clientExtensionResults'] = extensions;
    return response;
  }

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
    await syncAfterSignIn();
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
    await syncAfterSignIn();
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
    if (syncState == AccountSync.linked) await _saveLink();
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

  // Sync carried by the account, as on the website (account.svelte.ts).

  Future<void> _askSecret() async {
    final o = await _call('POST', '/login/options', {});
    _answer(await passkeys.get(_request(o['options'] as Map<String, dynamic>)));
    if (_secret == null) {
      throw AccountException(
        msg(
          'This passkey cannot carry sync. Type the sync code on each device instead, or add a passkey from another phone or computer.',
        ),
      );
    }
  }

  Future<void> _saveLink() async {
    final secret = _secret;
    if (secret == null || !sync.on) return;
    await _call('PUT', '/sync', {
      'passkey': secret.passkey,
      'locked': lockCode(secret.value, secret.passkey, sync.code),
      'check': codeCheck(sync.code),
    });
    syncState = AccountSync.linked;
    notifyListeners();
  }

  bool _joining = false;

  /// Works out where sync stands for this phone and account, and joins up what
  /// it can by itself.
  Future<void> syncAfterSignIn() async {
    if (!signedIn || _joining) return;
    _joining = true;
    try {
      final body = await _call('GET', '/sync');
      final wraps = [
        for (final w in (body['wraps'] as List?) ?? const [])
          (
            passkey: w['passkey'] as String,
            locked: w['locked'] as String,
            check: w['check'] as String,
          ),
      ];
      final here = sync.on ? codeCheck(sync.code) : null;
      final secret = _secret;
      if (wraps.isEmpty) {
        // The account carries no sync yet: this phone's sync becomes the
        // account's, turned on here first if need be.
        if (secret != null) {
          if (!sync.on) await sync.turnOn();
          await _saveLink();
        } else {
          syncState = AccountSync.off;
        }
        return;
      }
      if (here != null && wraps.any((w) => w.check == here)) {
        syncState = AccountSync.linked;
        if (secret != null && !wraps.any((w) => w.passkey == secret.passkey)) {
          await _saveLink();
        }
        return;
      }
      final mine = secret == null
          ? null
          : wraps.where((w) => w.passkey == secret.passkey).firstOrNull;
      final code = mine == null
          ? null
          : unlockCode(secret!.value, secret.passkey, mine.locked);
      if (code != null) {
        // Join the account's sync; everything on this phone is kept and joined in.
        await sync.turnOn(code);
        syncState = AccountSync.linked;
      } else {
        syncState = AccountSync.needCode;
      }
    } finally {
      _joining = false;
      notifyListeners();
    }
  }

  /// Turns sync on for the account from this phone.
  Future<void> linkSync() => _work(() async {
    if (_secret == null) await _askSecret();
    _joining = true;
    try {
      if (!sync.on) await sync.turnOn();
    } finally {
      _joining = false;
    }
    await _saveLink();
  });

  /// Joins the account's sync with a code typed once, and lets this passkey
  /// open it next time.
  Future<void> joinAccountSync(String typed) => _work(() async {
    _joining = true;
    try {
      await sync.turnOn(typed);
    } finally {
      _joining = false;
    }
    if (_secret == null) {
      try {
        await _askSecret();
      } on AccountException {
        // Fine: this phone syncs; next time the code is typed again.
      }
    }
    if (_secret != null) {
      await _saveLink();
    } else {
      syncState = AccountSync.linked;
    }
  });

  /// Opens the account's sync with a passkey, when the sign-in was from before.
  Future<void> unlockWithPasskey() => _work(() async {
    await _askSecret();
    await syncAfterSignIn();
  });

  /// Sync was turned off on every device: the account stops carrying it.
  Future<void> syncTurnedOffEverywhere() async {
    if (!signedIn) return;
    try {
      await _call('DELETE', '/sync');
    } on AccountException {
      // The copy is gone anyway; the locked code opens nothing.
    }
    syncState = AccountSync.off;
    notifyListeners();
  }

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
      await syncAfterSignIn();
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
