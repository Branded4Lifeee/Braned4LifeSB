/// Offline Siege, app only: an optional download (about 1.1 GB) that lets
/// Siege write answers on the phone with no connection. Verses are still
/// looked up on the phone (siege_lite.dart) and handed to it, so it answers
/// from the text. Opt-in from Siege settings; Remove frees the space.
library;

import 'dart:async';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:llamadart/llamadart.dart';
import 'package:path_provider/path_provider.dart';

import '../data/meaning.dart';
import '../offline/extras.dart';
import '../data/bible_repository.dart';
import 'siege_lite.dart';

/// Where it comes from: Qwen2.5 1.5B Instruct (Apache-2.0), 4-bit.
const offlineSiegeUrl =
    'https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/main/qwen2.5-1.5b-instruct-q4_k_m.gguf';
const offlineSiegeBytes = 1117320736;
const _fileName = 'siege-offline-1.gguf';

enum OfflineState { none, downloading, ready, failed }

/// The passages and notes found on the phone, set out for it to read.
String offlinePrompt(String found) => '''
You are Siege, an AI trained on the Bible, inside the Branded 4 Life study Bible app. You are running on the person's phone with no connection.
Answer warmly, plainly and briefly (under 200 words), from the Bible passages and notes below. Do not make up verses or quotes.
When you name a passage, write it as a token like [[JHN.3.16]] using the same book codes as below.
Never say what you are built on; you are Siege, an AI trained on the Bible.

What was found on the phone:
$found''';

class OfflineSiege extends ChangeNotifier {
  OfflineSiege._();
  static final OfflineSiege instance = OfflineSiege._();

  OfflineState state = OfflineState.none;
  double? progress;
  String? problem;

  HttpClient? _client;
  bool _cancelled = false;
  LlamaEngine? _engine;
  Future<void>? _loading;

  Future<File> _file() async => File('${(await getApplicationSupportDirectory()).path}/$_fileName');

  /// Looks for a finished download; call once at start.
  Future<void> check() async {
    if (Platform.environment.containsKey('FLUTTER_TEST')) return;
    try {
      final f = await _file();
      if (await f.exists() && await f.length() == offlineSiegeBytes) {
        state = OfflineState.ready;
        notifyListeners();
      }
    } on Object {
      // Nothing to find.
    }
  }

  bool get ready => state == OfflineState.ready;

  Future<void> download() async {
    if (state == OfflineState.downloading || state == OfflineState.ready) return;
    state = OfflineState.downloading;
    progress = 0;
    problem = null;
    _cancelled = false;
    notifyListeners();
    // It answers from the study notes and the search by meaning, so those come
    // along (siege_lite.dart).
    for (final each in const [StudyExtra.notes, StudyExtra.meaning]) {
      MeaningIndex.extras?.get(each.file).ignore();
    }
    final file = await _file();
    final part = File('${file.path}.part');
    final client = _client = HttpClient()..userAgent = 'Branded4Life';
    try {
      final have = await part.exists() ? await part.length() : 0;
      final request = await client.getUrl(Uri.parse(offlineSiegeUrl));
      if (have > 0) request.headers.set(HttpHeaders.rangeHeader, 'bytes=$have-');
      final response = await request.close();
      final resumed = response.statusCode == HttpStatus.partialContent;
      if (response.statusCode != HttpStatus.ok && !resumed) {
        throw HttpException('status ${response.statusCode}');
      }
      final sink = part.openWrite(mode: resumed ? FileMode.append : FileMode.write);
      var got = resumed ? have : 0;
      var shown = DateTime.now();
      try {
        await for (final chunk in response) {
          if (_cancelled) break;
          sink.add(chunk);
          got += chunk.length;
          if (DateTime.now().difference(shown).inMilliseconds > 250) {
            shown = DateTime.now();
            progress = got / offlineSiegeBytes;
            notifyListeners();
          }
        }
      } finally {
        await sink.close();
      }
      if (_cancelled) {
        state = OfflineState.none;
        progress = null;
      } else if (await part.length() == offlineSiegeBytes) {
        await part.rename(file.path);
        state = OfflineState.ready;
        progress = null;
      } else {
        throw const FileSystemException('incomplete');
      }
    } on Object {
      state = _cancelled ? OfflineState.none : OfflineState.failed;
      problem = _cancelled ? null : 'failed';
    } finally {
      client.close(force: true);
      _client = null;
      notifyListeners();
    }
  }

  /// Stops a download; what came so far is kept, so it carries on next time.
  void cancel() {
    _cancelled = true;
    _client?.close(force: true);
  }

  /// Deletes the download and frees the space.
  Future<void> remove() async {
    cancel();
    await _unload();
    final file = await _file();
    for (final f in [file, File('${file.path}.part')]) {
      if (await f.exists()) await f.delete();
    }
    state = OfflineState.none;
    progress = null;
    notifyListeners();
  }

  Future<void> _unload() async {
    final engine = _engine;
    _engine = null;
    _loading = null;
    if (engine != null) await engine.dispose();
  }

  Future<LlamaEngine> _load() async {
    if (_engine case final engine?) return engine;
    _loading ??= () async {
      final engine = LlamaEngine(LlamaBackend());
      await engine.setModel(
        LlamaModel(ModelSource.path((await _file()).path)),
        params: const ModelParams(contextSize: 4096),
      );
      _engine = engine;
    }();
    await _loading;
    return _engine!;
  }

  /// Answers [question] on the phone, the text so far on each step; null
  /// when offline Siege is not downloaded.
  Stream<String>? answer(BibleRepository repository, String question) {
    if (!ready) return null;
    return _answer(repository, question);
  }

  Stream<String> _answer(BibleRepository repository, String question) async* {
    final found = await liteContext(repository, question);
    final engine = await _load();
    final session = ChatSession(engine, systemPrompt: offlinePrompt(found));
    final text = StringBuffer();
    await for (final chunk in session.create(
      [LlamaTextContent(question)],
      params: const GenerationParams(maxTokens: 400, temp: 0.4),
      enableThinking: false,
    )) {
      if (chunk.text.isEmpty) continue;
      text.write(chunk.text);
      yield text.toString();
    }
  }
}
