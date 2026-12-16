/// A reading group's chat, the same as the website's (web/worker/chat.ts):
/// messages, prayer requests and "I'm praying", sent under this phone's group
/// code and the first name it gave the group.
library;

import 'dart:convert';
import 'dart:io';

import '../settings.dart';

const _host = 'branded4life.net';

class ChatMessage {
  ChatMessage({
    required this.n,
    required this.name,
    required this.text,
    required this.at,
    this.prayer = false,
    this.mine = false,
    this.praying = 0,
    this.iPray = false,
  });

  final int n;
  final String name;
  final String text;
  final DateTime at;
  final bool prayer;
  final bool mine;
  int praying;
  bool iPray;

  static ChatMessage? fromJson(Object? json) {
    if (json is! Map ||
        json['n'] is! int ||
        json['name'] is! String ||
        json['text'] is! String) {
      return null;
    }
    return ChatMessage(
      n: json['n'] as int,
      name: json['name'] as String,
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

/// What the chat screen needs from the site; tests hand in their own.
abstract class ChatApi {
  Future<List<ChatMessage>> messages(String group, {int after = 0});
  Future<ChatMessage> post(
    String group,
    String name,
    String text, {
    bool prayer = false,
  });
  Future<void> takeBack(String group, int n);
  Future<({int praying, bool iPray})> pray(String group, int n);
}

class SiteChat implements ChatApi {
  SiteChat(this.settings);

  final Settings settings;

  Future<Object?> _call(
    String method,
    String group,
    String path, {
    Object? body,
    Map<String, String>? query,
  }) async {
    final client = HttpClient()
      ..userAgent = 'Branded4Life'
      ..connectionTimeout = const Duration(seconds: 8);
    try {
      final request = await client.openUrl(
        method,
        Uri.https(_host, '/StudyBible/api/groups/$group/chat$path', query),
      );
      request.headers.set('x-b4l-who', settings.groupToken);
      if (body != null) {
        request.headers.contentType = ContentType.json;
        request.write(jsonEncode(body));
      }
      final response = await request.close().timeout(
        const Duration(seconds: 15),
      );
      final text = await response.transform(utf8.decoder).join();
      Object? data;
      try {
        data = text.isEmpty ? null : jsonDecode(text);
      } on FormatException {
        data = null;
      }
      if (response.statusCode >= 400) {
        throw HttpException(
          data is Map && data['error'] is String
              ? data['error'] as String
              : 'Could not reach the group. Check the connection and try again.',
        );
      }
      return data;
    } finally {
      client.close(force: true);
    }
  }

  @override
  Future<List<ChatMessage>> messages(String group, {int after = 0}) async {
    final data = await _call(
      'GET',
      group,
      '',
      query: after > 0 ? {'after': '$after'} : null,
    );
    if (data is! Map || data['messages'] is! List) return const [];
    return [for (final m in data['messages'] as List) ?ChatMessage.fromJson(m)];
  }

  @override
  Future<ChatMessage> post(
    String group,
    String name,
    String text, {
    bool prayer = false,
  }) async {
    final data = await _call(
      'POST',
      group,
      '',
      body: {'name': name, 'text': text, 'prayer': prayer},
    );
    final m = data is Map ? ChatMessage.fromJson(data['message']) : null;
    if (m == null) {
      throw const HttpException(
        'Could not reach the group. Check the connection and try again.',
      );
    }
    return m;
  }

  @override
  Future<void> takeBack(String group, int n) => _call('DELETE', group, '/$n');

  @override
  Future<({int praying, bool iPray})> pray(String group, int n) async {
    final data = await _call('POST', group, '/$n/praying');
    return (
      praying: data is Map && data['praying'] is int
          ? data['praying'] as int
          : 0,
      iPray: data is Map && data['iPray'] == true,
    );
  }
}
