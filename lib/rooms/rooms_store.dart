/// The recordings the rooms keep on this phone, and what they ask of
/// branded4life.net (web/worker/tales.ts).
library;

import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:path_provider/path_provider.dart';

/// A recording or a picture, with its kind such as audio/webm.
typedef RoomFile = ({String type, Uint8List bytes});

/// As the page writes a file: its kind, and its bytes in base64.
RoomFile? readRoomFile(Object? value) => switch (value) {
  {'type': final String type, 'data': final String data} => (
    type: type,
    bytes: base64Decode(data),
  ),
  _ => null,
};
Map<String, String>? writeRoomFile(RoomFile? file) =>
    file == null ? null : {'type': file.type, 'data': base64Encode(file.bytes)};

class RoomsStore {
  const RoomsStore({
    this.folder = _folder,
    this.host = 'branded4life.net',
    this.token = '',
  });

  final Future<Directory> Function() folder;
  final String host;

  /// Who is signed in, so that Siege knows how many questions are left.
  final String token;

  static Future<Directory> _folder() async =>
      Directory('${(await getApplicationSupportDirectory()).path}/rooms');

  static const _ends = {
    'audio/mp4': 'm4a',
    'audio/webm': 'webm',
    'image/jpeg': 'jpg',
  };
  static final _name = RegExp(r'^[a-z0-9.-]{1,80}$');

  Future<List<File>> _files(String name) async {
    if (!_name.hasMatch(name)) throw const FormatException('A bad name');
    final at = (await folder()).path;
    return [
      for (final end in [..._ends.values, 'bin']) File('$at/$name.$end'),
    ];
  }

  Future<void> keep(String name, RoomFile file) async {
    await drop(name);
    final end = _ends[file.type] ?? 'bin';
    final to = (await _files(name)).firstWhere((f) => f.path.endsWith(end));
    await to.parent.create(recursive: true);
    await to.writeAsBytes(file.bytes, flush: true);
  }

  Future<RoomFile?> kept(String name) async {
    for (final file in await _files(name)) {
      if (!await file.exists()) continue;
      final type = _ends.entries
          .where((e) => file.path.endsWith('.${e.value}'))
          .firstOrNull
          ?.key;
      return (
        type: type ?? 'application/octet-stream',
        bytes: await file.readAsBytes(),
      );
    }
    return null;
  }

  Future<void> drop(String name) async {
    for (final file in await _files(name)) {
      if (await file.exists()) await file.delete();
    }
  }

  /// The names of all of them.
  Future<List<String>> keptNames() async {
    final at = await folder();
    if (!await at.exists()) return const [];
    return [
      await for (final each in at.list())
        if (each is File)
          each.uri.pathSegments.last.replaceFirst(RegExp(r'\.[a-z0-9]+$'), ''),
    ];
  }

  /// Only the parts of the site that the rooms use.
  static final _path = RegExp(
    r'^/(tales|siege|shares|sheets|give|station|messages|vault|problems|said|way|films)(/[\w.~%-]+)*(\?[^#\s]*)?$',
  );

  /// Whether a room may ask the site for [path].
  static bool mayAsk(String path) => _path.hasMatch(path);

  /// Where it matters who is asking. The rest is asked without a name.
  static final _mine = RegExp(r'^/((siege|messages|sheets|give|vault|station)/?|way/churches/(may|off)$)');

  Future<(int, RoomFile?)> _ask(
    String method,
    String path, {
    RoomFile? file,
    String? json,
  }) async {
    if (!_path.hasMatch(path)) return (404, null);
    final client = HttpClient()
      ..userAgent = 'Branded4Life'
      ..connectionTimeout = const Duration(seconds: 10);
    try {
      final request = await client.openUrl(
        method,
        Uri.parse('https://$host/StudyBible/api$path'),
      );
      request.headers
        ..set('x-b4l', '1')
        ..set('x-b4l-client', 'app');
      if (token.isNotEmpty && _mine.hasMatch(path)) {
        request.headers.set('authorization', 'Bearer $token');
      }
      final body = file?.bytes ?? (json == null ? null : utf8.encode(json));
      if (body != null) {
        request.headers.contentType = ContentType.parse(
          file?.type ?? 'application/json',
        );
        request.contentLength = body.length;
        request.add(body);
      }
      final reply = await request.close().timeout(const Duration(minutes: 2));
      final bytes = BytesBuilder(copy: false);
      await reply.forEach(bytes.add);
      return (
        reply.statusCode,
        (
          type: reply.headers.contentType?.mimeType ?? '',
          bytes: bytes.takeBytes(),
        ),
      );
    } on Object {
      return (0, null);
    } finally {
      client.close(force: true);
    }
  }

  /// The server's answer; status 0 without a connection.
  Future<Map<String, Object?>> api(
    String method,
    String path, {
    String? body,
    RoomFile? file,
  }) async {
    final (status, reply) = await _ask(method, path, file: file, json: body);
    Object? data;
    try {
      data = reply == null ? null : jsonDecode(utf8.decode(reply.bytes));
    } on FormatException {
      // Not an answer from the site itself.
    }
    return {'status': status, 'data': data};
  }

  static final _sight = RegExp(r'^[a-z0-9-]{1,60}\.(webp|mp3)$');

  /// A picture or a sound of "Sight and sound", kept once it has come.
  Future<RoomFile?> sight(String name) async {
    final end = _sight.firstMatch(name)?[1];
    if (end == null) return null;
    final type = end == 'mp3' ? 'audio/mpeg' : 'image/webp';
    final kept = '${(await folder()).path}/sight/';
    // These were mixed again: what a phone kept of the earlier ones goes.
    final again =
        end == 'mp3' && name.startsWith(RegExp('(scene|film|psalm|painting)-'));
    final file = File('$kept${again ? '3-' : ''}$name');
    if (again) {
      for (final before in ['', '2-']) {
        final old = File('$kept$before$name');
        if (await old.exists()) await old.delete();
      }
    }
    if (await file.exists()) return (type: type, bytes: await file.readAsBytes());
    final client = HttpClient()
      ..userAgent = 'Branded4Life'
      ..connectionTimeout = const Duration(seconds: 10);
    try {
      final request = await client.getUrl(
        Uri.parse('https://$host/StudyBible/pictures/$name'),
      );
      final reply = await request.close().timeout(const Duration(minutes: 1));
      if (reply.statusCode != 200 || reply.headers.contentType?.mimeType == 'text/html') return null;
      final bytes = BytesBuilder(copy: false);
      await reply.forEach(bytes.add);
      final got = bytes.takeBytes();
      // Written beside it first: a half-written file is never taken for a whole one.
      final part = File('${file.path}.part');
      await part.parent.create(recursive: true);
      await part.writeAsBytes(got, flush: true);
      await part.rename(file.path);
      return (type: type, bytes: got);
    } on Object {
      return null;
    } finally {
      client.close(force: true);
    }
  }

  /// A recording someone sent.
  Future<RoomFile?> fetch(String path) async {
    final (status, reply) = await _ask('GET', path);
    return status == 200 ? reply : null;
  }
}
