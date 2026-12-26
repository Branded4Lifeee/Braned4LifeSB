import 'package:flutter/material.dart';

import '../about_screen.dart';
import '../account/account_service.dart';
import '../church/church_screen.dart';
import '../data/bible_repository.dart';
import '../data/user_data.dart';
import '../games/games_page.dart';
import '../guide/guide.dart';
import '../guide/help.dart';
import '../i18n/i18n.dart';
import '../library/library_screen.dart';
import '../library/bookshelf_screen.dart';
import '../lists/lists_screen.dart';
import '../marks_screen.dart';
import '../mine/accessibility_screen.dart';
import '../mine/reading_map_screen.dart';
import '../mine/your_year_screen.dart';
import '../moments/pages.dart';
import '../prayer/prayer_book_screen.dart';
import '../rooms/rooms.dart' show roomWings;
import '../rooms/rooms_page.dart';
import '../settings.dart';
import '../siege/siege_service.dart';
import '../stories/story_data.dart';
import '../study/gallery_screen.dart';
import '../study/studies_screen.dart';
import '../study/study_home.dart';
import '../today/daily_light_screen.dart';
import '../ui/cards.dart';
import '../ui/gallery.dart';

/// Opens every page the screening room has a poster for. The pages are the
/// same ones the classic look opens.
class RoomPages {
  const RoomPages({
    required this.repository,
    required this.settings,
    required this.userData,
    required this.verse,
    required this.onGo,
    required this.places,
    required this.screens,
    this.storyBook,
    this.onListen,
    this.account,
  });

  final BibleRepository repository;
  final Settings settings;
  final UserData userData;

  /// The verse the reader is on.
  final Passage Function() verse;

  /// Opens a passage in the reader.
  final ValueChanged<Passage> onGo;

  /// Places the app goes to by itself, such as the reader. Null where it is
  /// not to be had here, and then it has no poster.
  final Map<String, VoidCallback?> places;

  /// Pages only the app itself can put together. Null as in [places].
  final Map<String, WidgetBuilder?> screens;

  final Widget Function(StoryBook book, Stories stories)? storyBook;
  final void Function(List<Passage> entries)? onListen;
  final Account? account;

  bool has(String view) => view == 'siege'
      ? Siege.current?.on ?? false
      : places.containsKey(view)
      ? places[view] != null
      : screens.containsKey(view)
      ? screens[view] != null
      : _known(view);

  Future<void> open(BuildContext context, String view) async {
    if (Guide.now.value?.everyPage.contains(view) ?? false) {
      settings.openedPage(view);
    }
    if (places[view] case final go?) return go();
    final picked = await Navigator.of(context).push<Passage>(
      MaterialPageRoute(
        builder: (page) => GuideView(
          view,
          child: Builder(
            builder: (page) => screens[view]?.call(page) ?? _page(page, view),
          ),
        ),
      ),
    );
    if (picked != null) onGo(picked);
  }

  /// The names some study pages have in the app.
  static const _study = {
    'compare': 'side',
    'connect': 'connections',
    'connections': 'web',
    'articles': 'themes',
    'feasts': 'calendar',
    'aramaic': 'language',
    'guide': 'feelings',
    'retold': 'retold',
    'paths': 'paths',
    'packs': 'packs',
    'plans': 'plans',
    'memory': 'memory',
    'kinds': 'kinds',
    'guides': 'guides',
    'quotes': 'quotes',
    'charts': 'charts',
    'variants': 'variants',
    'learn': 'learn',
    'dictionary': 'dictionary',
    'topics': 'topics',
    'sermons': 'sermons',
    'prayer': 'prayer',
    'journal': 'journal',
    'maps': 'maps',
    'timeline': 'timeline',
  };

  static const _others = {
    'light', 'prayerbook', 'shelf', 'glance', 'recap', 'studies', 'gallery', //
    'church', 'library', 'stories', 'games', 'about',
    'app/marks', 'app/lists', 'app/access',
  };

  static bool _known(String view) {
    if (_study.containsKey(view) || _others.contains(view)) return true;
    final at = view.indexOf('/');
    if (at < 0) return false;
    final groups = momentRooms[view.substring(0, at)] ??
        roomWings[view.substring(0, at)];
    final key = view.substring(at + 1);
    return groups?.any((group) => group.$2.any((card) => card.key == key)) ??
        false;
  }

  Widget _page(BuildContext page, String view) {
    void go(Passage passage) => Navigator.of(page).pop(passage);
    if (_study[view] case final id?) {
      return StudyHome(
        repository: repository,
        settings: settings,
        userData: userData,
        onGo: go,
        verse: verse,
      ).pageOf(page, id);
    }
    final at = view.indexOf('/');
    if (at > 0) {
      final key = view.substring(at + 1);
      if (momentRooms.containsKey(view.substring(0, at))) {
        return momentPage(key, repository: repository, settings: settings);
      }
      if (roomWings.containsKey(view.substring(0, at))) {
        return RoomsPage(
          key,
          repository: repository,
          settings: settings,
          userData: userData,
        );
      }
    }
    return switch (view) {
      'light' => const DailyLightScreen(),
      'prayerbook' => PrayerBookScreen(
        repository: repository,
        settings: settings,
        now: DateTime.now(),
      ),
      'shelf' => BookshelfScreen(
        repository: repository,
        settings: settings,
        userData: userData,
      ),
      'glance' => ReadingMapScreen(
        repository: repository,
        settings: settings,
        userData: userData,
      ),
      'recap' => YourYearScreen(
        repository: repository,
        userData: userData,
        settings: settings,
      ),
      'studies' => StudiesScreen(
        repository: repository,
        settings: settings,
        userData: userData,
      ),
      'gallery' => GalleryScreen(
        repository: repository,
        userData: userData,
        settings: settings,
      ),
      'church' => ChurchScreen(repository: repository, settings: settings),
      'app/marks' => MarksScreen(
        repository: repository,
        userData: userData,
        settings: settings,
      ),
      'app/lists' => ListsScreen(
        repository: repository,
        userData: userData,
        settings: settings,
        onListen: onListen,
      ),
      'app/access' => AccessibilityScreen(settings: settings),
      'stories' => _stories(page),
      'games' => GamesPage(
        settings: settings,
        userData: userData,
        account: account,
        extras: repository.extras,
      ),
      'about' => const AboutScreen(),
      _ => Scaffold(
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
              child: Padding(
                padding: EdgeInsets.all(4),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [BackButton(), Spacer(), HelpButton()],
                ),
              ),
            ),
          ],
        ),
      ),
    };
  }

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
}
