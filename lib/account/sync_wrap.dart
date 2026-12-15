/// Sync carried by the account, exactly as the website does it
/// (web/src/lib/user/syncwrap.ts). A passkey gives a secret of its own (the
/// WebAuthn PRF extension); the sync code is locked with a key made from it,
/// and only the locked code is kept with the account, so the same passkey on
/// another device opens it and sync starts there by itself. The server cannot
/// open it.
library;

import 'dart:convert';
import 'dart:math';
import 'dart:typed_data';

import 'package:crypto/crypto.dart';
import 'package:pointycastle/export.dart';

import '../sync/sync_code.dart' show hkdf;

/// What every device asks each passkey for: SHA-256 of
/// "branded4life account sync v1", in base64url.
const prfSalt = '9j0bqxWq19L6PkcHBVqlk9dD9ExPgd5661KxcxPgkKk';

String b64url(List<int> bytes) => base64Url.encode(bytes).replaceAll('=', '');

Uint8List fromB64url(String text) =>
    base64Url.decode(text.padRight((text.length + 3) & ~3, '='));

Uint8List _key(List<int> secret) =>
    hkdf(secret, utf8.encode('branded4life sync'), 'b4l account wrap', 32);

Uint8List _gcm(
  bool encrypt,
  List<int> secret,
  String passkey,
  Uint8List iv,
  Uint8List data,
) {
  final cipher = GCMBlockCipher(AESEngine())
    ..init(
      encrypt,
      AEADParameters(
        KeyParameter(_key(secret)),
        128,
        iv,
        Uint8List.fromList(utf8.encode(passkey)),
      ),
    );
  return cipher.process(data);
}

/// The code locked with [secret] for [passkey]: base64url of iv(12) | AES-GCM.
String lockCode(
  List<int> secret,
  String passkey,
  String code, {
  Uint8List? iv,
}) {
  final nonce =
      iv ??
      Uint8List.fromList(
        List.generate(12, (_) => Random.secure().nextInt(256)),
      );
  final sealed = _gcm(
    true,
    secret,
    passkey,
    nonce,
    Uint8List.fromList(utf8.encode(code)),
  );
  return b64url([...nonce, ...sealed]);
}

/// The code, or null when this secret or passkey does not open it.
String? unlockCode(List<int> secret, String passkey, String locked) {
  try {
    final raw = fromB64url(locked);
    if (raw.length < 29) return null;
    final plain = _gcm(
      false,
      secret,
      passkey,
      raw.sublist(0, 12),
      raw.sublist(12),
    );
    return utf8.decode(plain);
  } on Object {
    return null;
  }
}

/// Lets devices tell whether they hold the same code, without showing it.
String codeCheck(String code) => sha256
    .convert(utf8.encode('b4l code check $code'))
    .toString()
    .substring(0, 32);
