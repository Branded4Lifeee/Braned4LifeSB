/// The games: one page the app carries (assets/games/index.html, built from
/// web/src/games by `npm run games`), over the whole screen. It works without
/// a connection, and asks for what only the app can do through `B4L`.
/// See notes/GAMES.md.
library;

import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:webview_flutter/webview_flutter.dart';

import '../account/account_screen.dart';
import '../account/account_service.dart';
import '../data/bible_repository.dart';
import '../data/user_data.dart';
import '../device/device.dart';
import '../i18n/i18n.dart';
import '../moments/stage.dart';
import '../page/look.dart';
import '../offline/extras.dart';
import '../settings.dart';
import '../share/share_sheet.dart';

/// The page the games run in.
abstract class GamesWindow {
  Widget view();

  /// Runs [script] in the page, and gives back its answer.
  Future<Object?> run(String script);

  /// Empties the page, so that nothing in it goes on.
  Future<void> close();
}

class _PhoneWindow implements GamesWindow {
  _PhoneWindow(void Function(String message) heard) {
    controller
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setBackgroundColor(const Color(0xFF0C0806))
      ..setNavigationDelegate(
        NavigationDelegate(
          // The page never leads anywhere else.
          onNavigationRequest: (request) =>
              request.url.startsWith('file:') || request.url == 'about:blank'
              ? NavigationDecision.navigate
              : NavigationDecision.prevent,
        ),
      )
      ..addJavaScriptChannel('B4L', onMessageReceived: (m) => heard(m.message))
      ..loadFlutterAsset('assets/games/index.html');
  }

  final controller = WebViewController();

  @override
  Widget view() => WebViewWidget(controller: controller);

  @override
  Future<Object?> run(String script) =>
      controller.runJavaScriptReturningResult(script);

  @override
  Future<void> close() => controller.loadRequest(Uri.parse('about:blank'));
}

class GamesPage extends StatefulWidget {
  const GamesPage({
    super.key,
    required this.settings,
    required this.userData,
    this.account,
    this.extras,
    this.open = _PhoneWindow.new,
  });

  /// Fetches the recordings the app does not carry.
  final Extras? extras;
  final Settings settings;
  final UserData userData;

  /// Keeps the coins, when there is one.
  final Account? account;
  final GamesWindow Function(void Function(String message) heard) open;

  @override
  State<GamesPage> createState() => _GamesPageState();
}

class _GamesPageState extends State<GamesPage> {
  late final GamesWindow _window = widget.open(_heard);
  late final AppLifecycleListener _life;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback(
      (_) => MomentHooks.quiet?.call(),
    );
    _life = AppLifecycleListener(
      onHide: () => unawaited(_run('window.b4lStill(true);1')),
      onShow: () => unawaited(_run('window.b4lStill(false);1')),
    );
  }

  @override
  void dispose() {
    _life.dispose();
    unawaited(_end());
    unawaited(MomentHooks.speech?.stop());
    super.dispose();
  }

  /// Whether a prayer was written, or a verse known by heart, this week.
  (bool, bool) _week() {
    final now = DateTime.now();
    final since = now.subtract(const Duration(days: 7)).millisecondsSinceEpoch;
    var prayed = false;
    try {
      prayed = (jsonDecode(widget.settings.prayers) as List).any(
        (each) => each is Map && each['at'] is int && each['at'] as int > since,
      );
    } on FormatException {
      // No prayers written yet.
    }
    final learned = widget.userData.memories().any(
      (each) =>
          each.box > 0 && each.due - memoryGaps[each.box] > dayNumber(now) - 7,
    );
    return (prayed, learned);
  }

  /// The page can outlive its place on the screen, and so can its sounds.
  Future<void> _end() async {
    await _run('window.b4lEnd();1');
    try {
      await _window.close();
    } on PlatformException catch (error) {
      debugPrint('Games: $error');
    }
  }

  /// Hands the page one of the app's recordings.
  Future<void> _sound(String name) async {
    if (!RegExp(r'^[a-z0-9-]+$').hasMatch(name)) return;
    try {
      final mp3 = Extras.soundsInApp.contains(name)
          ? Uint8List.sublistView(
              await rootBundle.load('assets/sounds/$name.mp3'),
            )
          : await (await widget.extras?.get('sound/$name'))?.readAsBytes();
      if (mp3 == null) return;
      final text = base64Encode(mp3);
      if (mounted) await _run('window.b4lSound("$name","$text");1');
    } on Object catch (error) {
      // Not to be had now; the game goes on without it.
      debugPrint('Games: $error');
    }
  }

  void _start() {
    final (prayed, learned) = _week();
    final state = widget.settings.games;
    final from = {
      'lang': Menus.code,
      'state': state.isEmpty ? null : state,
      'read': {
        for (final MapEntry(key: (book, chapter), :value)
            in widget.userData.chaptersRead().entries)
          '$book.$chapter': value,
      },
      'prayed': prayed,
      'learned': learned,
      'calm': MediaQuery.disableAnimationsOf(context),
      'look':
          widget.settings.appearance == Appearance.mine &&
              widget.settings.own != null
          ? lookCode(widget.settings.own!)
          : null,
      'key': null,
    };
    unawaited(_run('window.b4lStart(${jsonEncode(from)});1'));
  }

  Future<Object?> _run(String script) async {
    try {
      return await _window.run(script);
    } on PlatformException catch (error) {
      debugPrint('Games: $error');
      return null;
    }
  }

  void _heard(String message) {
    if (!mounted) return;
    final {'what': what, 'value': value} =
        jsonDecode(message) as Map<String, Object?>;
    switch ((what, value)) {
      case ('ready', _):
        _start();
      case ('save', final String state):
        widget.settings.games = state;
      case ('open', {'book': final int book, 'chapter': final int chapter}):
        final verse = (value as Map)['verse'];
        Navigator.of(
          context,
        ).pop(Passage(book, chapter, verse is int ? verse : null));
      case ('close', _):
        Navigator.of(context).pop();
      case ('say', {'text': final String text, 'lang': final String lang}):
        final rate = (value as Map)['rate'];
        unawaited(_say(text, lang, rate is num ? rate.toDouble() : 1));
      case ('sound', final String name):
        unawaited(_sound(name));
      case ('hush', _):
        unawaited(MomentHooks.speech?.stop());
      case ('share', final String text):
        // Most games name their own address; one is enough.
        final all = text.contains('https://')
            ? text
            : '$text\nhttps://branded4life.net/StudyBible/games';
        unawaited(shareText(context, all));
      case ('api', final Map<String, Object?> asked):
        unawaited(_api(asked));
      case ('signIn', _):
        final account = widget.account;
        if (account == null) return;
        unawaited(
          Navigator.of(context).push(
            MaterialPageRoute<void>(
              builder: (_) => AccountScreen(account: account),
            ),
          ),
        );
      case ('wear', final String code):
        final look = lookOf(code);
        if (look != null) widget.settings.wear(look);
      case ('wear', null):
        widget.settings.appearance = Appearance.dark;
      case ('buzz', final int ms):
        unawaited(
          ms > 60 ? HapticFeedback.heavyImpact() : HapticFeedback.lightImpact(),
        );
    }
  }

  /// Asks the server for the games, as whoever is signed in.
  Future<void> _api(Map<String, Object?> asked) async {
    final {'id': id, 'method': method, 'path': path, 'body': body} = asked;
    if (id is! int || method is! String || path is! String) return;
    final reply = await widget.account?.coins(
      method,
      path,
      body is String ? jsonDecode(body) : null,
    );
    if (!mounted) return;
    final data = jsonEncode(reply?.body);
    await _run('window.b4lApi($id,${reply?.status ?? 401},$data);1');
  }

  Future<void> _say(String text, String lang, double rate) async {
    try {
      await MomentHooks.speech?.speak(
        text,
        speed: rate,
        language: lang.startsWith('en') ? null : lang,
      );
    } on PlatformException catch (error) {
      debugPrint('Games: $error');
    }
    if (mounted) await _run('window.b4lSaid();1');
  }

  /// A step back inside the games, or out of them from the hall.
  Future<void> _back() async {
    final inside = await _run('window.b4lBack()');
    if (mounted && inside != true && inside != 'true') {
      Navigator.of(context).pop();
    }
  }

  @override
  Widget build(BuildContext context) => PopScope<Passage>(
    canPop: false,
    onPopInvokedWithResult: (popped, _) {
      if (!popped) unawaited(_back());
    },
    child: AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.light,
      child: Scaffold(
        backgroundColor: const Color(0xFF0C0806),
        resizeToAvoidBottomInset: false,
        body: SafeArea(child: _window.view()),
      ),
    ),
  );
}
