/// The files Gravel speaks from: fetched once from the website, checked, and
/// kept on the phone. They are made by tool/voices/live/build.py.
library;

import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:crypto/crypto.dart';
import 'package:flutter/foundation.dart';
import 'package:path_provider/path_provider.dart';

typedef GravelFile = ({String name, int bytes, String sha256});

/// By their names in web/worker/siege/hear.ts.
const gravelFiles = <GravelFile>[
  (
    name: 'gravel-app-main-1',
    bytes: 76341079,
    sha256: 'bfc0c7e7e3d72864fa3bb2ee499f62f21ddc1474b885f5f3ca570f8be73e787e',
  ),
  (
    name: 'gravel-words-1',
    bytes: 16388343,
    sha256: '0b84e837d7bfaf2c896627b03e3f080320309f37f4fc7df7698c644f7ba5e6b1',
  ),
  (
    name: 'gravel-flow-1',
    bytes: 9962530,
    sha256: '8d627d235c44a597da908e1085ebe241cbbe358964c502c5a5063d18851a5529',
  ),
  (
    name: 'gravel-mouth-1',
    bytes: 22693618,
    sha256: '12b0857402d31aead94df19d6783b4350d1f740e811f3a3202c70ad89ae11eea',
  ),
  (
    name: 'gravel-app-voice-1',
    bytes: 53389,
    sha256: '8c13d386f8c911275ea2dbf1f689c14a5cbd3d5584bfd2c17cbeeb4a7815ccc4',
  ),
  (
    name: 'gravel-app-vocab-1',
    bytes: 69478,
    sha256: '6fb646346cf931016f70c4921aab0900ce7a304b893cb02135c74e294abfea01',
  ),
  (
    name: 'gravel-app-scores-1',
    bytes: 123616,
    sha256: '5be2f278caf9b9800741f0fd82bff677f4943ec764c356f907213434b622d958',
  ),
];

/// How many megabytes they weigh.
const gravelMb = 126;

final _site = Uri.parse('https://branded4life.net/StudyBible/api/siege/voice/');

class GravelStore {
  GravelStore({
    Future<Directory> Function()? folder,
    HttpClient Function()? client,
    this.files = gravelFiles,
    Uri? site,
  }) : _folder = folder ?? getApplicationSupportDirectory,
       _client = client ?? HttpClient.new,
       _from = site ?? _site;

  final Future<Directory> Function() _folder;
  final HttpClient Function() _client;
  final Uri _from;
  final List<GravelFile> files;

  Future<Directory> get place async =>
      Directory('${(await _folder()).path}/siege-gravel');

  /// Whether every file is here.
  Future<bool> kept() async {
    final at = (await place).path;
    for (final f in files) {
      final file = File('$at/${f.name}');
      if (!await file.exists() || await file.length() != f.bytes) return false;
    }
    return true;
  }

  /// Fetches what is not here yet, telling how far it is from 0 to 1. A file
  /// that came whole is kept if the next one fails.
  Future<void> fetch(void Function(double got) told) async {
    final to = await (await place).create(recursive: true);
    final all = files.fold(0, (n, f) => n + f.bytes);
    var before = 0;
    final client = _client()..connectionTimeout = const Duration(seconds: 15);
    try {
      for (final f in files) {
        final file = File('${to.path}/${f.name}');
        if (!await file.exists() || await file.length() != f.bytes) {
          final start = before;
          await _one(client, f, file, (n) => told((start + n) / all));
        }
        before += f.bytes;
        told(before / all);
      }
    } finally {
      client.close(force: true);
    }
  }

  Future<void> _one(
    HttpClient client,
    GravelFile f,
    File file,
    void Function(int bytes) told,
  ) async {
    final request = await client.getUrl(_from.resolve(f.name));
    final response = await request.close().timeout(const Duration(seconds: 30));
    if (response.statusCode != HttpStatus.ok) {
      throw HttpException('Voice file ${response.statusCode}');
    }
    final part = File('${file.path}.part');
    final sink = part.openWrite();
    var got = 0, shown = 0;
    Digest? digest;
    final hash = sha256.startChunkedConversion(
      ChunkedConversionSink.withCallback((all) => digest = all.single),
    );
    try {
      await sink.addStream(
        response.timeout(const Duration(seconds: 30)).map((chunk) {
          got += chunk.length;
          if (got > f.bytes) throw const HttpException('Voice file too long');
          hash.add(chunk);
          if (got - shown > 500000) told(shown = got);
          return chunk;
        }),
      );
    } finally {
      await sink.close();
    }
    hash.close();
    if (got != f.bytes || digest.toString() != f.sha256) {
      await part.delete();
      throw const HttpException('Voice file damaged');
    }
    await part.rename(file.path);
  }

  Future<void> remove() async {
    final at = await place;
    try {
      if (await at.exists()) await at.delete(recursive: true);
    } on FileSystemException catch (error) {
      debugPrint('Gravel was not removed: $error');
    }
  }
}
