import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:b4l_study_bible/data/bible_repository.dart';
import 'package:b4l_study_bible/data/user_data.dart';
import 'package:b4l_study_bible/settings.dart';
import 'package:b4l_study_bible/share/share_links.dart';
import 'package:b4l_study_bible/study/gallery_screen.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:sqlite3/sqlite3.dart';

import 'test_repository.dart';

void main() {
  late BibleRepository repository;
  setUpAll(() => repository = openTestRepository());
  tearDownAll(() => repository.close());

  test('reads a listed study, and skips what is not one', () {
    final s = Listed.fromJson({
      'id': 'abcdefghij',
      'title': 'Fear and faith',
      'intro': 'For anxious nights.',
      'steps': 7,
      'books': 'PSA  PHP',
      'follows': 3,
    })!;
    expect(s.books, ['PSA', 'PHP']);
    expect(s.steps, 7);
    expect(Listed.fromJson({'title': 'No id'}), isNull);
    expect(Listed.fromJson('nothing'), isNull);
  });

  test('the phone remembers which links it listed', () async {
    SharedPreferences.setMockInitialValues({});
    final settings = Settings(await SharedPreferences.getInstance());
    expect(settings.publicListed('abcdefghij'), isFalse);
    settings.setPublicListed('abcdefghij', true);
    expect(settings.publicListed('abcdefghij'), isTrue);
    settings.setPublicListed('abcdefghij', false);
    expect(settings.publicListed('abcdefghij'), isFalse);
  });

  testWidgets('lists, sorts, searches and reports public studies', (
    tester,
  ) async {
    SharedPreferences.setMockInitialValues({});
    final settings = Settings(await SharedPreferences.getInstance());
    final asked = <(String, bool, int)>[];
    final reports = <String>[];
    Future<({List<Listed> studies, bool more})> load({
      String q = '',
      bool popular = false,
      int from = 0,
    }) async {
      asked.add((q, popular, from));
      final all = [
        const Listed(
          id: 'abcdefghij',
          title: 'Fear and faith',
          intro: 'For anxious nights.',
          steps: 7,
          books: ['PSA', 'PHP'],
          follows: 42,
        ),
        const Listed(
          id: 'bcdefghijk',
          title: 'Forgiveness',
          intro: '',
          steps: 5,
          books: ['MAT'],
          follows: 1,
        ),
      ];
      return (
        studies: [
          for (final s in all)
            if (q.isEmpty || s.title.toLowerCase().contains(q.toLowerCase())) s,
        ],
        more: false,
      );
    }

    await tester.pumpWidget(
      MaterialApp(
        home: GalleryScreen(
          repository: repository,
          userData: UserData(sqlite3.openInMemory()),
          settings: settings,
          load: load,
          report: (id) async {
            reports.add(id);
            return true;
          },
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Fear and faith'), findsOneWidget);
    expect(find.text('Psalms'), findsOneWidget);
    expect(find.text('42 followers'), findsOneWidget);
    expect(find.text('1 follower'), findsOneWidget);

    await tester.tap(find.text('Most followed'));
    await tester.pumpAndSettle();
    expect(asked.last, ('', true, 0));

    await tester.enterText(find.byType(TextField), 'forgive');
    await tester.pump(const Duration(milliseconds: 400));
    await tester.pumpAndSettle();
    expect(asked.last.$1, 'forgive');
    expect(find.text('Fear and faith'), findsNothing);

    await tester.tap(find.text('Report'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Report').last);
    await tester.pumpAndSettle();
    expect(reports, ['bcdefghijk']);
    expect(find.text('Reported'), findsOneWidget);
  });

  testWidgets('an empty gallery says how to be the first', (tester) async {
    SharedPreferences.setMockInitialValues({});
    final settings = Settings(await SharedPreferences.getInstance());
    await tester.pumpWidget(
      MaterialApp(
        home: GalleryScreen(
          repository: repository,
          userData: UserData(sqlite3.openInMemory()),
          settings: settings,
          load: ({String q = '', bool popular = false, int from = 0}) async =>
              (studies: <Listed>[], more: false),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(
      find.textContaining('No one has listed a study yet'),
      findsOneWidget,
    );
  });
}
