/// Siege's English voice, Gravel, inside the app: it needs a connection once,
/// to fetch his files, and nothing outside the phone after that. Each
/// sentence is made while the one before is heard. The website's is
/// web/src/lib/siege/voice/voice.svelte.ts; notes/SIEGE.md, "Gravel".
library;

import 'dart:async';
import 'dart:io';
import 'dart:typed_data';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:path_provider/path_provider.dart';

import 'clean.dart';
import 'gravel_maker.dart';
import 'gravel_store.dart';
import 'spoken.dart';

/// Plays a sound file through (Sounds.kt), or a stand-in in tests.
abstract class SpeechOut {
  /// Done when it was heard to the end, or [stop]ped.
  Future<void> play(String path);
  Future<void> stop();
}

class AndroidSpeech implements SpeechOut {
  static const _channel = MethodChannel('b4l/sound');

  @override
  Future<void> play(String path) =>
      _channel.invokeMethod('speak', {'path': path});

  @override
  Future<void> stop() => _channel.invokeMethod('hush');
}

class Gravel extends ChangeNotifier {
  Gravel({
    GravelStore? store,
    Future<GravelMaker> Function(String folder)? wake,
    SpeechOut? out,
    Future<Directory> Function()? temporary,
  }) : _store = store ?? GravelStore(),
       _open = wake ?? PhoneGravel.open,
       _out = out ?? AndroidSpeech(),
       _temporary = temporary ?? getTemporaryDirectory;

  final GravelStore _store;
  final Future<GravelMaker> Function(String folder) _open;
  final SpeechOut _out;
  final Future<Directory> Function() _temporary;

  bool kept = false;

  /// 'off', 'fetching', 'waking', 'ready' or 'failed'.
  String state = 'off';
  double got = 0;

  /// True once sound is heard.
  bool heard = false;

  /// The words being said now.
  String line = '';

  /// What went wrong last.
  String why = '';

  GravelMaker? _maker;
  Future<void>? _waking;

  /// Raised whenever what is being said is over, so late sounds are dropped.
  var _turn = 0;

  /// Raised when Gravel is let go, so one still waking is let go too.
  var _life = 0;

  Future<void> look() async {
    kept = await _store.kept();
    notifyListeners();
  }

  /// Gets Gravel ready to speak, fetching him the first time.
  Future<void> wake() {
    if (_maker != null) return Future.value();
    return _waking ??= _wake().whenComplete(() => _waking = null);
  }

  Future<void> _wake() async {
    final life = _life;
    try {
      kept = await _store.kept();
      if (!kept) {
        _now('fetching', got: 0);
        await _store.fetch((n) => _now('fetching', got: n));
        kept = true;
      }
      _now('waking');
      final maker = await _open((await _store.place).path);
      if (life != _life) {
        maker.close();
        throw StateError('closed');
      }
      _maker = maker;
      _now('ready');
    } on Object catch (error) {
      debugPrint('Gravel did not wake: $error');
      if (life == _life) {
        why = '$error';
        if (why.length > 90) why = why.substring(0, 90);
        _now('failed');
      }
      rethrow;
    }
  }

  void _now(String to, {double? got}) {
    state = to;
    if (got != null) this.got = got;
    notifyListeners();
  }

  /// Letters said in a second, to tell how long what is left will take.
  static const _letters = 14;

  /// The longest anyone waits for the first word, for the sake of no gaps
  /// after it.
  static const _patience = Duration(seconds: 8);

  /// Says it all; done when it was heard to the end, or stopped. Throws where
  /// Gravel cannot speak.
  Future<void> say(List<Piece> pieces) async {
    hush();
    final turn = _turn;
    await wake();
    if (turn != _turn || pieces.isEmpty) return;
    final maker = _maker!;
    final made = List<Future<File?>?>.filled(pieces.length, null);
    final folder = await Directory(
      '${(await _temporary()).path}/siege-voice',
    ).create(recursive: true);
    final since = Stopwatch()..start();
    var ready = 0, seconds = 0.0;
    final enough = Completer<void>();
    void begin() {
      if (!enough.isCompleted) enough.complete();
    }

    // Sentences are made one after another, as fast as the phone can.
    Future<File?> make(int i) async {
      if (turn != _turn) return null;
      Float32List sound;
      try {
        sound = await maker.make(pieces[i].text);
      } on Object catch (error) {
        // Skipped, not left to block the rest.
        debugPrint('A sentence was not made: $error');
        sound = Float32List(0);
      }
      if (turn != _turn) return null;
      ready++;
      if (sound.isNotEmpty) {
        seconds += sound.length / gravelRate + pieces[i].rest;
      }
      final left = [
        for (final p in pieces.skip(ready))
          p.text.length / _letters + p.rest,
      ].fold(0.0, (a, b) => a + b);
      // A phone slower than speech gets a head start, as long as it needs, or
      // there would be gaps between sentences.
      final pace = seconds == 0
          ? 0.0
          : since.elapsedMilliseconds / 1000 / seconds;
      if (ready == pieces.length ||
          (seconds >= 1.8 && seconds >= left * (pace - 1))) {
        begin();
      }
      if (sound.isEmpty) return null;
      final file = File('${folder.path}/$turn-$i.wav');
      await file.writeAsBytes(wavOf(sound, pieces[i].rest));
      return file;
    }

    Future<File?> before = Future.value();
    for (var i = 0; i < pieces.length; i++) {
      final last = before;
      before = made[i] = last.then((_) => make(i), onError: (_) => make(i));
      before.ignore();
    }
    final wait = Timer(_patience, begin);
    _stopped = begin;
    var said = 0;
    try {
      await enough.future;
      for (var i = 0; i < pieces.length && turn == _turn; i++) {
        final file = await made[i]!;
        if (file == null) continue;
        if (turn == _turn) {
          heard = true;
          line = pieces[i].text;
          notifyListeners();
          await _out.play(file.path);
          said++;
        }
        await file.delete().then((_) {}, onError: (_) {});
      }
      if (turn == _turn && said == 0) throw StateError('No sound was made');
    } finally {
      wait.cancel();
      if (turn == _turn) {
        heard = false;
        line = '';
        notifyListeners();
      } else {
        unawaited(_sweep(made));
      }
    }
  }

  /// All of it as one recording, a WAV file. Throws where Gravel cannot speak.
  Future<Uint8List> record(List<Piece> pieces) async {
    hush();
    await wake();
    final maker = _maker!;
    final all = BytesBuilder(copy: false);
    for (final piece in pieces) {
      final sound = await maker.make(piece.text);
      if (sound.isNotEmpty) {
        // Without the 44 bytes every sound file begins with.
        all.add(Uint8List.sublistView(wavOf(sound, piece.rest), 44));
      }
    }
    if (all.isEmpty) throw StateError('No sound was made');
    final said = all.takeBytes();
    final head = wavOf(Float32List(0), said.length / 2 / gravelRate);
    return Uint8List(44 + said.length)
      ..setRange(0, 44, head)
      ..setRange(44, 44 + said.length, said);
  }

  void Function()? _stopped;

  static Future<void> _sweep(List<Future<File?>?> made) async {
    for (final each in made) {
      try {
        await (await each)?.delete();
      } on Object {
        // Gone already.
      }
    }
  }

  void hush() {
    _turn++;
    _stopped?.call();
    _stopped = null;
    if (heard) unawaited(_out.stop().then((_) {}, onError: (_) {}));
    heard = false;
    line = '';
    notifyListeners();
  }

  /// Lets go of the memory he uses.
  void close() {
    hush();
    _life++;
    _maker?.close();
    _maker = null;
    state = 'off';
  }

  Future<void> remove() async {
    close();
    await _store.remove();
    kept = false;
    notifyListeners();
  }
}
