/// The rooms: one page the app carries
/// (assets/rooms/index.html, built from web/src/rooms by `npm run rooms`). It
/// works without a connection, and asks for what only the app can do through
/// `B4L`. See notes/ROOMS.md.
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
import '../data/user_data.dart';
import '../device/device.dart';
import '../device/note_lock.dart';
import '../guide/guide.dart';
import '../i18n/i18n.dart';
import '../keep/keep.dart';
import '../moments/stage.dart';
import '../offline/downloads.dart';
import '../offline/extras.dart';
import '../prayer/prayer_journal_screen.dart';
import '../settings.dart';
import '../stories/picture_store.dart';
import '../stories/story_data.dart';
import '../siege/siege_engine.dart';
import 'daily.dart';
import 'rooms.dart';
import 'rooms_store.dart';

/// The page the rooms run in.
abstract class RoomsWindow {
  Widget view();

  /// Runs [script] in the page, and gives back its answer.
  Future<Object?> run(String script);

  /// Empties the page, so that nothing in it goes on.
  Future<void> close();
}

class _PhoneWindow implements RoomsWindow {
  _PhoneWindow(void Function(String message) heard, Color ground) {
    controller
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setBackgroundColor(ground)
      ..setNavigationDelegate(
        NavigationDelegate(
          onNavigationRequest: (request) {
            final to = Uri.tryParse(request.url);
            if (to == null || to.scheme == 'file' || request.url == _empty) {
              return NavigationDecision.navigate;
            }
            // A number to call or to text, a place on the map, or a page elsewhere.
            if (const {'tel', 'sms', 'geo', 'https'}.contains(to.scheme)) {
              unawaited(launchUrl(to, mode: LaunchMode.externalApplication));
            }
            return NavigationDecision.prevent;
          },
        ),
      )
      ..addJavaScriptChannel('B4L', onMessageReceived: (m) => heard(m.message))
      ..loadFlutterAsset('assets/rooms/index.html');
    if (controller.platform case final AndroidWebViewController android) {
      unawaited(
        android.setCustomWidgetCallbacks(
          onShowCustomWidget: (film, leave) => _fill(film, leave),
          onHideCustomWidget: () => _fill(null, null),
        ),
      );
      unawaited(android.setMediaPlaybackRequiresUserGesture(false));
      // Recordings another phone in the family sent (notes/DADS.md).
      unawaited(
        android.setOnShowFileSelector((_) async {
          try {
            return [?await const Device().openAny()];
          } on PlatformException {
            return const [];
          }
        }),
      );
    }
  }

  static const _empty = 'about:blank';

  // Only this page asks, for the microphone or the camera, and the phone asks
  // first.
  final controller = WebViewController(
    onPermissionRequest: (request) => unawaited(_allow(request)),
  );

  static Future<void> _allow(WebViewPermissionRequest request) async =>
      await (request.types.contains(WebViewPermissionResourceType.microphone)
              ? const Device().allowCall(
                  video: request.types.contains(
                    WebViewPermissionResourceType.camera,
                  ),
                )
              : const Device().allowCamera())
      ? request.grant()
      : request.deny();

  /// A film that fills the screen, on its side, and what makes it small again.
  final _film = ValueNotifier<Widget?>(null);
  VoidCallback? _leave;

  void _fill(Widget? film, VoidCallback? leave) {
    if (film == null && _film.value == null) return;
    _film.value = film;
    _leave = leave;
    unawaited(
      SystemChrome.setEnabledSystemUIMode(
        film == null ? SystemUiMode.edgeToEdge : SystemUiMode.immersiveSticky,
      ),
    );
    unawaited(
      SystemChrome.setPreferredOrientations(
        film == null
            ? const []
            : const [
                DeviceOrientation.landscapeLeft,
                DeviceOrientation.landscapeRight,
              ],
      ),
    );
  }

  /// Makes a film that fills the screen small again; false when none does.
  bool shrink() {
    if (_film.value == null) return false;
    final leave = _leave;
    _fill(null, null);
    leave?.call();
    return true;
  }

  @override
  Widget view() => ValueListenableBuilder(
    valueListenable: _film,
    builder: (_, film, page) => Stack(
      fit: StackFit.expand,
      children: [
        page!,
        if (film != null) ColoredBox(color: Colors.black, child: film),
      ],
    ),
    child: WebViewWidget(controller: controller),
  );

  @override
  Future<Object?> run(String script) =>
      controller.runJavaScriptReturningResult(script);

  @override
  Future<void> close() {
    shrink();
    return controller.loadRequest(Uri.parse(_empty));
  }
}

/// What the app's shell does for the rooms.
abstract final class RoomHooks {
  /// Opens a picture story by its place in the list, from 0.
  static void Function(BuildContext context, Stories stories, int index)? story;

  /// Ride mode: 'radio', 'read', 'next' or 'stop'; false when it cannot be heard.
  static Future<bool> Function(String what, Passage? at)? ride;

  /// What the phone fetches for later, for "Take it with me".
  static Downloads? downloads;
}

class RoomsPage extends StatefulWidget {
  const RoomsPage(
    this.room, {
    super.key,
    required this.repository,
    required this.settings,
    this.userData,
    this.given,
    this.kids = false,
    this.link,
    this.store,
    this.open = _PhoneWindow.new,
  });

  /// Which room, by its key in lib/rooms/rooms.dart.
  final String room;
  final BibleRepository repository;
  final Settings settings;

  /// Shows only what a child is meant to see.
  final bool kids;

  /// What the link that opened the room carried.
  final String? link;

  /// The reader's marks and memory verses, for the Every day rooms.
  final UserData? userData;
  final RoomGiven? given;
  final RoomsStore? store;
  final RoomsWindow Function(void Function(String message) heard, Color ground)
  open;

  @override
  State<RoomsPage> createState() => _RoomsPageState();
}

class _RoomsPageState extends State<RoomsPage> {
  RoomsWindow? _made;

  /// The room shown, which one room's button can change to another.
  late String _room = widget.room;
  late RoomGiven? _given = widget.given;
  late final RoomsStore _store =
      widget.store ?? RoomsStore(token: widget.settings.accountToken);
  late final AppLifecycleListener _life;

  RoomsWindow _window(BuildContext context) =>
      _made ??= widget.open(_heard, Theme.of(context).colorScheme.surface);

  @override
  void initState() {
    super.initState();
    // Not while the page is being built: the player tells its listeners.
    WidgetsBinding.instance.addPostFrameCallback(
      (_) => MomentHooks.quiet?.call(),
    );
    _life = AppLifecycleListener(onHide: () => unawaited(_flush()));
  }

  @override
  void dispose() {
    _life.dispose();
    unawaited(_end());
    if (_room == 'begin') unawaited(SiegeEngine.stayOn(false));
    // A weekly call may have opened this page over the lock.
    if (_room == 'thecall' || _room == 'riderdown') unawaited(const Device().overLock(false));
    unawaited(MomentHooks.speech?.stop());
    super.dispose();
  }

  Future<void> _flush() => _run('window.b4lFlush();1');

  Future<void> _end() async {
    await _flush();
    try {
      await _made?.close();
    } on PlatformException catch (error) {
      debugPrint('Rooms: $error');
    }
  }

  Future<Object?> _run(String script) async {
    try {
      return await _made?.run(script);
    } on PlatformException catch (error) {
      debugPrint('Rooms: $error');
      return null;
    }
  }

  Future<void> _start() async {
    // What was tapped on the evening's note belongs to what the page shows.
    await takeDeedAnswer(widget.settings, DeviceScope.of(context));
    if (!mounted) return;
    final settings = widget.settings;
    final own = settings.own;
    final dark = Theme.of(context).brightness == Brightness.dark;
    final from = {
      'page': _room,
      'lang': Menus.code,
      'state': settings.rooms.isEmpty ? null : settings.rooms,
      'books': [
        for (final book in widget.repository.books)
          {
            'id': book.id,
            'code': book.code,
            'name': book.name,
            'section': book.section,
            'chapters': book.chapters,
          },
      ],
      'country': View.of(context).platformDispatcher.locale.countryCode,
      'kids': widget.kids,
      'link': _room == widget.room ? widget.link : null,
      'resting': settings.sabbath,
      'given': _given?.toJson(),
      'help': switch ((Guide.now.value, Guide.viewOf(_room))) {
        (final guide?, final view?) => guide.helpOf(view),
        _ => null,
      },
      'theme': settings.appearance == Appearance.system
          ? (dark ? 'dark' : 'light')
          : settings.appearance.name,
      'own': own == null
          ? null
          : {
              'page': own.page,
              'light': own.light,
              'strength': own.strength,
              'dark': own.dark,
            },
      'access': [
        if (settings.easyReading) 'easy',
        if (settings.calmMotion || MediaQuery.disableAnimationsOf(context))
          'calm',
        if (settings.biggerText) 'big',
        if (settings.strongContrast) 'contrast',
      ],
      'scale': MediaQuery.textScalerOf(context).scale(16) / 16,
    };
    unawaited(_run('window.b4lRooms(${jsonEncode(from)});1'));
  }

  /// Leaves the room, with a [passage] to read if one was chosen.
  Future<void> _leave([Passage? passage]) async {
    await _flush();
    if (mounted) Navigator.of(context).pop(passage);
  }

  void _heard(String message) {
    final {'what': what, 'value': value, 'id': id} =
        jsonDecode(message) as Map<String, Object?>;
    // What was written as the room closed is kept as well.
    if (what == 'save' && value is String) {
      widget.settings.rooms = value;
      return;
    }
    if (!mounted) return;
    if (id is int) {
      unawaited(_answer(id, what! as String, value));
      return;
    }
    final device = DeviceScope.of(context);
    switch ((what, value)) {
      case ('ready', _):
        unawaited(_start());
      case ('open', {'book': final int book, 'chapter': final int chapter}):
        final verse = (value as Map)['verse'];
        unawaited(_leave(Passage(book, chapter, verse is int ? verse : null)));
      case ('visit', final String view):
        unawaited(_visit(view));
      case ('awake', final bool on):
        unawaited(SiegeEngine.stayOn(on));
      case ('close', _):
        unawaited(_leave());
      case ('hush', _):
        unawaited(MomentHooks.speech?.stop());
      case ('share', final String text):
        unawaited(
          device?.share(text) ?? Clipboard.setData(ClipboardData(text: text)),
        );
      case ('shareFile', final Map<String, Object?> file):
        unawaited(_shareFile(file));
      case ('launch', final String app):
        unawaited(device?.launchApp(app));
      case ('tagStop', _):
        unawaited(device?.stopTag());
      case ('sabbath', final int? until):
        widget.settings.sabbath = until ?? 0;
    }
  }

  Future<void> _visit(String view) async {
    if (view == 'today') return _leave();
    if (view == 'read') return _leave(widget.settings.lastPassage);
    final at = view.indexOf('/');
    if (at > 0 && roomWings.containsKey(view.substring(0, at))) {
      // The page starts again as the other room, so that the two never keep
      // a state of their own, and going back leads out of both.
      await _flush();
      _room = view.substring(at + 1);
      _given = null;
      await _run('location.reload();1');
      return;
    }
    if (view == 'journal') {
      final picked = await Navigator.of(context).push<Passage>(
        MaterialPageRoute(
          builder: (_) => PrayerJournalScreen(
            repository: widget.repository,
            settings: widget.settings,
          ),
        ),
      );
      if (picked != null) await _leave(picked);
      return;
    }
    if (RegExp(r'^stories/s(\d+)$').firstMatch(view) case final match?) {
      final stories = await Stories.load();
      final index = int.parse(match[1]!) - 1;
      if (mounted && index < stories.all.length) {
        RoomHooks.story?.call(context, stories, index);
      }
    }
  }

  /// Puts the file where the phone's list of apps can take it from.
  Future<void> _shareFile(Map<String, Object?> asked) async {
    final file = readRoomFile(asked);
    final device = DeviceScope.of(context);
    if (file == null || device == null) return;
    final name = '${asked['name']}'.replaceAll(RegExp(r'[\\/:*?"<>|]+'), ' ');
    try {
      final folder = Directory('${(await getTemporaryDirectory()).path}/share');
      await folder.create(recursive: true);
      await File('${folder.path}/$name').writeAsBytes(file.bytes);
      await device.shareFile(name, file.type);
    } on Object catch (error) {
      debugPrint('Rooms: $error');
    }
  }

  /// Whatever goes wrong, the page is always answered, or it would wait on.
  Future<void> _answer(int id, String what, Object? value) async {
    Object? answer;
    try {
      answer = await _found(what, value);
    } on Object catch (error) {
      debugPrint('Rooms: $what: $error');
    }
    if (mounted) await _run('window.b4lAnswer($id,${jsonEncode(answer)});1');
  }

  Future<Object?> _found(String what, Object? value) async {
    final device = DeviceScope.of(context);
    final store = _store;
    if (dailyAsks.contains(what)) {
      final data = widget.userData;
      return data == null
          ? null
          : dailyFound(
              what,
              value,
              repository: widget.repository,
              settings: widget.settings,
              userData: data,
            );
    }
    if (keepAsks.contains(what)) {
      return keepFound(
        what,
        value,
        repository: widget.repository,
        settings: widget.settings,
        userData: widget.userData,
        device: device,
      );
    }
    switch ((what, value)) {
      case ('verses', {'book': final int book, 'chapter': final int chapter}):
        final other = menuTranslations[(value as Map)['lang']];
        // In the language of the rooms' words, once that Bible is on the phone.
        if (other != null && !widget.repository.has(other)) {
          try {
            await widget.repository.extras?.get('bible/${other.name}');
          } on Object {
            // Without a connection the English stands.
          }
        }
        final theirs = other == null
            ? const <int, String>{}
            : widget.repository.translated(other, Passage(book, chapter));
        return [
          for (final verse in widget.repository.chapter(Passage(book, chapter)))
            if (int.tryParse(verse.label.split(RegExp(r'\D')).first)
                case final n? when n > 0 && verse.english.trim().isNotEmpty)
              {
                'n': n,
                'o': verse.ord,
                'text': (theirs[n] ?? verse.english)
                    .replaceAll(RegExp(r'\s+'), ' ')
                    .trim(),
              },
        ];
      case ('stories', _):
        return [
          for (final story in (await Stories.load()).all)
            {
              'id': story.id,
              'title': story.title,
              'from': story.from,
              'frames': story.frames,
            },
        ];
      case ('answered', _):
        final all = jsonDecode(widget.settings.prayers) as List;
        return [
          for (final each in all.whereType<Map<String, dynamic>>())
            if (each['answered'] case final String day when day.isNotEmpty)
              {'text': '${each['text']}', 'day': day},
        ];
      case ('keep', {'name': final String name}):
        final file = readRoomFile(value);
        if (file == null) return false;
        await store.keep(name, file);
        return true;
      case ('kept', final String name):
        return writeRoomFile(await store.kept(name));
      case ('drop', final String name):
        await store.drop(name);
        return true;
      case ('keptNames', _):
        return store.keptNames();
      case ('gone', _):
        return [
          for (final each in widget.settings.bin)
            {
              for (final key in const ['id', 'what', 'text', 'at'])
                key: each[key],
            },
        ];
      case ('bringBack', final String id):
        return _bringBack(id);
      case ('unlock', final String title):
        if (device == null || !await device.canLock()) return null;
        return NoteLock.ask(device, title);
      case ('daily', _):
        if (device == null) return null;
        if (value case {'to': final num? to}) {
          if (to != null && !await device.allowNotifications()) return null;
          widget.settings.reminderMinutes = to?.toInt();
          await device.setReminder(to?.toInt());
        }
        return widget.settings.reminderMinutes;
      case ('takes', _):
        return _takes();
      case ('take', final String id):
        _take(id);
        return true;
      case ('say', {'text': final String text, 'lang': final String lang}):
        final rate = (value as Map)['rate'];
        await MomentHooks.speech?.speak(
          text,
          speed: rate is num ? rate.toDouble() : 1,
          language: lang.startsWith('en') ? null : lang,
        );
        return true;
      case ('here', _):
        return device?.here();
      case ('ride', {'what': final String asked, 'place': final Object? at}):
        return await RoomHooks.ride?.call(asked, switch (at) {
              {'book': final int book, 'chapter': final int chapter} => Passage(
                book,
                chapter,
              ),
              _ => null,
            }) ??
            false;
      case ('ride', {'what': final String asked}):
        return await RoomHooks.ride?.call(asked, null) ?? false;
      case ('ease', final Map<String, Object?> change):
        return easeOf(widget.settings, change);
      case ('taken', {'until': final num? until}):
        if (until != null) widget.settings.taken = until.toInt();
        final now = widget.settings.taken;
        return now > DateTime.now().millisecondsSinceEpoch ? now : 0;
      case ('steps', _):
        return device?.steps();
      case ('apps', _):
        return await device?.apps() ?? const [];
      case (
        'remind',
        {
          'key': final String key,
          'at': final num at,
          'title': final String title,
        },
      ):
        if (device == null) return false;
        final allowed = title.isEmpty || await device.allowNotifications();
        if (allowed) {
          final words = (value as Map)['words'];
          final every = value['every'];
          await device.setNote(
            key,
            at.toInt(),
            title,
            '${words ?? ''}',
            every: every is num ? every.toInt() : 0,
          );
        }
        return allowed;
      case (
        'callButton',
        {'name': final String name, 'phone': final String phone},
      ):
        return device?.callButton(
          name,
          phone,
          add: (value as Map)['add'] == true,
        );
      case ('porch', {'on': final bool on, 'name': final String name}):
        return device?.porch(on, name, add: (value as Map)['add'] == true);
      case ('nearby', {'places': final List<Object?> places}):
        if (device == null) return false;
        if (places.isNotEmpty && !await device.allowNotifications()) {
          return false;
        }
        return device.nearby(jsonEncode(value));
      case ('api', {'method': final String method, 'path': final String path}):
        final asked = value as Map;
        return store.api(
          method,
          path,
          body: asked['body'] as String?,
          file: readRoomFile(asked['file']),
        );
      case ('sight', final String name):
        return writeRoomFile(await store.sight(name));
      case ('file', final String path):
        return writeRoomFile(await store.fetch(path));
    }
    return null;
  }

  /// Puts back something that was deleted; an empty [id] deletes all for good.
  bool _bringBack(String id) {
    final settings = widget.settings;
    if (id.isEmpty) {
      settings.emptyBin();
      return true;
    }
    final one = settings.unbin(id);
    if (one == null) return false;
    if (one case {
      'what': 'note',
      'text': final String text,
      'data': {
        'book': final int book,
        'chapter': final int chapter,
        'verse': final int verse,
      },
    }) {
      final data = widget.userData;
      if (data == null) return false;
      final at = Passage(book, chapter, verse);
      final now = data.mark(at);
      final both = now.note.isEmpty ? text : '${now.note}\n\n$text';
      data.save(
        at,
        Mark(
          highlight: now.highlight,
          bookmarked: now.bookmarked,
          note: both,
          folder: now.folder,
        ),
      );
    }
    return true;
  }

  /// What can be kept for when there is no connection.
  Future<List<Map<String, Object?>>> _takes() async {
    final downloads = RoomHooks.downloads;
    final extras = downloads?.extras;
    Map<String, Object?> row(String id, String title, int mb, bool have) => {
      'id': id,
      'title': title,
      'mb': mb,
      'have': have,
      'share': switch (downloads!.job(id)) {
        final job? when job.active => job.share ?? 0,
        _ => null,
      },
    };
    return [
      if (extras != null) ...[
        for (final each in StudyExtra.values)
          row(
            Downloads.studyId(each),
            each.title,
            each.megabytes,
            extras.here(each.file) != null,
          ),
        row(
          Downloads.soundsId,
          t('Sounds and hymns'),
          11,
          Extras.sounds.every(extras.hasSound),
        ),
      ],
      if (downloads?.pictures case final pictures?)
        for (final (set, title, mb) in [
          (PictureSet.stories, t('The picture stories'), 52),
          (PictureSet.art, t('The engravings'), 21),
        ])
          row(
            Downloads.picturesId(set),
            title,
            mb,
            (await pictures.onPhone(set)).items >= set.items,
          ),
    ];
  }

  void _take(String id) {
    final downloads = RoomHooks.downloads;
    if (downloads == null) return;
    if (id == Downloads.soundsId) return downloads.fetchSounds();
    for (final each in StudyExtra.values) {
      if (id == Downloads.studyId(each)) return downloads.fetchStudy(each);
    }
    for (final set in PictureSet.values) {
      if (id == Downloads.picturesId(set)) return downloads.fetchPictures(set);
    }
  }

  /// A step back inside the room, or out of it.
  Future<void> _back() async {
    final inside = await _run('window.b4lInside()');
    if (mounted && inside != true && inside != 'true') await _leave();
  }

  @override
  Widget build(BuildContext context) => PopScope<Passage>(
    canPop: false,
    onPopInvokedWithResult: (popped, _) {
      if (popped) return;
      if (_made case final _PhoneWindow window when window.shrink()) return;
      unawaited(_back());
    },
    child: Scaffold(
      backgroundColor: Theme.of(context).colorScheme.surface,
      body: SafeArea(child: _window(context).view()),
    ),
  );
}

/// Makes [change] to how the app is set for easier use, and says how it is set.
Map<String, Object?> easeOf(Settings settings, Map<String, Object?> change) {
  if (change['big'] case final bool on) settings.biggerText = on;
  if (change['contrast'] case final bool on) settings.strongContrast = on;
  if (change['calm'] case final bool on) settings.calmMotion = on;
  if (change['speed'] case final num speed) {
    settings.voiceSpeed = speed.toDouble().clamp(0.5, 2);
  }
  if (change['start'] case final String room
      when const {'', 'onebutton', 'pictures'}.contains(room)) {
    settings.startRoom = room;
  }
  if (change['goOn'] case final bool on) settings.goOn = on;
  return {
    'big': settings.biggerText,
    'contrast': settings.strongContrast,
    'calm': settings.calmMotion,
    'speed': settings.voiceSpeed,
    'start': settings.startRoom,
    'goOn': settings.goOn,
  };
}

/// The room and what it carries in a link such as
/// branded4life.net/StudyBible/easy/setup#…, for the rooms that are sent from
/// one person to another; null for any other link.
(String room, String? carried)? roomLinkIn(String text) {
  final match = RegExp(
    r'branded4life\.net/StudyBible/(?:easy/(setup)|dads/(homes)|heart/(reciting)|(?:wear|parish|tongues|riders|onair|sober|giveout)/(crew|calls|chip|story|visitor|serving|prayerdesk|bridge|rideday|gothome|needhand|near|chain|adopt|sister|remembered|missed|dedicate|opendoors|lift|firstweek|porch|pack|riderdown|leftcard|roadbible|carry|secretgood|rally|bikeday|altarcard|bigscreen|quizmaker|goal|roar)|world/(thecall|nobible|campfire))(?:\?call=\w+)?(?:#([\w.=-]{1,4000}))?',
  ).firstMatch(text);
  final room = match?[1] ?? match?[2] ?? match?[3] ?? match?[4] ?? match?[5];
  return room == null ? null : (room, match![6]);
}

/// Who recorded a story last, which, and the room it is heard in, from what the
/// rooms keep ([state]).
(String by, String story, String room)? lastTape(String state) {
  if (state.isEmpty) return null;
  try {
    final kept = jsonDecode(state);
    if (kept case {
      'dad': {
        'shelf': [{'by': final String by, 'story': final String story}, ...],
      },
    }) {
      return (by, story.isEmpty ? '35' : story, 'shelf');
    }
    if (kept case {
      'tonight': {
        'tapes': [{'by': final String by, 'story': final String story}, ...],
      },
    }) {
      return (by, story, 'tonight');
    }
    if (kept case {'dad': {'nights': final List<Object?> nights}}) {
      for (final set in nights) {
        if (set case {'by': final String by, 'from': final String from}
            when from.isNotEmpty) {
          return (by, '35', 'away');
        }
      }
    }
  } on FormatException {
    // Nothing recorded.
  }
  return null;
}
