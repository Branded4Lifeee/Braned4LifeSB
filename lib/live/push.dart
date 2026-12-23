/// Notifications about messages and groups (Push.kt, web/worker/push.ts,
/// notes/LIVE.md). Off until the reader turns them on.
library;

import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

import '../settings.dart';

abstract final class Push {
  static const channel = MethodChannel('b4l/push');

  static Future<String?> _ask(String method, [Object? value]) async {
    try {
      return await channel.invokeMethod<String>(method, value);
    } on MissingPluginException {
      return null;
    } on PlatformException catch (error) {
      debugPrint('Push: $error');
      return null;
    }
  }

  /// The conversation on the screen, which needs no notification.
  static void showing(String? id) => unawaited(_ask('showing', id));

  /// Signs the live pages in as the app is.
  static Future<void> session(String token) => _ask('session', token);

  /// Gives the server this phone's address, so it can be told. False when
  /// that did not work.
  static Future<bool> register(Settings settings) async {
    final address = await _ask('address');
    if (address == null) return false;
    return _tell(settings, 'PUT', address);
  }

  /// Stops them on this phone.
  static Future<void> stop(Settings settings) async {
    if (!settings.pushOn) return;
    settings.pushOn = false;
    final address = await _ask('address');
    if (address != null) await _tell(settings, 'DELETE', address);
    await _ask('forget');
  }

  static Future<bool> _tell(
    Settings settings,
    String method,
    String address,
  ) async {
    final client = HttpClient()
      ..userAgent = 'Branded4Life'
      ..connectionTimeout = const Duration(seconds: 8);
    try {
      final request = await client.openUrl(
        method,
        Uri.https('branded4life.net', '/StudyBible/api/push/device'),
      );
      request.headers
        ..set('authorization', 'Bearer ${settings.accountToken}')
        ..contentType = ContentType.json;
      request.write(jsonEncode({'kind': 'fcm', 'address': address}));
      final reply = await request.close().timeout(const Duration(seconds: 10));
      await reply.drain<void>();
      return reply.statusCode < 300;
    } on Exception catch (error) {
      debugPrint('Push: $error');
      return false;
    } finally {
      client.close();
    }
  }
}
