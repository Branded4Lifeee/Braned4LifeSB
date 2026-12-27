/// Siege's own voice and its ears, all on this phone. In English the app
/// speaks by itself, as Gravel (voice/gravel.dart). The listening, the writing
/// down and Siege's voice in other languages are the website's: a small page
/// of the site (web/src/engine.svelte.ts) runs out of sight and does them. If
/// it cannot speak here, Siege stays silent and the answer is read instead:
/// the phone's own voice is never used.
library;

import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:record/record.dart';
import 'package:webview_flutter/webview_flutter.dart';
import 'package:webview_flutter_android/webview_flutter_android.dart';

import '../device/device.dart';
import '../i18n/i18n.dart';
import 'siege_screen.dart';
import 'voice/gravel.dart';
import 'voice/gravel_store.dart';
import 'voice/spoken.dart';

/// How many megabytes the page's ears weigh, fetched once (sermon.svelte.ts
/// EARS_MB).
const earsMb = 78;

/// The page out of sight, or a stand-in in tests.
abstract class EngineWindow {
  Widget view();
  void open(Uri page);
  void run(String script);
}

class _PhoneEngine implements EngineWindow {
  _PhoneEngine(
    void Function(String message) heard,
    void Function() lost,
  ) {
    controller =
        WebViewController(
            // Only this page asks, and only while it listens; the phone has
            // asked the person first.
            onPermissionRequest: (request) => request.grant(),
          )
          ..setJavaScriptMode(JavaScriptMode.unrestricted)
          ..setBackgroundColor(const Color(0xFF0B0A09))
          ..setNavigationDelegate(
            NavigationDelegate(
              onNavigationRequest: (request) =>
                  request.url.startsWith('$_page')
                  ? NavigationDecision.navigate
                  : NavigationDecision.prevent,
              onWebResourceError: (error) {
                if (error.isForMainFrame ?? false) lost();
              },
              onHttpError: (error) {
                if (error.request?.uri.path == _page.path) lost();
              },
            ),
          )
          ..addJavaScriptChannel(
            'App',
            onMessageReceived: (m) => heard(m.message),
          );
    // Siege speaks when the answer comes, not only at a tap.
    if (controller.platform case final AndroidWebViewController android) {
      unawaited(android.setMediaPlaybackRequiresUserGesture(false));
    }
  }

  late final WebViewController controller;

  @override
  Widget view() => WebViewWidget(controller: controller);

  @override
  void open(Uri page) => unawaited(controller.loadRequest(page));

  @override
  void run(String script) => unawaited(controller.runJavaScript(script));
}

final _page = Uri.parse('https://branded4life.net/StudyBible/siege-engine');

typedef OpenEngine =
    EngineWindow Function(void Function(String) heard, void Function() lost);

/// The engine could not start: no connection the first time, or a phone whose
/// browser parts are too old.
class EngineLost implements Exception {
  const EngineLost(this.why);
  final String why;
}

/// "agapē" as "agape": letters without their marks.
String _plain(String s) => s
    .replaceAll('ē', 'e')
    .replaceAll('ō', 'o')
    .replaceAll('Ē', 'E')
    .replaceAll('Ō', 'O')
    .replaceAll(RegExp(r'[^\p{L}\s-]', unicode: true), '');

class SiegeEngine extends ChangeNotifier {
  SiegeEngine({
    this.window = _PhoneEngine.new,
    Future<bool> Function()? microphone,
    this.gravel,
  }) : microphone = microphone ?? _askMicrophone {
    gravel?.addListener(_fromGravel);
  }

  /// The app's one engine.
  static final shared = SiegeEngine(gravel: Gravel());

  final OpenEngine window;

  /// The English voice, or null in tests of the page's.
  final Gravel? gravel;

  /// Whether Siege speaks from the app itself now.
  bool get _inApp => gravel != null && Menus.code == 'en';

  /// How many megabytes the voice weighs, fetched once (voice.svelte.ts for
  /// the page's).
  int get voiceMb => _inApp ? gravelMb : 93;

  /// Asks the person for the microphone.
  final Future<bool> Function() microphone;

  static Future<bool> _askMicrophone() async {
    final recorder = AudioRecorder();
    try {
      return await recorder.hasPermission();
    } finally {
      unawaited(recorder.dispose());
    }
  }

  // The voice.
  bool voiceKept = false;

  /// 'off', 'fetching', 'waking', 'ready' or 'failed'.
  String voice = 'off';
  double voiceGot = 0;

  /// The time of the answer being said, or null.
  int? saying;

  /// True once sound is heard.
  bool heard = false;

  /// The words being said now.
  String line = '';

  /// How loud the question is, 0 to 1.
  double level = 0;

  // The sermon companion.
  bool earsKept = false;

  /// 'off', 'fetching', 'waking', 'listening' or 'ending'.
  String sermon = 'off';
  double earsGot = 0;
  double sermonLevel = 0;
  int sermonSeconds = 0;

  /// Stretches of speech still to be written down.
  int behind = 0;
  String words = '';

  /// '', 'microphone', 'ears' or 'offline'.
  String problem = '';
  String why = '';

  EngineWindow? _window;
  OverlayEntry? _entry;
  Completer<void>? _ready;
  Completer<Uint8List?>? _question;
  Timer? _patience;
  final _saying = <int, Completer<void>>{};

  bool get open => _ready?.isCompleted ?? false;

  void _fromGravel() {
    if (!_inApp) return;
    final g = gravel!;
    voiceKept = g.kept;
    voice = g.state;
    voiceGot = g.got;
    heard = g.heard;
    line = g.line;
    why = g.why;
    notifyListeners();
  }

  /// Gets what speaking needs, and finds out whether the voice is here. The
  /// page is opened only where it does the speaking. Throws [EngineLost].
  Future<void> prepare(BuildContext context) =>
      _inApp ? gravel!.look() : start(context);

  /// Opens the page out of sight. Throws [EngineLost].
  Future<void> start(BuildContext context) {
    if (_ready case final ready?) return ready.future;
    final ready = _ready = Completer<void>();
    // Someone may have left before it answers.
    ready.future.ignore();
    final page = _window = window(_told, () => _lost('connection'));
    // A page that is nowhere on the screen is put to sleep by the phone, so
    // it is there, one dot in size.
    _entry = OverlayEntry(
      builder: (_) => Positioned(
        left: 0,
        top: 0,
        width: 1,
        height: 1,
        child: ExcludeSemantics(child: IgnorePointer(child: page.view())),
      ),
    );
    Overlay.of(context, rootOverlay: true).insert(_entry!);
    _patience = Timer(const Duration(seconds: 30), () {
      if (_ready == ready && !ready.isCompleted) _lost('time');
    });
    page.open(_page);
    return ready.future;
  }

  void _lost(String why) {
    final ready = _ready;
    if (ready == null || ready.isCompleted) return;
    _close(why);
    notifyListeners();
  }

  /// Lets go of the page and the memory it uses, unless a sermon is on.
  void close() {
    if (sermon == 'listening' || sermon == 'ending') return;
    _close();
  }

  void _close([String why = 'closed']) {
    _patience?.cancel();
    // An empty page lets go of the sound, the microphone and the memory.
    _window?.open(Uri.parse('about:blank'));
    _entry?.remove();
    _entry = null;
    _window = null;
    gravel?.close();
    if (_ready?.isCompleted == false) _ready!.completeError(EngineLost(why));
    _ready = null;
    for (final said in _saying.values) {
      if (!said.isCompleted) said.complete();
    }
    _saying.clear();
    if (_question?.isCompleted == false) _question!.complete(null);
    _question = null;
    voice = 'off';
    sermon = 'off';
    saying = null;
    heard = false;
    line = '';
    level = 0;
  }

  void _run(String script) => _window?.run('window.siege.$script');

  void _told(String message) {
    final Object? json;
    try {
      json = jsonDecode(message);
    } on FormatException {
      return;
    }
    if (json is! Map) return;
    if (json['open'] == true) {
      _run('begin(${jsonEncode(Menus.code)})');
      return;
    }
    if (json['ready'] == true) {
      _patience?.cancel();
      if (_ready?.isCompleted == false) _ready!.complete();
      // The voice an older app fetched for the page makes room.
      if (_inApp) _run('dropVoice?.()');
    }
    double number(Object? x) => x is num ? x.toDouble() : 0;
    if (json['voice'] case final Map v when !_inApp) {
      voiceKept = v['kept'] == true;
      voice = '${v['state']}';
      voiceGot = number(v['got']);
      saying = v['saying'] is num ? (v['saying'] as num).toInt() : null;
      heard = v['heard'] == true;
      line = '${v['line'] ?? ''}';
      why = '${v['why'] ?? ''}';
    }
    if (json['sermon'] case final Map s) {
      if (s.containsKey('state')) {
        final was = sermon;
        sermon = '${s['state']}';
        earsKept = s['kept'] == true;
        earsGot = number(s['got']);
        behind = number(s['behind']).toInt();
        words = '${s['words'] ?? ''}';
        problem = '${s['problem'] ?? ''}';
        if (problem.isNotEmpty) why = '${s['why'] ?? ''}';
        if (was != sermon && sermon == 'off') unawaited(stayOn(false));
      } else {
        sermonLevel = number(s['level']);
        sermonSeconds = number(s['heard']).toInt();
      }
    }
    if (json.containsKey('level')) level = number(json['level']);
    if (json.containsKey('heard')) {
      final sound = json['heard'];
      final question = _question;
      _question = null;
      level = 0;
      if (question != null && !question.isCompleted) {
        if (sound is String) {
          question.complete(sound.isEmpty ? null : base64Decode(sound));
        } else {
          question.completeError(const EngineLost('microphone'));
        }
      }
    }
    if (json['said'] case final num id) {
      final said = _saying.remove(id.toInt());
      if (said != null && !said.isCompleted) {
        final wrong = json['why'];
        if (wrong is String) {
          said.completeError(EngineLost(wrong));
        } else {
          said.complete();
        }
      }
    }
    notifyListeners();
  }

  /// Gets the voice ready to speak, fetching it the first time.
  void wake() {
    if (_inApp) return gravel!.wake().ignore();
    if (voice != 'ready' && voice != 'fetching') voice = 'waking';
    _run('wake()');
  }

  /// Says one of Siege's answers in full; done when it was heard to the end
  /// or stopped. Throws [EngineLost] where the voice cannot speak.
  Future<void> say(int id, String text) {
    SiegeHooks.quiet?.call();
    for (final other in _saying.values) {
      if (!other.isCompleted) other.complete();
    }
    _saying.clear();
    saying = id;
    heard = false;
    notifyListeners();
    if (_inApp) return _sayHere(id, text);
    final said = _saying[id] = Completer<void>();
    _run('say($id, ${jsonEncode(text)})');
    return said.future;
  }

  Future<void> _sayHere(int id, String text) async {
    try {
      final bible = switch (SiegeHooks.bible) {
        final repository? => SiegeBible(repository),
        null => null,
      };
      await gravel!.say(
        piecesOf(
          text,
          Lookups(
            name: (ref) => bible?.name(ref) ?? ref,
            verse: (ref) => [
              for (final (_, words) in bible?.verses(ref, most: 6) ?? const [])
                words,
            ].join(' '),
            word: (strong) => _plain(bible?.word(strong)?.translit ?? ''),
          ),
        ),
      );
    } on Object catch (error) {
      // Another answer, or a page that closed, is not a voice that failed.
      if (saying == id) throw EngineLost(gravel!.why.isEmpty ? '$error' : gravel!.why);
    } finally {
      if (saying == id) {
        saying = null;
        notifyListeners();
      }
    }
  }

  void hush() {
    if (!_inApp) return _run('hush()');
    saying = null;
    gravel!.hush();
  }

  /// Listens until the person stops speaking: the question as a WAV file, or
  /// null when nothing was heard. Throws [EngineLost] without a microphone.
  Future<Uint8List?> ask() async {
    SiegeHooks.quiet?.call();
    if (!await microphone()) throw const EngineLost('microphone');
    if (_question?.isCompleted == false) _question!.complete(null);
    final question = _question = Completer<Uint8List?>();
    _run('ask()');
    return question.future;
  }

  /// The question is over now.
  void finish() => _run('finish()');

  /// Stops listening and drops what was heard.
  void stop() {
    _run('stop()');
    if (_question?.isCompleted == false) _question!.complete(null);
    _question = null;
  }

  Future<void> listen() async {
    SiegeHooks.quiet?.call();
    if (!await microphone()) {
      problem = 'microphone';
      notifyListeners();
      return;
    }
    await stayOn(true);
    _run('listen()');
  }

  void sermonOver() => _run('over()');

  void forgetSermon() => _run('forget()');

  /// Takes the voice and the ears off this phone.
  void remove() {
    if (gravel case final g?) unawaited(g.remove());
    _run('remove()');
    voiceKept = earsKept = false;
    notifyListeners();
  }

  /// Keeps the screen on: a phone that sleeps stops hearing.
  static Future<void> stayOn(bool on) async {
    try {
      await Device.channel.invokeMethod<void>('stayOn', on);
    } on Object {
      // The screen may go off then.
    }
  }
}
