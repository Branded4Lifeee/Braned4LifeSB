import 'dart:io' show Platform;
import 'dart:math';

import 'package:flutter/material.dart';

import 'backdrop.dart';

/// Sparks drifting up from a fire below the screen: a few dozen glowing motes
/// that sway, flicker and fade, drawn over the page without catching touches.
/// They hold still when the phone asks for less motion, and in tests.
class Embers extends StatefulWidget {
  const Embers({super.key, required this.colour});

  final Color colour;

  /// Tests run without them, since an endless animation never settles.
  static final bool _testing = Platform.environment.containsKey('FLUTTER_TEST');

  static bool on(BuildContext context) =>
      !_testing && Backdrop.animate && !MediaQuery.disableAnimationsOf(context);

  @override
  State<Embers> createState() => _EmbersState();
}

class _Spark {
  _Spark(Random r, {required bool anywhere}) {
    x = r.nextDouble();
    y = anywhere ? r.nextDouble() : 1.02;
    radius = 0.8 + r.nextDouble() * 2.2;
    rise = 0.012 + r.nextDouble() * 0.03;
    sway = 6 + r.nextDouble() * 22;
    phase = r.nextDouble() * pi * 2;
    life = 7 + r.nextDouble() * 9;
    age = anywhere ? r.nextDouble() * 6 : 0;
  }

  late double x, y, radius, rise, sway, phase, life, age;
}

class _EmbersState extends State<Embers> with SingleTickerProviderStateMixin {
  final _random = Random();
  late final List<_Spark> _sparks = List.generate(
    22,
    (_) => _Spark(_random, anywhere: true),
  );
  late final _ticker = createTicker(_tick);
  final _clock = ValueNotifier<int>(0);
  Duration _last = Duration.zero;

  void _tick(Duration now) {
    // Thirty frames a second is plenty for drifting sparks and halves the work.
    if ((now - _last).inMilliseconds < 30) return;
    final dt = min(0.05, (now - _last).inMicroseconds / 1e6);
    _last = now;
    for (var i = 0; i < _sparks.length; i++) {
      final s = _sparks[i];
      s.age += dt;
      s.y -= s.rise * dt;
      if (s.age >= s.life || s.y < -0.03) {
        _sparks[i] = _Spark(_random, anywhere: false);
      }
    }
    _clock.value++;
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final move = Embers.on(context);
    if (move && !_ticker.isActive) {
      _last = Duration.zero;
      _ticker.start();
    } else if (!move && _ticker.isActive) {
      _ticker.stop();
    }
  }

  @override
  void dispose() {
    _ticker.dispose();
    _clock.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (!Embers.on(context)) {
      return const SizedBox.shrink();
    }
    return IgnorePointer(
      child: RepaintBoundary(
        child: CustomPaint(
          size: Size.infinite,
          painter: _Sparks(_sparks, widget.colour, _clock),
        ),
      ),
    );
  }
}

class _Sparks extends CustomPainter {
  _Sparks(this.sparks, this.colour, Listenable clock) : super(repaint: clock);

  final List<_Spark> sparks;
  final Color colour;

  @override
  void paint(Canvas canvas, Size size) {
    for (final s in sparks) {
      final t = (s.age / s.life).clamp(0.0, 1.0);
      final flicker = 0.55 + 0.45 * sin(s.phase * 3 + s.age * 7);
      final alpha = (sin(pi * t) * flicker).clamp(0.0, 1.0) * 0.6;
      if (alpha <= 0.01) continue;
      final centre = Offset(
        s.x * size.width + sin(s.phase + s.age * 0.9) * s.sway,
        s.y * size.height,
      );
      final r = s.radius * (1 - t * 0.4);
      // Plain circles in one colour each: a soft halo and a bright core.
      // A gradient per spark meant thirty new shaders on every frame.
      _halo.color = colour.withValues(alpha: alpha * 0.16);
      canvas.drawCircle(centre, r * 4, _halo);
      _core.color = Color.lerp(
        const Color(0xFFFFECC8),
        colour,
        0.35,
      )!.withValues(alpha: alpha);
      canvas.drawCircle(centre, r * 1.1, _core);
    }
  }

  static final _halo = Paint()..blendMode = BlendMode.plus;
  static final _core = Paint()..blendMode = BlendMode.plus;

  @override
  bool shouldRepaint(_Sparks old) => false;
}
