/// The guide: the six doors of Explore, three lines of help for every page,
/// what people look for, the tours and the first seven days. The website reads
/// the same files (assets/guide, web/src/lib/guide, web/src/lib/doors.ts).
library;

import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../i18n/i18n.dart';
import '../moments/pages.dart' show MomentCard, momentRooms;
import '../room/rows.dart' show roomRows;
import '../rooms/rooms.dart' show roomWings;
import '../settings.dart';

/// One page as its card has it.
typedef Leaf = ({String view, String title, String under, IconData icon});

class DoorSection {
  const DoorSection(this.key, this.title, this.pages);
  final String key;
  final String title;
  final List<String> pages;
}

class Door {
  const Door(
    this.key,
    this.title,
    this.under,
    this.art,
    this.lit,
    this.sections,
  );
  final String key;
  final String title;
  final String under;
  final int art;

  /// How much a dark picture is lifted; 1 leaves it.
  final double lit;
  final List<DoorSection> sections;
}

/// One stop of a tour: a chapter to read, a verse to keep or a page to open.
typedef TourStop = ({
  String act,
  String title,
  String body,
  String? open,
  (String, int)? at,
});

typedef TourPath = ({
  String key,
  String title,
  String under,
  List<String> pages,
  List<TourStop> stops,
});

typedef WeekDay = ({String title, String body, String open});

class Guide {
  Guide._(
    this.doors,
    this._joined,
    this._more,
    this._help,
    this._needs,
    this._tips,
    this.ask,
    this.paths,
    this.leader,
    this.week,
    this.news,
  );

  /// Null until the files have been read.
  static final now = ValueNotifier<Guide?>(null);

  /// The guide's own words in the language of the menus.
  static final _words = ValueNotifier<(String, Map<String, String>)>((
    'en',
    const {},
  ));

  /// Rebuilds what shows the guide once it is read or its language changes.
  static final Listenable changes = Listenable.merge([now, _words]);

  /// Opens a page by the website's name for it; set by the shell.
  static void Function(BuildContext context, String view)? open;

  /// Whether that page is to be had on this phone; set by the shell.
  static bool Function(String view) has = (_) => true;

  final List<Door> doors;
  final List<({List<String> keys, String title, String under})> _joined;
  final Map<String, (String, String)> _more;
  final Map<String, List<String>> _help;
  final List<({List<String> say, List<String> open})> _needs;
  final Map<String, List<String>> _tips;
  final ({String title, String body}) ask;
  final List<TourPath> paths;
  final TourPath leader;
  final List<WeekDay> week;
  final ({String version, String title, String body, String open}) news;

  /// Where the files are read from. The tests read them from the disk.
  @visibleForTesting
  static Future<String> Function(String path) source = (path) =>
      rootBundle.loadString(path, cache: false);

  static Future<Object?> _read(String name) async =>
      jsonDecode(await source('assets/guide/$name.json'));

  static Future<void> load() async {
    if (now.value == null) {
      final [doors, help, needs, tours, news] = await Future.wait([
        for (final name in ['doors', 'help', 'needs', 'tours', 'news'])
          _read(name),
      ]);
      now.value = _made(
        doors! as Map<String, Object?>,
        help! as Map<String, Object?>,
        needs! as List,
        tours! as Map<String, Object?>,
        news! as Map<String, Object?>,
      );
    }
    await speak(Menus.code);
  }

  /// Takes up the words of another language.
  static Future<void> speak(String code) async {
    if (code == _words.value.$1) return;
    if (code == 'en') {
      _words.value = ('en', const {});
      return;
    }
    try {
      final got = (await _read('words/$code'))! as Map;
      _words.value = (code, got.cast<String, String>());
    } on Object catch (error) {
      debugPrint('Guide: $error');
    }
  }

  static List<String> _list(Object? value) =>
      (value as List? ?? const []).cast<String>();

  static TourPath _path(String key, Map<String, Object?> json) => (
    key: key,
    title: json['title']! as String,
    under: json['under']! as String,
    pages: _list(json['pages']),
    stops: [
      for (final stop in (json['stops']! as List).cast<Map<String, Object?>>())
        (
          act: stop['do']! as String,
          title: stop['title']! as String,
          body: stop['body']! as String,
          open: stop['open'] as String?,
          at: switch (stop['at']) {
            [final String book, final int chapter] => (book, chapter),
            _ => null,
          },
        ),
    ],
  );

  static Guide _made(
    Map<String, Object?> doors,
    Map<String, Object?> help,
    List<Object?> needs,
    Map<String, Object?> tours,
    Map<String, Object?> news,
  ) => Guide._(
    [
      for (final d in (doors['doors']! as List).cast<Map<String, Object?>>())
        Door(
          d['key']! as String,
          d['title']! as String,
          d['under']! as String,
          int.parse('${d['art']}'.replaceAll(RegExp(r'\D'), '')),
          (d['lit'] as num? ?? 1).toDouble(),
          [
            for (final s in (d['sections']! as List).cast<Map<String, Object?>>())
              DoorSection(
                s['key']! as String,
                s['title']! as String,
                _list(s['pages']),
              ),
          ],
        ),
    ],
    [
      for (final j in (doors['joined']! as List).cast<Map<String, Object?>>())
        (
          keys: _list(j['keys']),
          title: j['title']! as String,
          under: j['under']! as String,
        ),
    ],
    {
      for (final MapEntry(:key, :value)
          in (doors['more']! as Map<String, Object?>).entries)
        key: ((value! as Map)['title'] as String, (value as Map)['under'] as String),
    },
    {for (final e in help.entries) e.key: _list(e.value)},
    [
      for (final n in needs.cast<Map<String, Object?>>())
        (say: _list(n['say']), open: _list(n['open'])),
    ],
    {
      for (final e in (tours['tips']! as Map<String, Object?>).entries)
        e.key: _list(e.value),
    },
    (
      title: (tours['ask']! as Map)['title'] as String,
      body: (tours['ask']! as Map)['body'] as String,
    ),
    [
      for (final p in (tours['paths']! as List).cast<Map<String, Object?>>())
        _path(p['key']! as String, p),
    ],
    _path('leader', tours['leader']! as Map<String, Object?>),
    [
      for (final d in (tours['week']! as List).cast<Map<String, Object?>>())
        (
          title: d['title']! as String,
          body: d['body']! as String,
          open: d['open']! as String,
        ),
    ],
    (
      version: news['version']! as String,
      title: news['title']! as String,
      body: news['body']! as String,
      open: news['open']! as String,
    ),
  );

  // Pages.

  static const _icons = <String, IconData>{
    'guides': Icons.auto_stories_outlined,
    'compare': Icons.view_column_outlined,
    'retold': Icons.sync,
    'quotes': Icons.format_quote,
    'variants': Icons.difference_outlined,
    'dictionary': Icons.menu_book_outlined,
    'topics': Icons.format_list_bulleted,
    'articles': Icons.article_outlined,
    'kinds': Icons.category_outlined,
    'connect': Icons.hub_outlined,
    'packs': Icons.layers_outlined,
    'plans': Icons.calendar_month_outlined,
    'paths': Icons.route_outlined,
    'memory': Icons.favorite_outline,
    'learn': Icons.school_outlined,
    'aramaic': Icons.translate,
    'maps': Icons.map_outlined,
    'timeline': Icons.timeline,
    'charts': Icons.account_tree_outlined,
    'connections': Icons.join_inner,
    'glance': Icons.grid_view_outlined,
    'prayer': Icons.church_outlined,
    'prayerbook': Icons.menu_book,
    'light': Icons.wb_sunny_outlined,
    'feasts': Icons.event_outlined,
    'guide': Icons.mood_outlined,
    'radio': Icons.radio_outlined,
    'library': Icons.library_books_outlined,
    'games': Icons.casino_outlined,
    'stories': Icons.import_contacts,
    'journal': Icons.edit_note,
    'shelf': Icons.shelves,
    'studies': Icons.description_outlined,
    'gallery': Icons.groups_outlined,
    'church': Icons.church_outlined,
    'sermons': Icons.co_present_outlined,
    'live/sermon': Icons.mic_none,
    'live/voices': Icons.record_voice_over_outlined,
  };

  /// What stands in a door though it is neither a study page nor a room.
  static final _live = <String, (String, String)>{
    'live/sermon': (
      msg('Sermon pages'),
      msg('Record it, and it becomes a page to share'),
    ),
    'live/voices': (
      msg('Voices on the verse'),
      msg('Your group’s own voices, beside the words'),
    ),
  };

  static final _cards = <String, MomentCard>{
    for (final rooms in [momentRooms, roomWings])
      for (final MapEntry(key: wing, value: groups) in rooms.entries)
        for (final (_, cards) in groups)
          for (final card in cards) '$wing/${card.key}': card,
  };

  /// The name a page goes by, for the key of a room or a small page.
  static String? viewOf(String key) =>
      _cards.keys.where((v) => v.endsWith('/$key')).firstOrNull;

  /// The card of a page; null for one the app does not have.
  Leaf? leaf(String view) {
    final icon = _icons[view] ?? Icons.article_outlined;
    if (_more[view] ?? _live[view] case (final title, final under)) {
      return (view: view, title: g(title), under: g(under), icon: icon);
    }
    if (_cards[view] case final card?) {
      return (
        view: view,
        title: t(card.title),
        under: t(card.under),
        icon: card.icon,
      );
    }
    return null;
  }

  List<Leaf> leaves(Iterable<String> views) => [
    for (final view in views)
      if (Guide.has(view)) ?leaf(view),
  ];

  /// What stands on a section's cards: pages that were joined share one.
  List<Leaf> cardsOf(DoorSection section) {
    final out = <Leaf>[];
    for (final view in section.pages) {
      if (!Guide.has(view)) continue;
      final key = view.split('/').last;
      final j = view.contains('/')
          ? _joined.where((x) => x.keys.contains(key)).firstOrNull
          : null;
      if (j != null && key != j.keys.first) continue;
      final own = leaf(view);
      if (own == null) continue;
      out.add(
        j == null
            ? own
            : (view: view, title: g(j.title), under: g(j.under), icon: own.icon),
      );
    }
    return out;
  }

  /// The doors, without those whose every section was turned off.
  List<Door> doorsFor(List<String> hidden) => [
    for (final door in doors)
      if (sectionsFor(door, hidden).isNotEmpty) door,
  ];

  List<DoorSection> sectionsFor(Door door, List<String> hidden) => [
    for (final s in door.sections)
      if (!hidden.contains('${door.key}.${s.key}')) s,
  ];

  // Help.

  /// What a page is for, how it works, and an example.
  List<String>? helpFor(String view) => _help[view];

  /// The same in the language of the menus, for the rooms' own page.
  Map<String, List<String>> helpOf(String view) => {
    if (_help[view] case final lines?) view: [for (final line in lines) g(line)],
  };

  List<String> tipsFor(String door) => _tips[door] ?? const [];

  TourPath? pathOf(String key) =>
      paths.where((p) => p.key == key).firstOrNull;

  // Looking for a page.

  static const _small = {
    'i', 'a', 'an', 'the', 'my', 'to', 'is', 'am', 'im', 'in', 'of', 'for', //
    'on', 'with', 'and', 'me', 'it', 'at',
  };
  static final _gap = RegExp(r'[^\p{L}\p{N}]+', unicode: true);

  static List<String> _wordsOf(String text) => [
    for (final w in plain(text).replaceAll(RegExp("['’]"), '').split(_gap))
      if (w.isNotEmpty && !_small.contains(w)) w,
  ];

  /// The pages for a need, such as "can't sleep" or "my dad died".
  List<Leaf> pagesFor(String typed) {
    final asked = _wordsOf(typed);
    if (asked.join().length < 3) return const [];
    var best = 0.0;
    var open = const <String>[];
    for (final need in _needs) {
      for (final said in need.say) {
        for (final line in {said, g(said)}) {
          final has = _wordsOf(line);
          if (has.isEmpty) continue;
          // The last word may still be being typed.
          final met = has
              .where(
                (w) => asked.indexed.any(
                  (a) =>
                      a.$2 == w ||
                      (a.$1 == asked.length - 1 &&
                          a.$2.length > 2 &&
                          w.startsWith(a.$2)),
                ),
              )
              .length;
          final score = met / has.length + met / asked.length;
          if (met > 0 &&
              score > best &&
              (met == has.length || met == asked.length)) {
            best = score;
            open = need.open;
          }
        }
      }
    }
    return best >= 1.2 ? leaves(open) : const [];
  }

  /// Every page there is, for finding one by its name.
  late final List<String> everyPage = [
    for (final door in doors)
      for (final section in door.sections) ...section.pages,
    for (final key in ['gone', 'lock', 'safe', 'bells', 'offline']) 'easy/$key',
  ];

  /// Other words people look for a page by.
  static final _also = {
    for (final row in roomRows)
      for (final page in row.pages) page.view: page.also,
  };

  static final _asks = RegExp(
    r'^(how (do|can|would|to|could)|where (is|are|do|can|would)|show me (how|where)|take me to|i want to (print|record|make|set|turn|find|lock|save|back)|como (puedo|hago|se|puede)|donde (esta|estan|puedo|encuentro)|wie (kann|mache|drucke|finde)|wo (ist|finde|kann)|comment|ou (est|sont|puis|trouver)|come (posso|faccio|si)|dove|lam sao|o dau|cach)\b',
  );
  static final _empty =
      'how do can would to could where is are show me take i want the a an my in on of for it this app site page here you your make use find get see open turn start and with up from does como puedo hago se puede donde esta estan encuentro un una el la los las mi en de para wie kann mache finde ich ist ein eine das der die wo comment est sont puis je trouver le les mon ma dans du des come posso faccio si dove il lo gli un uno lam sao dau cach toi co the mot'
          .split(' ')
          .toSet();

  /// Questions for the teacher, even when a page has the word in its name.
  static const _deep = {
    'pray', 'know', 'love', 'forgive', 'believe', 'trust', 'god', 'jesus', //
    'saved', 'heaven', 'sin', 'hear', 'find', 'live',
  };
  static String _stem(String w) => w.replaceFirstMapped(
    RegExp(r'(ings?|ers?|es|s)$'),
    (end) => w.length - end[0]!.length > 2 ? '' : end[0]!,
  );
  static Set<String> _stems(String text) => {
    for (final w in plain(text).replaceAll(RegExp("['’]"), '').split(_gap))
      if (w.isNotEmpty) _stem(w),
  };

  /// The page that a question about the app is asking for, or null: "How do I
  /// print a book?" is answered by the page, not by the Bible teacher.
  String? howTo(String question) {
    final q = plain(question).trim().replaceFirst(RegExp('^[¿¡]+'), '');
    if (!_asks.hasMatch(q) || q.length > 90) return null;
    if (RegExp(
      r'\b(my|mis|meine|mes|miei) (notes|notas|notizen|note)\b',
    ).hasMatch(q)) {
      return 'mine';
    }
    final asked = {
      for (final w in q
          .replaceAll('back up', 'backup')
          .replaceAll(RegExp("['’]"), '')
          .split(_gap))
        if (w.isNotEmpty && !_empty.contains(w)) w,
    };
    if (asked.isEmpty || asked.every(_deep.contains)) return null;
    var best = 0.0;
    String? view;
    for (final page in leaves(everyPage)) {
      final title = _stems(page.title);
      final also = _stems(_also[page.view] ?? '');
      final about = _stems(_help[page.view]?.join(' ') ?? '');
      var sum = 0.0;
      for (final w in asked.map(_stem)) {
        sum += title.contains(w)
            ? 1
            : also.contains(w)
            ? 0.8
            : about.contains(w)
            ? 0.45
            : 0;
      }
      final score =
          sum / asked.length +
          sum / (title.length < 3 ? 3 : title.length) * 0.1;
      if (score > best) (best, view) = (score, page.view);
    }
    return best >= 0.7 ? view : null;
  }
}

/// A line of the guide in the language of the menus.
String g(String line) => Guide._words.value.$2[line] ?? t(line);

const _marked =
    'àáâãäåăạảấầẩẫậắằẳẵặèéêëẹẻẽếềểễệìíîïịỉĩòóôõöơọỏốồổỗộớờởỡợùúûüưụủũứừửữựỳýỵỷỹñçđ';
const _bare =
    'aaaaaaaaaaaaaaaaaaaeeeeeeeeeeeeiiiiiiioooooooooooooooooouuuuuuuuuuuuuyyyyyncd';

/// In small letters without their marks, so that "Biblia" finds "Bíblia".
String plain(String text) => [
  for (final c in text.toLowerCase().split(''))
    switch (_marked.indexOf(c)) {
      -1 => c,
      final at => _bare[at],
    },
].join();

/// The pages someone pinned, then the last few they opened.
List<String> onShelf(Settings settings) {
  final pins = settings.pins;
  return [
    ...pins,
    ...settings.lastPages.where((v) => !pins.contains(v)),
  ].take(pins.length > 6 ? pins.length : 6).toList();
}
