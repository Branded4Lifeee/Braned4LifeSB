/// Journeys in motion: the road drawn leg by leg while a light travels it and
/// the view follows, pausing at each stop with its verse. Pops with a
/// [Passage] when a stop's verse is opened.
library;

import 'dart:async';
import 'dart:io';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/scheduler.dart';

import '../data/bible_repository.dart';
import '../i18n/i18n.dart';
import 'bible_map.dart';
import 'journeys.dart';

const _sea = Color(0xFF0B0A08);
const _road = Color(0xFFFFE3A3);
const _ink = Color(0xFFF3E8D2);

/// Every journey, each as a card with its road.
class JourneysScreen extends StatelessWidget {
  const JourneysScreen({super.key, required this.repository});

  final BibleRepository repository;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Scaffold(
      appBar: AppBar(title: Text(t('Journeys in motion'))),
      body: FutureBuilder(
        future: Future.wait([loadJourneys(), loadMap()]),
        builder: (context, snap) {
          final data = snap.data;
          if (data == null) {
            return const Center(child: CircularProgressIndicator());
          }
          final journeys = data[0] as List<Journey>;
          final lines = data[1] as MapLines;
          return ListView(
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 32),
            children: [
              Text(
                t(
                  'Follow the road as it is travelled, stop by stop, with the verse for each.',
                ),
                style: theme.textTheme.bodyMedium?.copyWith(
                  color: theme.colorScheme.onSurfaceVariant,
                ),
              ),
              const SizedBox(height: 14),
              for (final j in journeys)
                Padding(
                  padding: const EdgeInsets.only(bottom: 14),
                  child: _JourneyCard(
                    journey: j,
                    lines: lines,
                    onTap: () async {
                      final navigator = Navigator.of(context);
                      final picked = await navigator.push<Passage>(
                        MaterialPageRoute(
                          builder: (_) => JourneyScreen(
                            repository: repository,
                            journey: j,
                            lines: lines,
                          ),
                        ),
                      );
                      if (picked != null) navigator.pop(picked);
                    },
                  ),
                ),
            ],
          );
        },
      ),
    );
  }
}

class _JourneyCard extends StatelessWidget {
  const _JourneyCard({
    required this.journey,
    required this.lines,
    required this.onTap,
  });

  final Journey journey;
  final MapLines lines;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final gold = theme.colorScheme.primary;
    final pts = journey.points;
    return Material(
      color: _sea,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(20),
        side: BorderSide(color: gold.withValues(alpha: 0.3)),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            AspectRatio(
              aspectRatio: 5 / 3,
              child: CustomPaint(
                painter: _JourneyPainter(
                  lines: lines,
                  pts: pts,
                  names: const [],
                  progress: pts.length - 1.0,
                  view: overview(pts),
                  gold: gold,
                  lift: 0,
                  light: false,
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    journey.era.toUpperCase(),
                    style: theme.textTheme.labelSmall?.copyWith(
                      color: gold,
                      letterSpacing: 2,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    journey.title,
                    style: theme.textTheme.titleLarge?.copyWith(color: _ink),
                  ),
                  Text(
                    journey.line,
                    style: theme.textTheme.bodyMedium?.copyWith(
                      color: _ink.withValues(alpha: 0.75),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class JourneyScreen extends StatefulWidget {
  const JourneyScreen({
    super.key,
    required this.repository,
    required this.journey,
    required this.lines,
    this.autoplay = true,
  });

  final BibleRepository repository;
  final Journey journey;
  final MapLines lines;
  final bool autoplay;

  @override
  State<JourneyScreen> createState() => _JourneyScreenState();
}

class _JourneyScreenState extends State<JourneyScreen>
    with SingleTickerProviderStateMixin {
  late final pts = widget.journey.points;
  late final int last = pts.length - 1;
  late final Ticker _ticker = createTicker(_frame);
  late MapView cam = overview(pts);
  double p = 0;
  bool playing = false;
  bool whole = true;
  bool intro = true;
  double hold = 0;
  Duration _before = Duration.zero;
  Timer? _start;
  final _chips = ScrollController();

  bool get still =>
      MediaQuery.disableAnimationsOf(context) ||
      Platform.environment.containsKey('FLUTTER_TEST');
  bool get arrived => (p - p.round()).abs() < 0.001;
  int get stopIndex => math.min(last, arrived ? p.round() : p.floor());

  @override
  void initState() {
    super.initState();
    if (widget.autoplay) {
      _start = Timer(const Duration(milliseconds: 1800), () {
        if (!mounted) return;
        setState(() => intro = false);
        if (!playing && p == 0) _play();
      });
    }
  }

  @override
  void dispose() {
    _start?.cancel();
    _ticker.dispose();
    _chips.dispose();
    super.dispose();
  }

  void _frame(Duration now) {
    final real = math.min(0.5, (now - _before).inMicroseconds / 1e6);
    final dt = math.min(0.05, real);
    _before = now;
    setState(() {
      if (playing) {
        if (hold > 0) {
          hold -= real;
        } else if (p >= last) {
          playing = false;
        } else if (still) {
          p = p.floorToDouble() + 1;
          hold = 2.6;
        } else {
          final i = p.floor();
          final next = p + dt / legSeconds(pts, i);
          if (next >= i + 1) {
            p = i + 1.0;
            hold = 1.9;
            _showChip();
          } else {
            p = next;
          }
        }
      }
      final target = whole ? overview(pts) : cameraAt(pts, p);
      if (still) {
        cam = target;
      } else {
        final k = 1 - math.exp(-dt * 3.2);
        cam = (
          center: Offset.lerp(cam.center, target.center, k)!,
          span: cam.span + (target.span - cam.span) * k,
        );
      }
    });
    // Stops once it has nothing left to move.
    final target = whole ? overview(pts) : cameraAt(pts, p);
    if (!playing &&
        (cam.center - target.center).distance < 0.01 &&
        (cam.span - target.span).abs() < 0.01) {
      _ticker.stop();
    }
  }

  void _wake() {
    if (!_ticker.isActive) {
      _before = Duration.zero;
      _ticker.start();
    }
  }

  void _showChip() {
    if (!_chips.hasClients) return;
    final to = (stopIndex * 120.0 - 80).clamp(
      0.0,
      _chips.position.maxScrollExtent,
    );
    still
        ? _chips.jumpTo(to)
        : _chips.animateTo(
            to,
            duration: const Duration(milliseconds: 300),
            curve: Curves.easeOutCubic,
          );
  }

  void _play() {
    setState(() {
      if (playing) {
        playing = false;
        return;
      }
      if (p >= last) p = 0;
      whole = false;
      intro = false;
      hold = arrived ? 0.6 : 0;
      playing = true;
    });
    _wake();
  }

  void _jump(int i) {
    setState(() {
      playing = false;
      whole = false;
      intro = false;
      p = i.clamp(0, last).toDouble();
    });
    _showChip();
    _wake();
  }

  void _read(JourneyStop stop) {
    final r = refOf(stop.ref);
    final book = r == null
        ? null
        : widget.repository.books.where((b) => b.code == r.code).firstOrNull;
    if (r != null && book != null) {
      Navigator.of(context).pop(Passage(book.id, r.chapter, r.verse));
    }
  }

  String _refName(String ref) {
    final r = refOf(ref);
    final book = r == null
        ? null
        : widget.repository.books.where((b) => b.code == r.code).firstOrNull;
    return r != null && book != null
        ? '${book.name} ${r.chapter}:${r.verse}'
        : ref;
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final gold = theme.colorScheme.primary;
    final j = widget.journey;
    final stop = j.stops[stopIndex];
    return Scaffold(
      appBar: AppBar(title: Text(j.title)),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 32),
        children: [
          ClipRRect(
            borderRadius: BorderRadius.circular(24),
            child: AspectRatio(
              aspectRatio: 4 / 5,
              child: Stack(
                fit: StackFit.expand,
                children: [
                  CustomPaint(
                    painter: _JourneyPainter(
                      lines: widget.lines,
                      pts: pts,
                      names: [for (final s in j.stops) s.name],
                      progress: p,
                      view: cam,
                      gold: gold,
                      lift: whole ? 0.08 : 0.2,
                      current: stopIndex,
                      showAll: whole,
                    ),
                  ),
                  if (intro)
                    _TitleCard(journey: j, gold: gold)
                  else
                    Positioned(
                      left: 0,
                      right: 0,
                      bottom: 0,
                      child: _StopCard(
                        key: ValueKey(stopIndex),
                        count: fill(t('Stop {n} of {all}'), {
                          'n': stopIndex + 1,
                          'all': j.stops.length,
                        }),
                        stop: stop,
                        read: fill(t('Read {place}'), {
                          'place': _refName(stop.ref),
                        }),
                        onRead: () => _read(stop),
                        gold: gold,
                        still: still,
                      ),
                    ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              IconButton.outlined(
                tooltip: t('Previous stop'),
                onPressed: p <= 0 ? null : () => _jump(p.ceil() - 1),
                icon: const Icon(Icons.chevron_left),
              ),
              const SizedBox(width: 6),
              IconButton.filled(
                tooltip: playing ? t('Pause') : t('Play'),
                iconSize: 32,
                onPressed: _play,
                icon: Icon(playing ? Icons.pause : Icons.play_arrow),
              ),
              const SizedBox(width: 6),
              IconButton.outlined(
                tooltip: t('Next stop'),
                onPressed: p >= last ? null : () => _jump(p.floor() + 1),
                icon: const Icon(Icons.chevron_right),
              ),
              Expanded(
                child: Slider(
                  value: p,
                  max: last.toDouble(),
                  semanticFormatterCallback: (_) => stop.name,
                  onChanged: (v) {
                    setState(() {
                      p = v;
                      playing = false;
                      whole = false;
                      intro = false;
                    });
                    _wake();
                  },
                ),
              ),
            ],
          ),
          Align(
            alignment: Alignment.centerLeft,
            child: FilterChip(
              label: Text(t('Whole journey')),
              selected: whole,
              onSelected: (on) {
                setState(() {
                  whole = on;
                  playing = false;
                  intro = false;
                });
                _wake();
              },
            ),
          ),
          const SizedBox(height: 10),
          SizedBox(
            height: 48,
            child: ListView.separated(
              controller: _chips,
              scrollDirection: Axis.horizontal,
              itemCount: j.stops.length,
              separatorBuilder: (_, _) => const SizedBox(width: 8),
              itemBuilder: (context, i) => ChoiceChip(
                avatar: CircleAvatar(child: Text('${i + 1}')),
                label: Text(j.stops[i].name),
                selected: i == stopIndex,
                onSelected: (_) => _jump(i),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _TitleCard extends StatelessWidget {
  const _TitleCard({required this.journey, required this.gold});

  final Journey journey;
  final Color gold;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return DecoratedBox(
      decoration: BoxDecoration(
        gradient: RadialGradient(
          colors: [_sea.withValues(alpha: 0.75), Colors.transparent],
        ),
      ),
      child: Center(
        child: Padding(
          padding: const EdgeInsets.all(20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                journey.era.toUpperCase(),
                style: theme.textTheme.labelMedium?.copyWith(
                  color: gold,
                  letterSpacing: 3,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                journey.title,
                textAlign: TextAlign.center,
                style: theme.textTheme.displaySmall?.copyWith(
                  color: _ink,
                  height: 1,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                journey.line,
                textAlign: TextAlign.center,
                style: theme.textTheme.bodyLarge?.copyWith(
                  color: _ink.withValues(alpha: 0.8),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _StopCard extends StatelessWidget {
  const _StopCard({
    super.key,
    required this.count,
    required this.stop,
    required this.read,
    required this.onRead,
    required this.gold,
    required this.still,
  });

  final String count;
  final JourneyStop stop;
  final String read;
  final VoidCallback onRead;
  final Color gold;
  final bool still;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final card = DecoratedBox(
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [Colors.transparent, _sea.withValues(alpha: 0.9)],
          stops: const [0, 0.4],
        ),
      ),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(20, 56, 20, 20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              count.toUpperCase(),
              style: theme.textTheme.labelSmall?.copyWith(
                color: gold,
                letterSpacing: 2,
              ),
            ),
            const SizedBox(height: 4),
            Text(
              stop.name,
              style: theme.textTheme.headlineMedium?.copyWith(color: _ink),
            ),
            const SizedBox(height: 4),
            Text(
              stop.note,
              style: theme.textTheme.bodyMedium?.copyWith(
                color: _ink.withValues(alpha: 0.85),
              ),
            ),
            const SizedBox(height: 12),
            FilledButton(onPressed: onRead, child: Text(read)),
          ],
        ),
      ),
    );
    if (still) return card;
    return TweenAnimationBuilder<double>(
      tween: Tween(begin: 0, end: 1),
      duration: const Duration(milliseconds: 520),
      curve: Curves.easeOutQuart,
      builder: (context, v, child) => Opacity(
        opacity: v,
        child: Transform.translate(
          offset: Offset(0, 16 * (1 - v)),
          child: child,
        ),
      ),
      child: card,
    );
  }
}

class _JourneyPainter extends CustomPainter {
  _JourneyPainter({
    required this.lines,
    required this.pts,
    required this.names,
    required this.progress,
    required this.view,
    required this.gold,
    required this.lift,
    this.current = -1,
    this.showAll = false,
    this.light = true,
  });

  final MapLines lines;
  final List<Offset> pts;
  final List<String> names;
  final double progress;
  final MapView view;
  final Color gold;
  final double lift;
  final int current;
  final bool showAll;
  final bool light;

  @override
  void paint(Canvas canvas, Size size) {
    canvas.drawRect(
      Offset.zero & size,
      Paint()
        ..shader = const RadialGradient(
          center: Alignment(0, -0.2),
          radius: 1,
          colors: [Color(0xFF1D1912), _sea],
        ).createShader(Offset.zero & size),
    );
    // The view's span covers the longer side. Drawn in screen pixels, so
    // blurs and strokes keep their size.
    final scale = size.longestSide / view.span;
    final u = view.span / 320 * scale;
    final origin = Offset(size.width / 2, size.height / 2 - size.height * lift);
    Offset s(Offset m) => origin + (m - view.center) * scale;
    final screen = [for (final p in pts) s(p)];

    Paint stroke(Color color, double width) => Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round
      ..strokeWidth = width;

    for (final (layer, paint) in [
      (
        'coast',
        stroke(
          Color.lerp(
            gold,
            const Color(0xFF6B6255),
            0.6,
          )!.withValues(alpha: 0.8),
          u * 1.1,
        ),
      ),
      ('lake', stroke(const Color(0x8C5D9CC0), u)),
      ('river', stroke(const Color(0x8C5D9CC0), u * 0.8)),
    ]) {
      for (final line in lines[layer] ?? const <List<double>>[]) {
        final path = Path();
        for (var i = 0; i < line.length; i += 2) {
          final at = s(project(line[i + 1], line[i]));
          i == 0 ? path.moveTo(at.dx, at.dy) : path.lineTo(at.dx, at.dy);
        }
        canvas.drawPath(path, paint);
      }
    }

    final ahead = stroke(gold.withValues(alpha: 0.3), u * 1.2);
    final glow = stroke(gold.withValues(alpha: 0.55), u * 6)
      ..maskFilter = MaskFilter.blur(BlurStyle.normal, u * 2.2);
    final done = stroke(_road, u * 2.2);
    for (var i = 0; i < screen.length - 1; i++) {
      canvas.drawPath(legPath(screen[i], screen[i + 1]), ahead);
    }
    for (var i = 0; i < screen.length - 1; i++) {
      if (progress <= i) break;
      final path = legPath(screen[i], screen[i + 1], math.min(1, progress - i));
      canvas.drawPath(path, glow);
      canvas.drawPath(path, done);
    }
    for (var i = 0; i < screen.length; i++) {
      final seen = progress >= i - 0.001;
      canvas.drawCircle(
        screen[i],
        u * (seen ? 3.2 : 2.2),
        Paint()..color = seen ? gold : const Color(0xFF3A342B),
      );
      if (i < names.length && (seen || showAll)) {
        final now = i == current;
        final text = TextPainter(
          text: TextSpan(
            text: names[i],
            style: TextStyle(
              color: now
                  ? const Color(0xFFFFF2D4)
                  : _ink.withValues(alpha: 0.75),
              fontSize: math.max(9, u * (now ? 13 : 9)),
              fontWeight: now ? FontWeight.w700 : FontWeight.w400,
              shadows: const [Shadow(color: _sea, blurRadius: 3)],
            ),
          ),
          textDirection: TextDirection.ltr,
        )..layout();
        text.paint(canvas, screen[i] + Offset(u * 5, -text.height / 2));
        text.dispose();
      }
    }
    if (light) {
      final here = s(lightAt(pts, progress));
      canvas.drawCircle(
        here,
        u * 7,
        Paint()
          ..color = gold.withValues(alpha: 0.85)
          ..maskFilter = MaskFilter.blur(BlurStyle.normal, u * 3),
      );
      canvas.drawCircle(
        here,
        u * 2.8,
        Paint()..color = const Color(0xFFFFF6DC),
      );
    }
  }

  @override
  bool shouldRepaint(_JourneyPainter old) =>
      old.progress != progress ||
      old.view != view ||
      old.current != current ||
      old.showAll != showAll ||
      old.lift != lift;
}
