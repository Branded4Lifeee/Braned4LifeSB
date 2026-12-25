import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

import 'bible.dart';

/// Reads chapters aloud from the recordings in the app (MainActivity.kt).
class Voice extends ChangeNotifier {
  Voice(this._bible) {
    _channel.setMethodCallHandler((call) async {
      if (call.method != 'done') return;
      final next = at == null ? null : _bible.after(at!);
      next != null && has(next.book) ? await play(next) : await stop();
    });
  }

  static const _channel = MethodChannel('inside/voice');

  final Bible _bible;
  var _books = const <String>{};

  /// The chapter being read, or null.
  Place? at;
  var playing = false;

  Future<void> load() async {
    final list = await rootBundle.loadString('assets/voice/books.txt');
    _books = {...list.split(' ').where((code) => code.isNotEmpty)};
  }

  bool has(Book book) => _books.contains(book.code);

  Future<void> play(Place place) async {
    at = Place(place.book, place.chapter);
    playing = true;
    notifyListeners();
    try {
      await _channel.invokeMethod<void>(
        'play',
        'assets/voice/${place.book.code}-${place.chapter}.ogg',
      );
    } on PlatformException {
      at = null;
      playing = false;
      notifyListeners();
    }
  }

  Future<void> toggle() async {
    playing = !playing;
    notifyListeners();
    await _channel.invokeMethod<void>(playing ? 'resume' : 'pause');
  }

  Future<void> stop() async {
    at = null;
    playing = false;
    notifyListeners();
    await _channel.invokeMethod<void>('stop');
  }
}
