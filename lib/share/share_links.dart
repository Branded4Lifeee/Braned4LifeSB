/// Share links on branded4life.net: https://`branded4life.net/s/<id>`, the same
/// as the website's (web/worker/shares.ts). Making one needs no account: the
/// edit key that comes back is kept on this phone, so whoever shared can
/// change or delete it later.
library;

import 'dart:convert';
import 'dart:io';

import '../settings.dart';

const _host = 'branded4life.net';
const _base = '/StudyBible/api/shares';

class Share {
  const Share(this.id, this.kind, this.title, this.body);

  final String id;
  final String kind;
  final String title;
  final Object? body;
}

/// The /s/ id in a pasted link or message, or null.
String? shareIdFrom(String text) =>
    RegExp(r'branded4life\.net/s/([a-z0-9]{10})\b').firstMatch(text)?[1] ??
    RegExp(r'/s/([a-z0-9]{10})\b').firstMatch(text)?[1];

String shareLink(String id) => 'https://$_host/s/$id';

Future<(int, Object?)> _call(
  String method,
  String path, {
  Object? body,
  String? key,
  String base = _base,
  Map<String, String>? query,
}) async {
  final client = HttpClient()
    ..userAgent = 'Branded4Life'
    ..connectionTimeout = const Duration(seconds: 8);
  try {
    final request = await client.openUrl(
      method,
      Uri.https(_host, '$base$path', query),
    );
    if (key != null) request.headers.set('authorization', 'Bearer $key');
    if (body != null) {
      request.headers.contentType = ContentType.json;
      request.write(jsonEncode(body));
    }
    final response = await request.close().timeout(const Duration(seconds: 15));
    final text = await response.transform(utf8.decoder).join();
    Object? data;
    try {
      data = text.isEmpty ? null : jsonDecode(text);
    } on FormatException {
      data = null;
    }
    return (response.statusCode, data);
  } finally {
    client.close(force: true);
  }
}

String _error(Object? data, String fallback) =>
    data is Map && data['error'] is String ? data['error'] as String : fallback;

/// Puts something up under a new /s/ link and returns its id.
Future<String> makeShare(
  Settings settings,
  String kind,
  String title,
  Object body,
) async {
  final (status, data) = await _call(
    'POST',
    '',
    body: {'kind': kind, 'title': title, 'body': body},
  );
  if (status != 201 || data is! Map || data['id'] is! String) {
    throw HttpException(_error(data, 'The link could not be made.'));
  }
  final id = data['id'] as String;
  settings.setShareKey(id, data['editKey'] as String);
  return id;
}

Future<Share> fetchShare(String id) async {
  final (status, data) = await _call('GET', '/$id');
  if (status == 404) {
    throw const HttpException('There is nothing shared at this link.');
  }
  if (status != 200 ||
      data is! Map ||
      data['kind'] is! String ||
      data['title'] is! String) {
    throw const HttpException('The link could not be opened.');
  }
  return Share(
    id,
    data['kind'] as String,
    data['title'] as String,
    data['body'],
  );
}

/// Changes a share this phone made.
Future<void> updateShare(
  Settings settings,
  String id,
  String kind,
  String title,
  Object body,
) async {
  final key = settings.shareKey(id);
  if (key == null) {
    throw const HttpException('Only the person who shared this can change it.');
  }
  final (status, data) = await _call(
    'PUT',
    '/$id',
    body: {'kind': kind, 'title': title, 'body': body},
    key: key,
  );
  if (status != 200) {
    throw HttpException(_error(data, 'The link could not be changed.'));
  }
}

/// Deletes a share this phone made. Gone already is fine.
Future<void> deleteShare(Settings settings, String id) async {
  final key = settings.shareKey(id);
  if (key == null) return;
  final (status, data) = await _call('DELETE', '/$id', key: key);
  if (status != 200 && status != 404) {
    throw HttpException(_error(data, 'The link could not be deleted.'));
  }
  settings.setShareKey(id, null);
}

// The public gallery (web/worker/public.ts): a study shared by link can also be
// listed there for anyone to find.

const _gallery = '/StudyBible/api/public';

/// A study in the public gallery.
class Listed {
  const Listed({
    required this.id,
    required this.title,
    required this.intro,
    required this.steps,
    required this.books,
    required this.follows,
  });

  final String id;
  final String title;
  final String intro;
  final int steps;

  /// Book codes, such as PSA and ROM.
  final List<String> books;
  final int follows;

  static Listed? fromJson(Object? json) {
    if (json is! Map || json['id'] is! String || json['title'] is! String) {
      return null;
    }
    return Listed(
      id: json['id'] as String,
      title: json['title'] as String,
      intro: json['intro'] is String ? json['intro'] as String : '',
      steps: json['steps'] is int ? json['steps'] as int : 0,
      books: json['books'] is String
          ? (json['books'] as String)
                .split(' ')
                .where((b) => b.isNotEmpty)
                .toList()
          : const [],
      follows: json['follows'] is int ? json['follows'] as int : 0,
    );
  }
}

/// The listed studies, 30 at a time; [popular] puts the most followed first.
Future<({List<Listed> studies, bool more})> listPublic({
  String q = '',
  bool popular = false,
  int from = 0,
}) async {
  final (status, data) = await _call(
    'GET',
    '',
    base: _gallery,
    query: {
      'sort': popular ? 'popular' : 'new',
      'from': '$from',
      if (q.trim().isNotEmpty) 'q': q.trim(),
    },
  );
  if (status != 200 || data is! Map || data['studies'] is! List) {
    throw HttpException(
      _error(
        data,
        'Could not open the gallery. Check the connection and try again.',
      ),
    );
  }
  return (
    studies: [for (final x in data['studies'] as List) ?Listed.fromJson(x)],
    more: data['more'] == true,
  );
}

/// Lists a study this phone shared in the public gallery, or takes it off.
Future<void> setListed(Settings settings, String id, bool on) async {
  final key = settings.shareKey(id);
  if (key == null) {
    throw const HttpException('Only the person who shared this can change it.');
  }
  final (status, data) = await _call(
    on ? 'POST' : 'DELETE',
    '/$id',
    base: _gallery,
    key: key,
  );
  if (status != 200 && !(status == 404 && !on)) {
    throw HttpException(_error(data, 'The link could not be changed.'));
  }
  settings.setPublicListed(id, on);
}

/// Counts a follow or a report of a listed study. Quiet if it fails.
Future<bool> markPublic(String id, String what) async {
  try {
    final (status, _) = await _call('POST', '/$id/$what', base: _gallery);
    return status == 200;
  } on Object {
    return false;
  }
}
