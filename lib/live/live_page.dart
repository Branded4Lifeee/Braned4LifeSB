/// Live together: the website's own pages (web/src/lib/live/) over the whole
/// screen, signed in as the app is. They ask for what only the app can do
/// through `B4L`. See notes/LIVE.md.
library;

import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:path_provider/path_provider.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:webview_flutter/webview_flutter.dart';
import 'package:webview_flutter_android/webview_flutter_android.dart';

import '../data/bible_repository.dart';
import '../device/device.dart';
import '../i18n/i18n.dart';
import '../messages/call_screen.dart';
import '../messages/messages_api.dart';
import '../messages/pray_panel.dart' show ringSeconds;
import '../prayer/prayer_journal_screen.dart'
    show Prayer, prayersIn, savePrayers;
import '../report/report_sheet.dart';
import '../rooms/rooms_store.dart' show readRoomFile;
import '../settings.dart';
import '../siege/siege_engine.dart' show SiegeEngine;
import 'push.dart';

const _site = 'https://branded4life.net/StudyBible/';

/// The live page a branded4life.net link opens, such as `live/room-K7F3M`.
String? livePathIn(String text) => RegExp(
  r'branded4life\.net/(?:StudyBible/)?(live(?:/[\w-]{1,60})?)\b',
).firstMatch(text)?[1];

/// Opens a live page or a conversation from anywhere in the app; set by the
/// shell.
abstract final class LiveHooks {
  static ValueChanged<String>? open;
  static ValueChanged<(String, String)>? messages;
}

/// What the reader chose there: a place in the Bible, a conversation, or
/// their account.
sealed class LiveChoice {}

class LiveRead extends LiveChoice {
  LiveRead(this.passage);
  final Passage passage;
}

/// A conversation: its id, `<id>?call=voice` to call there, or nothing for
/// the list.
class LiveMessages extends LiveChoice {
  LiveMessages(this.id);
  final String id;

  (String, String)? get link {
    final [convo, ...rest] = id.split('?');
    if (convo.isEmpty) return null;
    return (rest.isEmpty ? 'c' : 'call', convo);
  }
}

class LiveAccount extends LiveChoice {}

/// The page the website runs in.
abstract class LiveWindow {
  Widget view();
  Future<void> open(Uri page);
  Future<void> run(String script);

  /// A step back inside the pages; false when there is none.
  Future<bool> back();
}

class _PhoneWindow implements LiveWindow {
  _PhoneWindow(
    void Function(String message) heard,
    void Function(bool ok) loaded,
  ) {
    controller
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setBackgroundColor(const Color(0xFF0B0A08))
      ..setNavigationDelegate(
        NavigationDelegate(
          onNavigationRequest: (request) {
            if (request.url.startsWith(_site)) {
              return NavigationDecision.navigate;
            }
            // A church's own link and such: in the browser, not in here.
            final to = Uri.tryParse(request.url);
            if (to != null && to.isScheme('https')) {
              unawaited(launchUrl(to, mode: LaunchMode.externalApplication));
            }
            return NavigationDecision.prevent;
          },
          onPageFinished: (_) => loaded(true),
          onWebResourceError: (error) {
            if (error.isForMainFrame ?? false) loaded(false);
          },
        ),
      )
      ..addJavaScriptChannel('B4L', onMessageReceived: (m) => heard(m.message))
      // Tells the pages that this app knows `pray`, `answered` and calls
      // (appKnows in web/src/lib/live/api.ts).
      ..addJavaScriptChannel('B4LPray', onMessageReceived: (_) {})
      // The same for the microphone, choosing a recording and `shareFile`
      // (appHears there).
      ..addJavaScriptChannel('B4LMic', onMessageReceived: (_) {});
    if (controller.platform case final AndroidWebViewController android) {
      unawaited(android.setMediaPlaybackRequiresUserGesture(false));
      unawaited(
        android.setOnShowFileSelector((_) async {
          try {
            return [?await const Device().openSound()];
          } on PlatformException {
            return const [];
          }
        }),
      );
    }
  }

  // Only branded4life.net is shown here, and it asks for the microphone when
  // Record is pressed; the phone asks the first time.
  final controller = WebViewController(
    onPermissionRequest: (request) => unawaited(_allow(request)),
  );

  static Future<void> _allow(WebViewPermissionRequest request) async =>
      request.types.every((t) => t == WebViewPermissionResourceType.microphone) &&
          await const Device().allowCall(video: false)
      ? request.grant()
      : request.deny();

  @override
  Widget view() => WebViewWidget(controller: controller);

  @override
  Future<void> open(Uri page) => controller.loadRequest(page);

  @override
  Future<void> run(String script) => controller.runJavaScript(script);

  @override
  Future<bool> back() async {
    if (!await controller.canGoBack()) return false;
    await controller.goBack();
    return true;
  }
}

typedef OpenLiveWindow =
    LiveWindow Function(
      void Function(String message) heard,
      void Function(bool ok) loaded,
    );

class LivePage extends StatefulWidget {
  const LivePage({
    super.key,
    required this.settings,
    this.path = 'live',
    this.open = _PhoneWindow.new,
  });

  final Settings settings;
  final String path;
  final OpenLiveWindow open;

  @override
  State<LivePage> createState() => _LivePageState();
}

class _LivePageState extends State<LivePage> {
  late final LiveWindow _window = widget.open(_heard, _loaded);
  bool ready = false;
  bool failed = false;

  @override
  void initState() {
    super.initState();
    unawaited(_load());
  }

  Future<void> _load() async {
    setState(() => failed = ready = false);
    await Push.session(widget.settings.accountToken);
    await _window.open(Uri.parse('$_site${widget.path}?app=${Menus.code}'));
  }

  void _loaded(bool ok) {
    if (!mounted) return;
    setState(() {
      failed = !ok;
      ready = true;
    });
    if (ok) unawaited(_tellPush());
  }

  /// Tells the page whether this phone gets notifications.
  Future<void> _tellPush() => _window.run(
    "window.b4lPush=${widget.settings.pushOn};window.dispatchEvent(new CustomEvent('b4lpush',{detail:{on:window.b4lPush}}))",
  );

  void _heard(String message) {
    if (!mounted) return;
    final {'what': what, 'value': value} =
        jsonDecode(message) as Map<String, Object?>;
    switch ((what, value)) {
      case ('open', {'book': final int book, 'chapter': final int chapter}):
        final verse = (value as Map)['verse'];
        Navigator.of(context).pop(
          LiveRead(
            Passage(book, chapter, verse is int && verse > 0 ? verse : null),
          ),
        );
      case ('messages', final String id):
        Navigator.of(context).pop(LiveMessages(id));
      case ('account', _):
        Navigator.of(context).pop(LiveAccount());
      case ('pray', {'convo': final String convo, 'title': final String title}):
        final psalm = (value as Map)['psalm'];
        unawaited(_pray(convo, title, psalm is int ? psalm : 23));
      case ('answered', {'text': final String text, 'note': final String note}):
        _keepAnswered(text, note);
      case ('notify', _):
        unawaited(_flipPush());
      case ('shareFile', final Map<String, Object?> file):
        unawaited(_shareFile(file));
      case ('awake', final bool on):
        unawaited(SiegeEngine.stayOn(on));
      case ('share', final String text):
        unawaited(
          DeviceScope.of(context)?.share(text) ??
              Clipboard.setData(ClipboardData(text: text)),
        );
    }
  }

  /// Puts a clip or a picture where the phone's list of apps can take it.
  Future<void> _shareFile(Map<String, Object?> asked) async {
    final file = readRoomFile(asked);
    final device = DeviceScope.of(context);
    if (file == null || device == null) return;
    final name = '${asked['name']}'.replaceAll(RegExp(r'[\\/:*?"<>|]+'), ' ');
    try {
      final folder = Directory('${(await getTemporaryDirectory()).path}/share');
      await folder.create(recursive: true);
      await File('${folder.path}/$name').writeAsBytes(file.bytes);
      await device.shareFile(name, file.type.split(';').first);
    } on Object catch (error) {
      debugPrint('Live: $error');
    }
  }

  /// Rings the prayer circle, then tells the page whether anyone answered.
  Future<void> _pray(String convo, String title, int psalm) async {
    var answered = false;
    await Navigator.of(context).push(
      MaterialPageRoute<void>(
        fullscreenDialog: true,
        builder: (_) => CallScreen(
          api: SiteMessages(widget.settings),
          convo: convo,
          title: title,
          video: false,
          psalm: psalm.clamp(1, 150),
          giveUp: const Duration(seconds: ringSeconds),
          onAnswered: () => answered = true,
        ),
      ),
    );
    if (!mounted) return;
    await _window.run(
      "window.dispatchEvent(new CustomEvent('b4lprayed',{detail:{answered:$answered}}))",
    );
  }

  /// A pair's request that was answered goes into the prayer list.
  void _keepAnswered(String text, String note) {
    if (text.trim().isEmpty) return;
    final now = DateTime.now();
    final today = now.toIso8601String().substring(0, 10);
    savePrayers(widget.settings, [
      Prayer(
        id: 'pair-${now.microsecondsSinceEpoch}',
        text: text.trim(),
        date: today,
        answered: today,
        note: note.trim(),
        at: now.millisecondsSinceEpoch,
      ),
      ...prayersIn(widget.settings),
    ]);
  }

  Future<void> _flipPush() async {
    final settings = widget.settings;
    if (settings.pushOn) {
      await Push.stop(settings);
    } else {
      final device = DeviceScope.of(context);
      if (device == null) return;
      if (!await device.allowNotifications()) {
        await device.openNotificationSettings();
        return;
      }
      settings.pushOn = await Push.register(settings);
      if (settings.pushOn && mounted)
        await offerLockScreenCalls(context, device);
    }
    if (mounted) await _tellPush();
  }

  Future<void> _back() async {
    final inside = !failed && await _window.back();
    if (mounted && !inside) Navigator.of(context).pop();
  }

  @override
  Widget build(BuildContext context) => PopScope<LiveChoice>(
    canPop: false,
    onPopInvokedWithResult: (popped, _) {
      if (!popped) unawaited(_back());
    },
    child: Scaffold(
      appBar: AppBar(
        title: Text(t('Live together')),
        leading: IconButton(
          icon: const Icon(Icons.close),
          tooltip: t('Close'),
          onPressed: () => Navigator.of(context).pop(),
        ),
      ),
      body: failed
          ? Center(
              child: Padding(
                padding: const EdgeInsets.all(24),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      t(
                        'This needs a connection. Try again when you are online.',
                      ),
                      textAlign: TextAlign.center,
                    ),
                    const SizedBox(height: 16),
                    FilledButton(
                      onPressed: () => unawaited(_load()),
                      child: Text(t('Try again')),
                    ),
                    const SizedBox(height: 8),
                    SomethingWrong(page: widget.path.split('-').first),
                  ],
                ),
              ),
            )
          : Stack(
              children: [
                Positioned.fill(child: _window.view()),
                if (!ready) const Center(child: CircularProgressIndicator()),
              ],
            ),
    ),
  );
}

/// Offers notifications once, to someone who has just opened Messages.
Future<void> offerPush(BuildContext context, Settings settings) async {
  final device = DeviceScope.of(context);
  if (device == null || settings.pushOffered || settings.pushOn) return;
  settings.pushOffered = true;
  final yes = await showDialog<bool>(
    context: context,
    builder: (context) => AlertDialog(
      title: Text(t('Hear when someone writes?')),
      content: Text(
        t(
          'This phone can tell you about new messages, prayer requests and live rooms. The words themselves stay in the app.',
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(false),
          child: Text(t('Not now')),
        ),
        FilledButton(
          onPressed: () => Navigator.of(context).pop(true),
          child: Text(t('Turn on')),
        ),
      ],
    ),
  );
  if (yes != true || !await device.allowNotifications()) return;
  settings.pushOn = await Push.register(settings);
  if (settings.pushOn && context.mounted) {
    await offerLockScreenCalls(context, device);
  }
}

/// Newer Android phones ask before an app's calls may fill the lock screen.
Future<void> offerLockScreenCalls(
  BuildContext context,
  Device device, {
  Settings? once,
}) async {
  if (once != null && once.lockCallsOffered) return;
  if (await device.fullScreenCalls() || !context.mounted) return;
  once?.lockCallsOffered = true;
  final yes = await showDialog<bool>(
    context: context,
    builder: (context) => AlertDialog(
      title: Text(t('Show calls on the lock screen?')),
      content: Text(
        t(
          'So a call rings full screen, like a phone call, even when the phone is locked. Turn on the switch on the next page.',
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(false),
          child: Text(t('Not now')),
        ),
        FilledButton(
          onPressed: () => Navigator.of(context).pop(true),
          child: Text(t('Open settings')),
        ),
      ],
    ),
  );
  if (yes == true) await device.fullScreenCalls(open: true);
}
