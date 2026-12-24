import 'dart:math';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/scheduler.dart';

import '../ui/embers.dart';
import 'looks.dart';

/// What stands behind the whole page in each theme: boards, paper, a glow or
/// colored light. It never moves.
class RoomWall extends StatelessWidget {
  const RoomWall({super.key, required this.look});

  final RoomLook look;

  static BoxDecoration _tiles(String name, double scale, [Color? over]) =>
      BoxDecoration(
        image: DecorationImage(
          image: AssetImage('assets/room/$name.webp'),
          repeat: ImageRepeat.repeat,
          alignment: Alignment.topLeft,
          scale: scale,
          colorFilter: over == null
              ? null
              : ColorFilter.mode(over, BlendMode.srcOver),
        ),
      );

  static BoxDecoration _down(List<Color> colors, [List<double>? stops]) =>
      BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: colors,
          stops: stops,
        ),
      );

  @override
  Widget build(BuildContext context) {
    final behind = switch (look.key) {
      'woods' => _tiles('wood', 900 / 760, const Color(0x99110C07)),
      'scene-woods' => _tiles('wood', 900 / 760),
      'scroll' => _tiles('paper', 700 / 560, const Color(0xE017100A)),
      'scene-scroll' => _tiles('paper', 700 / 560),
      'desert' => _down(
        const [Color(0xFF14132B), Color(0xFF2B1626), Color(0xFF4D251F)],
        const [0, 0.5, 1],
      ),
      'scene-desert' => _down(
        const [Color(0xFF23234A), Color(0xFF47283D), Color(0xFF6E3528)],
        const [0, 0.45, 1],
      ),
      'water' => _down(
        const [Color(0xFF0B4854), Color(0xFF02161C)],
        const [0, 0.8],
      ),
      'scene-water' => _tiles('water', 512 / 420),
      _ => null,
    };
    return RepaintBoundary(
      child: DecoratedBox(
        decoration: BoxDecoration(color: look.colors.base),
        child: DecoratedBox(
          decoration: behind ?? const BoxDecoration(),
          child: DecoratedBox(
            decoration: look.key == 'scene-water'
                ? _down(
                    const [Color(0x9908505F), Color(0xE604222C)],
                    const [0, 0.75],
                  )
                : const BoxDecoration(),
            child: CustomPaint(
              painter: _Lights(look.key),
              child: const SizedBox.expand(),
            ),
          ),
        ),
      ),
    );
  }
}

typedef _Glow = (double, double, double, double, int, double);

/// Soft lights in the corners of a wall, and the rays of a colored window.
class _Lights extends CustomPainter {
  const _Lights(this.key);

  final String key;

  /// Middle, half width and half height as parts of the page; color; where it
  /// has faded away.
  static const _glows =
      <String, List<_Glow>>{
        'candle': [(0.5, 1, 1.1, 0.55, 0xFF3D1F0A, 1)],
        'fantasy': [
          (1, 0.3, 0.9, 0.45, 0xFF2B2C70, 1),
          (0, 1, 0.9, 0.45, 0xFF123F4A, 1),
        ],
        'scene-candle': [
          (0, 0.2, 0.8, 0.4, 0xFF3A1C0A, 1),
          (0.86, 0.78, 0.9, 0.45, 0xFF6B3A10, 0.75),
        ],
        'scene-fantasy': [
          (0.8, 0, 1, 0.5, 0xFF3C3C8A, 1),
          (0, 1, 0.9, 0.5, 0x881C5A5E, 1),
        ],
      };

  /// From, to (degrees) and color.
  static const _rays = [
    (18.0, 34.0, 0xC62B3B),
    (34.0, 52.0, 0x2A5BD7),
    (52.0, 66.0, 0x17976A),
    (66.0, 84.0, 0xE8A81C),
    (84.0, 102.0, 0x8A3FC4),
  ];

  @override
  void paint(Canvas canvas, Size size) {
    for (final (x, y, w, h, color, stop) in _glows[key] ?? const <_Glow>[]) {
      canvas
        ..save()
        ..translate(x * size.width, y * size.height)
        ..scale(w * size.width, h * size.height)
        ..drawCircle(
          Offset.zero,
          1,
          Paint()
            ..shader = ui.Gradient.radial(
              Offset.zero,
              1,
              [Color(color), Color(color).withValues(alpha: 0)],
              [0, stop],
            ),
        )
        ..restore();
    }
    if (key == 'glass' || key == 'scene-glass') {
      final from = Offset(size.width / 2, -size.height * 0.12);
      final far = size.longestSide * 2;
      Offset at(double degrees) {
        // As CSS counts them: nothing is up, and they go around clockwise.
        final a = (degrees + 200) * pi / 180;
        return from + Offset(sin(a), -cos(a)) * far;
      }

      final alpha = key == 'glass' ? 0x3D : 0x2E;
      for (final (a, b, color) in _rays) {
        canvas.drawPath(
          Path()..addPolygon([from, at(a), at(b)], true),
          Paint()..color = Color(alpha << 24 | color),
        );
      }
    }
  }

  @override
  bool shouldRepaint(_Lights old) => old.key != key;
}

/// What stands in front of the big picture: candles, a lantern, arches, a
/// window, and lights that drift. It holds still when the phone asks for less
/// motion, in tests, and once the picture is scrolled away.
class RoomScenery extends StatefulWidget {
  const RoomScenery({super.key, required this.look});

  final RoomLook look;

  @override
  State<RoomScenery> createState() => _RoomSceneryState();
}

class _RoomSceneryState extends State<RoomScenery>
    with SingleTickerProviderStateMixin {
  /// Seconds. Starts anywhere, so that the lights are already spread out.
  final _clock = ValueNotifier<double>(20);
  late final Ticker _ticker = createTicker(_tick);
  var _start = 20.0;

  bool get _moves =>
      widget.look.air != null || widget.look.key == 'scene-candle';

  void _tick(Duration now) {
    final at = _start + now.inMicroseconds / 1e6;
    // Thirty frames a second is plenty, and half the work.
    if (at - _clock.value >= 0.030) _clock.value = at;
  }

  void _run() {
    final move = _moves && Embers.on(context);
    if (move && !_ticker.isActive) {
      _start = _clock.value;
      _ticker.start();
    } else if (!move && _ticker.isActive) {
      _ticker.stop();
    }
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _run();
  }

  @override
  void didUpdateWidget(RoomScenery old) {
    super.didUpdateWidget(old);
    _run();
  }

  @override
  void dispose() {
    _ticker.dispose();
    _clock.dispose();
    super.dispose();
  }

  Widget _art(String name, {BoxFit fit = BoxFit.fill}) =>
      Image.asset('assets/room/$name.webp', fit: fit);

  Widget _flip(Widget child) => Transform.flip(flipX: true, child: child);

  /// The glow of a flame over the picture.
  Widget _flicker() => Positioned.fill(
    child: CustomPaint(painter: _Flicker(_clock)),
  );

  List<Widget> _pieces(Size size) {
    final top = MediaQuery.paddingOf(context).top;
    final half = size.width / 2 + 1;
    Widget beam({
      double? left,
      double? right,
      double? width,
      double? height,
      double? bottom,
    }) => Positioned(
      left: left,
      right: right,
      top: 0,
      bottom: bottom,
      width: width,
      height: height,
      child: const DecoratedBox(
        decoration: BoxDecoration(
          image: DecorationImage(
            image: AssetImage('assets/room/beam.webp'),
            repeat: ImageRepeat.repeat,
            scale: 900 / 520,
          ),
          boxShadow: [
            BoxShadow(
              color: Color(0xAA000000),
              blurRadius: 12,
              offset: Offset(0, 6),
            ),
          ],
          border: Border(bottom: BorderSide(color: Color(0x77000000), width: 2)),
        ),
      ),
    );
    switch (widget.look.key) {
      case 'candle':
        return [_flicker()];
      case 'scene-candle':
        return [
          _flicker(),
          Positioned(right: 0, bottom: -14, width: 94, height: 122, child: _art('candles')),
        ];
      case 'scene-woods':
        return [
          beam(left: 0, width: 18, bottom: 0),
          beam(right: 0, width: 18, bottom: 0),
          beam(left: 0, right: 0, height: 62),
          Positioned(
            right: 34,
            top: 18,
            width: 140,
            height: 204,
            child: AnimatedBuilder(
              animation: _clock,
              builder: (context, child) => Transform.rotate(
                angle: sin(_clock.value * 2 * pi / 7) * 1.6 * pi / 180,
                // The hook it hangs on.
                alignment: const Alignment(0, -0.6),
                child: child,
              ),
              child: _art('lantern'),
            ),
          ),
        ];
      case 'scene-fantasy':
        final height = size.height * 0.34;
        return [
          const Positioned.fill(
            child: DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: [Color(0x3D4A58C8), Color(0x004A58C8)],
                  stops: [0, 0.7],
                ),
              ),
            ),
          ),
          Positioned(left: 0, top: 0, width: half, height: height, child: _art('corner-fantasy')),
          Positioned(right: 0, top: 0, width: half, height: height, child: _flip(_art('corner-fantasy'))),
          Positioned(left: size.width / 2 - 28, top: 2, width: 56, height: 66, child: _art('gem')),
          Positioned(left: 56, top: 12, width: 74, height: 64, child: _art('sprig')),
          Positioned(right: 56, top: 12, width: 74, height: 64, child: _flip(_art('sprig'))),
        ];
      case 'scene-glass':
        return [
          Positioned.fill(child: _art('glass')),
          Positioned(left: size.width / 2 - 106, top: -114, width: 212, height: 212, child: _art('rose')),
        ];
      case 'scene-scroll':
        const end = DecoratedBox(
          decoration: BoxDecoration(
            borderRadius: BorderRadius.all(Radius.circular(4)),
            gradient: LinearGradient(
              begin: Alignment.topCenter,
              end: Alignment.bottomCenter,
              colors: [Color(0xFF7A1C14), Color(0xFFD35A45), Color(0xFF8A201A), Color(0xFF3E0B08)],
              stops: [0, 0.28, 0.6, 1],
            ),
          ),
        );
        // Below the phone's own bar, which stays on the paper.
        return [
          Positioned(left: 0, right: 0, top: 0, height: top + 4, child: ColoredBox(color: widget.look.colors.base)),
          Positioned(
            left: 0,
            right: 0,
            top: top,
            height: 30,
            child: const DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: [Color(0xFF5C3614), Color(0xFFC08A4A), Color(0xFF8A5524), Color(0xFF3C210A)],
                  stops: [0, 0.28, 0.55, 1],
                ),
                boxShadow: [
                  BoxShadow(color: Color(0x992B190B), blurRadius: 20, offset: Offset(0, 16)),
                  BoxShadow(color: Color(0xFFA9834A), offset: Offset(0, 7)),
                  BoxShadow(color: Color(0xFFE9D4A8), offset: Offset(0, 5)),
                  BoxShadow(color: Color(0xFFB99456), offset: Offset(0, 3)),
                ],
              ),
            ),
          ),
          Positioned(left: 0, top: top - 4, width: 15, height: 38, child: end),
          Positioned(right: 0, top: top - 4, width: 15, height: 38, child: end),
        ];
      case 'scene-desert':
        return [
          Positioned(left: 0, right: 0, bottom: 0, height: size.height * 0.46, child: _art('hills')),
          Positioned(right: 24, bottom: size.height * 0.46 * 0.46 - 2, width: 78, height: 52, child: _art('tent')),
          Positioned(right: 78, top: 78 + top / 2, width: 44, height: 44, child: _art('moon')),
          Positioned(left: 0, top: 0, width: half, height: size.height * 0.24, child: _art('corner-desert')),
          Positioned(right: 0, top: 0, width: half, height: size.height * 0.24, child: _flip(_art('corner-desert'))),
        ];
      case 'water':
        return [Positioned.fill(child: _ripples())];
      case 'scene-water':
        return [
          const Positioned.fill(
            child: DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: [Color(0x552FB7C0), Color(0x330F6A7A), Color(0x000F6A7A)],
                  stops: [0, 0.6, 1],
                ),
              ),
            ),
          ),
          Positioned(left: 0, right: 0, top: 0, height: size.height * 0.9, child: _art('rays')),
          Positioned.fill(child: _ripples()),
          Positioned(
            left: 0,
            top: size.height * 0.15,
            width: 234,
            height: 96,
            child: AnimatedBuilder(
              animation: _clock,
              builder: (context, child) {
                // Once across in a minute; a third of the way when still.
                final part = (_clock.value / 60 + 0.3) % 1;
                return Transform.translate(
                  offset: Offset(
                    size.width * 1.05 - (size.width * 1.05 + 255) * part,
                    30 * part,
                  ),
                  child: child,
                );
              },
              child: _art('whale'),
            ),
          ),
        ];
      default:
        return const [];
    }
  }

  /// Light on the water, passing slowly.
  Widget _ripples() => Opacity(
    opacity: 0.42,
    child: ShaderMask(
      blendMode: BlendMode.dstIn,
      shaderCallback: (box) => const LinearGradient(
        begin: Alignment.topCenter,
        end: Alignment.bottomCenter,
        colors: [Colors.white, Color(0x00FFFFFF)],
        stops: [0.7, 1],
      ).createShader(box),
      child: const DecoratedBox(
        decoration: BoxDecoration(
          image: DecorationImage(
            image: AssetImage('assets/room/water.webp'),
            repeat: ImageRepeat.repeat,
            scale: 512 / 420,
          ),
        ),
        child: SizedBox.expand(),
      ),
    ),
  );

  @override
  Widget build(BuildContext context) => IgnorePointer(
    child: ExcludeSemantics(
      child: RepaintBoundary(
        child: LayoutBuilder(
          builder: (context, box) => Stack(
            clipBehavior: Clip.hardEdge,
            fit: StackFit.expand,
            children: [
              ..._pieces(box.biggest),
              if (widget.look.air case final air?)
                Positioned.fill(
                  child: RepaintBoundary(
                    child: CustomPaint(painter: _Drift(air, _clock)),
                  ),
                ),
            ],
          ),
        ),
      ),
    ),
  );
}

class _Flicker extends CustomPainter {
  _Flicker(this.clock) : super(repaint: clock);

  final ValueNotifier<double> clock;

  @override
  void paint(Canvas canvas, Size size) {
    final t = clock.value;
    final light = 0.8 + 0.1 * sin(t * 2.6) + 0.1 * sin(t * 6.1 + 1);
    canvas
      ..clipRect(Offset.zero & size)
      ..translate(size.width / 2, size.height * 0.78)
      ..scale(size.width * 0.75, size.height * 0.55)
      ..drawCircle(
        Offset.zero,
        1,
        Paint()
          ..shader = ui.Gradient.radial(
            Offset.zero,
            1,
            [Color.fromRGBO(255, 148, 48, 0.3 * light), const Color(0x00FF9430)],
            [0, 0.72],
          ),
      );
  }

  @override
  bool shouldRepaint(_Flicker old) => old.clock != clock;
}

/// The lights of a theme, always spread the same way.
class _Drift extends CustomPainter {
  _Drift(this.air, this.clock) : super(repaint: clock) {
    final r = Random(7);
    for (var i = 0; i < air.count; i++) {
      _bits.add((
        x: r.nextDouble(),
        y: r.nextDouble(),
        v: 0.02 + r.nextDouble() * 0.04,
        r: air.size * (0.5 + r.nextDouble() * 0.8),
        k: r.nextDouble() * 6,
      ));
    }
  }

  final Air air;
  final ValueNotifier<double> clock;
  final _bits = <({double x, double y, double v, double r, double k})>[];

  @override
  void paint(Canvas canvas, Size size) {
    final t = clock.value;
    final rises = air.kind == AirKind.up || air.kind == AirKind.rings;
    final falls = air.kind == AirKind.fall;
    final paint = Paint()
      ..style = air.kind == AirKind.rings
          ? PaintingStyle.stroke
          : PaintingStyle.fill;
    for (final b in _bits) {
      final p = (b.y + t * b.v) % 1;
      final y = rises
          ? 1 - p
          : falls
          ? p
          : air.kind == AirKind.still
          ? b.y * 0.42
          : b.y * 0.8 + sin(t * b.v * 9 + b.k) * 0.06;
      final x =
          b.x + (air.kind == AirKind.still ? 0 : sin(t * b.v * 12 + b.k) * 0.05);
      final alpha =
          (rises || falls ? sin(p * pi) : 1) *
          (0.45 + 0.45 * sin(t * (1 + b.v * 20) + b.k)).clamp(0.0, 1.0);
      final at = Offset(x * size.width, y * size.height);
      canvas.drawCircle(at, b.r, paint..color = air.color.withValues(alpha: alpha));
      if (air.kind == AirKind.wander || air.kind == AirKind.up) {
        canvas.drawCircle(
          at,
          b.r * 3.5,
          paint..color = air.color.withValues(alpha: alpha * 0.22),
        );
      }
    }
  }

  @override
  bool shouldRepaint(_Drift old) => old.air != air || old.clock != clock;
}
