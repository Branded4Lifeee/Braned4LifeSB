import 'package:flutter/material.dart';

import 'page/look.dart' show OwnLook;

/// Every colour of the dark look: warm black, gold and the ember of the fire
/// cross, as on the website. Change it here.
abstract final class Night {
  /// The page behind everything.
  static const deep = Color(0xFF0B0908);

  /// The bar along the foot.
  static const bar = Color(0xFF080606);
  static const raised = Color(0xFF1A1614);
  static const high = Color(0xFF26201C);
  static const line = Color(0xFF2F2824);
  static const gold = Color(0xFFDCB36A);
  static const ivory = Color(0xFFF2EBDF);
  static const mist = Color(0xFFA99E8F);

  /// The glow of the fire cross, for light behind things.
  static const ember = Color(0xFFD9742A);
}

/// The accent of the light look: the brown of a burned ember.
const emberBrown = Color(0xFF9A4A17);

/// Every colour of the woodsy look: bark, birch and the glow of a hot iron.
abstract final class Woodsy {
  /// The page behind everything.
  static const bark = Color(0xFF1B1510);

  /// The bar along the foot.
  static const bar = Color(0xFF14100C);
  static const raised = Color(0xFF2A2018);
  static const high = Color(0xFF3A2D21);
  static const line = Color(0xFF4A3A2A);
  static const outline = Color(0xFF8A7459);

  /// The accent: a branding iron just out of the fire.
  static const ember = Color(0xFFE48B45);
  static const birch = Color(0xFFF1E7D3);
  static const sawdust = Color(0xFFBFAE92);
  static const moss = Color(0xFFA3B87A);

  /// Rivers and lakes on a map.
  static const creek = Color(0xFF86A8A0);
}

/// The font of headings in the woodsy look: a sturdy slab serif.
const woodsyHeadings = 'ZillaSlab';

/// The page colour of the sepia look.
const sepiaPaper = Color(0xFFF4ECD8);

/// The font of headings and of scripture.
const serif = 'Spectral';

/// The font of headings in the look being shown.
String headingFont(BuildContext context) =>
    Theme.of(context).textTheme.displaySmall?.fontFamily ?? serif;

/// The clear typeface of the easy reading help.
const clearFont = 'AtkinsonHyperlegible';

/// Headings of the screening room: each theme has letters of its own.
typedef RoomFont = ({String family, FontWeight weight, double scale});

ThemeData appTheme(
  Brightness brightness, {
  Color? paper,
  bool woodsy = false,
  bool easy = false,
  bool contrast = false,
  bool black = false,
  OwnLook? own,
  RoomFont? headings,
}) {
  if (woodsy) brightness = Brightness.dark;
  if (own != null) brightness = own.dark ? Brightness.dark : Brightness.light;
  var scheme = ColorScheme.fromSeed(
    seedColor: own != null
        ? own.accent
        : woodsy
        ? const Color(0xFF5A7247)
        // Sepia keeps the blue it always had.
        : paper != null
        ? const Color(0xFF2B4A9B)
        : emberBrown,
    brightness: brightness,
    surface: paper,
  );
  if (own != null) {
    // Made from the reader's own picture.
    scheme = scheme.copyWith(
      primary: own.accent,
      onPrimary: own.base,
      secondaryContainer: own.raised,
      onSecondaryContainer: own.accent,
      surface: own.base,
      onSurface: own.text,
      onSurfaceVariant: own.muted,
      surfaceContainerLowest: own.base,
      surfaceContainerLow: own.surface,
      surfaceContainer: own.surface,
      surfaceContainerHigh: own.raised,
      outline: Color.lerp(own.line, own.muted, 0.5),
      outlineVariant: own.line,
    );
  } else if (woodsy) {
    scheme = scheme.copyWith(
      primary: Woodsy.ember,
      onPrimary: Woodsy.bark,
      secondary: Woodsy.moss,
      onSecondary: Woodsy.bark,
      tertiary: Woodsy.creek,
      secondaryContainer: Woodsy.high,
      onSecondaryContainer: Woodsy.ember,
      surface: Woodsy.bark,
      onSurface: Woodsy.birch,
      onSurfaceVariant: Woodsy.sawdust,
      surfaceContainerLowest: Woodsy.bar,
      surfaceContainerLow: Woodsy.raised,
      surfaceContainer: Woodsy.raised,
      surfaceContainerHigh: Woodsy.high,
      outline: Woodsy.outline,
      outlineVariant: Woodsy.line,
    );
  } else if (brightness == Brightness.dark) {
    scheme = scheme.copyWith(
      primary: Night.gold,
      onPrimary: Night.deep,
      secondaryContainer: Night.high,
      onSecondaryContainer: Night.gold,
      surface: Night.deep,
      onSurface: Night.ivory,
      onSurfaceVariant: Night.mist,
      surfaceContainerLowest: Night.bar,
      surfaceContainerLow: Night.raised,
      surfaceContainer: Night.raised,
      surfaceContainerHigh: Night.high,
      outline: const Color(0xFF5E5249),
      outlineVariant: Night.line,
    );
  } else if (paper == null) {
    // Ivory and ember brown.
    scheme = scheme.copyWith(
      primary: emberBrown,
      surface: const Color(0xFFFAF8F4),
      onSurface: const Color(0xFF1C1814),
      onSurfaceVariant: const Color(0xFF635B50),
      surfaceContainerLowest: const Color(0xFFF3EFE8),
      surfaceContainerLow: const Color(0xFFF3EFE8),
      outlineVariant: const Color(0xFFE3DDD2),
    );
  } else {
    // Sepia, unchanged.
    scheme = scheme.copyWith(
      primary: const Color(0xFF24398A),
      surface: paper,
      onSurface: const Color(0xFF161B30),
      onSurfaceVariant: const Color(0xFF565D78),
      surfaceContainerLowest: paper,
      surfaceContainerLow: const Color(0xFFEDE3CB),
      outlineVariant: const Color(0xFFD6C9A8),
    );
  }

  if (black && brightness == Brightness.dark) {
    // A dark pixel that is truly black costs no battery on most phones.
    scheme = scheme.copyWith(
      surface: Colors.black,
      surfaceContainerLowest: Colors.black,
      surfaceContainerLow: const Color(0xFF0B0908),
      surfaceContainer: const Color(0xFF0B0908),
      surfaceContainerHigh: const Color(0xFF16120F),
    );
  }

  if (contrast) {
    // Faint text as strong as the rest, and lines that can be seen.
    final dark = brightness == Brightness.dark;
    scheme = scheme.copyWith(
      onSurfaceVariant: Color.lerp(
        scheme.onSurfaceVariant,
        scheme.onSurface,
        0.7,
      ),
      outlineVariant: Color.lerp(
        scheme.outlineVariant,
        dark ? Colors.white : Colors.black,
        0.35,
      ),
      outline: scheme.onSurface,
    );
  }

  TextStyle heading(double size, [FontWeight weight = FontWeight.w600]) =>
      TextStyle(
        fontFamily: easy
            ? clearFont
            : headings != null
            ? headings.family
            : woodsy
            ? woodsyHeadings
            : serif,
        fontFamilyFallback: const ['B4LMarks'],
        fontSize: headings == null || easy ? size : size * headings.scale,
        fontWeight: headings == null || easy ? weight : headings.weight,
        height: 1.2,
        color: scheme.onSurface,
      );

  final hairline = BorderSide(
    color: scheme.outlineVariant,
    width: woodsy ? 1.2 : 0.8,
  );
  // Squarer corners, like cut boards, in the woodsy look.
  final corner = woodsy ? 5.0 : 14.0;
  final base = ThemeData(
    brightness: brightness,
    colorScheme: scheme,
    fontFamily: easy ? clearFont : null,
  );

  return ThemeData(
    fontFamily: easy ? clearFont : null,
    // Editors' brackets in some old texts that the other fonts lack.
    fontFamilyFallback: const ['B4LMarks'],
    colorScheme: scheme,
    scaffoldBackgroundColor: scheme.surface,
    textTheme: base.textTheme.copyWith(
      displaySmall: heading(40),
      headlineLarge: heading(36),
      headlineMedium: heading(30),
      headlineSmall: heading(25),
      titleLarge: heading(21),
    ),
    appBarTheme: AppBarTheme(
      backgroundColor: scheme.surface,
      surfaceTintColor: Colors.transparent,
      scrolledUnderElevation: 0,
      titleTextStyle: heading(20),
    ),
    listTileTheme: ListTileThemeData(
      titleTextStyle: heading(18, FontWeight.w400),
      subtitleTextStyle: base.textTheme.bodyMedium?.copyWith(
        fontSize: 13.5,
        height: 1.35,
        color: scheme.onSurfaceVariant,
      ),
      iconColor: scheme.primary,
    ),
    dividerTheme: DividerThemeData(
      color: scheme.outlineVariant,
      thickness: 0.8,
      space: 1,
    ),
    chipTheme: ChipThemeData(
      backgroundColor: Colors.transparent,
      selectedColor: scheme.primary.withValues(alpha: 0.16),
      checkmarkColor: scheme.primary,
      side: hairline,
      shape: woodsy
          ? RoundedRectangleBorder(borderRadius: BorderRadius.circular(6))
          : const StadiumBorder(),
    ),
    cardTheme: CardThemeData(
      elevation: 0,
      color: scheme.surfaceContainerLow,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(corner),
        // A faint gold rim, as on the website's cards.
        side: BorderSide(
          color: woodsy
              ? scheme.outlineVariant
              : Color.alphaBlend(
                  scheme.primary.withValues(alpha: 0.16),
                  scheme.outlineVariant,
                ),
          width: 0.8,
        ),
      ),
    ),
    bottomSheetTheme: BottomSheetThemeData(
      backgroundColor: scheme.surfaceContainerLow,
      surfaceTintColor: Colors.transparent,
      dragHandleColor: scheme.onSurfaceVariant.withValues(alpha: 0.45),
      dragHandleSize: const Size(40, 4),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(
          top: Radius.circular(woodsy ? 12 : 22),
        ),
      ),
    ),
    dialogTheme: DialogThemeData(
      backgroundColor: scheme.surfaceContainerLow,
      surfaceTintColor: Colors.transparent,
      titleTextStyle: heading(22),
      shape: woodsy
          ? RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(8),
              side: hairline,
            )
          : null,
    ),
    snackBarTheme: SnackBarThemeData(
      behavior: SnackBarBehavior.floating,
      backgroundColor: scheme.surfaceContainerHigh,
      contentTextStyle: base.textTheme.bodyMedium?.copyWith(
        color: scheme.onSurface,
      ),
      actionTextColor: scheme.primary,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(woodsy ? 6 : 14),
      ),
    ),
    progressIndicatorTheme: ProgressIndicatorThemeData(
      linearMinHeight: 2,
      linearTrackColor: scheme.outlineVariant,
    ),
    pageTransitionsTheme: const PageTransitionsTheme(
      builders: {TargetPlatform.android: FadeForwardsPageTransitionsBuilder()},
    ),
  );
}
