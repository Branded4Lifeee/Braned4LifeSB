import 'dart:convert';
import 'dart:io';
import 'dart:isolate';
import 'dart:math';

import 'package:flutter/foundation.dart';
import 'package:pointycastle/export.dart';

/// One prayer or note.
class Entry {
  Entry(this.text, this.at, {this.answered});

  Entry.of(Map<String, Object?> from)
    : text = from['text'] as String,
      at = DateTime.parse(from['at'] as String),
      answered = switch (from['answered']) {
        final String day => DateTime.parse(day),
        _ => null,
      };

  String text;
  final DateTime at;
  DateTime? answered;

  Map<String, Object?> toJson() => {
    'text': text,
    'at': at.toIso8601String(),
    if (answered case final day?) 'answered': day.toIso8601String(),
  };
}

enum Opened { yes, wrong, wait }

/// The journal and what was written on the paths, in one file that only the
/// PIN opens.
///
/// The words are sealed with a key of their own, and that key with one drawn
/// slowly from the PIN, so a new PIN does not mean sealing everything again.
/// Nothing here can bring the words back without the PIN: the way out of a
/// forgotten one is to begin again.
class Vault extends ChangeNotifier {
  Vault(this._folder, {DateTime Function()? now, this.work = 1 << 14})
    : _now = now ?? DateTime.now;

  final Directory _folder;
  final DateTime Function() _now;

  /// How hard drawing a key from the PIN is; only a test makes it light.
  final int work;

  Uint8List? _key;
  final entries = <Entry>[];
  final answers = <String, String>{};
  Future<void> _last = Future.value();

  File get _file => File('${_folder.path}/journal.sealed');
  File get _lock => File('${_folder.path}/journal.lock');

  bool get exists => _lock.existsSync();
  bool get open => _key != null;

  /// How long until another try is allowed.
  Duration get wait {
    if (!exists) return Duration.zero;
    final until = DateTime.fromMillisecondsSinceEpoch(
      _read()['until'] as int? ?? 0,
    );
    final left = until.difference(_now());
    return left.isNegative ? Duration.zero : left;
  }

  Map<String, Object?> _read() =>
      jsonDecode(_lock.readAsStringSync()) as Map<String, Object?>;

  Future<void> _write(File file, List<int> bytes) async {
    final part = File('${file.path}.part');
    await part.writeAsBytes(bytes, flush: true);
    await part.rename(file.path);
  }

  static Uint8List _random(int length) {
    final from = Random.secure();
    return Uint8List.fromList([
      for (var i = 0; i < length; i++) from.nextInt(256),
    ]);
  }

  static Future<Uint8List> _draw(String pin, Uint8List salt, int work) =>
      Isolate.run(
        () => (Scrypt()..init(ScryptParameters(work, 8, 1, 32, salt))).process(
          Uint8List.fromList(utf8.encode(pin)),
        ),
      );

  static Uint8List _seal(Uint8List key, List<int> plain) {
    final nonce = _random(12);
    final cipher = GCMBlockCipher(AESEngine())
      ..init(true, AEADParameters(KeyParameter(key), 128, nonce, Uint8List(0)));
    return Uint8List.fromList([
      ...nonce,
      ...cipher.process(Uint8List.fromList(plain)),
    ]);
  }

  /// Null when [key] is not the one.
  static Uint8List? _unseal(Uint8List key, Uint8List sealed) {
    final cipher = GCMBlockCipher(AESEngine())
      ..init(
        false,
        AEADParameters(
          KeyParameter(key),
          128,
          Uint8List.sublistView(sealed, 0, 12),
          Uint8List(0),
        ),
      );
    try {
      return cipher.process(Uint8List.sublistView(sealed, 12));
    } on InvalidCipherTextException {
      return null;
    }
  }

  Future<void> _setPin(String pin, Uint8List key) async {
    final salt = _random(16);
    final drawn = await _draw(pin, salt, work);
    await _write(
      _lock,
      utf8.encode(
        jsonEncode({
          'salt': base64Encode(salt),
          'work': work,
          'key': base64Encode(_seal(drawn, key)),
        }),
      ),
    );
  }

  /// Makes an empty journal behind [pin].
  Future<void> begin(String pin) async {
    final key = _random(32);
    await _setPin(pin, key);
    _key = key;
    entries.clear();
    answers.clear();
    await save();
  }

  Future<void> changePin(String pin) => _setPin(pin, _key!);

  /// Five wrong tries and the wait begins: half a minute, then twice as long
  /// each time, up to an hour.
  Future<Opened> unlock(String pin) async {
    if (wait > Duration.zero) return Opened.wait;
    final lock = _read();
    final drawn = await _draw(
      pin,
      base64Decode(lock['salt'] as String),
      lock['work'] as int,
    );
    final key = _unseal(drawn, base64Decode(lock['key'] as String));
    if (key == null) {
      final tries = (lock['tries'] as int? ?? 0) + 1;
      lock['tries'] = tries;
      if (tries >= 5) {
        final seconds = min(3600, 30 * pow(2, min(tries - 5, 10)).toInt());
        lock['until'] = _now()
            .add(Duration(seconds: seconds))
            .millisecondsSinceEpoch;
      }
      await _write(_lock, utf8.encode(jsonEncode(lock)));
      return tries >= 5 ? Opened.wait : Opened.wrong;
    }
    if (lock.containsKey('tries')) {
      lock
        ..remove('tries')
        ..remove('until');
      await _write(_lock, utf8.encode(jsonEncode(lock)));
    }
    entries.clear();
    answers.clear();
    if (await _file.exists()) {
      final plain = _unseal(key, await _file.readAsBytes());
      if (plain == null) throw const FormatException('The journal is damaged');
      final all = jsonDecode(utf8.decode(plain)) as Map<String, Object?>;
      entries.addAll([
        for (final each in all['entries'] as List)
          Entry.of(each as Map<String, Object?>),
      ]);
      answers.addAll((all['answers'] as Map).cast<String, String>());
    }
    _key = key;
    notifyListeners();
    return Opened.yes;
  }

  /// Keeps what is written now. Saves follow one another.
  Future<void> save() {
    final key = _key!;
    final all = utf8.encode(
      jsonEncode({'entries': entries, 'answers': answers}),
    );
    notifyListeners();
    return _last = _last.then((_) => _write(_file, _seal(key, all)));
  }

  void answer(String step, String text) {
    if (!open) return;
    if (text.trim().isEmpty) {
      answers.remove(step);
    } else {
      answers[step] = text;
    }
    save();
  }

  void lock() {
    if (!open) return;
    _key = null;
    entries.clear();
    answers.clear();
    notifyListeners();
  }

  /// Everything written goes, for good.
  Future<void> erase() async {
    await _last;
    _key = null;
    entries.clear();
    answers.clear();
    for (final file in [_file, _lock]) {
      if (await file.exists()) await file.delete();
    }
    notifyListeners();
  }
}
