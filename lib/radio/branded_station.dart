import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';

import '../i18n/i18n.dart';
import 'radio_player.dart';

/// What is on, as the website tells it (web/worker/station).
typedef OnAir = ({String show, String title, Duration left});

Future<OnAir?> _ask() async {
  final client = HttpClient()..connectionTimeout = const Duration(seconds: 8);
  try {
    final request = await client.getUrl(
      Uri.https('branded4life.net', '/StudyBible/api/station'),
    );
    final response = await request.close();
    if (response.statusCode != 200) return null;
    final told =
        jsonDecode(await utf8.decodeStream(response)) as Map<String, dynamic>;
    final now = (told['time'] as num).toDouble();
    for (final each in told['on'] as List) {
      final piece = each as Map<String, dynamic>;
      final end = (piece['start'] as num) + (piece['secs'] as num);
      if (end > now) {
        return (
          show: piece['show'] as String,
          title: piece['title'] as String,
          left: Duration(seconds: (end - now).ceil()),
        );
      }
    }
    return null;
  } finally {
    client.close();
  }
}

/// Our own station, first in the radio room: a desert evening and one button.
class BrandedStation extends StatefulWidget {
  const BrandedStation({
    super.key,
    required this.state,
    required this.onPlay,
    this.ask = _ask,
  });

  final RadioState state;
  final VoidCallback onPlay;
  final Future<OnAir?> Function() ask;

  @override
  State<BrandedStation> createState() => _BrandedStationState();
}

class _BrandedStationState extends State<BrandedStation> {
  OnAir? on;
  Timer? _again;

  @override
  void initState() {
    super.initState();
    unawaited(_look());
  }

  Future<void> _look() async {
    try {
      final got = await widget.ask();
      if (!mounted) return;
      setState(() => on = got);
      if (got != null) {
        _again = Timer(got.left + const Duration(seconds: 2), _look);
      }
    } catch (error) {
      // Not known; the button still works.
      debugPrint('Radio Branded: $error');
    }
  }

  @override
  void dispose() {
    _again?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    const bone = Color(0xFFFFF3DC), sand = Color(0xFFD8BF98);
    const ember = Color(0xFFE2571F);
    final playing =
        widget.state == RadioState.playing ||
        widget.state == RadioState.connecting;
    final note = switch (widget.state) {
      RadioState.connecting => t('Tuning in…'),
      RadioState.failed => t('The signal was lost. Try again.'),
      _ => on == null ? null : '${on!.show} · ${on!.title}',
    };
    return ClipRRect(
      borderRadius: BorderRadius.circular(14),
      child: CustomPaint(
        painter: const _Desert(),
        child: Padding(
          padding: const EdgeInsets.all(20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Radio\nBranded',
                style: TextStyle(
                  color: bone,
                  fontFamily: 'ZillaSlab',
                  fontSize: 52,
                  fontWeight: FontWeight.w600,
                  height: 0.9,
                  letterSpacing: -1.6,
                ),
              ),
              const SizedBox(height: 72),
              Text(
                t(
                  'Outlaw Christian radio from Tucson, Arizona. Scripture, '
                  'day and night, for people with a past.',
                ),
                style: const TextStyle(color: bone, height: 1.4),
              ),
              const SizedBox(height: 16),
              FilledButton.icon(
                onPressed: widget.onPlay,
                style: FilledButton.styleFrom(
                  backgroundColor: ember,
                  foregroundColor: const Color(0xFF1A0A05),
                  minimumSize: const Size(0, 54),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(8),
                  ),
                ),
                icon: Icon(playing ? Icons.stop : Icons.play_arrow),
                label: Text(playing ? t('Stop') : t('Listen live')),
              ),
              if (note != null) ...[
                const SizedBox(height: 12),
                Text(note, style: const TextStyle(color: sand)),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class _Desert extends CustomPainter {
  const _Desert();

  @override
  void paint(Canvas canvas, Size size) {
    const ground = 160.0;
    final all = Offset.zero & size;
    canvas.drawRect(all, Paint()..color = const Color(0xFF160D0B));
    final sky = Rect.fromLTWH(0, 0, size.width, ground);
    canvas.drawRect(
      sky,
      Paint()
        ..shader = const LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [
            Color(0xFF160D0B),
            Color(0xFF4A1A10),
            Color(0xFFC4481A),
            Color(0xFFF0A042),
          ],
          stops: [0, 0.5, 0.85, 1],
        ).createShader(sky),
    );
    void ridge(List<double> heights, Color color) {
      final path = Path()..moveTo(0, ground + 1);
      for (final (i, h) in heights.indexed) {
        path.lineTo(size.width * i / (heights.length - 1), ground - h);
      }
      path.lineTo(size.width, ground + 1);
      canvas.drawPath(path, Paint()..color = color);
    }

    ridge([
      30, 46, 38, 70, 58, 84, 62, 70, 44, 60, 48, 76, 54, 64, 40, 46, //
    ], const Color(0xFF4B1C14));
    ridge([14, 24, 18, 27, 18, 26, 17, 23], const Color(0xFF260F0B));
    // A saguaro.
    final x = size.width - 58;
    final cactus = Paint()
      ..color = const Color(0xFF120807)
      ..strokeWidth = 12
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;
    canvas.drawLine(Offset(x, ground), Offset(x, ground - 86), cactus);
    canvas.drawPath(
      Path()
        ..moveTo(x, ground - 34)
        ..lineTo(x - 20, ground - 34)
        ..lineTo(x - 20, ground - 58)
        ..moveTo(x, ground - 24)
        ..lineTo(x + 19, ground - 24)
        ..lineTo(x + 19, ground - 48),
      cactus..strokeWidth = 9,
    );
  }

  @override
  bool shouldRepaint(_Desert old) => false;
}
