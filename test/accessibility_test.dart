import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:b4l_study_bible/mine/accessibility_screen.dart';
import 'package:b4l_study_bible/reading_font.dart';
import 'package:b4l_study_bible/settings.dart';
import 'package:b4l_study_bible/settings_scope.dart';
import 'package:b4l_study_bible/theme.dart';
import 'package:b4l_study_bible/ui/access.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  Future<Settings> fresh([Map<String, Object> saved = const {}]) async {
    SharedPreferences.setMockInitialValues(saved);
    return Settings(await SharedPreferences.getInstance());
  }

  test('one switch turns every help on and off', () async {
    final settings = await fresh();
    expect(settings.allAccess, isFalse);
    settings.allAccess = true;
    expect([
      settings.easyReading,
      settings.biggerText,
      settings.strongContrast,
      settings.calmMotion,
    ], everyElement(isTrue));
    settings.calmMotion = false;
    expect(settings.allAccess, isFalse);
    settings.allAccess = false;
    expect(settings.easyReading, isFalse);
  });

  test('easy reading sets the whole app in the clear typeface', () {
    final theme = appTheme(Brightness.dark, easy: true);
    expect(theme.textTheme.titleLarge?.fontFamily, clearFont);
    expect(theme.textTheme.bodyMedium?.fontFamily, clearFont);
    expect(appTheme(Brightness.dark).textTheme.titleLarge?.fontFamily, serif);
  });

  test('stronger contrast brings quiet text close to the main text', () {
    final plain = appTheme(Brightness.light).colorScheme;
    final strong = appTheme(Brightness.light, contrast: true).colorScheme;
    expect(strong.onSurface, plain.onSurface);
    expect(strong.onSurfaceVariant, isNot(plain.onSurfaceVariant));
    double gap(ColorScheme s) =>
        (s.onSurfaceVariant.computeLuminance() - s.onSurface.computeLuminance())
            .abs();
    expect(gap(strong), lessThan(gap(plain)));
  });

  testWidgets('the helps reach text size, motion and the reading font', (
    tester,
  ) async {
    final settings = await fresh({
      'easyReading': true,
      'biggerText': true,
      'calmMotion': true,
    });
    late BuildContext inside;
    await tester.pumpWidget(
      SettingsScope(
        settings: settings,
        child: MediaQuery(
          data: const MediaQueryData(),
          child: Access(
            settings: settings,
            child: Builder(
              builder: (context) {
                inside = context;
                return const SizedBox();
              },
            ),
          ),
        ),
      ),
    );
    expect(MediaQuery.textScalerOf(inside).scale(10), closeTo(13, 0.01));
    expect(MediaQuery.disableAnimationsOf(inside), isTrue);
    expect(readingFamily(inside), clearFont);
    expect(readingSpacing(inside), greaterThanOrEqualTo(1.25));
    expect(readingRoom(inside).letters, greaterThan(0));
  });

  testWidgets('the page turns everything on at once', (tester) async {
    final settings = await fresh();
    await tester.pumpWidget(
      MaterialApp(
        home: SettingsScope(
          settings: settings,
          child: AccessibilityScreen(settings: settings),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Turn everything below on at once'), findsOneWidget);
    await tester.tap(find.byKey(const ValueKey('access.all')));
    await tester.pumpAndSettle();
    expect(settings.allAccess, isTrue);
    expect(find.text('Everything below is on'), findsOneWidget);
    await tester.scrollUntilVisible(
      find.byKey(const ValueKey('access.calm')),
      200,
      scrollable: find.byType(Scrollable).first,
    );
    await tester.tap(find.byKey(const ValueKey('access.calm')));
    await tester.pumpAndSettle();
    expect(settings.calmMotion, isFalse);
    expect(settings.easyReading, isTrue);
  });
}
