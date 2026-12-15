import 'dart:convert';
import 'dart:typed_data';

import 'package:crypto/crypto.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:gecko_bible/account/account_service.dart';
import 'package:gecko_bible/account/sync_wrap.dart';
import 'package:gecko_bible/data/user_data.dart';
import 'package:gecko_bible/settings.dart';
import 'package:gecko_bible/sync/sync_service.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:sqlite3/sqlite3.dart';

import 'sync_test.dart' show FakeServer;

/// Locked by the website's own code (web/tests/syncwrap.test.ts), with the
/// secret 1..32, the passkey "cred-123" and the iv 0..11.
const webLocked =
    'AAECAwQFBgcICQoLO6ENmvOxoRpdq-n9QOxa5Eokw9cCVVx1WU8kluYH2SiOjZSQ6i1W9lKeLSok';
const webCode = 'ABCDE-FGHJK-MNPQR-STVWX-YZ012';

/// The account service (web/worker/account.ts), kept in memory: enough of it
/// to sign up, sign in and carry sync.
class FakeAccounts implements AccountServer {
  final passkeys = <String>{};
  final sessions = <String>{};
  final wraps = <String, ({String locked, String check})>{};
  final sent = <Object?>[];
  var _n = 0;

  Map<String, dynamic> _me(String token) => {
    'account': {'id': 'u1', 'name': 'Ruth', 'colour': 2, 'created': 0},
    'syncLinked': wraps.isNotEmpty,
    'passkeys': [
      for (final p in passkeys) {'id': p, 'label': 'Android app', 'created': 0, 'used': 0},
    ],
    'sessions': [
      {'id': 's', 'label': 'Android app', 'created': 0, 'seen': 0, 'current': true},
    ],
    'token': token,
  };

  @override
  Future<AccountReply> call(String method, String path, {String? token, Object? body}) async {
    sent.add(body);
    final b = (body as Map?)?.cast<String, dynamic>() ?? {};
    final options = {
      'challenge': 'c${_n++}',
      'rpId': 'branded4life.net',
      'extensions': {
        'prf': {
          'eval': {'first': prfSalt},
        },
      },
    };
    switch ((method, path)) {
      case ('POST', '/register/options') || ('POST', '/login/options'):
        return (status: 200, body: {'id': 'ch', 'options': options});
      case ('POST', '/register/verify'):
        final response = b['response'] as Map;
        passkeys.add(response['id'] as String);
        final t = 'token${_n++}';
        sessions.add(t);
        return (status: 200, body: _me(t));
      case ('POST', '/login/verify'):
        final response = b['response'] as Map;
        if (!passkeys.contains(response['id'])) {
          return (status: 404, body: <String, dynamic>{'error': 'No'});
        }
        final t = 'token${_n++}';
        sessions.add(t);
        return (status: 200, body: _me(t));
    }
    if (!sessions.contains(token)) return (status: 401, body: <String, dynamic>{});
    switch ((method, path)) {
      case ('GET', ''):
        return (status: 200, body: _me(token!));
      case ('POST', '/logout'):
        sessions.remove(token);
        return (status: 200, body: <String, dynamic>{});
      case ('GET', '/sync'):
        return (
          status: 200,
          body: {
            'wraps': [
              for (final MapEntry(:key, :value) in wraps.entries)
                {'passkey': key, 'locked': value.locked, 'check': value.check},
            ],
          },
        );
      case ('PUT', '/sync'):
        final check = b['check'] as String;
        wraps.removeWhere((_, w) => w.check != check);
        wraps[b['passkey'] as String] = (locked: b['locked'] as String, check: check);
        return (status: 200, body: <String, dynamic>{});
      case ('DELETE', '/sync'):
        wraps.clear();
        return (status: 200, body: <String, dynamic>{});
    }
    return (status: 404, body: <String, dynamic>{});
  }
}

/// The phone's passkeys: each has its own secret, as a real one does.
class FakePasskeys implements PasskeyDevice {
  final secrets = <String, Uint8List>{};
  final requests = <Map<String, dynamic>>[];
  String? use;
  var prf = true;

  Map<String, dynamic> _answer(String id) => {
    'id': id,
    'rawId': id,
    'type': 'public-key',
    'response': <String, dynamic>{},
    'clientExtensionResults': {
      if (prf)
        'prf': {
          'enabled': true,
          'results': {'first': b64url(secrets[id]!)},
        },
    },
  };

  @override
  Future<bool> supported() async => true;

  @override
  Future<String> create(String requestJson) async {
    requests.add(jsonDecode(requestJson) as Map<String, dynamic>);
    final id = 'key${secrets.length}';
    secrets[id] = Uint8List.fromList(List.generate(32, (i) => i * 7 + secrets.length));
    use = id;
    return jsonEncode(_answer(id));
  }

  @override
  Future<String> get(String requestJson) async {
    requests.add(jsonDecode(requestJson) as Map<String, dynamic>);
    return jsonEncode(_answer(use!));
  }
}

void main() {
  group('sync carried by the account', () {
    final secret = Uint8List.fromList(List.generate(32, (i) => i + 1));

    test('asks passkeys for the same input as the website', () {
      expect(prfSalt, b64url(sha256.convert(utf8.encode('branded4life account sync v1')).bytes));
    });

    test('opens what the website locked, and locks it the same way', () {
      expect(unlockCode(secret, 'cred-123', webLocked), webCode);
      expect(lockCode(secret, 'cred-123', webCode, iv: Uint8List.fromList(List.generate(12, (i) => i))), webLocked);
      expect(unlockCode(secret, 'cred-999', webLocked), isNull);
      expect(unlockCode(Uint8List(32), 'cred-123', webLocked), isNull);
      expect(unlockCode(secret, 'cred-123', 'garbage'), isNull);
      final mine = lockCode(secret, 'k', webCode);
      expect(unlockCode(secret, 'k', mine), webCode);
    });

    test('tells codes apart as the website does', () {
      expect(codeCheck(webCode), '4f736f471dbfc194e5833ab0c7a2b894');
    });
  });

  group('account', () {
    late UserData userData;
    late Settings settings;
    late Sync sync;
    late FakeAccounts accounts;
    late FakePasskeys keys;
    late Account account;

    setUp(() async {
      SharedPreferences.setMockInitialValues({});
      settings = Settings(await SharedPreferences.getInstance());
      userData = UserData(sqlite3.openInMemory());
      sync = Sync(userData: userData, settings: settings, server: FakeServer());
      accounts = FakeAccounts();
      keys = FakePasskeys();
      account = Account(settings: settings, sync: sync, server: accounts, passkeys: keys);
    });
    tearDown(() {
      account.dispose();
      sync.dispose();
      userData.close();
    });

    test('making an account turns sync on and keeps the code locked', () async {
      await account.signUp('Ruth');
      expect(account.signedIn, isTrue);
      expect(settings.accountToken, isNotEmpty);
      expect(sync.on, isTrue);
      expect(account.syncState, AccountSync.linked);
      final wrap = accounts.wraps['key0']!;
      expect(wrap.locked, isNot(contains(sync.code.substring(0, 5))));
      expect(unlockCode(keys.secrets['key0']!, 'key0', wrap.locked), sync.code);
      // The passkey was asked for its secret, and the secret was never sent.
      expect(keys.requests.first['extensions']['prf']['eval']['first'], prfSalt);
      expect(jsonEncode(accounts.sent), isNot(contains(b64url(keys.secrets['key0']!))));
    });

    test('signing in again brings sync back by itself', () async {
      await account.signUp('Ruth');
      final code = sync.code;
      await account.signOut();
      sync.turnOffHere();
      expect(sync.on, isFalse);
      await account.signIn();
      expect(sync.on, isTrue);
      expect(sync.code, code);
      expect(account.syncState, AccountSync.linked);
    });

    test('a passkey that cannot open the code asks for it once', () async {
      await account.signUp('Ruth');
      final code = sync.code;
      await account.signOut();
      sync.turnOffHere();
      // Another passkey on the account, with a secret of its own.
      keys.secrets['other'] = Uint8List(32)..fillRange(0, 32, 9);
      accounts.passkeys.add('other');
      keys.use = 'other';
      await account.signIn();
      expect(account.syncState, AccountSync.needCode);
      expect(sync.on, isFalse);
      await account.joinAccountSync(code);
      expect(sync.code, code);
      expect(account.syncState, AccountSync.linked);
      expect(accounts.wraps.keys, containsAll(['key0', 'other']));
      // Next time it opens by itself.
      await account.signOut();
      sync.turnOffHere();
      await account.signIn();
      expect(sync.code, code);
    });

    test('turning sync off everywhere stops the account carrying it', () async {
      await account.signUp('Ruth');
      await sync.turnOffEverywhere();
      expect(accounts.wraps, isEmpty);
      expect(account.syncState, AccountSync.off);
    });

    test('with no passkey secret, sync waits to be asked', () async {
      keys.prf = false;
      await account.signUp('Ruth');
      expect(sync.on, isFalse);
      expect(account.syncState, AccountSync.off);
    });

    test('says nothing to the server until someone signs in', () async {
      await account.load();
      expect(account.status, AccountStatus.signedOut);
      expect(accounts.sent, isEmpty);
    });
  });
}
