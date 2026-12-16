import 'dart:io';

import 'package:flutter/material.dart';

import 'backdrop.dart';
import 'gallery.dart';

/// Whether endless or entrance motion may run: not in tests (an endless
/// animation never settles), not while the phone asks for less motion.
bool filmMotion(BuildContext context) =>
    !_testing && Backdrop.animate && !MediaQuery.disableAnimationsOf(context);

final bool _testing = Platform.environment.containsKey('FLUTTER_TEST');

/// A large serif line whose letters rise one after another, as the website's
/// greeting on Today.
class RiseLetters extends StatefulWidget {
  const RiseLetters(this.text, {super.key, this.size});

  final String text;

  /// The size of the letters; by default about an eighth of the width.
  final double? size;

  @override
  State<RiseLetters> createState() => _RiseLettersState();
}

class _RiseLettersState extends State<RiseLetters>
    with SingleTickerProviderStateMixin {
  late final _run = AnimationController(vsync: this);

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_run.isAnimating || _run.value > 0) return;
    if (!filmMotion(context)) {
      _run.value = 1;
      return;
    }
    // Each letter takes 0.9 s and the next starts 38 ms after it.
    _run.duration = Duration(milliseconds: 900 + 38 * widget.text.length);
    _run.forward();
  }

  @override
  void dispose() {
    _run.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final width = MediaQuery.sizeOf(context).width;
    final style = galleryTitle(
      context,
      widget.size ?? (width * 0.12).clamp(36.0, 64.0),
    ).copyWith(fontWeight: FontWeight.w400, height: 1.05);
    final letters = widget.text.characters.toList();
    final total = _run.duration?.inMilliseconds;
    return Semantics(
      label: widget.text,
      header: true,
      child: ExcludeSemantics(
        child: AnimatedBuilder(
          animation: _run,
          builder: (context, _) => Wrap(
            children: [
              for (final (i, letter) in letters.indexed)
                Builder(
                  builder: (context) {
                    final v = total == null
                        ? 1.0
                        : const Cubic(0.22, 1, 0.36, 1).transform(
                            ((_run.value * total - 38 * i) / 900).clamp(
                              0.0,
                              1.0,
                            ),
                          );
                    return Opacity(
                      opacity: v,
                      child: Transform.translate(
                        offset: Offset(0, style.fontSize! * 0.45 * (1 - v)),
                        child: Text(letter == ' ' ? ' ' : letter, style: style),
                      ),
                    );
                  },
                ),
            ],
          ),
        ),
      ),
    );
  }
}

/// A slow drift and push-in on a picture (Ken Burns), as the website's
/// film-still pictures: 28 s one way, then back.
class Drift extends StatefulWidget {
  const Drift({super.key, required this.child});

  final Widget child;

  @override
  State<Drift> createState() => _DriftState();
}

class _DriftState extends State<Drift> with SingleTickerProviderStateMixin {
  late final _run = AnimationController(
    vsync: this,
    duration: const Duration(seconds: 28),
  );

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (filmMotion(context)) {
      if (!_run.isAnimating) _run.repeat(reverse: true);
    } else {
      _run.stop();
    }
  }

  @override
  void dispose() {
    _run.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => ClipRect(
    child: AnimatedBuilder(
      animation: _run,
      builder: (context, child) {
        final v = Curves.easeInOut.transform(_run.value);
        return FractionalTranslation(
          translation: Offset(-0.03 * v, 0.02 * v),
          child: Transform.scale(scale: 1 + 0.16 * v, child: child),
        );
      },
      child: widget.child,
    ),
  );
}
