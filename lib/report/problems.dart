/// "Something's wrong": what a problem report holds and how it is sent, the
/// same as the website's (web/src/lib/report.svelte.ts, notes/BESIDE.md). The
/// last few errors are kept on this phone only, without anything someone
/// wrote, and go nowhere until the person has seen them and taps Send.
library;

import 'dart:convert';
import 'dart:io';
import 'dart:math';
import 'dart:ui' as ui;

import 'package:flutter/foundation.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../app_info_screen.dart';
import '../i18n/i18n.dart';
import '../messages/messages_api.dart';

final reportTexts = [
  msg('Thank you. That is all we can take from here today.'),
  msg('That picture is too big. Send it without the picture.'),
];

abstract final class Problems {
  static const _errors = 'problems.errors';
  static const _who = 'problems.who';
  static const _most = 5;

  static const version = '$appVersion+$appBuild';

  static SharedPreferences? _store;

  /// The part of the app the reader was last in, such as `reader/43/3`.
  static String page = 'today';

  /// The whole app, for a picture of a page that did not load.
  static BuildContext? _app;

  /// Begins keeping errors. What the app did with them before still happens.
  static void watch(SharedPreferences store) {
    _store = store;
    final before = FlutterError.onError;
    FlutterError.onError = (details) {
      if (!details.silent) keep(details.exception, details.stack);
      before?.call(details);
    };
    final platform = PlatformDispatcher.instance.onError;
    PlatformDispatcher.instance.onError = (error, stack) {
      keep(error, stack);
      return platform?.call(error, stack) ?? false;
    };
  }

  /// An error as kept: its first lines, with quoted words and addresses taken
  /// out.
  @visibleForTesting
  static String plain(Object error, [StackTrace? stack]) {
    // What could not be read, and what was being saved, can be the reader's own
    // words, so only the reason is kept.
    final why = switch (error) {
      FormatException(:final message) => message,
      _ =>
        '$error'
            .split(
              RegExp('causing statement|parameters:', caseSensitive: false),
            )
            .first
            .split('\n')
            .take(3)
            .join(' '),
    };
    final lines = [
      '${error.runtimeType}: $why',
      ...?stack?.toString().split('\n').take(5),
    ].join('\n');
    final clean = lines
        .replaceAll(RegExp('["“‘`\'].{12,}?["”’`\']'), '“…”')
        .replaceAllMapped(RegExp(r'https?://[^\s)]*/([\w.-]+)'), (m) => m[1]!)
        .replaceAll(RegExp(r'\?[^\s:)]*'), '');
    return clean.length > 500 ? clean.substring(0, 500) : clean;
  }

  static void keep(Object error, [StackTrace? stack]) {
    // No connection is no fault of the app.
    if (error is SocketException || error is MessagesException) return;
    final store = _store;
    if (store == null) return;
    final line = plain(error, stack);
    final all = [...last().where((e) => e != line), line];
    store.setStringList(_errors, all.sublist(max(0, all.length - _most)));
  }

  static List<String> last() => _store?.getStringList(_errors) ?? const [];

  static String phone(Size size) =>
      'Android ${Platform.operatingSystemVersion}, ${size.width.round()}×${size.height.round()}';

  /// The page as it is now, small enough to send; null if it can't be drawn.
  static Future<Uint8List?> shot() async {
    try {
      final box = _app?.findRenderObject();
      if (box is! RenderRepaintBoundary) return null;
      final image = await box.toImage();
      final data = await image.toByteData(format: ui.ImageByteFormat.png);
      image.dispose();
      return data?.buffer.asUint8List();
    } on Object {
      return null;
    }
  }

  static String _device() {
    final store = _store;
    final kept = store?.getString(_who);
    if (kept != null) return kept;
    final random = Random.secure();
    final made = [
      for (var i = 0; i < 24; i++) random.nextInt(36).toRadixString(36),
    ].join();
    store?.setString(_who, made);
    return made;
  }

  static Future<void> send({
    required String page,
    required String phone,
    required String words,
    required List<String> errors,
    Uint8List? shot,
  }) => siteCall(
    'POST',
    '/problems',
    headers: {'x-b4l-who': _device()},
    body: {
      'app': 'app',
      'version': version,
      'page': page,
      'phone': phone,
      'words': words,
      'errors': errors,
      'shot': shot == null ? '' : base64Encode(shot),
    },
    wait: const Duration(seconds: 45),
  );
}

/// Around the whole app, so that a picture of it can be taken.
class Pictured extends StatefulWidget {
  const Pictured({super.key, required this.child});

  final Widget child;

  @override
  State<Pictured> createState() => _PicturedState();
}

class _PicturedState extends State<Pictured> {
  @override
  void initState() {
    super.initState();
    Problems._app = context;
  }

  @override
  void dispose() {
    if (Problems._app == context) Problems._app = null;
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => RepaintBoundary(child: widget.child);
}
