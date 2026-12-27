/// Turns sentences into Gravel's voice on the phone, away from the page so
/// nothing stutters. It has a thread of its own for as long as it is awake.
library;

import 'dart:async';
import 'dart:io';
import 'dart:isolate';
import 'dart:math' as math;
import 'dart:typed_data';

import 'package:sherpa_onnx/sherpa_onnx.dart' as sherpa;

import 'clean.dart';

/// Makes sound out of sentences, or a stand-in in tests.
abstract class GravelMaker {
  /// The sentence as it is to be heard. Throws where it could not be made.
  Future<Float32List> make(String text);

  void close();
}

class PhoneGravel implements GravelMaker {
  PhoneGravel._(this._isolate, this._to, this._from);

  final Isolate _isolate;
  final SendPort _to;
  final ReceivePort _from;
  final _waits = <int, Completer<Float32List>>{};
  var _turn = 0;

  /// Wakes Gravel from the files in [folder]. [library] is where his engine
  /// is when it is not the app's own, in tests.
  static Future<PhoneGravel> open(String folder, {String? library}) async {
    final from = ReceivePort();
    final ready = Completer<SendPort>();
    PhoneGravel? made;
    void broke(String why) {
      if (!ready.isCompleted) ready.completeError(StateError(why));
      made?._lost(why);
    }

    from.listen((message) {
      switch (message) {
        case final SendPort to:
          ready.complete(to);
        case (final int id, final TransferableTypedData sound):
          made?._waits
              .remove(id)
              ?.complete(sound.materialize().asFloat32List());
        case (final int id, final String why):
          made?._waits.remove(id)?.completeError(StateError(why));
        case final String why:
          broke(why);
        // An error nothing caught, or the end of the thread.
        case [final Object why, ...]:
          broke('$why');
        case null:
          broke('Gravel stopped');
      }
    });
    final isolate = await Isolate.spawn(
      _work,
      (from.sendPort, folder, library),
      onError: from.sendPort,
      onExit: from.sendPort,
      debugName: 'gravel',
    );
    try {
      return made = PhoneGravel._(isolate, await ready.future, from);
    } on Object {
      isolate.kill();
      from.close();
      rethrow;
    }
  }

  void _lost(String why) {
    for (final wait in _waits.values) {
      wait.completeError(StateError(why));
    }
    _waits.clear();
  }

  @override
  Future<Float32List> make(String text) {
    final wait = Completer<Float32List>();
    _waits[++_turn] = wait;
    _to.send((_turn, text));
    return wait.future;
  }

  /// Ends once the sentence it is on is made, so its memory is given back.
  @override
  void close() {
    _to.send(null);
    _isolate.removeErrorListener(_from.sendPort);
    _lost('closed');
    _from.close();
  }

  static void _work((SendPort, String, String?) given) {
    final (to, folder, library) = given;
    final sherpa.OfflineTts voice;
    try {
      sherpa.initBindings(library);
      voice = sherpa.OfflineTts(
        sherpa.OfflineTtsConfig(
          model: sherpa.OfflineTtsModelConfig(
            pocket: sherpa.OfflineTtsPocketModelConfig(
              lmMain: '$folder/gravel-app-main-1',
              lmFlow: '$folder/gravel-flow-1',
              textConditioner: '$folder/gravel-words-1',
              decoder: '$folder/gravel-mouth-1',
              // Answers with Gravel whatever clip it is given.
              encoder: '$folder/gravel-app-voice-1',
              vocabJson: '$folder/gravel-app-vocab-1',
              tokenScoresJson: '$folder/gravel-app-scores-1',
            ),
            // Phones have a few quick cores and more slow ones, and the slow
            // ones would hold the quick ones up.
            numThreads: math.max(1, math.min(4, Platform.numberOfProcessors ~/ 2)),
            debug: false,
          ),
        ),
      );
    } on Object catch (error) {
      to.send('$error');
      return;
    }
    final how = sherpa.OfflineTtsGenerationConfig(
      referenceAudio: Float32List(gravelRate),
      referenceSampleRate: gravelRate,
      // What the owner heard and chose, and always the same for a sentence.
      numSteps: 5,
      extra: const {'seed': 1},
    );
    final from = ReceivePort();
    to.send(from.sendPort);
    from.listen((message) {
      if (message case (final int id, final String text)) {
        try {
          final raw = voice.generateWithConfig(text: text, config: how);
          final sound = cleanSpeech(raw.samples, text);
          to.send((id, TransferableTypedData.fromList([sound])));
        } on Object catch (error) {
          to.send((id, '$error'));
        }
      } else {
        from.close();
        voice.free();
      }
    });
  }
}
