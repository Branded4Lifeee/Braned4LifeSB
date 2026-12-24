/// Voices on verses (web/worker/said.ts): on which verses someone in one of
/// the reader's groups has spoken, so that the reader can light them. They are
/// heard on the website's own page, in Live together.
library;

import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart';

import '../data/bible_repository.dart';

abstract final class Voices {
  /// Every verse with a voice, by book, chapter and verse.
  static final verses = ValueNotifier<Set<(int, int, int)>>(const {});
  static String _for = '';
  static DateTime? _at;

  /// Asks the server, at most every five minutes. Quiet when it cannot.
  static Future<void> refresh(String token, {bool now = false}) async {
    if (token.isEmpty) {
      _for = '';
      if (verses.value.isNotEmpty) verses.value = const {};
      return;
    }
    final last = _at;
    if (!now &&
        _for == token &&
        last != null &&
        DateTime.now().difference(last) < const Duration(minutes: 5)) {
      return;
    }
    _for = token;
    _at = DateTime.now();
    final got = await fetch(token);
    // Someone may have signed out meanwhile.
    if (got != null && _for == token) verses.value = got;
  }

  /// Which verses of [passage]'s chapter have a voice.
  static Set<int> on(Passage passage) => {
    for (final (book, chapter, verse) in verses.value)
      if (book == passage.book && chapter == passage.chapter) verse,
  };

  /// Tests replace it, so that nothing is asked.
  @visibleForTesting
  static Future<Set<(int, int, int)>?> Function(String token) fetch = _fetch;

  static Future<Set<(int, int, int)>?> _fetch(String token) async {
    final client = HttpClient()
      ..userAgent = 'Branded4Life'
      ..connectionTimeout = const Duration(seconds: 8);
    try {
      final request = await client.getUrl(
        Uri.https('branded4life.net', '/StudyBible/api/said'),
      );
      request.headers
        ..set('authorization', 'Bearer $token')
        ..set('x-b4l-client', 'app');
      final reply = await request.close().timeout(const Duration(seconds: 15));
      final text = await reply.transform(utf8.decoder).join();
      return reply.statusCode == 200 ? versesIn(jsonDecode(text)) : null;
    } on Object {
      return null;
    } finally {
      client.close(force: true);
    }
  }

  @visibleForTesting
  static Set<(int, int, int)> versesIn(Object? answer) => {
    if (answer case {'said': final List<Object?> said})
      for (final each in said)
        if (each case {
          'ok': true,
          'book': final int book,
          'chapter': final int chapter,
          'verse': final int verse,
        })
          (book, chapter, verse),
  };
}
