import 'dart:async';
import 'dart:io' show Platform;

import 'account/account_screen.dart';
import 'account/account_service.dart';
import 'together/together.dart';
import 'share/share_links.dart';
import 'study/share_study.dart' show offerStudy, openSharedLink;
import 'data/study_share.dart' show readStudy, studyCodeStart;
import 'plans/group_plans.dart' show groupIdInLink;
import 'plans_screen.dart' show openGroupLink;
import 'keep/keep.dart';
import 'live/live_page.dart';
import 'live/push.dart';
import 'messages/messages_api.dart';
import 'messages/messages_screen.dart';
import 'i18n/i18n.dart';

import 'package:flutter/material.dart';
import 'package:path_provider/path_provider.dart';
import 'package:flutter/services.dart';

import 'data/bible_repository.dart';
import 'data/progress.dart';
import 'data/region.dart';
import 'app_info_screen.dart';
import 'data/user_data.dart';
import 'device/device.dart';
import 'device/note_lock.dart';
import 'home_widgets/home_widgets.dart';
import 'home_widgets/looks_screen.dart';
import 'explore/explore_screen.dart';
import 'guide/guide.dart';
import 'guide/tour.dart';
import 'ui/access.dart' show Power;
import 'mine/mine_screen.dart';
import 'moments/pages.dart';
import 'moments/moments.dart' show Moments;
import 'moments/sos.dart' show SosVerse;
import 'moments/stage.dart' show MomentHooks;
import 'offline/downloads.dart';
import 'offline/extras.dart';
import 'offline/give_screen.dart';
import 'offline/hand_over.dart';
import 'offline/offline_screen.dart';
import 'radio/directory.dart';
import 'room/books.dart';
import 'room/find.dart';
import 'room/home.dart';
import 'room/looks.dart';
import 'room/nav.dart';
import 'room/pages.dart';
import 'rooms/rest_screen.dart';
import 'page/around.dart';
import 'rooms/daily.dart';
import 'rooms/rooms_page.dart';
import 'radio/klove.dart';
import 'radio/radio_bar.dart';
import 'radio/radio_player.dart';
import 'radio/radio_screen.dart';
import 'radio/station.dart';
import 'reader/reader_screen.dart';
import 'search_screen.dart';
import 'report/problems.dart';
import 'settings.dart';
import 'stories/picture_store.dart';
import 'kids/kids_home.dart';
import 'siege/offline_siege.dart';
import 'siege/siege_engine.dart';
import 'siege/siege_lite.dart';
import 'study/sermons_screen.dart' show findRefs;
import 'stories/stories_screen.dart';
import 'stories/story_data.dart';
import 'memory/memory_screen.dart';
import 'sync/sync_service.dart';
import 'today/today_screen.dart';
import 'together/together_hub.dart';
import 'ui/embers.dart';
import 'ui/gallery.dart' show GalleryScaffold, heroArt;
import 'ui/gallery_nav.dart';
import 'ui/top_bar.dart';
import 'reader/display_sheet.dart';
import 'update/update_views.dart';
import 'update/updates.dart';
import 'voice/audio.dart';
import 'voice/car.dart';
import 'siege/siege_screen.dart';
import 'siege/siege_service.dart';
import 'siege/voice/gravel_store.dart';
import 'sound/listening.dart';
import 'sound/sounds.dart';
import 'voice/listen_screen.dart';
import 'voice/mini_player.dart';
import 'voice/player.dart';
import 'voice/house_speech.dart';
import 'voice/speech.dart';
import 'voice/voice_store.dart';
import 'share/creation.dart';
import 'sound/clip.dart';
import 'share/share_sheet.dart';

/// The places of the app, keeping the reader as it was left.
class Shell extends StatefulWidget {
  const Shell({
    super.key,
    required this.repository,
    required this.settings,
    required this.userData,
    this.updates,
    this.homeWidgets,
    this.speech,
    this.voiceStore,
    this.audio,
    this.sounds,
    this.pictureStore,
    this.radioDirectory,
    this.webPage,
    this.sync,
    this.account,
    this.siege,
    this.showTour = false,
  });

  final BibleRepository repository;
  final Settings settings;
  final UserData userData;
  final Updates? updates;
  final HomeWidgets? homeWidgets;

  /// The phone's voice, unless a test stands in for it.
  final Speech? speech;

  /// Null where no voices can be downloaded and played.
  final VoiceStore? voiceStore;
  final AudioOut? audio;
  final SoundOut? sounds;

  /// Null where no pictures can be downloaded.
  final PictureStore? pictureStore;

  /// Radio Browser, unless a test stands in for it.
  final RadioDirectory? radioDirectory;

  /// The phone's web view, unless a test stands in for it.
  final WebPage Function(Uri address)? webPage;

  /// Sync between devices, unless a test stands in for it.
  final Sync? sync;

  /// The optional account; made here when null.
  final Account? account;

  /// Siege, the Bible teacher; made here when null.
  final Siege? siege;

  /// Whether to walk a newcomer through the app.
  final bool showTour;

  @override
  State<Shell> createState() => _ShellState();
}

class _ShellState extends State<Shell>
    with WidgetsBindingObserver, SingleTickerProviderStateMixin {
  static const _today = 0;
  static const _reader = 1;
  static const _explore = 2;
  static const _together = 3;
  static const _mine = 4;

  final reader = GlobalKey<ReaderScreenState>();
  var tab = _today;

  /// The tab before the last change, and the motion that carries the new
  /// one in: it slides from the side of the tab you tapped, out of a haze.
  var _cameFromTab = _today;
  late final _enter = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 520),
    value: 1,
  );

  late final speech =
      widget.speech ??
      HouseSpeech(
        gravel: SiegeEngine.shared.gravel!,
        busy: () => SiegeEngine.shared.saying != null,
        offer: _offerVoice,
      );

  /// Offered once, the first time the phone's voice has to say something.
  void _offerVoice(HouseSpeech house) {
    if (!mounted || widget.settings.lowData || widget.settings.voiceOffered) {
      return;
    }
    widget.settings.voiceOffered = true;
    final messenger = ScaffoldMessenger.of(context);
    void tell(String words, {SnackBarAction? action}) => messenger
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          content: Text(words),
          action: action,
          duration: const Duration(seconds: 12),
        ),
      );
    tell(
      fill(
        t('Gravel can say this instead of this phone’s voice. {n} MB, once.'),
        {'n': gravelMb},
      ),
      action: SnackBarAction(
        label: t('Get the voice'),
        onPressed: () async {
          tell(t('Getting the voice. You can go on.'));
          final came = await house.fetch();
          if (!mounted) return;
          if (!came) widget.settings.voiceOffered = false;
          tell(
            came
                ? t('Gravel is here. He reads from now on.')
                : t('That did not arrive. Check the connection and try again.'),
          );
        },
      ),
    );
  }

  /// Sync between devices; it does nothing until it is turned on.
  late final sync =
      widget.sync ?? Sync(userData: widget.userData, settings: widget.settings);

  /// The optional account; it asks nothing of the server until someone signs in.
  late final account =
      widget.account ?? Account(settings: widget.settings, sync: sync);

  /// Unread messages, for the count on Together; asked only when signed in.
  late final unread = Unread(
    SiteMessages(widget.settings),
    signedIn: () => account.signedIn,
  );
  Timer? _unreadTimer;
  bool _wasSignedIn = false;

  void _accountForUnread() {
    if (account.signedIn == _wasSignedIn) return;
    _wasSignedIn = account.signedIn;
    unread.refresh();
  }

  /// Siege asks the server only whether it is on until someone uses it.
  late final siege = widget.siege ?? Siege(settings: widget.settings);

  /// Reading aloud carries on wherever the reader goes in the app.
  late final player = ReadingPlayer(
    repository: widget.repository,
    settings: widget.settings,
    speech: speech,
    store: widget.voiceStore,
    audio: widget.audio,
    sounds: widget.sounds,
  )..onFinished = _finished;

  /// Radio carries on like reading aloud does; null where nothing can play it.
  late final radio = switch (widget.audio) {
    final audio? => RadioPlayer(
      audio: audio,
      settings: widget.settings,
      directory:
          widget.radioDirectory ??
          RadioDirectory(agent: 'Branded4Life/$appVersion'),
      blocked: () => widget.repository.inUk,
      beforePlay: player.stop,
    ),
    null => null,
  };

  /// What is being downloaded, which carries on from page to page.
  late final downloads = Downloads(
    pictures: widget.pictureStore,
    voices: widget.voiceStore,
    extras: widget.repository.extras,
  );

  final _asked = <Translation>{};

  /// Fetches the translation chosen to stand beside the text, as after a new
  /// phone takes over old settings, and the one in the menus' language, which
  /// Siege quotes. Each is tried once each time the app is opened.
  Future<void> _fetchBibles() async {
    final extras = widget.repository.extras;
    if (extras == null || widget.settings.lowData) return;
    for (final each in [
      ?widget.settings.beside,
      ?menuTranslations[Menus.code],
    ]) {
      if (!widget.repository.translations.contains(each) ||
          widget.repository.has(each) ||
          !_asked.add(each)) {
        continue;
      }
      try {
        await extras.get('bible/${each.name}');
        if (mounted) setState(() {});
      } on ExtraProblem catch (problem) {
        debugPrint('${each.name}: $problem');
      }
    }
  }

  /// K-LOVE plays in its own page, which is kept while the app is used.
  late final klove = KLove(open: widget.webPage);

  /// Only one thing is heard at a time: reading aloud ends the others, and so
  /// does a station.
  void _readingChanged() {
    if (!player.active) return;
    radio?.yieldToReading();
    klove.close();
  }

  void _radioChanged() {
    if (radio?.playing ?? false) klove.close();
  }

  void _kloveChanged() => setState(() {});

  void _openKLove() {
    if (widget.repository.inUk) return;
    Navigator.of(context).popUntil((route) => route.isFirst);
    player.stop();
    radio?.stop();
    klove.show();
  }

  Future<void> _openRadio() async {
    final radio = this.radio;
    if (radio == null) return;
    await Navigator.of(
      context,
    ).push<void>(MaterialPageRoute(builder: (_) => _radioScreen(radio)));
  }

  /// Ride mode's buttons. The station and the reading go on by themselves, with
  /// the screen off and from the buttons of a headset.
  var _tapped = false;
  DateTime? _askedAt;

  Future<bool> _ride(String what, [Passage? at]) async {
    switch (what) {
      case 'radio':
        final radio = this.radio;
        if (radio == null || widget.repository.inUk) return false;
        _quiet();
        await radio.play(Station.branded);
        return radio.state != RadioState.idle;
      case 'read':
        await radio?.stop();
        await player.start(at ?? widget.settings.lastPassage);
      case 'next':
        await player.skipChapter(1);
      case 'soft':
        // Someone in the group speaks: the station waits.
        if (!(radio?.playing ?? false)) return false;
        await radio!.pause();
      case 'loud':
        await radio?.resume();
      case 'taps':
        // The next button of a headset, pressed since this was last asked.
        final radio = this.radio;
        if (radio == null) return false;
        final tapped = _tapped;
        final asked = _askedAt = DateTime.now();
        _tapped = false;
        radio.onNext = () {
          if (_askedAt != asked) return false;
          if (DateTime.now().difference(asked) > const Duration(seconds: 5)) {
            return false;
          }
          return _tapped = true;
        };
        return tapped;
      default:
        _quiet();
    }
    return true;
  }

  /// Opens the room someone chose as the first page, and goes on with the
  /// reading where that was asked for.
  void _easyStart() {
    final settings = widget.settings;
    if (settings.startRoom.isNotEmpty) {
      // The room starts the reading itself, once it is shown.
      unawaited(_openRoom(settings.startRoom));
    } else if (settings.goOn) {
      unawaited(_ride('read'));
    }
  }

  /// Ends whatever is playing, so that something else can be heard.
  void _quiet() {
    player
      ..stop()
      ..playMusic(null);
    radio?.stop();
    klove.close();
  }

  Widget _storyBook(StoryBook book, Stories stories) => StoryBookScreen(
    repository: widget.repository,
    book: book,
    stories: stories,
    store: widget.pictureStore,
    speech: speech,
    voice: player.phoneVoice,
    beforeSpeaking: _quiet,
  );

  Widget _radioScreen(RadioPlayer radio) => RadioScreen(
    radio: radio,
    settings: widget.settings,
    repository: widget.repository,
    onKLove: _openKLove,
    onRoom: _openRoom,
  );

  /// A chapter heard to its end counts as read.
  void _finished(Passage passage) {
    if (!widget.settings.autoRead) return;
    markChapterRead(
      widget.repository,
      widget.settings,
      widget.userData,
      passage.book,
      passage.chapter,
    );
  }

  /// The tour while it is on.
  Tour? _tour;

  @override
  void initState() {
    super.initState();
    Guide.has = (view) => _roomPages().has(view);
    Guide.open = _openPage;
    Menus.now.addListener(_guideWords);
    unawaited(
      Guide.load().then((_) {
        if (!mounted) return;
        if (widget.showTour && !widget.settings.tourSeen) _startTour();
      }, onError: (Object error) => debugPrint('Guide: $error')),
    );
    widget.userData.onNoteGone = (at, note) => widget.settings.binned(
      'note',
      note,
      {'book': at.book, 'chapter': at.chapter, 'verse': at.verse},
    );
    RoomHooks.downloads = downloads;
    Siege.current = siege;
    SiegeHooks.bible = widget.repository;
    SiegeHooks.go = _read;
    LiveHooks.open = openLive;
    LiveHooks.messages = openMessages;
    SiegeHooks.quiet = _quiet;
    SiegeHooks.pin = _pinAnswer;
    SiegeHooks.handOn = _handOn;
    VoiceHooks.open = openLive;
    MomentHooks.speech = speech;
    MomentHooks.quiet = _quiet;
    MomentHooks.player = player;
    RoomHooks.story = _openStory;
    RoomHooks.ride = _ride;
    widget.settings.addListener(_rested);
    _rested();
    // Word of the day and the like join Today as soon as they are read.
    if (Moments.now == null) {
      Moments.load().then((_) {
        if (mounted) setState(() {});
      }).ignore();
    }
    // So that a harp in the text can be heard.
    Listening.load(widget.repository).then((_) {
      if (mounted) setState(() {});
    }).ignore();
    siege.lite = (question) => liteAnswer(widget.repository, question);
    siege.offline = (question) =>
        OfflineSiege.instance.answer(widget.repository, question);
    unawaited(OfflineSiege.instance.check());
    WidgetsBinding.instance.addObserver(this);
    widget.settings.addListener(_syncWidgets);
    widget.userData.addListener(_syncWidgets);
    player.addListener(_readingChanged);
    radio?.addListener(_radioChanged);
    klove.addListener(_kloveChanged);
    widget.audio?.onCar = _fromCar;
    // After the first frame, so that opening the app never waits for these.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      widget.homeWidgets?.listen(_openFromWidget);
      _takeFromWidgets();
      _keepReminder();
      _takeDeed();
      unawaited(Power.look(widget.settings, DeviceScope.of(context)));
      unawaited(AroundIt.load());
      _sendCar();
      _lookForUpdate(opening: true);
      _easyStart();
      unawaited(_fetchBibles());
      sync.start();
      // Explore's pictures, decoded now so the first visit there does not
      // wait on them mid-animation.
      if (!Platform.environment.containsKey('FLUTTER_TEST') && mounted) {
        for (final door in Guide.now.value?.doors ?? const <Door>[]) {
          unawaited(precacheImage(heroArt(door.art), context));
        }
      }
      account.beforeSignOut = () => Push.stop(widget.settings);
      account.load().then((_) {
        // The address Google gives a phone changes now and then.
        if (account.signedIn && widget.settings.pushOn) {
          Push.register(widget.settings).ignore();
          final device = DeviceScope.of(context);
          if (mounted && device != null) {
            offerLockScreenCalls(
              context,
              device,
              once: widget.settings,
            ).ignore();
          }
        }
      });
      account.addListener(_accountForUnread);
      unread.addListener(_ringing);
      _unreadTimer = Timer.periodic(const Duration(seconds: 15), (_) {
        if (WidgetsBinding.instance.lifecycleState ==
            AppLifecycleState.resumed) {
          unread.refresh();
        }
      });
      siege.loadStatus().catchError((_) {});
    });
  }

  /// The evening's answer to Do one thing, tapped on its notification.
  void _takeDeed() =>
      takeDeedAnswer(widget.settings, DeviceScope.of(context)).ignore();

  /// Sets the saved reminder again, in case the phone has dropped it.
  Future<void> _keepReminder() async {
    if (!mounted) return;
    try {
      await DeviceScope.of(
        context,
      )?.setReminder(widget.settings.reminderMinutes);
    } catch (_) {
      // The app works without it.
    }
  }

  /// Whether the Sabbath switch is on, and what ends it on time.
  bool _resting = false;
  Timer? _restEnds;

  void _rested() {
    final rests = resting(widget.settings);
    _restEnds?.cancel();
    if (rests) {
      final left =
          widget.settings.sabbath - DateTime.now().millisecondsSinceEpoch;
      _restEnds = Timer(Duration(milliseconds: left + 500), _rested);
    }
    if (rests == _resting) return;
    if (!mounted) return;
    setState(() => _resting = rests);
  }

  void _openStory(BuildContext context, Stories stories, int index) =>
      Navigator.of(context).push<void>(
        MaterialPageRoute(
          builder: (_) => StoryScreen(
            repository: widget.repository,
            stories: stories.all,
            index: index,
            store: widget.pictureStore,
            speech: speech,
            voice: player.phoneVoice,
            beforeSpeaking: _quiet,
          ),
        ),
      );

  @override
  void dispose() {
    _tour?.drop();
    Menus.now.removeListener(_guideWords);
    Guide.open = null;
    RoomHooks.downloads = null;
    widget.userData.onNoteGone = null;
    _enter.dispose();
    _restEnds?.cancel();
    widget.settings.removeListener(_rested);
    widget.settings.removeListener(_syncWidgets);
    widget.userData.removeListener(_syncWidgets);
    WidgetsBinding.instance.removeObserver(this);
    player.removeListener(_readingChanged);
    klove.removeListener(_kloveChanged);
    klove.close();
    klove.dispose();
    radio?.dispose();
    player.dispose();
    _unreadTimer?.cancel();
    account.removeListener(_accountForUnread);
    unread.removeListener(_ringing);
    unread.dispose();
    if (widget.account == null) account.dispose();
    if (Siege.current == siege) {
      Siege.current = null;
      SiegeHooks.bible = null;
      SiegeHooks.go = null;
      LiveHooks.open = null;
      LiveHooks.messages = null;
      SiegeHooks.quiet = null;
      SiegeHooks.pin = null;
      SiegeHooks.handOn = null;
      VoiceHooks.open = null;
    }
    if (MomentHooks.speech == speech) {
      MomentHooks.speech = null;
      MomentHooks.quiet = null;
      MomentHooks.player = null;
      RoomHooks.story = null;
      RoomHooks.ride = null;
    }
    if (widget.siege == null) siege.dispose();
    if (widget.sync == null) sync.dispose();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      _rested();
      unawaited(Power.look(widget.settings, DeviceScope.of(context)));
      _lookAround();
      _lookForUpdate();
      _takeFromWidgets();
      _takeDeed();
      sync.resumed();
      unread.refresh();
    } else if (state != AppLifecycleState.detached) {
      // The place in the reader changes quietly, so hand it over on leaving.
      _syncWidgets();
      if (state == AppLifecycleState.paused ||
          state == AppLifecycleState.hidden) {
        NoteLock.close();
      }
    }
  }

  /// The phone may have crossed a border since the app was last in front.
  Future<void> _lookAround() async {
    final device = DeviceScope.of(context);
    if (device == null) return;
    final inUk = await phoneSeemsInUk(device);
    if (!mounted || inUk == widget.repository.inUk) return;
    setState(() => widget.repository.inUk = inUk);
    if (!inUk) return;
    await klove.close();
    await radio?.stop();
  }

  void _syncWidgets() {
    widget.homeWidgets?.sync();
    _sendCar();
  }

  /// Android Auto's list, sent only when it changes.
  late final _car = switch (widget.audio) {
    final audio? => CarMenu(audio),
    null => null,
  };

  void _sendCar() => _car?.send(
    carItems(
      widget.repository,
      widget.settings,
      radio: radio != null && !widget.repository.inUk,
    ),
  );

  /// Plays what was chosen in the car.
  void _fromCar(String id) => playFromCar(
    id,
    repository: widget.repository,
    settings: widget.settings,
    player: player,
    radio: widget.repository.inUk ? null : radio,
  );

  /// Records days ticked on a widget, then brings the widgets up to date.
  Future<void> _takeFromWidgets() async {
    await widget.homeWidgets?.collectTicks();
    _syncWidgets();
  }

  void _guideWords() => unawaited(Guide.speak(Menus.code));

  /// Opens a page from the guide: a card behind a door, the shelf, the search
  /// or a stop of the tour.
  void _openPage(BuildContext context, String view) =>
      unawaited(_roomPages().open(context, view));

  void _toTabs() => Navigator.of(context).popUntil((route) => route.isFirst);

  void _startTour({bool leader = false}) {
    if (_tour != null || Guide.now.value == null) return;
    _toTabs();
    setState(
      () => _tour = Tour(
        overlay: Navigator.of(context).overlay!,
        settings: widget.settings,
        userData: widget.userData,
        audio: widget.audio,
        leader: leader,
        onStop: _tourStop,
        onEnd: _tourOver,
      ),
    );
  }

  void _tourOver() {
    if (!mounted) return;
    widget.settings.tourSeen = true;
    setState(() => _tour = null);
  }

  /// Brings the app to where a stop of the tour happens.
  void _tourStop(TourStop stop) {
    if (stop.act != 'mark') _toTabs();
    if (stop.at case (final code, final chapter)?) {
      final book = widget.repository.books
          .where((b) => b.code == code)
          .firstOrNull;
      if (book != null) _read(Passage(book.id, chapter));
    }
    switch (stop.open) {
      case null:
        break;
      case 'today':
        _show(_today);
      case final view:
        _openPage(context, view);
    }
  }

  void _back() {
    if (klove.shown) {
      klove.back();
      return;
    }
    if (_tour case final tour? when tour.asking) return tour.end();
    if (tab == _reader && reader.currentState!.back()) return;
    final from = tab == _reader ? _cameFrom : null;
    _cameFrom = null;
    _show(from ?? _today);
  }

  /// Opens Live together, or one of its pages.
  Future<void> openLive([String path = 'live']) async {
    final choice = await Navigator.of(context).push<LiveChoice>(
      MaterialPageRoute(
        builder: (_) => LivePage(settings: widget.settings, path: path),
      ),
    );
    if (!mounted) return;
    switch (choice) {
      case LiveRead(:final passage):
        // It may have been opened from a page over the shell.
        Navigator.of(context).popUntil((route) => route.isFirst);
        _read(passage);
      case LiveMessages(:final link):
        await openMessages(link);
      case LiveAccount():
        await Navigator.of(context).push(
          MaterialPageRoute<void>(
            builder: (_) => AccountScreen(account: account),
          ),
        );
        // Back to the page that asked for it.
        if (mounted && account.signedIn) await openLive(path);
      case null:
        break;
    }
  }

  /// Calls already shown, answered or declined.
  final _rung = <String>{};
  bool _ringShowing = false;

  /// Someone is calling: a full-width banner with Answer and Decline.
  Future<void> _ringing() async {
    final call = unread.calls.where((c) => !_rung.contains(c.key)).firstOrNull;
    if (call == null || _ringShowing || !mounted) return;
    _rung.add(call.key);
    _ringShowing = true;
    final answer = await showGeneralDialog<bool>(
      context: context,
      barrierDismissible: true,
      barrierLabel: t('Decline'),
      pageBuilder: (context, _, _) => IncomingCall(call: call),
    );
    _ringShowing = false;
    if (!mounted) return;
    if (answer == true) {
      _show(_together);
      await openMessages((call.video ? 'video' : 'call', call.convo));
    } else if (answer == false && !call.group) {
      unawaited(
        SiteMessages(
          widget.settings,
        ).declineCall(call.convo).catchError((_) {}),
      );
    }
  }

  /// Opens Messages, with an invite or message link when one came in.
  Future<void> openMessages((String, String)? link) async {
    await Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) =>
            MessagesScreen(account: account, unread: unread, link: link),
      ),
    );
    unread.refresh();
    if (mounted && account.signedIn) await offerPush(context, widget.settings);
  }

  /// One of the four buttons on the emergency verses widget.
  Future<void> _openSos(String id) async {
    final moments = await Moments.load();
    if (!mounted) return;
    final sos = moments.sos.where((each) => each.id == id).firstOrNull;
    final picked = await Navigator.of(context).push<Passage>(
      MaterialPageRoute(
        builder: (_) => sos == null
            ? momentPage(
                'sos',
                repository: widget.repository,
                settings: widget.settings,
              )
            : SosVerse(repository: widget.repository, sos: sos),
      ),
    );
    if (picked != null && mounted) _read(picked);
  }

  void _openFromWidget(WidgetTarget target) {
    if (!mounted) return;
    if (target.open == WidgetOpen.signin) {
      // Back from signing in with another site: finish it on the Account page.
      account.takeSignInLink(target.text!).catchError((_) {});
      if (AccountScreen.showing == 0) {
        Navigator.of(context).push(
          MaterialPageRoute<void>(
            builder: (_) => AccountScreen(account: account),
          ),
        );
      }
      return;
    }
    _tour?.end();
    klove.hide();
    Navigator.of(context).popUntil((route) => route.isFirst);
    switch (target.open) {
      case WidgetOpen.passage:
        _read(target.passage!);
      case WidgetOpen.share:
        _shareFromWidget(target.passage!);
      case WidgetOpen.resume:
        _show(_reader);
      case WidgetOpen.today:
        _show(_today);
      case WidgetOpen.memory:
        Navigator.of(context).push(
          MaterialPageRoute<void>(
            builder: (_) => MemoryScreen(
              repository: widget.repository,
              userData: widget.userData,
            ),
          ),
        );
      case WidgetOpen.fade:
        unawaited(_openRoom('fade'));
      case WidgetOpen.room:
        unawaited(_openRoom(target.text!));
      case WidgetOpen.sos:
        _openSos(target.text!);
      case WidgetOpen.search:
        _search();
      case WidgetOpen.signin:
        break;
      case WidgetOpen.picture:
        _checkTeaching(RoomGiven(picture: target.picture));
      case WidgetOpen.shared:
        // A tap card.
        if (tapPlaceIn(target.text!, widget.repository.books) case final at?) {
          _read(at);
          return;
        }
        // Something set up on another phone, or a verse someone will say.
        if (roomLinkIn(target.text!) case (final room, final carried)?) {
          unawaited(_openRoom(room, null, carried));
          return;
        }
        // A live room, a church page, a verse passed on.
        if (livePathIn(target.text!) case final path?) {
          _show(_together);
          openLive(path);
          return;
        }
        // A group's invite, someone's message link, or a notification.
        if (messagesLinkIn(target.text!) case final link?) {
          _show(_together);
          openMessages(link);
          return;
        }
        // A branded4life.net group plan link.
        if (groupIdInLink(target.text!) case final id?) {
          _show(_today);
          openGroupLink(context, widget.settings, id);
          return;
        }
        // A study code still opens: it is offered to add.
        if (target.text!.contains(studyCodeStart)) {
          try {
            final found = readStudy(widget.repository, target.text!);
            offerStudy(
              context,
              userData: widget.userData,
              settings: widget.settings,
              found: found,
            );
            return;
          } on FormatException {
            // Not a whole code: looked for as words below.
          }
        }
        // A branded4life.net/s/ link: a study to follow, a reading list, notes
        // or a plan, or a friend's chapter.
        if (shareIdFrom(target.text!) case final id?) {
          // A friend's link also carries the reading code after the #.
          if (roomCodeFrom(target.text!) case final code?) {
            together.name = widget.settings.togetherName;
            together.join(code).ignore();
          }
          _openShare(id);
          return;
        }
        // The first verse the words name, as in "see John 3:16"; otherwise
        // the words are searched for.
        final found = findRefs(widget.repository, target.text!);
        // More than a reference: a post, which may want weighing.
        final words = target.text!.trim();
        if (words.length > 80 || Uri.tryParse(words)?.scheme == 'https') {
          unawaited(_sharedPost(words, found.firstOrNull?.passage));
          return;
        }
        if (found.isNotEmpty) {
          _read(found.first.passage);
        } else {
          _search(target.text);
        }
    }
  }

  /// The share button of the verse widget: the verse as a picture, a video or
  /// plain words.
  void _shareFromWidget(Passage at) {
    final repository = widget.repository;
    final device = DeviceScope.of(context);
    // The card as the widget shows it, which may run over several verses.
    final card = verseCards(repository)
        .where(
          (card) =>
              card['book'] == at.book &&
              card['chapter'] == at.chapter &&
              card['verse'] == at.verse,
        )
        .firstOrNull;
    if (device == null || card == null) return _read(at);
    final words = card['text'] as String;
    final ref = card['ref'] as String;
    unawaited(
      showShareSheet(
        context,
        device: device,
        creation: Creation(words, reference: ref, text: '$words\n— $ref'),
        repository: repository,
        at: at,
        onClip: () => openClip(context, repository, at),
      ),
    );
  }

  /// What to do with a post another app shared: check it, or open the verse
  /// it names.
  Future<void> _sharedPost(String words, Passage? at) async {
    final book = at == null ? null : widget.repository.book(at.book);
    final check = await showModalBottomSheet<bool>(
      context: context,
      showDragHandle: true,
      useSafeArea: true,
      builder: (sheet) => Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          ListTile(
            leading: const Icon(Icons.fact_check_outlined),
            title: Text(t('Check this teaching')),
            subtitle: Text(t('Is that post really in the Bible?')),
            onTap: () => Navigator.of(sheet).pop(true),
          ),
          ListTile(
            leading: Icon(at == null ? Icons.search : Icons.menu_book_outlined),
            title: Text(
              at == null
                  ? t('Search')
                  : '${book!.name} ${at.chapter}'
                        '${at.verse == null ? '' : ':${at.verse}'}',
            ),
            onTap: () => Navigator.of(sheet).pop(false),
          ),
          const SizedBox(height: 16),
        ],
      ),
    );
    if (check == null || !mounted) return;
    if (check) {
      _checkTeaching(RoomGiven(text: words));
    } else if (at != null) {
      _read(at);
    } else {
      _search(words);
    }
  }

  Future<void> _checkTeaching(RoomGiven given) => _openRoom('check', given);

  Future<void> _openRoom(String room, [RoomGiven? given, String? link]) async {
    final to = await Navigator.of(context).push<Passage>(
      MaterialPageRoute(
        builder: (_) => RoomsPage(
          room,
          repository: widget.repository,
          settings: widget.settings,
          userData: widget.userData,
          given: given,
          link: link,
        ),
      ),
    );
    if (to != null && mounted) _read(to);
  }

  /// An answer of Siege's, to record or to print.
  void _handOn(String words) =>
      unawaited(_openRoom('voicemsg', RoomGiven(text: words)));

  /// An answer of Siege's, on the study wall.
  void _pinAnswer(String question, String answer) => unawaited(
    openKeep(
      context,
      'wall',
      repository: widget.repository,
      settings: widget.settings,
      userData: widget.userData,
      given: RoomGiven(pin: {'k': 'siege', 't': question, 's': answer}),
      onGo: (to) {
        if (!mounted) return;
        Navigator.of(context).popUntil((route) => route.isFirst);
        _read(to);
      },
    ),
  );

  Future<void> _openShare(String id) async {
    final picked = await openSharedLink(
      context,
      repository: widget.repository,
      userData: widget.userData,
      settings: widget.settings,
      id: id,
    );
    if (picked != null && mounted) _read(picked);
  }

  Future<void> _search([String? initial]) async {
    final picked = await Navigator.of(context).push<Passage>(
      MaterialPageRoute(
        builder: (_) => SearchScreen(
          repository: widget.repository,
          userData: widget.userData,
          initial: initial,
        ),
      ),
    );
    if (picked != null && mounted) _read(picked);
  }

  Future<void> _lookForUpdate({bool opening = false}) async {
    final updates = widget.updates;
    if (updates == null) return;
    await updates.checkQuietly(opening: opening);
    _announceUpdate();
  }

  /// Opens the message about a new version, if one is waiting. It is tried
  /// again on coming back to Today, so it is not lost while reading.
  Future<void> _announceUpdate() async {
    final updates = widget.updates;
    if (updates == null) return;
    // The message opens only on Today, never over reading, the tour or another
    // page.
    if (!mounted || tab != _today || _tour != null || klove.shown || _resting) {
      return;
    }
    if (!ModalRoute.of(context)!.isCurrent) return;
    final update = updates.announce();
    if (update != null) await showUpdate(context, updates, update);
  }

  /// The tab a passage was opened from, which Back returns to.
  int? _cameFrom;

  /// The bar at the head of every place but the reader, as on the website.
  Widget _topBar() {
    final at = widget.settings.lastPassage;
    final book = widget.repository.book(at.book);
    Future<void> pick(Widget screen) async {
      final picked = await Navigator.of(
        context,
      ).push<Passage>(MaterialPageRoute(builder: (_) => screen));
      if (picked != null && mounted) _read(picked);
    }

    return ListenableBuilder(
      listenable: widget.settings,
      builder: (context, _) => TopBar(
        place: book.chapters > 1 ? '${book.name} ${at.chapter}' : book.name,
        onPlace: () async {
          final picked = await pickChapter(
            context,
            widget.repository,
            widget.settings,
          );
          if (picked != null && mounted) _read(picked);
        },
        onSearch: () => pick(
          SearchScreen(
            repository: widget.repository,
            userData: widget.userData,
          ),
        ),
        onSiege: () => askSiege(context),
        onDisplay: () => showModalBottomSheet<void>(
          context: context,
          showDragHandle: true,
          builder: (_) => DisplaySheet(
            settings: widget.settings,
            translations: widget.repository.translations,
            repository: widget.repository,
          ),
        ),
      ),
    );
  }

  void _read(Passage passage) {
    if (tab != _reader) _cameFrom = tab;
    setState(() => tab = _reader);
    reader.currentState?.jump(passage);
  }

  Future<void> _listen(Passage? passage, int? from) async {
    final stopped = await Navigator.of(context).push<Passage>(
      MaterialPageRoute(
        builder: (_) => ListenScreen(
          player: player,
          chooseVoice:
              widget.voiceStore != null && !widget.settings.voiceChosen,
          from: passage == null || from == null ? null : (passage, from),
        ),
      ),
    );
    // Turn the page to where the reading got to.
    if (stopped != null && mounted && tab == _reader) {
      reader.currentState?.open(stopped);
    }
  }

  /// Reads one of the reader's lists aloud, from its own page.
  Future<void> _listenList(List<Passage> entries) async {
    await Navigator.of(context).push<Passage>(
      MaterialPageRoute(
        builder: (_) => ListenScreen(
          player: player,
          chooseVoice:
              widget.voiceStore != null && !widget.settings.voiceChosen,
          list: entries,
        ),
      ),
    );
  }

  /// Where the reader was, for a problem report from Settings.
  void _tellPage() {
    final at = widget.settings.lastPassage;
    Problems.page = tab == _reader
        ? 'reader/${at.book}/${at.chapter}'
        : tab == _explore
        ? 'explore'
        : tab == _together
        ? 'together'
        : 'today';
  }

  void _show(int next) {
    if (next == tab) return;
    setState(() {
      if (tab != _mine) _tellPage();
      _cameFromTab = tab;
      tab = next;
    });
    if (!MediaQuery.disableAnimationsOf(context)) _enter.forward(from: 0);
    if (next == _today) {
      WidgetsBinding.instance.addPostFrameCallback((_) => _announceUpdate());
    }
  }

  MineScreen _minePage() => MineScreen(
    repository: widget.repository,
    settings: widget.settings,
    userData: widget.userData,
    onGo: _read,
    onListen: _listenList,
    downloads: _downloads,
    passOn: _passOn,
    homeWidgets: widget.homeWidgets,
    onTour: _startTour,
    onLeaderTour: () => _startTour(leader: true),
    updates: widget.updates,
    sync: sync,
    account: account,
  );

  /// Null where nothing can be downloaded.
  WidgetBuilder? get _downloads =>
      widget.pictureStore == null && widget.voiceStore == null
      ? null
      : (_) =>
            OfflineScreen(repository: widget.repository, downloads: downloads);

  /// Null where the app has nowhere of its own to keep what it is given.
  WidgetBuilder? get _passOn => widget.repository.extras == null
      ? null
      : (_) => GiveScreen(
          handOver: HandOver(folder: getApplicationSupportDirectory),
          onTaken: downloads.scan,
        );

  /// Today, as its tab or, in the screening room, as a page that [page] closes.
  Widget _todayPage([BuildContext? page]) {
    void after(VoidCallback then) {
      if (page != null) Navigator.of(page).pop();
      then();
    }

    return TodayScreen(
      repository: widget.repository,
      settings: widget.settings,
      userData: widget.userData,
      updates: widget.updates,
      pictureStore: widget.pictureStore,
      onGo: (passage) => after(() => _read(passage)),
      onResume: () => after(() => _show(_reader)),
      onHear: (passage) => _listen(passage, 0),
      onTogether: () => after(() => _show(_together)),
    );
  }

  Widget _roomHome(RoomLook look) => RoomHome(
    look: look,
    repository: widget.repository,
    settings: widget.settings,
    pages: _roomPages(),
    siege: siege,
    onListen: (passage) => _listen(passage, 0),
  );

  void _tabOf(int next) {
    _toTabs();
    _show(next);
  }

  /// Every page the doors and the screening room's posters open.
  RoomPages _roomPages() => RoomPages(
    repository: widget.repository,
    settings: widget.settings,
    userData: widget.userData,
    account: account,
    verse: () => reader.currentState!.focus,
    onGo: (passage) {
      _toTabs();
      _read(passage);
    },
    storyBook: _storyBook,
    onListen: _listenList,
    places: {
      'read': () => _tabOf(_reader),
      'explore': () => _tabOf(_explore),
      'search': _search,
      'mine': () => _tabOf(_mine),
      'together': () => _tabOf(_together),
      'live/sermon': () => openLive('live/sermon'),
      'live/voices': () => openLive('live/voices'),
      'messages': () => openMessages(null),
      'live': openLive,
      'siege': () => askSiege(context),
      'radio': radio == null || widget.repository.inUk ? null : _openRadio,
    },
    screens: {
      'today': (page) => GalleryScaffold(
        title: t('Today'),
        plain: true,
        body: ListenableBuilder(
          listenable: widget.settings,
          builder: (_, _) => _todayPage(page),
        ),
      ),
      'settings': (page) => _minePage().settingsPage(page),
      'app/downloads': _downloads,
      'app/widgets': switch (widget.homeWidgets) {
        final homeWidgets? => (_) => WidgetLooksScreen(
          settings: widget.settings,
          homeWidgets: homeWidgets,
        ),
        null => null,
      },
    },
  );

  @override
  Widget build(BuildContext context) {
    // Tabs other than the reader are only built while shown.
    Widget when(int index, Widget Function() screen) =>
        tab == index ? screen() : const SizedBox.shrink();
    final room = _resting ? null : roomOf(widget.settings);
    // The screening room's own pages reach up under the phone's bar.
    final bare = room != null && (tab == _today || tab == _explore);
    final scaffold = Scaffold(
      appBar: tab == _reader || bare
          ? null
          : PreferredSize(
              preferredSize: Size.fromHeight(
                56 + MediaQuery.paddingOf(context).top,
              ),
              child: _topBar(),
            ),
      body: AnimatedBuilder(
        animation: _enter,
        builder: (context, child) {
          final t = Curves.easeOutCubic.transform(_enter.value);
          final side = tab > _cameFromTab ? 1.0 : -1.0;
          // Only a move and a fade of a finished picture of the tab: a
          // growing scale would redraw every letter on every frame.
          return Opacity(
            opacity: (0.15 + 0.85 * t).clamp(0.0, 1.0),
            child: Transform.translate(
              offset: Offset(side * 40 * (1 - t), 0),
              child: child,
            ),
          );
        },
        child: RepaintBoundary(
          child: IndexedStack(
            index: tab,
            children: [
              when(
                _today,
                () => room != null
                    ? _roomHome(room)
                    : ListenableBuilder(
                        listenable: widget.settings,
                        builder: (context, _) => widget.settings.kidsMode
                            ? KidsHome(
                                repository: widget.repository,
                                onGo: _read,
                                onStory: (stories, index) =>
                                    _openStory(context, stories, index),
                                tape: lastTape(widget.settings.rooms),
                                onTapes: () => Navigator.of(context).push<void>(
                                  MaterialPageRoute(
                                    builder: (_) => RoomsPage(
                                      lastTape(widget.settings.rooms)?.$3 ??
                                          'tonight',
                                      repository: widget.repository,
                                      settings: widget.settings,
                                      kids: true,
                                    ),
                                  ),
                                ),
                                onBook: (stories, book) =>
                                    Navigator.of(context).push<void>(
                                      MaterialPageRoute(
                                        builder: (_) =>
                                            _storyBook(book, stories),
                                      ),
                                    ),
                                onAsk: siege.on
                                    ? (question) {
                                        siege.newConversation();
                                        unawaited(
                                          openSiege(
                                            context,
                                            siege: siege,
                                            repository: widget.repository,
                                            onGo: _read,
                                          ),
                                        );
                                        unawaited(siege.ask(question));
                                      }
                                    : null,
                                // Siege's voice speaks English for now.
                                onTalk: siege.on && Menus.code == 'en'
                                    ? () {
                                        siege.newConversation();
                                        unawaited(
                                          openSiege(
                                            context,
                                            siege: siege,
                                            repository: widget.repository,
                                            onGo: _read,
                                            talk: true,
                                          ),
                                        );
                                      }
                                    : null,
                              )
                            : _todayPage(),
                      ),
              ),
              // "No Bible for a week" lies over the page; what was open under it stays.
              ListenableBuilder(
                listenable: widget.settings,
                builder: (context, page) => Stack(
                  fit: StackFit.expand,
                  children: [
                    page!,
                    if (widget.settings.taken >
                        DateTime.now().millisecondsSinceEpoch)
                      TakenScreen(
                        settings: widget.settings,
                        onGroup: () => _openRoom('world/nobible'),
                      ),
                  ],
                ),
                child: ReaderScreen(
                key: reader,
                repository: widget.repository,
                settings: widget.settings,
                userData: widget.userData,
                player: player,
                onListen: _listen,
                onRadio: radio == null || widget.repository.inUk
                    ? null
                    : _openRadio,
                visible: tab == _reader,
              ),
              ),
              when(
                _explore,
                () => room != null
                    ? RoomFind(
                        look: room,
                        pages: _roomPages(),
                        siege: siege,
                        onSearch: _search,
                      )
                    : ExploreScreen(
                        settings: widget.settings,
                        onSearch: _search,
                      ),
              ),
              when(
                _together,
                () => TogetherHub(
                  unread: unread,
                  onMessages: () => openMessages(null),
                  onLive: openLive,
                  repository: widget.repository,
                  settings: widget.settings,
                  userData: widget.userData,
                  onGo: _read,
                  onFriend: () {
                    _show(_reader);
                    WidgetsBinding.instance.addPostFrameCallback(
                      (_) => reader.currentState?.openTogether(),
                    );
                  },
                ),
              ),
              when(_mine, _minePage),
            ],
          ),
        ),
      ),
      bottomNavigationBar: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          MiniPlayer(player: player, onOpen: () => _listen(null, null)),
          if (radio case final radio?)
            RadioBar(radio: radio, onOpen: _openRadio),
          KLoveBar(klove: klove),
          if (_resting)
            SafeArea(
              top: false,
              child: TextButton.icon(
                onPressed: () => _show(_today),
                icon: const Icon(Icons.bedtime_outlined),
                label: Text(t('It is quiet now')),
              ),
            )
          else if (room != null)
            RoomNav(
              look: room,
              // Together has a poster on Home.
              index: switch (tab) {
                _reader => 1,
                _explore => 2,
                _mine => 3,
                _ => 0,
              },
              counts: unread,
              onChanged: (next) {
                _cameFrom = null;
                _show(const [_today, _reader, _explore, _mine][next]);
              },
            )
          else
            GalleryNav(
              index: tab,
              counts: unread,
              onChanged: (next) {
                // Choosing a tab starts afresh from there.
                _cameFrom = null;
                _show(next);
              },
            ),
        ],
      ),
    );
    // The tabs have no bar at the head, so say how the phone's own should be
    // drawn over them.
    final dark = Theme.of(context).brightness == Brightness.dark;
    return PopScope(
      canPop: !klove.shown && !(_tour?.asking ?? false) && tab == _today,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _back();
      },
      child: Stack(
        fit: StackFit.expand,
        children: [
          AnnotatedRegion<SystemUiOverlayStyle>(
            value: dark
                ? SystemUiOverlayStyle.light
                : SystemUiOverlayStyle.dark,
            child: scaffold,
          ),
          // Sparks rise over the dark look, except while reading.
          if (dark && tab != _reader && room == null)
            Embers(colour: Theme.of(context).colorScheme.primary),
          // The Sabbath switch: only reading and prayer.
          if (_resting && tab != _reader)
            Material(
              child: RestScreen(
                repository: widget.repository,
                settings: widget.settings,
                onRead: () => _show(_reader),
              ),
            ),
          KLoveWindow(klove: klove),
        ],
      ),
    );
  }
}
