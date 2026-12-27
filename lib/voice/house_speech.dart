/// What is read aloud and was not recorded. Gravel says it where his files
/// are on this phone (siege/voice/gravel.dart); the phone's own voice does
/// where they are not, in other languages, and for words said slowly to learn.
/// The website's is web/src/lib/spokenby.svelte.ts.
library;

import 'dart:async';

import 'package:flutter/foundation.dart';

import '../siege/voice/gravel.dart';
import '../siege/voice/spoken.dart';
import 'speech.dart';

class HouseSpeech extends PhoneSpeech {
  HouseSpeech({required this.gravel, required this.busy, required this.offer});

  final Gravel gravel;

  /// Siege is speaking.
  final bool Function() busy;
  final void Function(HouseSpeech) offer;

  static const _slow = 0.8;
  static final _nothing = Lookups(
    name: (ref) => ref,
    verse: (_) => '',
    word: (_) => '',
  );
  var _turn = 0;
  var _talking = false;
  Future<void>? _looked;
  Timer? _rest;

  /// Whether Gravel is on this phone.
  Future<bool> get ready async {
    await (_looked ??= gravel.look());
    return gravel.kept;
  }

  Future<bool> fetch() async {
    try {
      await gravel.wake();
      return true;
    } on Object {
      return false;
    }
  }

  @override
  Future<void> speak(
    String text, {
    required double speed,
    PhoneVoice? voice,
    String? language,
    void Function(int start, int end)? onWord,
  }) async {
    final turn = ++_turn;
    final english = language == null || language.startsWith('en');
    // A chosen voice of the phone, and words that light up as they are said,
    // are the phone's.
    if (english && voice == null && onWord == null && speed >= _slow) {
      if (await ready) {
        if (turn != _turn) return;
        if (await _gravel(text) || turn != _turn) return;
      } else {
        offer(this);
      }
      if (turn != _turn) return;
    }
    await super.speak(
      text,
      speed: speed,
      voice: voice,
      language: language,
      onWord: onWord,
    );
  }

  Future<bool> _gravel(String text) async {
    _rest?.cancel();
    _talking = true;
    try {
      await gravel.say(piecesOf(text, _nothing));
      return true;
    } on Object catch (error) {
      debugPrint('Gravel did not say it: $error');
      return false;
    } finally {
      _talking = false;
      // He takes a lot of memory, so he goes when nobody has asked for a while.
      _rest?.cancel();
      _rest = Timer(const Duration(minutes: 3), () {
        if (!busy() && !_talking) gravel.close();
      });
    }
  }

  @override
  Future<void> stop() async {
    _turn++;
    if (_talking) gravel.hush();
    await super.stop();
  }
}
