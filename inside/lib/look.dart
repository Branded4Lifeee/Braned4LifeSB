import 'package:flutter/material.dart';

import 'bible.dart';
import 'keep.dart';
import 'vault.dart';
import 'voice.dart';

const deep = Color(0xFF0B0908);
const raised = Color(0xFF1A1614);
const line = Color(0xFF2F2824);
const gold = Color(0xFFDCB36A);
const ivory = Color(0xFFF2EBDF);
const mist = Color(0xFFB9AE9F);
const ember = Color(0xFFD9742A);

ThemeData look() {
  final scheme =
      ColorScheme.fromSeed(
        seedColor: ember,
        brightness: Brightness.dark,
      ).copyWith(
        surface: deep,
        onSurface: ivory,
        onSurfaceVariant: mist,
        primary: gold,
        onPrimary: deep,
        outlineVariant: line,
      );
  return ThemeData(
    colorScheme: scheme,
    scaffoldBackgroundColor: deep,
    fontFamily: 'Atkinson',
    appBarTheme: const AppBarTheme(
      backgroundColor: deep,
      surfaceTintColor: Colors.transparent,
      titleTextStyle: TextStyle(
        fontFamily: 'Spectral',
        fontSize: 22,
        fontWeight: FontWeight.w600,
        color: ivory,
      ),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        minimumSize: const Size(64, 52),
        textStyle: const TextStyle(
          fontFamily: 'Atkinson',
          fontSize: 17,
          fontWeight: FontWeight.w700,
        ),
      ),
    ),
    inputDecorationTheme: const InputDecorationTheme(
      filled: true,
      fillColor: raised,
      border: OutlineInputBorder(
        borderRadius: BorderRadius.all(Radius.circular(14)),
        borderSide: BorderSide.none,
      ),
    ),
    navigationBarTheme: const NavigationBarThemeData(
      backgroundColor: raised,
      indicatorColor: Color(0xFF3A2D21),
    ),
  );
}

TextStyle title(double size) => TextStyle(
  fontFamily: 'Spectral',
  fontSize: size,
  height: 1.08,
  fontWeight: FontWeight.w600,
  color: ivory,
);

const quiet = TextStyle(color: mist, height: 1.45);

/// What every page needs.
class Inside extends InheritedWidget {
  const Inside({
    super.key,
    required this.bible,
    required this.paths,
    required this.keep,
    required this.vault,
    required this.voice,
    required super.child,
  });

  final Bible bible;
  final List<Path> paths;
  final Keep keep;
  final Vault vault;
  final Voice voice;

  static Inside of(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<Inside>()!;

  @override
  bool updateShouldNotify(Inside old) => false;
}

/// An engraving that runs into the page, with words over its foot.
class Scene extends StatelessWidget {
  const Scene({
    super.key,
    required this.art,
    required this.children,
    this.height = 340,
  });

  final int art;
  final double height;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) => Stack(
    children: [
      Positioned.fill(
        child: ExcludeSemantics(
          child: Image.asset(
            'assets/art/${'$art'.padLeft(3, '0')}.webp',
            fit: BoxFit.cover,
            alignment: const Alignment(0, -0.5),
            errorBuilder: (_, _, _) => const SizedBox(),
          ),
        ),
      ),
      const Positioned.fill(
        child: DecoratedBox(
          decoration: BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.topCenter,
              end: Alignment.bottomCenter,
              stops: [0, 0.3, 0.75, 1],
              colors: [
                Color(0x660B0908),
                Color(0x330B0908),
                Color(0xE60B0908),
                deep,
              ],
            ),
          ),
        ),
      ),
      // Grows with the words, so large type is never cut.
      Container(
        constraints: BoxConstraints(minHeight: height),
        width: double.infinity,
        alignment: Alignment.bottomLeft,
        padding: const EdgeInsets.fromLTRB(20, 120, 20, 8),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: children,
        ),
      ),
    ],
  );
}

/// A large thing to tap.
class Slab extends StatelessWidget {
  const Slab({
    super.key,
    required this.name,
    this.under,
    this.trailing = const Icon(Icons.arrow_forward, color: gold),
    this.onTap,
    this.share,
  });

  final String name;
  final String? under;
  final Widget? trailing;
  final VoidCallback? onTap;

  /// How far along, from 0 to 1.
  final double? share;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.fromLTRB(16, 0, 16, 10),
    child: Material(
      color: raised,
      borderRadius: BorderRadius.circular(16),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.all(18),
              child: Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(name, style: title(22)),
                        if (under case final under?)
                          Padding(
                            padding: const EdgeInsets.only(top: 6),
                            child: Text(under, style: quiet),
                          ),
                      ],
                    ),
                  ),
                  if (trailing case final trailing?) ...[
                    const SizedBox(width: 12),
                    trailing,
                  ],
                ],
              ),
            ),
            if (share case final share?)
              LinearProgressIndicator(
                value: share,
                minHeight: 3,
                backgroundColor: line,
              ),
          ],
        ),
      ),
    ),
  );
}

Future<bool> sure(
  BuildContext context,
  String title,
  String text,
  String yes,
) async =>
    await showDialog<bool>(
      context: context,
      builder: (dialog) => AlertDialog(
        title: Text(title),
        content: Text(text),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialog, false),
            child: const Text('No'),
          ),
          TextButton(
            onPressed: () => Navigator.pop(dialog, true),
            child: Text(yes),
          ),
        ],
      ),
    ) ??
    false;
