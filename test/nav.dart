import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:b4l_study_bible/ui/gallery_nav.dart';

/// The bar's names before the redesign, still used by older tests.
const _renamed = {'Read': 'Bible', 'Yours': 'You'};

/// Taps a place in the bar at the foot.
Future<void> goTo(WidgetTester tester, String tab) async {
  await tester.tap(
    find.descendant(
      of: find.byType(GalleryNav),
      matching: find.text(_renamed[tab] ?? tab),
    ),
  );
  await tester.pumpAndSettle();
}

/// Scrolls [target] into view, then taps it.
Future<void> reach(WidgetTester tester, Finder target) async {
  // Long lists are only built as far as they have been scrolled.
  if (target.evaluate().isEmpty) {
    await tester.scrollUntilVisible(
      target,
      300,
      scrollable: find
          .byWidgetPredicate(
            (w) =>
                w is Scrollable &&
                w.axisDirection == AxisDirection.down,
          )
          .last,
    );
  }
  await Scrollable.ensureVisible(tester.element(target), alignment: 0.5);
  await tester.pumpAndSettle();
  await tester.tap(target);
  await tester.pumpAndSettle();
}

/// The door and the section each way of studying is in.
const _doors = {
  'Topics': ('Study', 'Words'),
  'Connections': ('Study', 'Dig deeper'),
  'How are you?': ('Hard times', 'Right now'),
  'Library': ('Study', 'Books and plans'),
};

/// Opens one of the ways of studying from its door in Explore.
Future<void> openStudy(WidgetTester tester, String band) async {
  final (door, section) = _doors[band]!;
  await openDoor(tester, door, section);
  await reach(tester, find.text(band));
}

/// Opens one section behind a door of Explore.
Future<void> openDoor(WidgetTester tester, String door, String section) async {
  await goTo(tester, 'Explore');
  await reach(tester, find.text(door));
  await tester.ensureVisible(find.widgetWithText(ChoiceChip, section));
  await tester.pumpAndSettle();
  await tester.tap(find.widgetWithText(ChoiceChip, section));
  await tester.pumpAndSettle();
}

/// The pages behind the gear on Yours.
const _behindGear = {
  'Home screen widgets',
  'Offline downloads',
  'Back up and restore',
  'Sync between devices',
  'How to use the app',
  'About',
};

/// The tab of You that lists each page.
const _youTabs = {
  'Notes and highlights': 'Notes',
  'Reading lists': 'Notes',
  'Reading plans': 'Plans',
  'Your Bible at a glance': 'Plans',
  'Prayer journal': 'Prayer',
  'Sermon notes': 'Prayer',
  'Your studies': 'Studies',
  'Your year': 'Studies',
};

/// Opens one of the pages listed on You, or behind its gear.
Future<void> openMine(WidgetTester tester, String row) async {
  await goTo(tester, 'You');
  if (_behindGear.contains(row)) {
    await tester.tap(find.byTooltip('Settings'));
    await tester.pumpAndSettle();
  } else if (_youTabs[row] case final tab?) {
    await youTab(tester, tab);
  }
  await reach(tester, find.text(row));
}

/// Picks one of the tabs on You.
Future<void> youTab(WidgetTester tester, String tab) async {
  await tester.tap(find.text(tab).first);
  await tester.pumpAndSettle();
}

/// Scrolls [target] into sight, then taps it: the chapter's title card can
/// push the first verses below the fold on a short test screen.
Future<void> tapIn(WidgetTester tester, Finder target) async {
  await tester.ensureVisible(target);
  await tester.pumpAndSettle();
  await tester.tap(target);
}
