import 'dart:io';
import 'dart:math';

import 'package:b4l_study_bible/app.dart';
import 'package:b4l_study_bible/data/bible_repository.dart';
import 'package:b4l_study_bible/data/user_data.dart';
import 'package:b4l_study_bible/reader/book_picker.dart';
import 'package:b4l_study_bible/room/books.dart';
import 'package:b4l_study_bible/room/find.dart';
import 'package:b4l_study_bible/room/home.dart';
import 'package:b4l_study_bible/room/looks.dart';
import 'package:b4l_study_bible/room/nav.dart';
import 'package:b4l_study_bible/room/pages.dart';
import 'package:b4l_study_bible/room/picture.dart';
import 'package:b4l_study_bible/room/pictures.dart';
import 'package:b4l_study_bible/room/row.dart';
import 'package:b4l_study_bible/room/rows.dart';
import 'package:b4l_study_bible/settings.dart';
import 'package:b4l_study_bible/today/today_screen.dart';
import 'package:b4l_study_bible/ui/backdrop.dart';
import 'package:b4l_study_bible/ui/gallery_nav.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:sqlite3/sqlite3.dart';

import 'nav.dart';
import 'test_repository.dart';

/// Pages the app opens by itself; see _roomPages in lib/shell.dart.
const _byShell = {
  'read', 'search', 'mine', 'together', 'messages', 'live', 'siege', 'radio', //
  'today', 'settings', 'app/downloads', 'app/widgets',
};

void main() {
  late BibleRepository repository;
  setUpAll(() {
    Backdrop.animate = false;
    repository = openTestRepository();
  });
  tearDownAll(() => repository.close());

  Future<Settings> settings([Map<String, Object> values = const {}]) async {
    SharedPreferences.setMockInitialValues({'tourSeen': true, ...values});
    return Settings(await SharedPreferences.getInstance());
  }

  RoomPages pages(Settings settings) => RoomPages(
    repository: repository,
    settings: settings,
    userData: UserData(sqlite3.openInMemory()),
    verse: () => const Passage(1, 1, 1),
    onGo: (_) {},
    places: const {},
    screens: const {},
  );

  Future<void> start(WidgetTester tester, Settings settings) async {
    tester.view.physicalSize = const Size(1170, 2532);
    tester.view.devicePixelRatio = 3;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      B4LStudyBibleApp(
        repository: repository,
        settings: settings,
        userData: UserData(sqlite3.openInMemory()),
      ),
    );
    await tester.pumpAndSettle();
  }

  test('every page has one poster, a picture and a way in', () async {
    final all = [for (final row in roomRows) ...row.pages];
    final views = {for (final page in all) page.view};
    expect(views.length, all.length);
    // There are more pages than free pictures: two may share one, not in a row.
    for (final row in roomRows) {
      expect({for (final page in row.pages) page.picture}.length, row.pages.length, reason: row.key);
    }
    final known = pages(await settings());
    for (final page in all) {
      expect(
        _byShell.contains(page.view) || known.has(page.view),
        isTrue,
        reason: page.view,
      );
    }
    for (final (title, _, doors) in roomDoors) {
      for (final view in doors) {
        expect(views, contains(view), reason: title);
      }
    }
    final rows = {for (final row in roomRows) row.key};
    for (final (title, keys) in roomChannels) {
      expect(rows.containsAll(keys), isTrue, reason: title);
    }
  });

  test('every picture is in the app, and every book is a book', () {
    final books = {for (final book in repository.books) book.name};
    final codes = {for (final book in repository.books) book.code};
    final used = {
      for (final row in roomRows)
        for (final page in row.pages) page.picture,
      for (final (_, picture, _) in roomDoors) picture,
      for (final (_, shelf) in roomShelves)
        for (final (name, picture) in shelf)
          if (books.contains(name)) picture,
      for (final p in roomPaintings) 'p${p.$1}',
      for (final p in roomPhotos) 't${p.$1}',
    };
    for (final id in used) {
      for (final large in [false, true]) {
        final picture = roomPicture(id, large: large) as AssetImage;
        expect(File(picture.assetName).existsSync(), isTrue, reason: id);
      }
    }
    for (final (_, shelf) in roomShelves) {
      for (final (name, _) in shelf) {
        expect(books, contains(name));
      }
    }
    for (final ref in [
      for (final p in roomPaintings) p.$2,
      for (final p in roomPhotos) p.$2,
    ]) {
      expect(codes, contains(ref.split(' ').first));
    }
  });

  test('every theme can be read', () {
    double light(Color color) => color.computeLuminance() + 0.05;
    double contrast(Color a, Color b) =>
        max(light(a), light(b)) / min(light(a), light(b));
    expect(roomLooks.length, 15);
    expect({for (final look in roomLooks) look.key}.length, 15);
    for (final look in roomLooks) {
      final c = look.colors;
      for (final behind in [c.base, c.surface, c.raised]) {
        expect(contrast(c.text, behind), greaterThan(7), reason: look.key);
        expect(contrast(c.muted, behind), greaterThan(4.4), reason: look.key);
      }
      expect(contrast(c.accent, c.base), greaterThan(4.5), reason: look.key);
      if (look.ornament case final name? when name != 'line') {
        expect(File('assets/room/$name.webp').existsSync(), isTrue);
      }
    }
  });

  test('search finds pages by what people call them', () {
    bool has(String view) => true;
    String first(String words) => findPages(words, has).first.view;
    expect(first('sleep'), 'listen/sleep');
    expect(first('kings'), 'world/kings');
    expect(first('maps'), 'maps');
    expect(first('messages'), 'messages');
    expect(findPages('xqzv', has), isEmpty);
    expect(findPages('  ', has), isEmpty);
  });

  testWidgets('it is off until someone tries it, and can be left again', (
    tester,
  ) async {
    final kept = await settings();
    await start(tester, kept);
    expect(find.byType(GalleryNav), findsOneWidget);
    expect(find.byType(RoomHome), findsNothing);

    await reach(tester, find.text('Try it'));
    expect(kept.room, 'original');
    expect(find.byType(RoomHome), findsOneWidget);
    expect(find.byType(RoomNav), findsOneWidget);
    expect(find.byType(GalleryNav), findsNothing);

    await tester.tap(find.byTooltip('Change the theme'));
    await tester.pumpAndSettle();
    await reach(tester, find.text('Back to the classic look'));
    expect(kept.room, '');
    expect(find.byType(GalleryNav), findsOneWidget);
    expect(find.text('Try the screening room'), findsNothing);
  });

  testWidgets('Not now puts the offer away', (tester) async {
    final kept = await settings();
    await start(tester, kept);
    await reach(tester, find.text('Not now'));
    expect(kept.roomAsked, isTrue);
    expect(find.text('Try the screening room'), findsNothing);
    expect(find.byType(GalleryNav), findsOneWidget);
  });

  test('a child keeps the look made for children', () async {
    final kept = await settings({'room': 'original'});
    expect(roomOf(kept)?.key, 'original');
    kept.kidsMode = true;
    expect(roomOf(kept), isNull);
  });

  testWidgets('the places, the books and Today open and close', (tester) async {
    final kept = await settings({'room': 'original'});
    await start(tester, kept);
    Future<void> to(String place) async {
      await tester.tap(
        find.descendant(of: find.byType(RoomNav), matching: find.text(place)),
      );
      await tester.pumpAndSettle();
    }

    // Today is a poster here, and opens as a page.
    await tester.drag(find.byType(ListView).first, const Offset(0, -500));
    await tester.pumpAndSettle();
    await tester.tap(find.widgetWithText(Poster, 'Today'));
    await tester.pumpAndSettle();
    expect(find.byType(TodayScreen), findsOneWidget);
    await tester.pageBack();
    await tester.pumpAndSettle();
    expect(find.byType(RoomHome), findsOneWidget);

    await to('Search');
    await tester.enterText(find.byType(TextField), 'kings');
    await tester.pumpAndSettle();
    expect(find.text('Kings scoreboard'), findsOneWidget);

    await to('Bible');
    await tester.tap(find.textContaining(' 1').first);
    await tester.pumpAndSettle();
    expect(find.byType(RoomBooks), findsOneWidget);
    await tester.tap(find.text('Exodus'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('3'));
    await tester.pumpAndSettle();
    expect(find.byType(RoomBooks), findsNothing);
    expect(kept.lastPassage.chapter, 3);
    expect(find.byType(BookPicker), findsNothing);

    await to('You');
    expect(find.byTooltip('Settings'), findsOneWidget);
  });

  testWidgets('every theme fits a small phone with large letters', (
    tester,
  ) async {
    final kept = await settings({'room': 'original'});
    await start(tester, kept);
    tester.view.physicalSize = const Size(720, 1280);
    tester.view.devicePixelRatio = 2;
    tester.platformDispatcher.textScaleFactorTestValue = 1.6;
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
    for (final look in roomLooks) {
      kept.room = look.key;
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull, reason: look.key);
      expect(find.byType(RoomHome), findsOneWidget);
    }
  });
}
