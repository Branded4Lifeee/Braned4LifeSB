/// Burn it: write what you want to let go of, and it turns to embers. The
/// words are only ever in this field and on the canvas: never saved, never
/// sent.
library;

import 'dart:math';
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../data/bible_repository.dart';
import '../guide/guide_content.dart' show needsUrgentHelp;
import '../i18n/i18n.dart';
import '../ui/film.dart';
import 'stage.dart';

enum _Part { write, burning, gone }

class BurnPage extends StatefulWidget {
  const BurnPage({super.key, required this.repository});

  final BibleRepository repository;

  @override
  State<BurnPage> createState() => _BurnPageState();
}

class _BurnPageState extends State<BurnPage>
    with SingleTickerProviderStateMixin {
  final _text = TextEditingController();
  var _part = _Part.write;

  /// Whether what was burned asked for help, so that it is still offered.
  var _wasUrgent = false;
  _Page? _page;

  late final _clock =
      AnimationController(vsync: this, duration: const Duration(seconds: 6))
        ..addStatusListener((status) {
          if (status == AnimationStatus.completed && mounted) {
            setState(() => _part = _Part.gone);
          }
        });

  @override
  void dispose() {
    _clock.dispose();
    _page?.dispose();
    _text.dispose();
    super.dispose();
  }

  Future<void> _burn(BuildContext context) async {
    final words = _text.text.trim();
    if (words.isEmpty) return;
    final move = filmMotion(context);
    final box = context.findRenderObject()! as RenderBox;
    final style = stageTitle(context, 30);
    FocusScope.of(context).unfocus();
    _wasUrgent = needsUrgentHelp(words);
    _text.clear();
    HapticFeedback.heavyImpact();
    if (!move) {
      setState(() => _part = _Part.gone);
      return;
    }
    final page = await _Page.write(words, box.size, style);
    if (!mounted) return page.dispose();
    _page?.dispose();
    setState(() {
      _page = page;
      _part = _Part.burning;
    });
    _clock.forward(from: 0);
  }

  @override
  Widget build(BuildContext context) => Stage(
    label: t('Burn it'),
    child: Builder(
      builder: (context) => switch (_part) {
        _Part.write => ListenableBuilder(
          listenable: _text,
          builder: (context, _) => ListView(
            padding: const EdgeInsets.fromLTRB(24, 8, 24, 24),
            children: [
              HelpFirst(open: needsUrgentHelp(_text.text)),
              const SizedBox(height: 28),
              Text(
                t('What do you want to let go of?'),
                style: stageTitle(context),
              ),
              const SizedBox(height: 8),
              Text(
                t('A worry, a shame, an old anger. It is never saved or sent.'),
                style: quietOf(context).copyWith(fontSize: 16),
              ),
              const SizedBox(height: 20),
              TextField(
                controller: _text,
                minLines: 5,
                maxLines: 10,
                maxLength: 600,
                autocorrect: false,
                enableSuggestions: false,
                // Keeps the keyboard from learning the words.
                enableIMEPersonalizedLearning: false,
                style: proseOf(context).copyWith(fontSize: 21),
                decoration: InputDecoration(
                  counterText: '',
                  filled: true,
                  fillColor: const Color(0x0DFFFFFF),
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(16),
                  ),
                ),
              ),
              const SizedBox(height: 16),
              Pill(
                t('Burn it'),
                main: true,
                onTap: _text.text.trim().isEmpty ? null : () => _burn(context),
              ),
            ],
          ),
        ),
        _Part.burning => ExcludeSemantics(
          child: RepaintBoundary(
            child: CustomPaint(
              size: Size.infinite,
              painter: _Fire(_page!, _clock),
            ),
          ),
        ),
        _Part.gone => Middle(
          child: Arrive(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                if (_wasUrgent) ...[
                  const HelpFirst(open: true),
                  const SizedBox(height: 28),
                ],
                Text(t('It is gone.'), style: stageTitle(context, 38)),
                const SizedBox(height: 24),
                VerseWords(
                  '1PE 5:7',
                  repository: widget.repository,
                  big: true,
                ),
                const SizedBox(height: 16),
                Pill(
                  t('Write another'),
                  onTap: () => setState(() => _part = _Part.write),
                ),
              ],
            ),
          ),
        ),
      },
    ),
  );
}

/// The words as ink on a page, and an ember for each bit of the ink.
class _Page {
  _Page(this.image, this.x, this.y, this.top, this.bottom)
    : drift = Float32List(x.length),
      rise = Float32List(x.length),
      wave = Float32List(x.length),
      life = Float32List(x.length) {
    final random = Random();
    for (var i = 0; i < x.length; i++) {
      drift[i] = (random.nextDouble() - 0.5) * 34;
      rise[i] = 30 + random.nextDouble() * 90;
      wave[i] = random.nextDouble() * 6;
      life[i] = 0.9 + random.nextDouble() * 1.5;
    }
  }

  static Future<_Page> write(String words, Size size, TextStyle style) async {
    late TextPainter text;
    for (var px = 32.0; px >= 12; px -= 2) {
      text = TextPainter(
        text: TextSpan(
          text: words,
          style: style.copyWith(fontSize: px, height: 1.4),
        ),
        textAlign: TextAlign.center,
        textDirection: TextDirection.ltr,
      )..layout(maxWidth: size.width - 56);
      if (text.height < size.height * 0.75) break;
    }
    final recorder = ui.PictureRecorder();
    final top = max(0.0, (size.height - text.height) / 2);
    text.paint(Canvas(recorder), Offset((size.width - text.width) / 2, top));
    text.dispose();
    final picture = recorder.endRecording();
    final (w, h) = (size.width.ceil(), size.height.ceil());
    final image = await picture.toImage(w, h);
    picture.dispose();
    final data = await image.toByteData();
    final (xs, ys) = (<double>[], <double>[]);
    for (var y = 0; y < h; y += 3) {
      for (var x = 0; x < w; x += 3) {
        if (data!.getUint8((y * w + x) * 4 + 3) > 110) {
          xs.add(x.toDouble());
          ys.add(y.toDouble());
        }
      }
    }
    final every = max(1, (xs.length / 2200).ceil());
    return _Page(
      image,
      Float32List.fromList([for (var i = 0; i < xs.length; i += every) xs[i]]),
      Float32List.fromList([for (var i = 0; i < ys.length; i += every) ys[i]]),
      (ys.firstOrNull ?? size.height / 2) - 24,
      (ys.lastOrNull ?? size.height / 2) + 24,
    );
  }

  final ui.Image image;
  final Float32List x, y;
  final double top, bottom;
  final Float32List drift, rise, wave, life;

  void dispose() => image.dispose();
}

class _Fire extends CustomPainter {
  _Fire(this.page, this.clock) : super(repaint: clock);

  final _Page page;
  final Animation<double> clock;

  /// Seconds the fire line takes to climb the page.
  static const _climb = 3.4;
  static const _colours = [
    Color(0xFFFFE9B8),
    Color(0xFFFFB45A),
    Color(0xFFFF9A3D),
    Color(0xFFDD6A22),
    Color(0xFFB8390E),
  ];

  @override
  void paint(Canvas canvas, Size size) {
    final now = clock.value * 6;
    final span = page.bottom - page.top;
    if (now < _climb) {
      // What has not burned yet, down to a ragged edge.
      final line = page.bottom - span * now / _climb;
      final left = Path()
        ..moveTo(0, 0)
        ..lineTo(size.width, 0);
      for (var x = size.width; x >= -8; x -= 8) {
        left.lineTo(
          x,
          line + sin(x / 23 + now * 2.1) * 9 + sin(x / 9 - now * 3) * 4,
        );
      }
      left.close();
      canvas
        ..save()
        ..clipPath(left)
        ..drawImage(page.image, Offset.zero, Paint())
        ..restore();
    }
    // The embers in five ages, each drawn in one go.
    final lit = [for (final _ in _colours) <double>[]];
    for (var i = 0; i < page.x.length; i++) {
      final age = now - (page.bottom - page.y[i]) / span * _climb;
      if (age < 0 || age > page.life[i]) continue;
      final k = age / page.life[i];
      lit[min(4, (k * 5).floor())]
        ..add(
          page.x[i] + page.drift[i] * age + sin(age * 3 + page.wave[i]) * 7,
        )
        ..add(page.y[i] - page.rise[i] * age);
    }
    for (final (i, points) in lit.indexed) {
      if (points.isEmpty) continue;
      canvas.drawRawPoints(
        ui.PointMode.points,
        Float32List.fromList(points),
        Paint()
          ..color = _colours[i].withValues(alpha: 1 - i * 0.19)
          ..blendMode = BlendMode.plus
          ..strokeCap = StrokeCap.round
          ..strokeWidth = 3.4 - i * 0.4,
      );
    }
  }

  @override
  bool shouldRepaint(_Fire old) => old.page != page;
}
