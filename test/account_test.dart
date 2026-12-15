import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:crypto/crypto.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:b4l_study_bible/account/account_service.dart';
import 'package:b4l_study_bible/account/sync_wrap.dart';
import 'package:b4l_study_bible/data/bible_repository.dart';
import 'package:b4l_study_bible/data/user_data.dart';
import 'package:b4l_study_bible/settings.dart';
import 'package:b4l_study_bible/sync/sync_service.dart';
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
  final emails = <String, String>{}; // code id -> address
  final sites = <({String provider, String subject, String user})>[];
  String? oauthChallenge;
  bool oauthNew = true;
  String? email;
  var emailReady = true;
  final sent = <Object?>[];
  var _n = 0;

  Map<String, dynamic> _me(String token) => {
    'account': {
      'id': 'u1',
      'name': 'Ruth',
      'colour': 2,
      'created': 0,
      'email': email,
    },
    'syncLinked': wraps.isNotEmpty,
    'identities': [
      for (final o in sites)
        {
          'provider': o.provider,
          'subject': o.subject,
          'email': 'ruth@gmail.com',
          'created': 0,
          'used': 0,
        },
    ],
    'passkeys': [
      for (final p in passkeys)
        {'id': p, 'label': 'Android app', 'created': 0, 'used': 0},
    ],
    'sessions': [
      {
        'id': 's',
        'label': 'Android app',
        'created': 0,
        'seen': 0,
        'current': true,
      },
    ],
    'token': token,
  };

  @override
  Future<AccountReply> call(
    String method,
    String path, {
    String? token,
    Object? body,
  }) async {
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
      case ('GET', '/oauth'):
        return (
          status: 200,
          body: <String, dynamic>{
            'providers': ['google'],
          },
        );
      case ('POST', '/oauth/google/start'):
        oauthChallenge = b['challenge'] as String?;
        return (
          status: 200,
          body: <String, dynamic>{
            'url': 'https://accounts.google.com/o/oauth2/v2/auth?state=s',
          },
        );
      case ('POST', '/oauth/app'):
        if (b['code'] != 'one' ||
            sha256.convert(utf8.encode(b['verifier'] as String)).toString() !=
                oauthChallenge) {
          return (
            status: 400,
            body: <String, dynamic>{'error': 'That did not work. Try again.'},
          );
        }
        if (oauthNew && b['name'] == null) {
          return (
            status: 200,
            body: <String, dynamic>{'needName': true, 'name': 'Ruth Moab'},
          );
        }
        sites.add((provider: 'google', subject: 'g1', user: 'u1'));
        oauthNew = false;
        final t = 'token${_n++}';
        sessions.add(t);
        return (status: 200, body: _me(t));
      case ('GET', '/email'):
        return (status: 200, body: <String, dynamic>{'ready': emailReady});
      case ('POST', '/email/start'):
        final id = 'e${_n++}';
        emails[id] = b['email'] as String;
        return (status: 200, body: <String, dynamic>{'id': id});
      case ('POST', '/email/verify'):
        final address = emails[b['id']];
        if (address == null || b['code'] != '123456') {
          return (
            status: 400,
            body: <String, dynamic>{
              'error': 'That code is not right. Check it and try again.',
            },
          );
        }
        if (sessions.contains(token)) {
          email = address;
          return (status: 200, body: _me(token!));
        }
        if (email != address) {
          if (b['name'] == null)
            return (status: 200, body: <String, dynamic>{'needName': true});
          email = address;
        }
        final t = 'token${_n++}';
        sessions.add(t);
        return (status: 200, body: _me(t));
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
    if (!sessions.contains(token))
      return (status: 401, body: <String, dynamic>{});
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
        wraps[b['passkey'] as String] = (
          locked: b['locked'] as String,
          check: check,
        );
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
    secrets[id] = Uint8List.fromList(
      List.generate(32, (i) => i * 7 + secrets.length),
    );
    use = id;
    return jsonEncode(_answer(id));
  }

  @override
  Future<String> get(String requestJson) async {
    requests.add(jsonDecode(requestJson) as Map<String, dynamic>);
    return jsonEncode(_answer(use!));
  }
}

/// The notes kept in the account (web/worker/account.ts, /notes), for the
/// sessions [accounts] knows.
class FakeNotes implements SyncServer {
  FakeNotes(this.accounts);

  final FakeAccounts accounts;
  (List<int>, String)? copy;
  var _etags = 0;

  String? get text => copy == null ? null : utf8.decode(gzip.decode(copy!.$1));

  @override
  Future<SyncReply> call(
    String method,
    String path, {
    required String auth,
    Map<String, String> headers = const {},
    List<int>? body,
  }) async {
    if (!accounts.sessions.contains(auth)) {
      return (status: 401, body: <int>[], etag: null);
    }
    switch (method) {
      case 'GET':
        if (copy == null) return (status: 404, body: <int>[], etag: null);
        return (status: 200, body: copy!.$1, etag: copy!.$2);
      case 'PUT':
        final ok = copy == null
            ? headers['if-none-match'] == '*'
            : headers['if-match'] == copy!.$2;
        if (!ok) return (status: 412, body: <int>[], etag: null);
        copy = (body!, '"n${++_etags}"');
        return (status: 200, body: <int>[], etag: copy!.$2);
    }
    return (status: 405, body: <int>[], etag: null);
  }
}

void main() {
  group('sync carried by the account', () {
    final secret = Uint8List.fromList(List.generate(32, (i) => i + 1));

    test('asks passkeys for the same input as the website', () {
      expect(
        prfSalt,
        b64url(
          sha256.convert(utf8.encode('branded4life account sync v1')).bytes,
        ),
      );
    });

    test('opens what the website locked, and locks it the same way', () {
      expect(unlockCode(secret, 'cred-123', webLocked), webCode);
      expect(
        lockCode(
          secret,
          'cred-123',
          webCode,
          iv: Uint8List.fromList(List.generate(12, (i) => i)),
        ),
        webLocked,
      );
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
    late FakeNotes notes;
    late FakePasskeys keys;
    late Account account;

    setUp(() async {
      SharedPreferences.setMockInitialValues({});
      settings = Settings(await SharedPreferences.getInstance());
      userData = UserData(sqlite3.openInMemory());
      accounts = FakeAccounts();
      notes = FakeNotes(accounts);
      sync = Sync(
        userData: userData,
        settings: settings,
        server: FakeServer(),
        notesServer: notes,
      );
      keys = FakePasskeys();
      account = Account(
        settings: settings,
        sync: sync,
        server: accounts,
        passkeys: keys,
      );
    });
    tearDown(() {
      account.dispose();
      sync.dispose();
      userData.close();
    });

    test('making an account keeps the notes here in it', () async {
      userData.save(const Passage(1, 1, 1), const Mark(note: 'In the start'));
      await account.signUp('Ruth');
      expect(account.signedIn, isTrue);
      expect(settings.accountToken, isNotEmpty);
      expect(sync.mode, SyncMode.account);
      expect(sync.state, SyncState.done);
      expect(notes.text, contains('In the start'));
    });

    test('another phone gets the notes by signing in', () async {
      await account.signUp('Ruth');
      userData.save(const Passage(1, 1, 1), const Mark(note: 'From phone one'));
      await sync.syncNow();
      // Phone two, with a note of its own.
      SharedPreferences.setMockInitialValues({});
      final settings2 = Settings(await SharedPreferences.getInstance());
      final data2 = UserData(sqlite3.openInMemory());
      final sync2 = Sync(
        userData: data2,
        settings: settings2,
        server: FakeServer(),
        notesServer: notes,
      );
      final account2 = Account(
        settings: settings2,
        sync: sync2,
        server: accounts,
        passkeys: keys,
      );
      data2.save(const Passage(43, 3, 16), const Mark(note: 'From phone two'));
      await account2.signIn();
      expect(data2.mark(const Passage(1, 1, 1)).note, 'From phone one');
      await sync.syncNow();
      expect(userData.mark(const Passage(43, 3, 16)).note, 'From phone two');
      account2.dispose();
      sync2.dispose();
      data2.close();
    });

    test('moves the old locked sync over and retires its code', () async {
      await account.signUp('Ruth');
      account.sync.stopAccountNotes();
      await sync.turnOn();
      final code = sync.code;
      userData.save(const Passage(1, 1, 1), const Mark(note: 'Synced by code'));
      await sync.syncNow();
      accounts.wraps['key0'] = (locked: 'x', check: codeCheck(code));
      await account.signOut();
      await account.signIn();
      expect(sync.mode, SyncMode.account);
      expect(sync.on, isFalse);
      expect(accounts.wraps, isEmpty);
      expect(notes.text, contains('Synced by code'));
    });

    test('a code not carried by the account just gives way', () async {
      await sync.turnOn();
      await account.signUp('Ruth');
      expect(sync.mode, SyncMode.account);
      expect(sync.on, isFalse);
    });

    test('turning it off here keeps the notes on this phone', () async {
      userData.save(const Passage(1, 1, 1), const Mark(note: 'Mine'));
      await account.signUp('Ruth');
      await account.setNotes(false);
      expect(sync.mode, SyncMode.off);
      expect(settings.accountNotesOff, isTrue);
      expect(userData.mark(const Passage(1, 1, 1)).note, 'Mine');
      await account.signOut();
      await account.signIn();
      expect(sync.mode, SyncMode.off);
      await account.setNotes(true);
      expect(sync.mode, SyncMode.account);
    });

    test('signed out elsewhere: syncing stops and the notes stay', () async {
      await account.signUp('Ruth');
      accounts.sessions.clear();
      userData.save(const Passage(1, 1, 1), const Mark(note: 'Kept'));
      await sync.syncNow();
      expect(sync.mode, SyncMode.off);
      expect(account.signedIn, isFalse);
      expect(userData.mark(const Passage(1, 1, 1)).note, 'Kept');
    });

    test('says nothing to the server until someone signs in', () async {
      await account.load();
      expect(account.status, AccountStatus.signedOut);
      expect(accounts.sent, isEmpty);
    });
  });

  group('signing in with Google', () {
    late UserData userData;
    late Settings settings;
    late Sync sync;
    late FakeAccounts accounts;
    late Account account;
    final opened = <Uri>[];

    setUp(() async {
      SharedPreferences.setMockInitialValues({});
      settings = Settings(await SharedPreferences.getInstance());
      userData = UserData(sqlite3.openInMemory());
      accounts = FakeAccounts();
      sync = Sync(
        userData: userData,
        settings: settings,
        server: FakeServer(),
        notesServer: FakeNotes(accounts),
      );
      opened.clear();
      account = Account(
        settings: settings,
        sync: sync,
        server: accounts,
        passkeys: FakePasskeys(),
        openPage: (url) async => opened.add(url),
      );
    });
    tearDown(() {
      account.dispose();
      sync.dispose();
      userData.close();
    });

    test(
      'opens Google, then makes the account when the app is sent back',
      () async {
        await account.loadSites();
        expect(account.sites, ['google']);
        await account.signInWith('google');
        expect(opened.single.host, 'accounts.google.com');
        // The secret stays on the phone; only its hash was sent.
        expect(settings.oauthVerifier, isNotEmpty);
        expect(
          jsonEncode(accounts.sent),
          isNot(contains(settings.oauthVerifier)),
        );
        await account.takeSignInLink('b4l://signin?code=one');
        expect(account.pendingName, 'Ruth Moab');
        expect(account.signedIn, isFalse);
        await account.finishWithSite('Ruth');
        expect(account.signedIn, isTrue);
        expect(account.pendingName, isNull);
        expect(account.info!.sites.single.provider, 'google');
        expect(sync.mode, SyncMode.account);
        // Next time it signs straight in.
        await account.signOut();
        await account.signInWith('google');
        await account.takeSignInLink('b4l://signin?code=one');
        expect(account.signedIn, isTrue);
      },
    );

    test(
      'a link back with an error, or another phone\'s code, signs nothing in',
      () async {
        await account.takeSignInLink('b4l://signin?error=cancelled');
        expect(account.returnError, 'Signing in was cancelled.');
        await account.signInWith('google');
        settings.oauthVerifier = 'not-the-one';
        await expectLater(
          account.takeSignInLink('b4l://signin?code=one'),
          throwsA(isA<AccountException>()),
        );
        expect(account.signedIn, isFalse);
      },
    );
  });

  group('email codes', () {
    late UserData userData;
    late Settings settings;
    late Sync sync;
    late FakeAccounts accounts;
    late Account account;

    setUp(() async {
      SharedPreferences.setMockInitialValues({});
      settings = Settings(await SharedPreferences.getInstance());
      userData = UserData(sqlite3.openInMemory());
      accounts = FakeAccounts();
      sync = Sync(
        userData: userData,
        settings: settings,
        server: FakeServer(),
        notesServer: FakeNotes(accounts),
      );
      account = Account(
        settings: settings,
        sync: sync,
        server: accounts,
        passkeys: FakePasskeys(),
      );
    });
    tearDown(() {
      account.dispose();
      sync.dispose();
      userData.close();
    });

    test('knows whether the site can send codes', () async {
      await account.loadEmailReady();
      expect(account.emailReady, isTrue);
      accounts.emailReady = false;
      await account.loadEmailReady();
      expect(account.emailReady, isFalse);
    });

    test(
      'makes an account with a code, then signs in with a new one',
      () async {
        final id = await account.sendEmailCode('ruth@example.com');
        expect(accounts.sent.last, containsPair('lang', 'en'));
        await expectLater(
          account.signInWithCode(id, '000000'),
          throwsA(isA<AccountException>()),
        );
        expect(await account.signInWithCode(id, '123456'), isFalse);
        expect(account.signedIn, isFalse);
        expect(
          await account.signInWithCode(id, '123456', name: 'Ruth', adult: true),
          isTrue,
        );
        expect(account.signedIn, isTrue);
        expect(account.info!.email, 'ruth@example.com');
        expect(settings.accountToken, isNotEmpty);
        // The notes are kept in the account straight away.
        expect(sync.mode, SyncMode.account);

        await account.signOut();
        final again = await account.sendEmailCode('ruth@example.com');
        expect(await account.signInWithCode(again, '123456'), isTrue);
        expect(account.signedIn, isTrue);
      },
    );

    test('adds an address to a passkey account', () async {
      await account.signUp('Ruth');
      expect(account.info!.email, isNull);
      final id = await account.sendEmailCode('ruth@example.com');
      await account.addEmail(id, '123456');
      expect(account.info!.email, 'ruth@example.com');
    });
  });
}
