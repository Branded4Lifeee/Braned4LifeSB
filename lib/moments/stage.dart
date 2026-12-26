/// The dark room some of these pages open into, and the pieces they share.
library;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../data/bible_repository.dart';
import '../data/refs.dart';
import '../guide/help.dart';
import '../i18n/i18n.dart';
import '../theme.dart';
import '../ui/film.dart';
import '../ui/urgent_help.dart';
import '../voice/player.dart';
import '../voice/speech.dart';
import 'moments.dart';
import 'say.dart';

/// What the app's shell hands these pages: the phone's voice, and a way to
/// end whatever else is being heard.
abstract final class MomentHooks {
  static Speech? speech;
  static VoidCallback? quiet;

  /// Reads aloud, for the Listen room's pages.
  static ReadingPlayer? player;
}

const stageInk = Color(0xFFF6EEE2);
const stageSoft = Color(0xFFB9AA94);
const stageGold = Color(0xFFDCB36A);

/// Shows [page] once the content has been read, which is all but always
/// already done.
class WithMoments extends StatelessWidget {
  const WithMoments({super.key, required this.builder});

  final Widget Function(BuildContext context, Moments moments) builder;

  @override
  Widget build(BuildContext context) => FutureBuilder(
    initialData: Moments.now,
    future: Moments.load(),
    builder: (context, found) => switch (found.data) {
      final moments? => builder(context, moments),
      null => const SizedBox.shrink(),
    },
  );
}

/// The whole screen, one warm light, and a way out in the corner.
class Stage extends StatelessWidget {
  const Stage({
    super.key,
    required this.label,
    required this.child,
    this.foot = const [],
    this.night = false,
    this.behind,
    this.onClose,
  });

  final String label;
  final Widget child;

  /// The buttons within reach of a thumb.
  final List<Widget> foot;

  /// Dimmer still, for the middle of the night.
  final bool night;

  /// Drawn over the light and under everything else.
  final Widget? behind;
  final VoidCallback? onClose;

  @override
  Widget build(BuildContext context) {
    final ink = night ? const Color(0xFFCDBFA9) : stageInk;
    final ground = night ? const Color(0xFF050403) : const Color(0xFF0B0807);
    final outer = Theme.of(context);
    return Theme(
      data: ThemeData(
        brightness: Brightness.dark,
        fontFamily: outer.textTheme.bodyMedium?.fontFamily,
        colorScheme:
            ColorScheme.fromSeed(
              seedColor: stageGold,
              brightness: Brightness.dark,
            ).copyWith(
              primary: stageGold,
              onPrimary: const Color(0xFF1A0F0A),
              surface: ground,
              onSurface: ink,
              onSurfaceVariant: night ? const Color(0xFF94877A) : stageSoft,
            ),
      ),
      child: AnnotatedRegion<SystemUiOverlayStyle>(
        value: SystemUiOverlayStyle.light,
        child: Scaffold(
          backgroundColor: ground,
          body: Stack(
            fit: StackFit.expand,
            children: [
              IgnorePointer(
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    gradient: RadialGradient(
                      center: const Alignment(0, 1.15),
                      radius: 1.15,
                      colors: [
                        const Color(
                          0xFFD9742A,
                        ).withValues(alpha: night ? 0.12 : 0.34),
                        const Color(
                          0xFFD9742A,
                        ).withValues(alpha: night ? 0.03 : 0.1),
                        const Color(0x00D9742A),
                      ],
                      stops: const [0, 0.55, 1],
                    ),
                  ),
                ),
              ),
              ?behind,
              SafeArea(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.end,
                      children: [
                      const HelpButton(),
                      Padding(
                        padding: const EdgeInsets.fromLTRB(8, 6, 8, 0),
                        child: IconButton(
                          tooltip: t('Close'),
                          style: IconButton.styleFrom(
                            minimumSize: const Size.square(48),
                            backgroundColor: const Color(0x12FFFFFF),
                            foregroundColor: ink,
                          ),
                          icon: const Icon(Icons.close),
                          onPressed:
                              onClose ?? () => Navigator.of(context).pop(),
                        ),
                      ),
                      ],
                    ),
                    Expanded(
                      child: Semantics(
                        label: label,
                        explicitChildNodes: true,
                        child: child,
                      ),
                    ),
                    if (foot.isNotEmpty)
                      Padding(
                        padding: const EdgeInsets.fromLTRB(16, 8, 16, 20),
                        child: Wrap(
                          alignment: WrapAlignment.center,
                          crossAxisAlignment: WrapCrossAlignment.center,
                          spacing: 10,
                          runSpacing: 10,
                          children: foot,
                        ),
                      ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// A round-ended button on the dark stage.
class Pill extends StatelessWidget {
  const Pill(
    this.text, {
    super.key,
    required this.onTap,
    this.main = false,
    this.on = false,
  });

  final String text;
  final VoidCallback? onTap;

  /// Filled, for the one that matters most.
  final bool main;

  /// Whether what it switches is on.
  final bool on;

  @override
  Widget build(BuildContext context) {
    final style = ButtonStyle(
      minimumSize: const WidgetStatePropertyAll(Size(64, 52)),
      padding: const WidgetStatePropertyAll(
        EdgeInsets.symmetric(horizontal: 24),
      ),
      shape: const WidgetStatePropertyAll(StadiumBorder()),
      textStyle: WidgetStatePropertyAll(
        TextStyle(
          fontFamily: Theme.of(context).textTheme.bodyMedium?.fontFamily,
          fontSize: 16,
          fontWeight: main ? FontWeight.w600 : FontWeight.w400,
        ),
      ),
    );
    return main
        ? FilledButton(style: style, onPressed: onTap, child: Text(text))
        : OutlinedButton(
            style: style.copyWith(
              foregroundColor: WidgetStatePropertyAll(
                Theme.of(context).colorScheme.onSurface,
              ),
              backgroundColor: WidgetStatePropertyAll(
                stageGold.withValues(alpha: on ? 0.24 : 0.1),
              ),
              side: WidgetStatePropertyAll(
                BorderSide(color: stageGold.withValues(alpha: on ? 1 : 0.45)),
              ),
            ),
            onPressed: onTap,
            child: Text(text),
          );
  }
}

/// Its child in the middle of the room, scrolling when it is too tall.
class Middle extends StatelessWidget {
  const Middle({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, box) => SingleChildScrollView(
      padding: const EdgeInsets.symmetric(horizontal: 24),
      child: ConstrainedBox(
        constraints: BoxConstraints(minHeight: box.maxHeight),
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 620),
            child: child,
          ),
        ),
      ),
    ),
  );
}

/// Comes up out of the dark each time its key changes.
class Arrive extends StatelessWidget {
  const Arrive({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) => !filmMotion(context)
      ? child
      : TweenAnimationBuilder<double>(
          tween: Tween(begin: 0, end: 1),
          duration: const Duration(milliseconds: 700),
          curve: const Cubic(0.22, 1, 0.36, 1),
          builder: (context, at, child) => Opacity(
            opacity: at,
            child: Transform.translate(
              offset: Offset(0, 18 * (1 - at)),
              child: child,
            ),
          ),
          child: child,
        );
}

/// The crisis line, always the first thing on a page for a hard moment. One
/// tap opens the numbers; [open] shows them at once.
class HelpFirst extends StatefulWidget {
  const HelpFirst({super.key, this.open = false});

  final bool open;

  @override
  State<HelpFirst> createState() => _HelpFirstState();
}

class _HelpFirstState extends State<HelpFirst> {
  var _asked = false;

  @override
  Widget build(BuildContext context) {
    if (widget.open || _asked) return const UrgentHelpCard();
    final scheme = Theme.of(context).colorScheme;
    return Material(
      color: scheme.primary.withValues(alpha: 0.14),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: BorderSide(color: scheme.primary.withValues(alpha: 0.7)),
      ),
      child: InkWell(
        customBorder: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
        ),
        onTap: () => setState(() => _asked = true),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                t('In danger, or thinking of hurting yourself?'),
                style: TextStyle(
                  fontWeight: FontWeight.w700,
                  color: scheme.onSurface,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                t('Reach a person now'),
                style: TextStyle(
                  fontWeight: FontWeight.w600,
                  color: scheme.primary,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// One verse from the app's own Bible with its name under it, which closes
/// the page and opens the verse in the reader.
class VerseWords extends StatelessWidget {
  const VerseWords(
    this.verse, {
    super.key,
    required this.repository,
    this.big = false,
  });

  /// Such as "PSA 23:1".
  final String verse;
  final BibleRepository repository;

  /// Large and centred, for the dark stage.
  final bool big;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final place = resolveRef(repository, verse);
    return Column(
      crossAxisAlignment: big
          ? CrossAxisAlignment.center
          : CrossAxisAlignment.start,
      children: [
        Text(
          wordsAt(repository, verse),
          textAlign: big ? TextAlign.center : TextAlign.start,
          style: TextStyle(
            fontFamily: 'Spectral',
            fontSize: big ? 25 : 18,
            height: 1.5,
            color: scheme.onSurface,
          ),
        ),
        TextButton(
          style: TextButton.styleFrom(
            padding: EdgeInsets.symmetric(horizontal: big ? 16 : 0),
            minimumSize: const Size(48, 48),
          ),
          onPressed: place == null
              ? null
              : () => Navigator.of(context).pop(place),
          child: Text(placed(repository, verse)),
        ),
      ],
    );
  }
}

/// Opens [page] over this one. A verse chosen there closes this page too and
/// goes on to the reader.
Future<void> openOver(BuildContext context, Widget page) async {
  final picked = await Navigator.of(
    context,
  ).push<Passage>(MaterialPageRoute(builder: (_) => page));
  if (picked != null && context.mounted) Navigator.of(context).pop(picked);
}

/// A large serif line on the stage.
TextStyle stageTitle(BuildContext context, [double size = 32]) => TextStyle(
  fontFamily: headingFont(context),
  fontSize: size,
  height: 1.2,
  color: Theme.of(context).colorScheme.onSurface,
);

/// The words of these pages that are content rather than menu.
TextStyle proseOf(BuildContext context) => TextStyle(
  fontFamily: 'Spectral',
  fontSize: 17,
  height: 1.55,
  color: Theme.of(context).colorScheme.onSurface,
);

/// Smaller and fainter, for what is good to know.
TextStyle quietOf(BuildContext context) => TextStyle(
  fontSize: 14,
  height: 1.45,
  color: Theme.of(context).colorScheme.onSurfaceVariant,
);

/// Closes the page and opens [ref] in the reader.
void openVerse(BuildContext context, BibleRepository repository, String ref) =>
    Navigator.of(context).pop(resolveRef(repository, ref));
