/// The weather of the chapter: a sky behind the page that turns with the verse
/// being read, as the website's SkyLayer. Two washes of colour cross-fade, and
/// rain, stars, sparks or dust move on one small layer at 30 frames a second.
library;

import 'dart:math';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/scheduler.dart';

import '../ui/film.dart';

/// Top, middle and foot of each sky, on dark and on light pages, and where the
/// middle stands.
const _wash = <String, (List<int>, List<int>, double)>{
  'day': (
    [0xFF10243A, 0xFF0C1620, 0xFF0B0F12],
    [0xFFCFE6F7, 0xFFEAF3F6, 0xFFF8F6EE],
    0.6,
  ),
  'dawn': (
    [0xFF1A1730, 0xFF3A1F2C, 0xFF6B3420],
    [0xFFDCD8EE, 0xFFF7DFD2, 0xFFFBE3B8],
    0.55,
  ),
  'dusk': (
    [0xFF141430, 0xFF35203A, 0xFF5A2A26],
    [0xFFCFCBE4, 0xFFEFD3CF, 0xFFF6D9B6],
    0.6,
  ),
  'night': (
    [0xFF050816, 0xFF080C1C, 0xFF0B0E18],
    [0xFFC3CBE2, 0xFFDDE2EE, 0xFFEBECF0],
    0.6,
  ),
  'dark': (
    [0xFF020203, 0xFF040304, 0xFF060507],
    [0xFFC4C1C3, 0xFFD0CCCE, 0xFFDBD8D8],
    0.5,
  ),
  'rain': (
    [0xFF0C141B, 0xFF121B22, 0xFF0C1114],
    [0xFFC6D1D8, 0xFFDFE5E7, 0xFFECEEED],
    0.6,
  ),
  'storm': (
    [0xFF07090F, 0xFF10141D, 0xFF0A0D13],
    [0xFFB3BCC7, 0xFFD0D6DC, 0xFFE4E6E7],
    0.6,
  ),
  'sea': (
    [0xFF0A1622, 0xFF0A2130, 0xFF06262F],
    [0xFFD8E9F0, 0xFFC6E0E4, 0xFFB5D6D8],
    0.55,
  ),
  'fire': (
    [0xFF0F0605, 0xFF2A0D06, 0xFF5A1E08],
    [0xFFF4E4D6, 0xFFF6D3B6, 0xFFF2B98A],
    0.55,
  ),
  'dust': (
    [0xFF1D150B, 0xFF2C1F0F, 0xFF33240F],
    [0xFFF3E7CD, 0xFFEFDCB4, 0xFFE8CF9C],
    0.55,
  ),
  'glory': (
    [0xFF6B5324, 0xFF251A0B, 0xFF0E0A06],
    [0xFFFFF3C8, 0xFFFAEDCF, 0xFFF8F3E6],
    0.5,
  ),
};

const _many = {
  'rain': 80,
  'storm': 110,
  'night': 70,
  'fire': 34,
  'dust': 40,
  'glory': 30,
  'sea': 26,
};

class SkyLayer extends StatelessWidget {
  const SkyLayer({super.key, required this.sky});

  /// The kind of sky; empty for none.
  final String sky;

  @override
  Widget build(BuildContext context) {
    final dark = Theme.of(context).brightness == Brightness.dark;
    final still = MediaQuery.disableAnimationsOf(context);
    return IgnorePointer(
      child: RepaintBoundary(
        child: AnimatedSwitcher(
          duration: still ? Duration.zero : const Duration(milliseconds: 1800),
          layoutBuilder: (now, before) =>
              Stack(fit: StackFit.expand, children: [...before, ?now]),
          child: _wash[sky] == null
              ? const SizedBox.expand(key: ValueKey(''))
              : _Sky(sky, dark: dark, key: ValueKey('$sky.$dark')),
        ),
      ),
    );
  }
}

class _Sky extends StatelessWidget {
  const _Sky(this.kind, {super.key, required this.dark});

  final String kind;
  final bool dark;

  @override
  Widget build(BuildContext context) {
    final (night, day, middle) = _wash[kind]!;
    final colors = [
      for (final c in dark ? night : day) Color(c).withValues(alpha: 0.86),
    ];
    return DecoratedBox(
      decoration: BoxDecoration(
        gradient: kind == 'glory'
            ? RadialGradient(
                center: Alignment.topCenter,
                radius: 1.3,
                colors: colors,
                stops: const [0, 0.6, 1],
              )
            : LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                colors: colors,
                stops: [0, middle, 1],
              ),
      ),
      child: _many.containsKey(kind) && filmMotion(context)
          ? RepaintBoundary(child: _Moving(kind, dark: dark))
          : null,
    );
  }
}

class _Bit {
  _Bit(Random r)
    : x = r.nextDouble(),
      y = r.nextDouble(),
      z = 0.35 + r.nextDouble() * 0.65,
      p = r.nextDouble() * 6.3;

  double x;
  double y;

  /// How near it is.
  final double z;

  /// Its own time.
  double p;
}

class _Moving extends StatefulWidget {
  const _Moving(this.kind, {required this.dark});

  final String kind;
  final bool dark;

  @override
  State<_Moving> createState() => _MovingState();
}

class _MovingState extends State<_Moving> with SingleTickerProviderStateMixin {
  final _random = Random();
  late final _bits = [
    for (var i = 0; i < _many[widget.kind]!; i++) _Bit(_random),
  ];
  final _frame = ValueNotifier(0);
  late final Ticker _ticker = createTicker(_tick)..start();
  var _then = Duration.zero;
  var _flash = 0.0;

  @override
  void initState() {
    super.initState();
    _ticker;
  }

  void _tick(Duration now) {
    if ((now - _then).inMilliseconds < 31) return;
    final dt = min(0.06, (now - _then).inMicroseconds / 1e6);
    _then = now;
    final kind = widget.kind;
    if (kind == 'storm') {
      if (_flash <= 0 && _random.nextDouble() < dt / 9) _flash = 0.5;
      if (_flash > 0) _flash -= dt * 1.4;
    }
    // Places are parts of the screen, so speeds are parts of it each second.
    for (final b in _bits) {
      b.p += dt;
      switch (kind) {
        case 'rain' || 'storm':
          final speed = (kind == 'storm' ? 1.5 : 1.0) * b.z;
          b.y += speed * dt;
          b.x -= speed * dt * (kind == 'storm' ? 0.5 : 0.16);
          if (b.y > 1.03) {
            b.x = _random.nextDouble() * 1.3;
            b.y = -0.04;
          }
        case 'fire':
          b.y -= 0.11 * b.z * dt;
          b.x += sin(b.p * 2) * 0.001;
          if (b.y < -0.02) {
            b.x = _random.nextDouble();
            b.y = 1.02;
          }
        case 'dust':
          b.x += 0.16 * b.z * dt;
          if (b.x > 1.02) b.x = -0.02;
        case 'glory':
          b.y += 0.022 * b.z * dt;
          if (b.y > 1.02) b.y = -0.02;
      }
    }
    _frame.value++;
  }

  @override
  void dispose() {
    _ticker.dispose();
    _frame.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => CustomPaint(
    size: Size.infinite,
    painter: _BitsPainter(
      _bits,
      widget.kind,
      widget.dark,
      () => _flash,
      _frame,
    ),
  );
}

class _BitsPainter extends CustomPainter {
  _BitsPainter(this.bits, this.kind, this.dark, this.flash, Listenable frame)
    : super(repaint: frame);

  final List<_Bit> bits;
  final String kind;
  final bool dark;
  final double Function() flash;

  @override
  void paint(Canvas canvas, Size size) {
    final (w, h) = (size.width, size.height);
    final paint = Paint();
    final ink = dark ? const Color(0xFFFFFFFF) : const Color(0xFF283C50);
    if (kind == 'rain' || kind == 'storm') {
      final light = flash();
      if (light > 0) {
        canvas.drawRect(
          Offset.zero & size,
          Paint()
            ..color = const Color(
              0xFFD2E1FF,
            ).withValues(alpha: light * (dark ? 0.28 : 0.5)),
        );
      }
      // Two depths, each drawn at once.
      for (final near in const [false, true]) {
        final lean = kind == 'storm' ? 10.0 : 3.2;
        final points = <Offset>[
          for (final b in bits)
            if ((b.z > 0.68) == near) ...[
              Offset(b.x * w, b.y * h),
              Offset(b.x * w + lean * b.z, b.y * h - 30 * b.z),
            ],
        ];
        canvas.drawPoints(
          ui.PointMode.lines,
          points,
          paint
            ..strokeWidth = near ? 1.4 : 1
            ..color = ink.withValues(alpha: near ? 0.16 : 0.09),
        );
      }
      return;
    }
    for (final b in bits) {
      switch (kind) {
        case 'night':
          final shine = (0.25 + 0.3 * sin(b.p * (0.5 + b.z))) * b.z + 0.1;
          canvas.drawCircle(
            Offset(b.x * w, b.y * h * 0.8),
            b.z > 0.8 ? 1.3 : 0.8,
            paint
              ..color =
                  (dark ? const Color(0xFFFFFAEB) : const Color(0xFF465078))
                      .withValues(alpha: shine.clamp(0, 1)),
          );
        case 'sea':
          final y = h * (0.62 + 0.38 * b.z);
          final x = (b.x * w + b.p * 28 * b.z) % (w + 160) - 80;
          canvas.drawPath(
            Path()
              ..moveTo(x - 52 * b.z, y)
              ..quadraticBezierTo(x, y - 10 * b.z, x + 52 * b.z, y),
            paint
              ..style = PaintingStyle.stroke
              ..strokeWidth = 1.6
              ..color =
                  (dark ? const Color(0xFF96D7E1) : const Color(0xFF286E7D))
                      .withValues(alpha: 0.1 + 0.08 * sin(b.p)),
          );
        default:
          final glow = sin(b.p).abs();
          paint.color = switch (kind) {
            'fire' => Color.fromARGB(
              255,
              255,
              (120 + 80 * b.z).round(),
              50,
            ).withValues(alpha: 0.25 + 0.4 * b.z * glow),
            'dust' =>
              (dark ? const Color(0xFFE1BE82) : const Color(0xFF966E32))
                  .withValues(alpha: 0.06 + 0.12 * b.z),
            _ =>
              (dark ? const Color(0xFFFFE196) : const Color(0xFFBE8C1E))
                  .withValues(alpha: 0.12 + 0.3 * glow),
          };
          canvas.drawCircle(
            Offset(b.x * w, b.y * h),
            (kind == 'dust' ? 4.4 : 2.2) * b.z,
            paint,
          );
      }
    }
  }

  @override
  bool shouldRepaint(_BitsPainter old) => old.kind != kind || old.dark != dark;
}
