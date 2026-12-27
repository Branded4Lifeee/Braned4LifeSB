import 'dart:async';
import 'dart:convert';
import 'dart:math';

import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'data/bible_repository.dart';
import 'data/reading_plan.dart';
import 'home_widgets/widget_look.dart';
import 'page/look.dart';
import 'radio/station.dart';

/// [mine] is made from the reader's own picture; see [Settings.own].
enum Appearance { system, light, sepia, dark, woodsy, mine }

/// The typeface for the text of the Bible: the app's serif, or Atkinson
/// Hyperlegible, drawn so that letters are not mistaken for one another.
enum ReadingFont { classic, clear }

/// Reader preferences and last position, saved on the device.
class Settings extends ChangeNotifier {
  Settings(this._store);

  static const minTextSize = 14.0;
  static const maxTextSize = 40.0;

  final SharedPreferences _store;

  Appearance get appearance {
    final kept = Appearance.values.asNameMap()[_store.getString('appearance')];
    return kept == null || (kept == Appearance.mine && own == null)
        ? Appearance.dark
        : kept;
  }

  /// The look made from a picture, for [Appearance.mine].
  Recipe? get own => lookOf(_store.getString('ownLook') ?? '');

  /// Wears a look made from a picture.
  void wear(Recipe look) {
    _store.setString('appearance', Appearance.mine.name);
    // The screening room has themes of its own, which would hide it.
    _store.setString('room', '');
    _save(_store.setString('ownLook', lookCode(look)));
  }

  /// The screening room's theme (lib/room/looks.dart); empty for the classic
  /// look.
  String get room => _store.getString('room') ?? '';
  set room(String value) => _save(_store.setString('room', value));

  /// Whether the offer to try the screening room was answered.
  bool get roomAsked => _store.getBool('roomAsked') ?? false;
  set roomAsked(bool value) => _save(_store.setBool('roomAsked', value));

  // The guide (lib/guide): what brought the reader here, their shelf, the
  // rooms they do not need, and what the tour and the tips have shown.

  /// The key of a [TourPath], or empty.
  String get why => _store.getString('why') ?? '';
  set why(String value) => _save(_store.setString('why', value));

  /// The pages pinned to the shelf, and the last few that were opened.
  List<String> get pins => _store.getStringList('shelfPins') ?? const [];
  List<String> get lastPages => _store.getStringList('shelfLast') ?? const [];

  void pin(String view) => _save(
    _store.setStringList(
      'shelfPins',
      pins.contains(view) ? [...pins.where((v) => v != view)] : [view, ...pins],
    ),
  );

  void openedPage(String view) {
    if (lastPages.firstOrNull == view) return;
    _save(
      _store.setStringList(
        'shelfLast',
        [view, ...lastPages.where((v) => v != view)].take(6).toList(),
      ),
    );
  }

  /// Sections of Explore turned off, as "study.plans".
  List<String> get hiddenRooms => _store.getStringList('hideRooms') ?? const [];
  void hideRoom(String key, bool hide) => _save(
    _store.setStringList('hideRooms', [
      ...hiddenRooms.where((k) => k != key),
      if (hide) key,
    ]),
  );

  /// The doors whose first tips were shown.
  List<String> get tipsSeen => _store.getStringList('tipsSeen') ?? const [];
  void sawTips(String door) =>
      _save(_store.setStringList('tipsSeen', [...tipsSeen, door]));

  /// The last version whose news was read; null before the first look.
  String? get newsRead => _store.getString('newsRead');
  set newsRead(String? value) => _save(_store.setString('newsRead', value!));

  /// The first of the seven first days, in days since 1970; 0 for someone who
  /// was here before. Null until Today has decided.
  int? get firstDay => _store.getInt('firstDay');
  set firstDay(int? value) => _save(_store.setInt('firstDay', value!));
  List<String> get weekDone => _store.getStringList('weekDone') ?? const [];
  void didDay(int day) =>
      _save(_store.setStringList('weekDone', [...weekDone, '$day']));

  /// Nothing large comes until it is asked for.
  bool get lowData => _store.getBool('lowData') ?? false;
  set lowData(bool value) => _save(_store.setBool('lowData', value));

  /// Below 20 percent nothing moves and dark looks turn black.
  bool get saver => _store.getBool('saver') ?? true;
  set saver(bool value) => _save(_store.setBool('saver', value));

  // What was deleted waits for 30 days (notes/CARE.md).

  static const _binDays = 30 * 86400000;

  /// Newest first: {id, what, text, at, data}.
  List<Map<String, Object?>> get bin {
    final all = _maps(_store.getString('bin') ?? '');
    final since = DateTime.now().millisecondsSinceEpoch - _binDays;
    return [
      for (final each in all)
        if (each['at'] case final int at when at > since) each,
    ];
  }

  void _keepBin(List<Map<String, Object?>> all) =>
      unawaited(_store.setString('bin', jsonEncode(all.take(200).toList())));

  /// Puts something in the bin.
  void binned(String what, String text, Map<String, Object?> data) {
    if (text.trim().isEmpty) return;
    final at = DateTime.now().millisecondsSinceEpoch;
    _keepBin([
      {
        'id': '${at.toRadixString(36)}-${data.hashCode.toRadixString(36)}',
        'what': what,
        'text': text.trim(),
        'at': at,
        'data': data,
      },
      ...bin,
    ]);
  }

  static List<Map<String, Object?>> _maps(String json) {
    if (json.isEmpty) return const [];
    try {
      return (jsonDecode(json) as List)
          .whereType<Map<String, Object?>>()
          .toList();
    } on Object {
      return const [];
    }
  }

  void _binMissing(String what, String before, String after) {
    if (before.isEmpty) return;
    final left = {for (final each in _maps(after)) each['id']};
    for (final each in _maps(before)) {
      if (each['id'] == null || left.contains(each['id'])) continue;
      final title = '${each['title'] ?? ''}'.trim();
      binned(what, title.isEmpty ? '${each['text'] ?? ''}' : title, each);
    }
  }

  void emptyBin() => _keepBin(const []);

  /// Takes one thing out of the bin and, but for a note, puts it back where it
  /// was. Gives what it was; null when it is no longer there.
  Map<String, Object?>? unbin(String id) {
    final one = bin.where((each) => each['id'] == id).firstOrNull;
    if (one == null) return null;
    final data = one['data']! as Map<String, Object?>;
    String back(String now) => jsonEncode([data, ..._maps(now)]);
    switch (one['what']) {
      case 'prayer':
        prayers = back(prayers);
      case 'sermon':
        sermons = back(sermons);
      case 'study':
        studies = back(studies);
    }
    _keepBin([...bin.where((each) => each['id'] != id)]);
    return one;
  }

  // The smarter page (lib/page).

  /// Each voice in its own colour.
  bool get voices => _store.getBool('voices') ?? false;
  set voices(bool value) => _save(_store.setBool('voices', value));

  /// Promises, commands, questions and warnings tinted.
  bool get kinds => _store.getBool('kinds') ?? false;
  set kinds(bool value) => _save(_store.setBool('kinds', value));

  /// Tap "he" to see who.
  bool get who => _store.getBool('who') ?? false;
  set who(bool value) => _save(_store.setBool('who', value));

  /// The weather of the chapter behind the page.
  bool get sky => _store.getBool('sky') ?? false;
  set sky(bool value) => _save(_store.setBool('sky', value));

  /// The heartbeat along the top of the chapter.
  bool get heart => _store.getBool('heart') ?? false;
  set heart(bool value) => _save(_store.setBool('heart', value));

  /// Small lights where people often have a question.
  bool get lights => _store.getBool('lights') ?? false;
  set lights(bool value) => _save(_store.setBool('lights', value));

  /// Puns, echoes, Josephus and old notes beside the verses.
  bool get margins => _store.getBool('margins') ?? true;
  set margins(bool value) => _save(_store.setBool('margins', value));

  /// The letter of the [Canon] that orders "Every book", or null for all.
  String? get canon => _store.getString('canon');
  set canon(String? letter) => _save(
    letter == null ? _store.remove('canon') : _store.setString('canon', letter),
  );

  double get textSize =>
      (_store.getDouble('textSize') ?? 19).clamp(minTextSize, maxTextSize);

  bool get showOriginal => _store.getBool('showOriginal') ?? true;

  /// The older translation shown under each verse, or null.
  Translation? get beside =>
      Translation.values.asNameMap()[_store.getString('beside')];

  set beside(Translation? value) => _save(
    value == null
        ? _store.remove('beside')
        : _store.setString('beside', value.name),
  );

  /// Whether the map of the chapter's places is docked above the text.
  bool get showMap => _store.getBool('showMap') ?? false;

  /// Whether the reader shows only the words: no original-language line, no
  /// other translation, no engravings, no footnote marks and no map.
  bool get focusReading => _store.getBool('focusReading') ?? false;

  /// How many letters of the Hebrew or Greek course have been met. With
  /// [value], sets it.
  int lettersMet(bool hebrew, [int? value]) {
    final key = hebrew ? 'lettersHebrew' : 'lettersGreek';
    if (value != null) _store.setInt(key, value);
    return value ?? _store.getInt(key) ?? 0;
  }

  /// How far the reader has followed a topic through the Bible.
  int themeStep(int topic) => _store.getInt('themeStep.$topic') ?? 0;

  void setThemeStep(int topic, int step) =>
      _store.setInt('themeStep.$topic', step);

  /// Notes, prayers and sermon notes ask for the phone's lock first.
  bool get lockNotes => _store.getBool('lockNotes') ?? false;

  set lockNotes(bool value) => _save(_store.setBool('lockNotes', value));

  /// More room between letters and words, for easier reading.
  bool get widerLetters => _store.getBool('widerLetters') ?? false;

  set widerLetters(bool value) => _save(_store.setBool('widerLetters', value));

  /// A band across the line being read, dimming the lines around it.
  bool get readingRuler => _store.getBool('readingRuler') ?? false;

  set readingRuler(bool value) => _save(_store.setBool('readingRuler', value));

  set focusReading(bool value) => _save(_store.setBool('focusReading', value));

  /// Whether engravings stand beside the scripture they picture.
  bool get showArt => _store.getBool('showArt') ?? true;

  set showArt(bool value) => _save(_store.setBool('showArt', value));

  /// Whether small marks in the text open the translators' footnotes.
  bool get showNotes => _store.getBool('showNotes') ?? true;

  set showNotes(bool value) => _save(_store.setBool('showNotes', value));

  set showMap(bool value) => _save(_store.setBool('showMap', value));

  /// Whether the prayer book is read in the older language of Rite One ("thee")
  /// rather than the modern language of Rite Two.
  bool get prayerTraditional => _store.getBool('prayerTraditional') ?? false;

  set prayerTraditional(bool value) =>
      _save(_store.setBool('prayerTraditional', value));

  /// Whether the Library shows its books on shelves, as books, rather than as
  /// a list of names.
  bool get shelfLook => _store.getBool('shelfLook') ?? false;

  set shelfLook(bool value) => _save(_store.setBool('shelfLook', value));

  /// Gravel was offered for what the phone's voice would say.
  bool get voiceOffered => _store.getBool('voiceOffered') ?? false;
  set voiceOffered(bool value) => _store.setBool('voiceOffered', value);

  /// Who reads aloud: a Voice's id.
  String get voice => _store.getString('voice') ?? 'hays';

  set voice(String id) => _save(_store.setString('voice', id));

  /// Whether a voice has been picked, so the choice is offered once.
  bool get voiceChosen => _store.containsKey('voice');

  /// Which of the phone's voices reads, as "name|locale"; null for its usual.
  String? get phoneVoice => _store.getString('phoneVoice');

  set phoneVoice(String? value) => _save(
    value == null
        ? _store.remove('phoneVoice')
        : _store.setString('phoneVoice', value),
  );

  static const speeds = [0.75, 1.0, 1.25, 1.5, 1.75, 2.0];

  double get voiceSpeed =>
      (_store.getDouble('voiceSpeed') ?? 1).clamp(speeds.first, speeds.last);

  set voiceSpeed(double value) => _save(_store.setDouble('voiceSpeed', value));

  /// Cinema audio, the sounds of the place under the reading: "subtle" or
  /// "dramatic", or "off".
  String get cinema => _store.getString('cinema') ?? 'off';

  set cinema(String value) => _save(_store.setString('cinema', value));

  /// Whether listening reads the Hebrew, Aramaic and Greek rather than English.
  bool get listenOriginal => _store.getBool('listenOriginal') ?? false;

  set listenOriginal(bool value) =>
      _save(_store.setBool('listenOriginal', value));

  /// How well each Hebrew and Greek word is known, as written by
  /// [Flashcards.save].
  String get vocabCards => _store.getString('vocabCards') ?? '';

  set vocabCards(String value) => _save(_store.setString('vocabCards', value));

  /// Sermon and teaching notes, as written by saveSermons
  /// (lib/study/sermons_screen.dart).
  String get sermons => _store.getString('sermons') ?? '';

  set sermons(String value) {
    _binMissing('sermon', sermons, value);
    _save(_store.setString('sermons', value));
  }

  /// Siege's conversations on this phone, as written by Siege.save
  /// (lib/siege/siege_service.dart), and its settings.
  String get siegeConversations =>
      _store.getString('siege.conversations') ?? '';
  set siegeConversations(String value) =>
      _store.setString('siege.conversations', value);

  /// The courses Siege planned (lib/siege/siege_courses.dart).
  String get siegeCourses => _store.getString('siege.courses') ?? '';
  set siegeCourses(String value) => _store.setString('siege.courses', value);

  String get siegeSettings => _store.getString('siege.settings') ?? '';
  set siegeSettings(String value) => _store.setString('siege.settings', value);

  /// How often Siege has used each path of its brain on this phone.
  String get siegePaths => _store.getString('siege.paths') ?? '';
  set siegePaths(String value) => _store.setString('siege.paths', value);

  /// The edit key of a share link this phone made (lib/share/share_links.dart).
  String? shareKey(String id) => _store.getString('shareKey.$id');

  void setShareKey(String id, String? key) => _save(
    key == null
        ? _store.remove('shareKey.$id')
        : _store.setString('shareKey.$id', key),
  );

  /// Whether this phone listed a study's share link in the public gallery.
  bool publicListed(String id) => _store.getBool('publicListed.$id') ?? false;

  void setPublicListed(String id, bool on) => _save(
    on
        ? _store.setBool('publicListed.$id', true)
        : _store.remove('publicListed.$id'),
  );

  /// Accessibility: the clear typeface everywhere, with roomier lines.
  bool get easyReading => _store.getBool('easyReading') ?? false;
  set easyReading(bool value) => _save(_store.setBool('easyReading', value));

  /// Accessibility: hold the drifting, sliding and counting motion still.
  bool get calmMotion => _store.getBool('calmMotion') ?? false;
  set calmMotion(bool value) => _save(_store.setBool('calmMotion', value));

  /// Accessibility: text a third larger, on top of the phone's own size.
  bool get biggerText => _store.getBool('biggerText') ?? false;
  set biggerText(bool value) => _save(_store.setBool('biggerText', value));

  /// Accessibility: brighter faint text and firmer lines.
  bool get strongContrast => _store.getBool('strongContrast') ?? false;
  set strongContrast(bool value) =>
      _save(_store.setBool('strongContrast', value));

  /// Kids mode: Today becomes a bright home of picture stories, and Siege
  /// answers for children.
  bool get kidsMode => _store.getBool('kidsMode') ?? false;
  set kidsMode(bool value) => _save(_store.setBool('kidsMode', value));

  /// Whether every accessibility help is on.
  bool get allAccess =>
      easyReading && calmMotion && biggerText && strongContrast;
  set allAccess(bool value) {
    _store.setBool('easyReading', value);
    _store.setBool('calmMotion', value);
    _store.setBool('biggerText', value);
    _save(_store.setBool('strongContrast', value));
  }

  /// The room the app opens in, 'onebutton' or 'pictures' (notes/EASY.md);
  /// empty for Today.
  String get startRoom => _store.getString('startRoom') ?? '';
  set startRoom(String value) => _save(_store.setString('startRoom', value));

  /// The reading goes on by itself when the app is opened.
  bool get goOn => _store.getBool('goOn') ?? false;
  set goOn(bool value) => _save(_store.setBool('goOn', value));

  /// Words a minute for the pace reader.
  int get pace => (_store.getInt('pace') ?? 180).clamp(60, 420);
  set pace(int value) => _save(_store.setInt('pace', value));

  /// The city the Bible's walks start from.
  String get city => _store.getString('city') ?? 'New York';
  set city(String value) => _save(_store.setString('city', value));

  /// What the reader earns in a day, for the old prices; never leaves the
  /// phone.
  double? get dayPay => _store.getDouble('dayPay');
  set dayPay(double? value) => _save(
    value == null ? _store.remove('dayPay') : _store.setDouble('dayPay', value),
  );

  /// The thank you jar, as written by writeThanks (lib/moments/moments.dart).
  String get thanks => _store.getString('thanks') ?? '';
  set thanks(String value) => _save(_store.setString('thanks', value));

  /// How far the reader has come in the games, as the games wrote it.
  String get games => _store.getString('games') ?? '';
  set games(String value) => unawaited(_store.setString('games', value));

  /// What the rooms of phases 7 and 8 keep (web/src/rooms), as they wrote it.
  String get rooms => _store.getString('rooms') ?? '';
  set rooms(String value) => unawaited(_store.setString('rooms', value));

  /// The same, changed outside a room, so that what shows it is drawn again.
  void changeRooms(String value) => _save(_store.setString('rooms', value));

  /// Until when the app rests (the Sabbath switch), in milliseconds since
  /// 1970; 0 when it does not.
  int get sabbath => _store.getInt('sabbath') ?? 0;
  set sabbath(int value) => _save(_store.setInt('sabbath', value));

  /// Until when the Bible page is "taken away" (web/src/rooms/pages/Nobible.svelte).
  int get taken => _store.getInt('taken') ?? 0;
  set taken(int value) => _save(_store.setInt('taken', value));

  /// The owner's Ko-fi page, as the server last gave it; empty until set.
  String get supportPage => _store.getString('supportPage') ?? '';
  set supportPage(String value) =>
      _save(_store.setString('supportPage', value));

  /// Church mode's orders of service, as JSON (lib/church/service.dart).
  String get services => _store.getString('services') ?? '[]';
  set services(String value) => _save(_store.setString('services', value));

  /// The study walls (web/src/rooms/wall.ts), as JSON; they follow the
  /// account.
  String get walls => _store.getString('walls') ?? '[]';
  set walls(String value) => _save(_store.setString('walls', value));

  /// Whether the server had Siege on when last asked.
  bool get siegeOn => _store.getBool('siegeOn') ?? false;
  set siegeOn(bool value) => _save(_store.setBool('siegeOn', value));

  /// The last few daily devotionals read here, as JSON, so one opened once
  /// can be read again without a connection.
  String? get devotionals => _store.getString('devotionals');
  set devotionals(String? value) => _save(
    value == null
        ? _store.remove('devotionals')
        : _store.setString('devotionals', value),
  );

  /// The /s/ link a set of sermon notes was shared under, so sharing again
  /// updates it.
  String? sermonShare(String id) => _store.getString('sermonShare.$id');
  void setSermonShare(String id, String share) =>
      _save(_store.setString('sermonShare.$id', share));

  /// Studies made here or followed from a share link, as JSON in the website's
  /// shape (lib/study/my_studies.dart).
  String get studies => _store.getString('studies') ?? '';

  set studies(String value) {
    _binMissing('study', studies, value);
    _save(_store.setString('studies', value));
  }

  ReadingFont get readingFont =>
      ReadingFont.values.asNameMap()[_store.getString('readingFont')] ??
      ReadingFont.classic;

  set readingFont(ReadingFont value) =>
      _save(_store.setString('readingFont', value.name));

  /// How much farther apart than designed the lines of the Bible are set.
  static const lineSpacings = [1.0, 1.15, 1.3];

  double get lineSpacing =>
      (_store.getDouble('lineSpacing') ?? 1).clamp(1, 1.3);

  set lineSpacing(double value) =>
      _save(_store.setDouble('lineSpacing', value));

  bool get keepReading => _store.getBool('keepReading') ?? true;

  set keepReading(bool value) => _save(_store.setBool('keepReading', value));

  /// Finished days of a reading plan, counting from zero.
  Set<int> daysRead(String plan) => {
    for (final day in _store.getStringList('plan.$plan') ?? const <String>[])
      int.parse(day),
  };

  /// Told when a day of a plan is ticked or unticked, so that a plan shared
  /// with a group can count it (lib/plans/group_plans.dart).
  void Function(String plan, int day, bool read)? onDayRead;

  void setDayRead(String plan, int day, bool read) {
    final days = daysRead(plan);
    read ? days.add(day) : days.remove(day);
    _save(_store.setStringList('plan.$plan', [for (final day in days) '$day']));
    onDayRead?.call(plan, day, read);
  }

  /// The address of the group a plan is shared with, or null.
  String? groupOf(String plan) => _store.getString('groupOf.$plan');

  void setGroupOf(String plan, String id) =>
      _save(_store.setString('groupOf.$plan', id));

  void forgetGroupOf(String plan) => _save(_store.remove('groupOf.$plan'));

  /// What follows after a dot in the keys that start with [prefix].
  List<String> _after(String prefix) => [
    for (final k in _store.getKeys())
      if (k.startsWith(prefix)) k.substring(prefix.length),
  ];

  /// The plans shared with a group, by key.
  List<String> groupPlanKeys() => _after('groupOf.');

  /// The groups this phone gave a first name.
  List<String> groupNameIds() => _after('groupName.');

  /// The share links this phone can change.
  List<String> shareKeyIds() => _after('shareKey.');

  /// The share links this phone listed in the public gallery.
  List<String> listedIds() => _after('publicListed.');

  /// The first name this phone shows a group beside finished days, or ''.
  /// The name shown to friends when reading together.
  String get togetherName => _store.getString('togetherName') ?? '';

  set togetherName(String value) =>
      _save(_store.setString('togetherName', value));

  String groupName(String id) => _store.getString('groupName.$id') ?? '';

  void setGroupName(String id, String name) => _save(
    name.isEmpty
        ? _store.remove('groupName.$id')
        : _store.setString('groupName.$id', name),
  );

  /// The newest message this phone has seen in a group's chat.
  int chatSeen(String id) => _store.getInt('chatSeen.$id') ?? 0;

  void setChatSeen(String id, int n) => _save(_store.setInt('chatSeen.$id', n));

  /// A random code for this device, sent with a day ticked in a group plan. It
  /// names no one: it only stops one person being counted twice.
  String get groupToken {
    final saved = _store.getString('groupWho');
    if (saved != null) return saved;
    final random = Random.secure();
    final made = List.generate(
      16,
      (_) => random.nextInt(36).toRadixString(36),
    ).join();
    _store.setString('groupWho', made);
    return made;
  }

  void addDaysRead(String plan, Iterable<int> days) {
    final all = daysRead(plan)..addAll(days);
    _save(_store.setStringList('plan.$plan', [for (final day in all) '$day']));
  }

  /// The language of the menus; empty to follow the phone.
  String get language => _store.getString('language') ?? '';
  set language(String value) => _save(_store.setString('language', value));

  // Sync between devices (lib/sync). These are written without telling
  // listeners, so that keeping track of a sync does not start another.

  /// Siege answers sent to people and their replies (lib/siege/person.dart).
  String get siegeAsks => _store.getString('siege.asks') ?? '[]';
  set siegeAsks(String value) => _store.setString('siege.asks', value);

  /// The optional account's session (lib/account/). Kept only on this phone.
  String get accountToken => _store.getString('account.token') ?? '';
  set accountToken(String value) => value.isEmpty
      ? _store.remove('account.token')
      : _store.setString('account.token', value);

  /// The signed-in account's name, offered for group plans and reading with
  /// a friend; empty when signed out.
  String get accountName => _store.getString('account.name') ?? '';
  set accountName(String value) => value.isEmpty
      ? _store.remove('account.name')
      : _store.setString('account.name', value);

  /// The sync code, or empty when sync is off.
  String get syncCode => _store.getString('sync.code') ?? '';
  set syncCode(String value) => _store.setString('sync.code', value);

  /// The copy both sides last agreed on, as backup text; empty for none.
  /// The account whose notes this phone keeps (empty when it keeps none).
  String get syncAccount => _store.getString('sync.account') ?? '';
  set syncAccount(String value) => _store.setString('sync.account', value);

  /// The secret for a sign-in with another site that has not come back yet.
  String get oauthVerifier => _store.getString('account.oauth') ?? '';
  set oauthVerifier(String value) => _store.setString('account.oauth', value);

  /// Whether this phone is told about messages and groups, and whether it was
  /// offered (lib/live/push.dart).
  bool get pushOn => _store.getBool('push.on') ?? false;
  set pushOn(bool value) => _store.setBool('push.on', value);
  bool get pushOffered => _store.getBool('push.offered') ?? false;
  set pushOffered(bool value) => _store.setBool('push.offered', value);

  /// Whether calls on the lock screen were offered (Android 14 asks once).
  bool get lockCallsOffered => _store.getBool('push.lockCallsOffered') ?? false;
  set lockCallsOffered(bool value) =>
      _store.setBool('push.lockCallsOffered', value);

  /// Whether keeping notes in the account was turned off on this phone.
  bool get accountNotesOff => _store.getBool('account.notesOff') ?? false;
  set accountNotesOff(bool value) => _store.setBool('account.notesOff', value);

  String get syncBase => _store.getString('sync.base') ?? '';
  set syncBase(String value) => _store.setString('sync.base', value);

  /// What the synced copy holds that this version cannot keep elsewhere, such
  /// as days of a plan it does not have, so that it is not lost.
  String get syncExtra => _store.getString('sync.extra') ?? '';
  set syncExtra(String value) => _store.setString('sync.extra', value);

  /// When the last sync finished, in milliseconds; 0 for never.
  int get syncLast => _store.getInt('sync.last') ?? 0;
  set syncLast(int value) => _store.setInt('sync.last', value);

  /// Days with reading, as YYYY-MM-DD, oldest first (lib/data/streak.dart).
  List<String> get readingDays =>
      _store.getStringList('readingDays') ?? const [];
  set readingDays(List<String> value) =>
      _save(_store.setStringList('readingDays', value));

  /// The prayer journal, as JSON: a list of {id, text, date, answered, note,
  /// at}, the shape the website keeps.
  String get prayers => _store.getString('prayers') ?? '';
  set prayers(String value) {
    _binMissing('prayer', prayers, value);
    _save(_store.setString('prayers', value));
  }

  /// Makes the plans exactly what a sync joined: the days read of each plan,
  /// the reader's own plans, those followed and the one last worked on, the
  /// learning cards, the sermon notes and the prayers. Listeners hear once.
  void replaceSynced({
    required Map<String, List<int>> days,
    required List<ReadingPlan> own,
    required List<String> following,
    required String? active,
    required String vocab,
    required String sermons,
    required String prayers,
  }) {
    final keep = {for (final plan in own) plan.key};
    for (final plan in ownPlans) {
      if (!keep.contains(plan.key)) {
        _store.remove('plan.${plan.key}');
        _store.remove('planStart.${plan.key}');
      }
    }
    _store.setStringList('ownPlans', [
      for (final plan in own) jsonEncode(planData(plan)),
    ]);
    for (final plan in plans) {
      final read = days[plan.key] ?? const <int>[];
      if (read.isEmpty) {
        _store.remove('plan.${plan.key}');
      } else {
        _store.setStringList('plan.${plan.key}', [for (final d in read) '$d']);
      }
    }
    final known = {for (final plan in plans) plan.key};
    final keys = [
      for (final key in following)
        if (known.contains(key)) key,
    ];
    for (final key in keys) {
      if (!_store.containsKey('planStart.$key') && daysRead(key).isEmpty) {
        _store.setInt('planStart.$key', DateTime.now().millisecondsSinceEpoch);
      }
    }
    _store.setStringList('following', keys);
    if (active != null && known.contains(active)) {
      _store.setString('activePlan', active);
    } else {
      _store.remove('activePlan');
    }
    _store.setString('vocabCards', vocab);
    _store.setString('sermons', sermons);
    _store.setString('prayers', prayers);
    notifyListeners();
  }

  WidgetLook widgetLook(WidgetKind kind) =>
      WidgetLook.values.asNameMap()[_store.getString('look.${kind.id}')] ??
      WidgetLook.art;

  void setWidgetLook(WidgetKind kind, WidgetLook look) =>
      _save(_store.setString('look.${kind.id}', look.name));

  /// Whether the tour of the app has been seen or skipped.
  bool get tourSeen => _store.getBool('tourSeen') ?? false;

  set tourSeen(bool value) => _save(_store.setBool('tourSeen', value));

  /// The verse alarm: minutes after midnight, and the days from 1, Monday;
  /// null when off.
  ({int minutes, Set<int> days})? get verseAlarm {
    final parts = _store.getString('verseAlarm')?.split('|');
    final minutes = int.tryParse(parts?.first ?? '');
    if (parts?.length != 2 || minutes == null) return null;
    final days = parts!.last.split(',').map(int.tryParse).whereType<int>();
    return (minutes: minutes, days: days.toSet());
  }

  set verseAlarm(({int minutes, Set<int> days})? alarm) => _save(
    alarm == null
        ? _store.remove('verseAlarm')
        : _store.setString(
            'verseAlarm',
            '${alarm.minutes}|${(alarm.days.toList()..sort()).join(',')}',
          ),
  );

  /// When the daily reminder comes, in minutes after midnight; null when off.
  int? get reminderMinutes {
    final minutes = _store.getInt('reminder');
    return minutes != null && minutes >= 0 && minutes < 24 * 60
        ? minutes
        : null;
  }

  set reminderMinutes(int? minutes) => _save(
    minutes == null
        ? _store.remove('reminder')
        : _store.setInt('reminder', minutes),
  );

  /// The reading plan last worked on, or null.
  String? get activePlan => _store.getString('activePlan');

  /// Choosing a plan also follows it.
  set activePlan(String? key) {
    if (key == null) return;
    follow(key);
    if (key == activePlan) return;
    _save(_store.setString('activePlan', key));
  }

  /// The plan last worked on, or else any being followed.
  ReadingPlan? get currentPlan => plan(activePlan) ?? followed.firstOrNull;

  /// The ready-made plans and the reader's own.
  List<ReadingPlan> get plans => [...ReadingPlan.all, ...ownPlans];

  ReadingPlan? plan(String? key) =>
      plans.where((plan) => plan.key == key).firstOrNull;

  List<ReadingPlan> get ownPlans => [
    for (final text in _store.getStringList('ownPlans') ?? const <String>[])
      ?_ownPlan(text),
  ];

  static ReadingPlan? _ownPlan(String text) {
    try {
      if (jsonDecode(text) case {
        'key': String key,
        'title': String title,
        'days': int days,
        'chapters': List<Object?> chapters,
      } when key.startsWith('own.') && days > 0) {
        return ReadingPlan.own(key, title, [
          for (final each in chapters)
            if (each case [int book, int chapter]) Passage(book, chapter),
        ], days);
      }
    } on FormatException {
      // A damaged plan is left out.
    }
    return null;
  }

  /// A plan as it is stored and backed up.
  static Map<String, Object> planData(ReadingPlan plan) => {
    'key': plan.key,
    'title': plan.title,
    'days': plan.days,
    'chapters': [
      for (final each in plan.chapters!) [each.book, each.chapter],
    ],
  };

  /// Keeps a plan the reader made, replacing any with the same key.
  void saveOwnPlan(ReadingPlan plan) => _save(
    _store.setStringList('ownPlans', [
      for (final each in ownPlans)
        if (each.key != plan.key) jsonEncode(planData(each)),
      jsonEncode(planData(plan)),
    ]),
  );

  void deleteOwnPlan(String key) {
    unfollow(key);
    _store.remove('plan.$key');
    _store.remove('planStart.$key');
    _save(
      _store.setStringList('ownPlans', [
        for (final each in ownPlans)
          if (each.key != key) jsonEncode(planData(each)),
      ]),
    );
  }

  /// The plans shown on Today, in the order they were taken up.
  List<ReadingPlan> get followed {
    // Before there was a choice, a plan was followed by working on it.
    final keys =
        _store.getStringList('following') ??
        {
          ?activePlan,
          for (final plan in plans)
            if (daysRead(plan.key).isNotEmpty) plan.key,
        }.toList();
    return [for (final key in keys) ?plan(key)];
  }

  bool follows(String key) => followed.any((plan) => plan.key == key);

  void follow(String key, {DateTime? now}) {
    if (follows(key)) return;
    final keys = [for (final plan in followed) plan.key, key];
    // Chapters read before this day do not count towards a new plan.
    if (daysRead(key).isEmpty) {
      _store.setInt(
        'planStart.$key',
        (now ?? DateTime.now()).millisecondsSinceEpoch,
      );
    }
    _save(_store.setStringList('following', keys));
  }

  void unfollow(String key) {
    final keys = [
      for (final plan in followed)
        if (plan.key != key) plan.key,
    ];
    if (activePlan == key) {
      keys.isEmpty
          ? _store.remove('activePlan')
          : _store.setString('activePlan', keys.first);
    }
    _save(_store.setStringList('following', keys));
  }

  /// When a plan was taken up, in milliseconds.
  int planStart(String key) => _store.getInt('planStart.$key') ?? 0;

  /// Whether reading a chapter ticks it off.
  bool get autoRead => _store.getBool('autoRead') ?? true;

  set autoRead(bool value) => _save(_store.setBool('autoRead', value));

  static const _places = 8;

  /// Chapters read lately, newest first, one for each book.
  List<Passage> get recentPlaces => [
    for (final each in _store.getStringList('recent') ?? const <String>[])
      if (each.split('.').map(int.tryParse).toList() case [
        final book?,
        final chapter?,
      ])
        Passage(book, chapter),
  ];

  void addRecent(Passage passage) {
    final places = [
      passage,
      for (final each in recentPlaces)
        if (each.book != passage.book) each,
    ];
    _save(
      _store.setStringList('recent', [
        for (final each in places.take(_places)) '${each.book}.${each.chapter}',
      ]),
    );
  }

  /// The day, as a day number, of the last backup; null if never.
  int? get backedUp => _store.getInt('backedUp');

  set backedUp(int? day) => _save(
    day == null ? _store.remove('backedUp') : _store.setInt('backedUp', day),
  );

  /// The day until which the reminder to back up stays quiet.
  int get backupQuiet => _store.getInt('backupQuiet') ?? 0;

  set backupQuiet(int day) => _save(_store.setInt('backupQuiet', day));

  /// The study path last opened, or null.
  String? get activePath => _store.getString('activePath');

  set activePath(String? key) => _save(
    key == null
        ? _store.remove('activePath')
        : _store.setString('activePath', key),
  );

  /// The first day not yet ticked; equal to [ReadingPlan.days] when finished.
  int nextDay(ReadingPlan plan) {
    final read = daysRead(plan.key);
    var next = 0;
    while (next < plan.days && read.contains(next)) {
      next++;
    }
    return next;
  }

  Passage get lastPassage =>
      Passage(_store.getInt('book') ?? 1, _store.getInt('chapter') ?? 1);

  set appearance(Appearance value) =>
      _save(_store.setString('appearance', value.name));

  set textSize(double value) => _save(_store.setDouble('textSize', value));

  set showOriginal(bool value) => _save(_store.setBool('showOriginal', value));

  /// Remembers the position without rebuilding listeners.
  void rememberPassage(Passage passage) {
    _store.setInt('book', passage.book);
    _store.setInt('chapter', passage.chapter);
  }

  // The new value is readable immediately; the write finishes on its own.
  void _save(Future<bool> write) => notifyListeners();

  /// Radio stations marked to be found again.
  List<Station> get radioFavorites => [
    for (final each
        in _store.getStringList('radioFavorites') ?? const <String>[])
      ?Station.fromJson(jsonDecode(each)),
  ];

  bool isFavorite(Station station) =>
      radioFavorites.any((each) => each.id == station.id);

  void toggleFavorite(Station station) {
    final kept = radioFavorites;
    final next = [
      for (final each in kept)
        if (each.id != station.id) each,
    ];
    if (next.length == kept.length) next.add(station);
    _store.setStringList('radioFavorites', [
      for (final each in next) jsonEncode(each.toJson()),
    ]);
    notifyListeners();
  }

  /// Stations not to be listed again.
  Set<String> get radioHidden => {...?_store.getStringList('radioHidden')};

  set radioHidden(Set<String> ids) {
    _store.setStringList('radioHidden', ids.toList());
    notifyListeners();
  }

  /// Whether only stations in English are listed.
  bool get radioEnglish => _store.getBool('radioEnglish') ?? true;
  set radioEnglish(bool value) {
    _store.setBool('radioEnglish', value);
    notifyListeners();
  }

  Station? get radioLast => switch (_store.getString('radioLast')) {
    final kept? => Station.fromJson(jsonDecode(kept)),
    null => null,
  };

  set radioLast(Station? station) {
    if (station == null) return;
    _store.setString('radioLast', jsonEncode(station.toJson()));
    notifyListeners();
  }
}
