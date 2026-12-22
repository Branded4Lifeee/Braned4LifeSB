/// The emotional heartbeat: a line along the chapter that rises where it runs
/// high, warm where it is glad and cool where it grieves. Tap it to go there.
library;

import 'package:flutter/material.dart';

import '../i18n/i18n.dart';
import 'page.dart';

class Heartbeat extends StatelessWidget {
  const Heartbeat({
    super.key,
    required this.beats,
    required this.verse,
    required this.onGo,
  });

  final List<Beat> beats;

  /// The verse being read.
  final ValueNotifier<int> verse;
  final ValueChanged<int> onGo;

  static const _height = 64.0;

  int get _last => beats.last.verse < 1 ? 1 : beats.last.verse;

  double _x(int verse, double width) => _last == 1
      ? width / 2
      : (verse.clamp(1, _last) - 1) / (_last - 1) * (width - 32) + 16;

  static double _y(int force) => _height - 8 - force / 9 * (_height - 18);

  /// The three highest places, not next to each other.
  List<Beat> get _peaks {
    final out = <Beat>[];
    for (final b in [...beats]..sort((a, c) => c.force - a.force)) {
      if (b.force < 4 || out.length == 3) break;
      if (out.every((o) => (o.verse - b.verse).abs() > _last / 8)) out.add(b);
    }
    return out;
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final peaks = _peaks;
    return Padding(
      padding: const EdgeInsets.fromLTRB(12, 0, 12, 4),
      child: SizedBox(
        height: _height,
        child: LayoutBuilder(
          builder: (context, box) {
            final width = box.maxWidth;
            return Stack(
              clipBehavior: Clip.none,
              children: [
                Positioned.fill(
                  child: Semantics(
                    label: t('Heartbeat of the chapter'),
                    child: GestureDetector(
                      behavior: HitTestBehavior.opaque,
                      onTapUp: (tap) {
                        var near = beats.first;
                        for (final b in beats) {
                          double far(Beat b) =>
                              (_x(b.verse, width) - tap.localPosition.dx).abs();
                          if (far(b) < far(near)) near = b;
                        }
                        onGo(near.verse);
                      },
                      child: RepaintBoundary(
                        child: CustomPaint(
                          painter: _LinePainter([
                            for (final b in beats)
                              Offset(_x(b.verse, width), _y(b.force)),
                          ], scheme.primary),
                        ),
                      ),
                    ),
                  ),
                ),
                ValueListenableBuilder<int>(
                  valueListenable: verse,
                  builder: (context, at, child) => Positioned(
                    left: _x(at, width) - 1,
                    top: 4,
                    bottom: 4,
                    child: child!,
                  ),
                  child: IgnorePointer(
                    child: Container(
                      width: 2,
                      color: scheme.onSurface.withValues(alpha: 0.45),
                    ),
                  ),
                ),
                for (final b in peaks)
                  Positioned(
                    left: _x(b.verse, width) - 22,
                    top: _y(b.force) - 22,
                    child: Semantics(
                      button: true,
                      label: fill(t('Go to verse {n}'), {'n': b.verse}),
                      child: GestureDetector(
                        behavior: HitTestBehavior.opaque,
                        onTap: () => onGo(b.verse),
                        child: SizedBox.square(
                          dimension: 44,
                          child: Center(
                            child: Container(
                              width: 11,
                              height: 11,
                              decoration: BoxDecoration(
                                shape: BoxShape.circle,
                                color: b.tone < 0
                                    ? const Color(0xFF7FA8D8)
                                    : b.tone > 0
                                    ? const Color(0xFFE8B04F)
                                    : scheme.primary,
                              ),
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
              ],
            );
          },
        ),
      ),
    );
  }
}

class _LinePainter extends CustomPainter {
  _LinePainter(this.points, this.color);

  final List<Offset> points;
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    final line = Path()..moveTo(points.first.dx, points.first.dy);
    for (var i = 1; i < points.length; i++) {
      final (a, b) = (points[i - 1], points[i]);
      final middle = (a.dx + b.dx) / 2;
      line.cubicTo(middle, a.dy, middle, b.dy, b.dx, b.dy);
    }
    final under = Path.from(line)
      ..lineTo(points.last.dx, size.height)
      ..lineTo(points.first.dx, size.height)
      ..close();
    canvas
      ..drawPath(under, Paint()..color = color.withValues(alpha: 0.12))
      ..drawPath(
        line,
        Paint()
          ..color = color
          ..style = PaintingStyle.stroke
          ..strokeWidth = 2
          ..strokeCap = StrokeCap.round,
      );
  }

  @override
  bool shouldRepaint(_LinePainter old) =>
      old.color != color ||
      old.points.length != points.length ||
      old.points.last != points.last;
}
