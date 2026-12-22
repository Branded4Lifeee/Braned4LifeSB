/// The thank you jar: add one good thing, and shake the phone (or tap the
/// jar) to see an old one. A light in the jar for each.
library;

import 'dart:async';
import 'dart:math';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../i18n/i18n.dart';
import '../settings.dart';
import '../ui/cards.dart';
import '../ui/film.dart';
import '../ui/gallery.dart';
import 'moments.dart';
import 'say.dart';
import 'stage.dart';

/// Sends an event each time the phone is shaken, while someone listens
/// (Shake.kt).
const shakes = EventChannel('b4l/shake');

class ThanksPage extends StatefulWidget {
  const ThanksPage({super.key, required this.settings});

  final Settings settings;

  @override
  State<ThanksPage> createState() => _ThanksPageState();
}

class _ThanksPageState extends State<ThanksPage>
    with SingleTickerProviderStateMixin {
  final _text = TextEditingController();
  final _random = Random();
  late var _all = readThanks(widget.settings.thanks);
  Thanks? _out;
  late final _rattle = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 500),
  );
  StreamSubscription<Object?>? _shaken;

  @override
  void initState() {
    super.initState();
    // Phones without the sensor still have the jar to tap.
    _shaken = shakes.receiveBroadcastStream().listen(
      (_) => _pull(),
      onError: (_) {},
    );
  }

  @override
  void dispose() {
    _shaken?.cancel();
    _rattle.dispose();
    _text.dispose();
    super.dispose();
  }

  void _keep(List<Thanks> all) {
    widget.settings.thanks = writeThanks(all);
    setState(() => _all = all);
  }

  void _add() {
    final words = _text.text.trim();
    if (words.isEmpty) return;
    _text.clear();
    HapticFeedback.lightImpact();
    _keep([
      ..._all,
      (at: DateTime.now().millisecondsSinceEpoch, text: words),
    ]);
  }

  Future<void> _pull() async {
    if (_all.isEmpty || _rattle.isAnimating || !mounted) return;
    if (!(ModalRoute.of(context)?.isCurrent ?? true)) return;
    HapticFeedback.mediumImpact();
    if (filmMotion(context)) await _rattle.forward(from: 0);
    if (mounted) setState(() => _out = shake(_all, _out?.at, _random));
  }

  String _when(int at) {
    final day = DateTime.fromMillisecondsSinceEpoch(at);
    return '${dayOf(day.month, day.day)}, ${day.year}';
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return GalleryScaffold(
      title: t('Thank you jar'),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 0, 16, 32),
        children: [
          Semantics(
            button: true,
            label: t('Shake the jar'),
            child: GestureDetector(
              behavior: HitTestBehavior.opaque,
              onTap: _pull,
              child: Column(
                children: [
                  AnimatedBuilder(
                    animation: _rattle,
                    builder: (context, child) => Transform.rotate(
                      angle:
                          sin(_rattle.value * pi * 6) *
                          0.09 *
                          (1 - _rattle.value),
                      alignment: Alignment.bottomCenter,
                      child: child,
                    ),
                    child: RepaintBoundary(
                      child: CustomPaint(
                        size: const Size(200, 270),
                        painter: _Jar(
                          min(60, _all.length),
                          scheme.primary,
                          scheme.onSurface,
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(height: 12),
                  Text(
                    _all.isEmpty
                        ? t('The jar is empty. Add the first good thing.')
                        : fill(
                            t('{n} good things. Shake or tap to see one.'),
                            {'n': _all.length},
                          ),
                    textAlign: TextAlign.center,
                    style: quietOf(context),
                  ),
                ],
              ),
            ),
          ),
          if (_out case final out?) ...[
            const SizedBox(height: 16),
            Arrive(
              key: ValueKey(out.at),
              child: SoftCard(
                lit: true,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Semantics(
                      liveRegion: true,
                      child: Text(
                        out.text,
                        style: proseOf(context).copyWith(fontSize: 21),
                      ),
                    ),
                    const SizedBox(height: 8),
                    Row(
                      children: [
                        Expanded(
                          child: Text(_when(out.at), style: quietOf(context)),
                        ),
                        TextButton(
                          onPressed: () {
                            _out = null;
                            _keep([
                              for (final each in _all)
                                if (each.at != out.at) each,
                            ]);
                          },
                          child: Text(t('Remove')),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          ],
          const SizedBox(height: 20),
          Row(
            children: [
              Expanded(
                child: TextField(
                  controller: _text,
                  maxLength: 300,
                  textCapitalization: TextCapitalization.sentences,
                  onSubmitted: (_) => _add(),
                  decoration: InputDecoration(
                    counterText: '',
                    hintText: t('One good thing from today'),
                  ),
                ),
              ),
              const SizedBox(width: 10),
              FilledButton(onPressed: _add, child: Text(t('Add'))),
            ],
          ),
          const SizedBox(height: 10),
          Text(t('Kept on this device only.'), style: quietOf(context)),
        ],
      ),
    );
  }
}

class _Jar extends CustomPainter {
  const _Jar(this.lights, this.gold, this.ink);

  final int lights;
  final Color gold;
  final Color ink;

  @override
  void paint(Canvas canvas, Size size) {
    final glass = Path()
      ..moveTo(62, 34)
      ..relativeLineTo(76, 0)
      ..relativeLineTo(0, 18)
      ..relativeCubicTo(22, 8, 32, 24, 32, 46)
      ..relativeLineTo(0, 132)
      ..relativeCubicTo(0, 18, -12, 28, -30, 28)
      ..relativeLineTo(-80, 0)
      ..relativeCubicTo(-18, 0, -30, -10, -30, -28)
      ..relativeLineTo(0, -132)
      ..relativeCubicTo(0, -22, 10, -38, 32, -46)
      ..close();
    canvas
      ..drawPath(
        glass,
        Paint()
          ..shader = const LinearGradient(
            colors: [Color(0x33FFFFFF), Color(0x08FFFFFF), Color(0x1FFFFFFF)],
            stops: [0, 0.25, 1],
          ).createShader(Offset.zero & size),
      )
      ..drawPath(
        glass,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = 2
          ..color = ink.withValues(alpha: 0.5),
      )
      ..drawRRect(
        RRect.fromLTRBR(56, 14, 144, 36, const Radius.circular(7)),
        Paint()..color = gold,
      );
    // Lights gather from the bottom of the jar.
    for (var i = 0; i < lights; i++) {
      final at = Offset(
        58 + (i * 47 % 84) + (i % 3) * 3,
        236 - (i ~/ 6) * 17 - (i * 13 % 9),
      );
      canvas.drawCircle(
        at,
        12,
        Paint()
          ..shader = const RadialGradient(
            colors: [Color(0xFFFFF3CF), Color(0xE6FFC76B), Color(0x00D9742A)],
            stops: [0, 0.35, 1],
          ).createShader(Rect.fromCircle(center: at, radius: 12)),
      );
    }
  }

  @override
  bool shouldRepaint(_Jar old) =>
      old.lights != lights || old.gold != gold || old.ink != ink;
}
