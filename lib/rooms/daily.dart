/// What the Every day rooms (web/src/rooms, notes/DAILY.md) ask of the app:
/// the reader's plan, verses, prayers and streak, and the one thing to do.
library;

import 'dart:convert';
import 'dart:typed_data';

import 'package:image_picker/image_picker.dart';

import '../data/bible_repository.dart';
import '../data/progress.dart';
import '../data/streak.dart';
import '../data/user_data.dart';
import '../i18n/i18n.dart';
import '../device/device.dart';
import '../home_widgets/home_widgets.dart';
import '../prayer/prayer_journal_screen.dart' show prayersIn;
import '../settings.dart';
import '../siege/siege_engine.dart';
import '../siege/siege_service.dart';
import '../siege/voice/spoken.dart';
import '../study/sermons_screen.dart' show sermonsOf;
import 'rooms_store.dart';

/// What a room is opened with.
class RoomGiven {
  const RoomGiven({
    this.text,
    this.picture,
    this.place,
    this.minutes,
    this.claims,
    this.pin,
    this.wall,
    this.prayer,
  });

  /// Words or a picture another app shared.
  final String? text;
  final Uint8List? picture;
  final Passage? place;

  /// How long Start my day has.
  final int? minutes;

  /// A teaching someone else had checked, from a shared link.
  final Object? claims;

  /// Something to pin on the study wall: {k, t, s, ref}.
  final Map<String, Object?>? pin;

  /// A study wall and a prayer from a shared link: {title, wall} and
  /// {title, text}.
  final Map<String, Object?>? wall;
  final Map<String, Object?>? prayer;

  Map<String, Object?> toJson() => {
    'text': ?text,
    'picture': ?writeRoomFile(
      picture == null ? null : (type: 'image/jpeg', bytes: picture!),
    ),
    if (place case final at?)
      'place': {'book': at.book, 'chapter': at.chapter, 'verse': ?at.verse},
    'minutes': ?minutes,
    'claims': ?claims,
    'pin': ?pin,
    'wall': ?wall,
    'prayer': ?prayer,
  };
}

Passage? _place(Object? from) => switch (from) {
  {'book': final int book, 'chapter': final int chapter} => Passage(
    book,
    chapter,
    from['verse'] is int ? from['verse'] as int : null,
  ),
  _ => null,
};
Map<String, Object?> _json(Passage at) => {
  'book': at.book,
  'chapter': at.chapter,
  'verse': ?at.verse,
};

/// The room's question [what], answered; null when it is not one of these.
Future<Object?> dailyFound(
  String what,
  Object? value, {
  required BibleRepository repository,
  required Settings settings,
  required UserData userData,
  DateTime? now,
}) async {
  final time = now ?? DateTime.now();
  switch (what) {
    case 'verse':
      final cards = verseCards(repository);
      if (cards.isEmpty) return null;
      final verse = cards[dayNumber(time) % cards.length];
      final book = repository.book(verse['book'] as int);
      return '${book.code} ${verse['chapter']}:${verse['verse']}';
    case 'reading':
      final read = userData.chaptersRead();
      for (final plan in {?settings.currentPlan, ...settings.followed}) {
        if (!settings.follows(plan.key)) continue;
        final next = settings.nextDay(plan);
        if (next >= plan.days) continue;
        final chapters = plan.schedule(
          repository.books,
          repository.chapterLengths,
        )[next];
        if (chapters.isEmpty) continue;
        // A day of several chapters goes on with the ones not read yet.
        final since = settings.planStart(plan.key);
        final left = [
          for (final p in chapters)
            if ((read[(p.book, p.chapter)] ?? -1) < since) p,
        ];
        return {
          'plan': plan.title,
          'chapters': [
            for (final p in left.isEmpty ? chapters : left)
              {'book': p.book, 'chapter': p.chapter},
          ],
        };
      }
      final last = settings.lastPassage;
      return {
        'plan': null,
        'chapters': [
          {'book': last.book, 'chapter': last.chapter},
        ],
      };
    case 'read':
      if (_place(value) case final at?) {
        markChapterRead(
          repository,
          settings,
          userData,
          at.book,
          at.chapter,
          now: time,
        );
      }
      return true;
    case 'due':
      final today = dayNumber(time);
      return [
        for (final each in userData.memories())
          if (each.due <= today) _json(each.passage),
      ];
    case 'learning':
      return [for (final each in userData.memories()) _json(each.passage)];
    case 'practised':
      final at = _place(value);
      for (final each in userData.memories()) {
        if (at != null &&
            each.passage.book == at.book &&
            each.passage.chapter == at.chapter &&
            each.passage.verse == at.verse) {
          userData.practised(each, knew: (value! as Map)['knew'] == true);
        }
      }
      return true;
    case 'learn':
      for (final each in value is List ? value : const []) {
        final at = _place(each);
        if (at != null && at.verse != null) userData.learn(at, now: time);
      }
      return true;
    case 'praying':
      return [
        for (final prayer in prayersIn(settings))
          if (prayer.answered.isEmpty) prayer.text,
      ];
    case 'sermons':
      final heard = SiegeEngine.shared.words;
      return [
        if (heard.isNotEmpty) {'title': '', 'date': '', 'text': heard},
        for (final s in sermonsOf(settings))
          {'title': s.title, 'date': s.date, 'text': s.text},
      ];
    case 'recorded':
      final words = value is String ? value : '';
      final gravel = SiegeEngine.shared.gravel;
      if (words.isEmpty || gravel == null || Menus.code != 'en') return null;
      final sound = await gravel.record(
        piecesOf(
          words,
          Lookups(name: (ref) => ref, verse: (_) => '', word: (_) => ''),
        ),
      );
      return writeRoomFile((type: 'audio/wav', bytes: sound));
    case 'chapters':
      return userData.chaptersRead().length;
    case 'streak':
      noteReadingDay(settings, now: time);
      return streakOf(readingDays(settings, userData), time).current;
    case 'remember':
      if (value case {
        'title': final String title,
        'cards': final List<Object?> cards,
      }) {
        Siege.current?.keepCards(title, [
          for (final card in cards)
            if (card case {
              'q': final String q,
              'a': final String a,
              'ref': final String ref,
            })
              (q: q, a: a, ref: ref.replaceAll(RegExp('[ :]'), '.')),
        ]);
      }
      return true;
    case 'photo':
      final file = await ImagePicker().pickImage(
        source: value == 'camera' ? ImageSource.camera : ImageSource.gallery,
        maxWidth: 1280,
        maxHeight: 1280,
        imageQuality: 85,
        requestFullMetadata: false,
      );
      return file == null
          ? null
          : writeRoomFile((
              type: 'image/jpeg',
              bytes: await file.readAsBytes(),
            ));
  }
  return null;
}

/// The questions [dailyFound] answers.
const dailyAsks = {
  'verse',
  'reading',
  'read',
  'due',
  'learning',
  'practised',
  'learn',
  'praying',
  'chapters',
  'sermons',
  'recorded',
  'streak',
  'remember',
  'photo',
};

// Do one thing, as web/src/rooms/deeds.ts keeps it.

typedef Deed = ({String what, String ref, String day});

Map<String, dynamic> _rooms(Settings settings) {
  try {
    final all = jsonDecode(settings.rooms.isEmpty ? '{}' : settings.rooms);
    return all is Map<String, dynamic> ? all : {};
  } on FormatException {
    return {};
  }
}

Deed? _deed(Object? from) => switch (from) {
  {
    'what': final String what,
    'ref': final String ref,
    'day': final String day,
  } =>
    (what: what, ref: ref, day: day),
  _ => null,
};

/// The thing taken up, if there is one.
Deed? deedNow(Settings settings) => settings.rooms.isEmpty
    ? null
    : _deed((_rooms(settings)['deed'] as Map?)?['now']);

/// How many were done in [year].
int deedsIn(Settings settings, int year) => [
  for (final each
      in ((_rooms(settings)['deed'] as Map?)?['done'] as List?) ?? const [])
    if (_deed(each) case final deed? when deed.day.startsWith('$year')) deed,
].length;

/// Answers the evening's question: 'done', 'tomorrow' or 'drop'.
void answerDeed(Settings settings, String answer, {DateTime? now}) {
  final all = _rooms(settings);
  final kept = all['deed'];
  final deed = _deed(kept is Map ? kept['now'] : null);
  if (kept is! Map || deed == null) return;
  final time = now ?? DateTime.now();
  switch (answer) {
    case 'done':
      kept['done'] = [
        {'what': deed.what, 'ref': deed.ref, 'day': dayKey(time)},
        ...?(kept['done'] as List?),
      ];
      kept['now'] = null;
    case 'tomorrow':
      kept['now'] = {
        'what': deed.what,
        'ref': deed.ref,
        'day': dayKey(DateTime(time.year, time.month, time.day + 1)),
      };
    case 'drop':
      kept['now'] = null;
    default:
      return;
  }
  settings.changeRooms(jsonEncode(all));
}

/// Takes in what was tapped on the evening's notification.
Future<void> takeDeedAnswer(Settings settings, Device? device) async {
  final got = await device?.deedAnswer();
  if (got case (final answer, final at)) answerDeed(settings, answer, now: at);
}
