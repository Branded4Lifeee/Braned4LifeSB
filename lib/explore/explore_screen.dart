import 'package:flutter/material.dart';

import '../account/account_service.dart';
import '../data/bible_repository.dart';
import '../data/user_data.dart';
import '../games/games_page.dart';
import '../i18n/i18n.dart';
import '../live/live_page.dart' show LiveHooks;
import '../library/library_screen.dart';
import '../moments/pages.dart';
import '../moments/stage.dart' show openOver;
import '../rooms/rooms.dart';
import '../rooms/rooms_page.dart';
import '../search_screen.dart';
import '../settings.dart';
import '../stories/story_data.dart';
import '../study/study_home.dart';
import '../tour/tour_target.dart';
import '../ui/cards.dart';
import '../ui/gallery.dart';

/// One room of Explore: a picture, and the ways in that it holds.
class ExploreRoom {
  const ExploreRoom(
    this.key,
    this.title,
    this.under,
    this.art, [
    this.bands,
    this.wide = false,
  ]);

  /// Whether its tile runs the full width, as on the website.
  final bool wide;

  final String key;
  final String title;
  final String under;
  final int art;

  /// The ways of studying in it (see [StudyHome]); null for the library
  /// and the games.
  final List<String>? bands;
}

/// The rooms, as the website has them.
final exploreRooms = [
  ExploreRoom(
    'books',
    msg('Every book'),
    msg('All 232, by tradition and age'),
    63,
    null,
    true,
  ),
  ExploreRoom(
    'daily',
    msg('Every day'),
    msg('Start my day, one thing to do, a memory house'),
    93,
    [],
    true,
  ),
  ExploreRoom(
    'sight',
    msg('Sight and sound'),
    msg('Walk through paintings, and see the places a hundred years ago'),
    88,
    [],
    true,
  ),
  ExploreRoom(
    'make',
    msg('Make it and keep it'),
    msg('A study wall, a printed book, sermons, voices and tap cards'),
    36,
    [],
    true,
  ),
  ExploreRoom(
    'games',
    msg('Games'),
    msg('Daily puzzle, sword drill, cards and the scribe’s desk'),
    52,
    null,
    true,
  ),
  ExploreRoom(
    'stories',
    msg('Stories'),
    msg('Seven picture books'),
    57,
    const [],
  ),
  ExploreRoom('study', msg('Study'), msg('Guides, words and topics'), 36, [
    'guides',
    'side',
    'retold',
    'quotes',
    'variants',
    'dictionary',
    'topics',
    'themes',
    'kinds',
    'connections',
    'sermons',
  ]),
  ExploreRoom('learn', msg('Learn'), msg('Plans, paths, languages'), 61, [
    'packs',
    'plans',
    'paths',
    'memory',
    'learn',
    'language',
  ]),
  ExploreRoom(
    'see',
    msg('Maps and time'),
    msg('Places, timeline, charts'),
    59,
    ['maps', 'timeline', 'charts', 'web'],
  ),
  ExploreRoom(
    'world',
    msg('Time and place'),
    msg('Stand where it happened, watch empires rise, follow the ark'),
    38,
  ),
  ExploreRoom('pray', msg('Pray'), msg('Daily prayer, seasons, comfort'), 84, [
    'prayer',
    'journal',
    'calendar',
    'feelings',
  ], true),
  ExploreRoom(
    'life',
    msg('Guided paths'),
    msg('New believer, freedom, grief, letters to God'),
    75,
  ),
  ExploreRoom(
    'sober',
    msg('The sober road'),
    msg('A daily check-in, ten minutes with a craving, meetings'),
    64,
  ),
  ExploreRoom(
    'heart',
    msg('Memorize it'),
    msg('Verse tracks, road drills, a whole chapter, ride mode'),
    15,
  ),
  ExploreRoom(
    'dads',
    msg('Kids and dads'),
    msg('Dad’s shelf, thirty nights, talks for the drive, things to build'),
    61,
  ),
  ExploreRoom(
    'easy',
    msg('Easy for everyone'),
    msg('One big button, pictures that talk, plain words, giant print'),
    36,
  ),
  ExploreRoom(
    'giveout',
    msg('Things to hand out'),
    msg('Posters, flyers, pocket cards, and kits for a group, a ride or a shelter'),
    63,
  ),
  ExploreRoom(
    'wear',
    msg('Wear it'),
    msg('Your verse on a shirt, stickers, a story in the collar, a coin'),
    59,
  ),
  ExploreRoom(
    'parish',
    msg('The church kit'),
    msg('The week’s study, screens for Sunday, who serves, prayer, visits, weddings'),
    82,
  ),
  ExploreRoom(
    'tongues',
    msg('Two languages'),
    msg('The Bible in Spanish out loud, learn English, letters home, learn to read'),
    38,
  ),
  ExploreRoom(
    'riders',
    msg('Road groups'),
    msg('Ride days, made it home, help on the road, groups near you'),
    78,
  ),
  ExploreRoom(
    'giveback',
    msg('Give back'),
    msg('Open books, a Bible for someone, letters inside, your voice'),
    63,
  ),
  ExploreRoom(
    'onair',
    msg('On the radio'),
    msg('Shows you missed, what just played, prayers and stories by voice'),
    75,
  ),
  ExploreRoom(
    'home',
    msg('Family and sharing'),
    msg('Family altar, Grandma reads, street mode, the doors'),
    82,
  ),
  ExploreRoom(
    'listen',
    msg('Listen'),
    msg('Sleep psalms, beats, battle cries'),
    69,
    const [],
    true,
  ),
  ExploreRoom(
    'page',
    msg('A smarter page'),
    msg('Four Gospels at once, puns, voices, letters'),
    91,
    const [],
    true,
  ),
  ExploreRoom(
    'now',
    msg('For this moment'),
    msg('Awake, afraid, angry, thankful'),
    64,
    const [],
  ),
  ExploreRoom(
    'discover',
    msg('Discover'),
    msg('Words, names, lost books'),
    58,
    const [],
  ),
];

/// Every way into the Bible beyond the chapter being read: search, then a few
/// rooms with a picture each.
class ExploreScreen extends StatelessWidget {
  const ExploreScreen({
    super.key,
    required this.repository,
    required this.settings,
    required this.userData,
    required this.onGo,
    required this.verse,
    this.storyBook,
    this.onUrgent,
    this.account,
  });

  final BibleRepository repository;
  final Settings settings;
  final UserData userData;
  final ValueChanged<Passage> onGo;

  /// The verse the reader is on.
  final Passage Function() verse;
  final Widget Function(StoryBook book, Stories stories)? storyBook;
  final VoidCallback? onUrgent;
  final Account? account;

  /// Opens a page that may return a passage to read.
  Future<void> _open(BuildContext context, WidgetBuilder page) async {
    final picked = await Navigator.of(
      context,
    ).push<Passage>(MaterialPageRoute(builder: page));
    if (picked != null && context.mounted) onGo(picked);
  }

  /// The page behind a room's tile.
  Widget roomPage(BuildContext page, ExploreRoom room) {
    void go(Passage passage) => Navigator.of(page).pop(passage);
    final bands = room.bands;
    if (room.key == 'stories') return _stories(page);
    if (room.key == 'games') {
      return GamesPage(
        settings: settings,
        userData: userData,
        account: account,
        extras: repository.extras,
      );
    }
    if (momentRooms[room.key] case final groups?) {
      return _cards(
        page,
        room,
        groups,
        (key) => momentPage(key, repository: repository, settings: settings),
      );
    }
    if (roomWings[room.key] case final groups?) {
      return _cards(
        page,
        room,
        room.key == 'make' ? [...groups, _heard] : groups,
        (key) => RoomsPage(
          key,
          repository: repository,
          settings: settings,
          userData: userData,
        ),
      );
    }
    if (bands == null) {
      return Scaffold(
        body: Stack(
          children: [
            LibraryScreen(
              repository: repository,
              settings: settings,
              userData: userData,
              onGo: go,
              storyBook: storyBook,
            ),
            const SafeArea(
              child: Padding(padding: EdgeInsets.all(4), child: BackButton()),
            ),
          ],
        ),
      );
    }
    return GalleryScaffold(
      title: t(room.title),
      plain: true,
      body: StudyHome(
        repository: repository,
        settings: settings,
        userData: userData,
        onGo: go,
        verse: verse,
        onUrgent: onUrgent,
        only: bands,
        header: false,
      ),
    );
  }

  /// Two of the live pages, which are not rooms (web/src/lib/live).
  static final (String?, List<MomentCard>) _heard = (
    msg('To be heard'),
    [
      (
        key: 'live/sermon',
        title: msg('Sermon pages'),
        under: msg('Record it, and it becomes a page to share'),
        icon: Icons.mic_none,
      ),
      (
        key: 'live/voices',
        title: msg('Voices on the verse'),
        under: msg('Your group’s own voices, beside the words'),
        icon: Icons.record_voice_over_outlined,
      ),
    ],
  );

  /// The small pages for one moment or one question, as cards.
  Widget _cards(
    BuildContext page,
    ExploreRoom room,
    List<(String?, List<MomentCard>)> groups,
    Widget Function(String key) open,
  ) => GalleryScaffold(
    title: t(room.title),
    plain: true,
    body: SingleChildScrollView(
      padding: const EdgeInsets.only(top: 8, bottom: 24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          for (final (heading, cards) in groups) ...[
            if (heading != null) CardHeading(t(heading)),
            CardGrid(
              children: [
                for (final card in cards)
                  CardTile(
                    icon: card.icon,
                    title: t(card.title),
                    under: t(card.under),
                    onTap: () => card.key.startsWith('live/')
                        ? LiveHooks.open?.call(card.key)
                        : openOver(page, open(card.key)),
                  ),
              ],
            ),
          ],
        ],
      ),
    ),
  );

  /// The story books as picture cards, two to a row.
  Widget _stories(BuildContext page) => GalleryScaffold(
    title: t('Stories'),
    plain: true,
    body: SingleChildScrollView(
      padding: const EdgeInsets.only(top: 8, bottom: 24),
      child: CardGrid(
        children: [
          for (final (i, book) in storyBooks.indexed)
            ArtTile(
              order: i,
              art: AssetImage(book.cover),
              title: book.title,
              under: fill(t('{n} stories'), {'n': book.length}),
              onTap: () async {
                final stories = await Stories.load();
                if (!page.mounted || storyBook == null) return;
                final picked = await Navigator.of(page).push<Passage>(
                  MaterialPageRoute(builder: (_) => storyBook!(book, stories)),
                );
                if (picked != null && page.mounted) {
                  Navigator.of(page).pop(picked);
                }
              },
            ),
        ],
      ),
    ),
  );

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return SingleChildScrollView(
      padding: const EdgeInsets.only(bottom: 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          TabHeader(title: t('Explore')),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
            child: TourTarget(
              id: 'explore-search',
              child: Material(
                color: theme.colorScheme.surfaceContainerLow,
                elevation: 1,
                shadowColor: Colors.black,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(20),
                  side: BorderSide(
                    color: Color.alphaBlend(
                      theme.colorScheme.primary.withValues(alpha: 0.18),
                      theme.colorScheme.outlineVariant,
                    ),
                  ),
                ),
                child: InkWell(
                  borderRadius: BorderRadius.circular(20),
                  onTap: () => _open(
                    context,
                    (_) => SearchScreen(
                      repository: repository,
                      userData: userData,
                    ),
                  ),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 18,
                      vertical: 16,
                    ),
                    child: Row(
                      children: [
                        Icon(
                          Icons.search,
                          color: theme.colorScheme.onSurfaceVariant,
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Text(
                            t('Verses, people, places, feelings'),
                            style: theme.textTheme.bodyLarge?.copyWith(
                              color: theme.colorScheme.onSurfaceVariant,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ),
          TourTarget(id: 'explore-rooms', child: _tiles(context)),
        ],
      ),
    );
  }

  /// The rooms as the website's tiles: wide ones alone on their row, the
  /// rest two to a row.
  Widget _tiles(BuildContext context) {
    final rows = <Widget>[];
    final pair = <Widget>[];
    void flush() {
      if (pair.isEmpty) return;
      rows.add(
        Row(
          children: [
            Expanded(child: pair[0]),
            const SizedBox(width: 16),
            Expanded(child: pair.length > 1 ? pair[1] : const SizedBox()),
          ],
        ),
      );
      pair.clear();
    }

    for (final (i, room) in exploreRooms.indexed) {
      final tile = ArtTile(
        order: i,
        art: heroArt(room.art),
        title: t(room.title),
        under: t(room.under),
        height: room.wide ? 156 : 176,
        onTap: () => _open(context, (page) => roomPage(page, room)),
      );
      if (room.wide) {
        flush();
        rows.add(tile);
      } else {
        pair.add(tile);
        if (pair.length == 2) flush();
      }
    }
    flush();
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          for (final (i, row) in rows.indexed) ...[
            if (i > 0) const SizedBox(height: 16),
            row,
          ],
        ],
      ),
    );
  }
}
