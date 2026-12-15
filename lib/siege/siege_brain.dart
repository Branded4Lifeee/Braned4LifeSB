/// Siege's brain: thousands of glowing points in the shape of a brain, with a
/// web of neurons and pulses running between them. Each part lights in the
/// colour of what Siege is doing. The same shape, stages and colours as the
/// website (web/src/lib/siege/brain.ts, brainGL.ts).
library;

import 'dart:math' as math;
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/scheduler.dart';

import '../i18n/i18n.dart';

enum BrainStage { idle, deciding, reading, searching, words, checking, writing, done }

enum BrainRegion { frontal, parietal, temporal, language, occipital, cerebellum, stem }

const brainLit = <BrainStage, List<BrainRegion>>{
  BrainStage.idle: [],
  BrainStage.deciding: [BrainRegion.frontal],
  BrainStage.reading: [BrainRegion.occipital],
  BrainStage.searching: [BrainRegion.temporal],
  BrainStage.words: [BrainRegion.language],
  BrainStage.checking: [BrainRegion.parietal],
  BrainStage.writing: [BrainRegion.cerebellum, BrainRegion.stem, BrainRegion.language],
  BrainStage.done: BrainRegion.values,
};

/// Each part's own colour, and what it stands for.
const regionColours = <BrainRegion, Color>{
  BrainRegion.frontal: Color(0xFFA878FF), // thinking
  BrainRegion.occipital: Color(0xFF50AAFF), // reading
  BrainRegion.temporal: Color(0xFF28DCBE), // searching, memory
  BrainRegion.language: Color(0xFFFFA032), // the original words
  BrainRegion.parietal: Color(0xFFFFD75A), // checking
  BrainRegion.cerebellum: Color(0xFFFF5A3C), // writing
  BrainRegion.stem: Color(0xFFFF7850),
};

const _idle = Color(0xFFDCB36A);

/// The colour of each stage's label: the colour of the part it lights.
final brainColours = <BrainStage, Color>{
  BrainStage.idle: _idle,
  BrainStage.deciding: regionColours[BrainRegion.frontal]!,
  BrainStage.reading: regionColours[BrainRegion.occipital]!,
  BrainStage.searching: regionColours[BrainRegion.temporal]!,
  BrainStage.words: regionColours[BrainRegion.language]!,
  BrainStage.checking: regionColours[BrainRegion.parietal]!,
  BrainStage.writing: regionColours[BrainRegion.cerebellum]!,
  BrainStage.done: _idle,
};

const _rest = Color(0xFFB09268);


String? brainLabel(BrainStage stage) => switch (stage) {
  BrainStage.deciding => t('brain|Thinking'),
  BrainStage.reading => t('brain|Reading'),
  BrainStage.searching => t('brain|Searching'),
  BrainStage.words => t('brain|Original words'),
  BrainStage.checking => t('brain|Checking'),
  BrainStage.writing => t('brain|Writing'),
  _ => null,
};

/// The stage a status line stands for (the lines come from the server).
BrainStage brainStageOf(String? status, {bool writing = false}) {
  if (writing) return BrainStage.writing;
  if (status == null || status.isEmpty) return BrainStage.deciding;
  if (status.startsWith('Writing')) return BrainStage.writing;
  if (status.startsWith('Checking')) return BrainStage.checking;
  if (status.startsWith('Looking at the') || status.startsWith('Studying the word')) return BrainStage.words;
  if (status.startsWith('Reading')) return BrainStage.reading;
  if (status.startsWith('Searching') || status.startsWith('Looking')) return BrainStage.searching;
  return BrainStage.deciding;
}

class BrainPoint {
  const BrainPoint(this.x, this.y, this.z, this.region, this.seed);
  final double x, y, z, seed;
  final BrainRegion region;
}

/// The same small seeded random as the website, so both draw the same brain.
double Function() _random(int seed) {
  var s = seed & 0xFFFFFFFF;
  int imul(int a, int b) => (a * b) & 0xFFFFFFFF;
  return () {
    s = (s + 0x6d2b79f5) & 0xFFFFFFFF;
    var t = s;
    t = imul(t ^ (t >> 15), t | 1);
    t ^= (t + imul(t ^ (t >> 7), t | 61)) & 0xFFFFFFFF;
    return ((t ^ (t >> 14)) & 0xFFFFFFFF) / 4294967296;
  };
}

/// x runs back (-) to front (+), y down to up, z across.
List<BrainPoint> brainPoints(int count, {int seed = 7}) {
  final r = _random(seed);
  final out = <BrainPoint>[];
  final cerebellum = (count * 0.12).round();
  final stem = (count * 0.04).round();
  final cerebrum = count - cerebellum - stem;
  for (var i = 0; i < cerebrum; i++) {
    final u = r() * 2 - 1;
    final a = r() * math.pi * 2;
    final s = math.sqrt(1 - u * u);
    var x = s * math.cos(a);
    var y = u;
    var z = s * math.sin(a);
    final side = z >= 0 ? 1 : -1;
    z = side * (z.abs() * 0.55 + 0.04);
    x *= 1.05;
    y *= 0.72;
    if (y < 0) y *= 0.7 + 0.5 * math.max(0, z.abs() - 0.25) * (x > -0.5 && x < 0.55 ? 1.6 : 0.4);
    final fold = 1 +
        0.055 * math.sin(x * 13 + math.sin(y * 7) * 2) * math.sin(y * 11 + z * 9) +
        0.03 * math.sin(z * 23 + x * 5);
    final inside = r() < 0.16 ? 0.35 + r() * 0.55 : 1.0;
    x *= fold * inside;
    y *= fold * inside;
    z *= fold * inside;
    y += 0.12;
    // The left temporal lobe holds language; the right, memory.
    final region = y < 0.02 && z.abs() > 0.28 && x > -0.6 && x < 0.6
        ? (z > 0 ? BrainRegion.language : BrainRegion.temporal)
        : x > 0.3
        ? BrainRegion.frontal
        : x < -0.6
        ? BrainRegion.occipital
        : BrainRegion.parietal;
    out.add(BrainPoint(x, y, z, region, r()));
  }
  for (var i = 0; i < cerebellum; i++) {
    final u = r() * 2 - 1;
    final a = r() * math.pi * 2;
    final s = math.sqrt(1 - u * u);
    final ridge = 1 + 0.07 * math.sin(u * 26);
    final inside = r() < 0.15 ? 0.5 + r() * 0.4 : 1.0;
    out.add(BrainPoint(
      -0.68 + s * math.cos(a) * 0.32 * ridge * inside,
      -0.42 + u * 0.2 * inside,
      s * math.sin(a) * 0.58 * ridge * inside,
      BrainRegion.cerebellum,
      r(),
    ));
  }
  for (var i = 0; i < stem; i++) {
    final a = r() * math.pi * 2;
    final t = r();
    final w = 0.11 - t * 0.03;
    out.add(BrainPoint(-0.32 - t * 0.12 + math.cos(a) * w * 0.8, -0.3 - t * 0.55, math.sin(a) * w, BrainRegion.stem, r()));
  }
  return out;
}

/// The neurons (some surface points) and the links joining each to its nearest.
({List<BrainPoint> nodes, List<(int, int)> pairs}) brainNetwork(List<BrainPoint> points, int neurons, int links) {
  final step = math.max(1, points.length ~/ neurons);
  final nodes = <BrainPoint>[];
  for (var i = 0; i < points.length && nodes.length < neurons; i += step) {
    final p = points[i];
    final d = math.sqrt(p.x * p.x + (p.y - 0.12) * (p.y - 0.12) + p.z * p.z * 2.56);
    if (d > 0.55) nodes.add(p);
  }
  final pairs = <(int, int)>[];
  final seen = <int>{};
  for (var i = 0; i < nodes.length; i++) {
    final a = nodes[i];
    final near = <(int, double)>[];
    for (var j = 0; j < nodes.length; j++) {
      if (j == i) continue;
      final b = nodes[j];
      final d = (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y) + (a.z - b.z) * (a.z - b.z);
      if (d < 0.16) near.add((j, d));
    }
    near.sort((m, n) => m.$2.compareTo(n.$2));
    for (final (j, _) in near.take(links)) {
      final key = i < j ? i * 100000 + j : j * 100000 + i;
      if (seen.add(key)) pairs.add((i, j));
    }
  }
  for (var k = 0; k < (nodes.length / 25).round(); k++) {
    final i = (k * 7919) % nodes.length;
    final j = (k * 104729 + 31) % nodes.length;
    if (nodes[i].region != nodes[j].region) pairs.add((i, j));
  }
  return (nodes: nodes, pairs: pairs);
}

enum BrainSize { large, medium, small }

/// The brain, drawn with the phone's graphics chip through drawAtlas: one soft
/// glowing dot, stamped thousands of times with its own colour and size.
class SiegeBrain extends StatefulWidget {
  const SiegeBrain({super.key, required this.stage, this.also = const [], this.size = BrainSize.large});

  final BrainStage stage;

  /// Other steps running at the same time; each lights its own part too.
  final List<BrainStage> also;
  final BrainSize size;

  @override
  State<SiegeBrain> createState() => _SiegeBrainState();
}

class _SiegeBrainState extends State<SiegeBrain> with SingleTickerProviderStateMixin {
  static List<BrainPoint>? _points;
  static ({List<BrainPoint> nodes, List<(int, int)> pairs})? _network;
  static ui.Image? _dot;

  late final Ticker _ticker = createTicker(_tick);
  final _time = ValueNotifier<double>(2);
  static final _n = BrainRegion.values.length;
  final _lit = Float64List(_n)..fillRange(0, _n, 0.28);
  final _colours = List<Color>.filled(_n, _idle);
  final _targetColours = List<Color>.filled(_n, _idle);
  final _random = math.Random();
  Duration _last = Duration.zero;
  Duration _sparkAt = Duration.zero;
  bool _still = false;

  @override
  void initState() {
    super.initState();
    _points ??= brainPoints(4000);
    _network ??= brainNetwork(_points!, 260, 2);
    if (_dot == null) _makeDot();
    _aim(widget.stage, settle: true);
  }

  Future<void> _makeDot() async {
    const size = 32.0;
    final recorder = ui.PictureRecorder();
    final canvas = Canvas(recorder);
    canvas.drawCircle(
      const Offset(size / 2, size / 2),
      size / 2,
      Paint()
        ..shader = ui.Gradient.radial(const Offset(size / 2, size / 2), size / 2, [
          const Color(0xFFFFFFFF),
          const Color(0x66FFFFFF),
          const Color(0x00FFFFFF),
        ], [0, 0.3, 1]),
    );
    final image = await recorder.endRecording().toImage(size.toInt(), size.toInt());
    if (!mounted) return;
    setState(() => _dot = image);
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _still = MediaQuery.of(context).disableAnimations;
    if (_still) {
      _ticker.stop();
      _aim(widget.stage, settle: true);
    } else if (!_ticker.isActive) {
      _ticker.start();
    }
  }

  @override
  void didUpdateWidget(SiegeBrain old) {
    super.didUpdateWidget(old);
    if (old.stage != widget.stage || !_same(old.also, widget.also)) _aim(widget.stage, settle: _still);
  }

  /// Siege works on several things at once: while it works, every part
  /// glows in its own colour, the parts for the current step burn brightest,
  /// and other parts flare up now and then as their own threads run.
  Set<BrainRegion> get _on => {for (final s in {widget.stage, ...widget.also}) ...brainLit[s]!};

  void _aim(BrainStage stage, {bool settle = false}) {
    final on = _on;
    for (final r in BrainRegion.values) {
      _targetColours[r.index] = stage == BrainStage.idle ? _idle : regionColours[r]!;
      if (on.contains(r)) _lit[r.index] = math.max(_lit[r.index], 0.9);
    }
    if (settle) {
      _step(1, Duration.zero);
      _time.value += 0.0001;
    }
  }

  static bool _same(List<BrainStage> a, List<BrainStage> b) => a.length == b.length && a.toSet().containsAll(b);

  void _step(double ease, Duration now) {
    final stage = widget.stage;
    final working = stage != BrainStage.idle && stage != BrainStage.done;
    final on = _on;
    if (working && !_still && now > _sparkAt) {
      final i = _random.nextInt(_n);
      _lit[i] = math.max(_lit[i], 0.55 + _random.nextDouble() * 0.35);
      _sparkAt = now + Duration(milliseconds: 350 + _random.nextInt(500));
    }
    for (final r in BrainRegion.values) {
      final i = r.index;
      final goal = stage == BrainStage.idle ? 0.28 : on.contains(r) ? 1.0 : working ? 0.38 : 0.3;
      final rate = goal > _lit[i] ? ease * 2.5 : ease * 0.45;
      _lit[i] += (goal - _lit[i]) * math.min(1, rate);
      _colours[i] = Color.lerp(_colours[i], _targetColours[i], math.min(1, ease * 1.2))!;
    }
  }

  void _tick(Duration now) {
    final spent = (now - _last).inMicroseconds / 1e6;
    _last = now;
    _step(1 - math.pow(0.94, spent * 60).toDouble(), now);
    _time.value = 2 + now.inMicroseconds / 1e6;
  }

  @override
  void dispose() {
    _ticker.dispose();
    _time.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final height = switch (widget.size) {
      BrainSize.large => 210.0,
      BrainSize.medium => 150.0,
      BrainSize.small => 64.0,
    };
    // Every step running at once, each named in its own colour.
    final running = widget.size == BrainSize.small
        ? const <BrainStage>[]
        : [for (final s in {widget.stage, ...widget.also}) if (brainLabel(s) != null) s].take(3).toList();
    final label = running.isEmpty ? null : running.map(brainLabel).join(' · ');
    return ExcludeSemantics(
      excluding: label == null,
      child: AnimatedContainer(
        duration: _still ? Duration.zero : const Duration(milliseconds: 400),
        curve: Curves.easeOut,
        height: height,
        child: Column(
          children: [
            Expanded(
              child: RepaintBoundary(
                child: CustomPaint(
                  size: Size.infinite,
                  painter: _dot == null
                      ? null
                      : _BrainPainter(
                          time: _time,
                          still: _still,
                          points: _points!,
                          network: _network!,
                          lit: _lit,
                          colours: _colours,
                          dot: _dot!,
                        ),
                ),
              ),
            ),
            if (widget.size != BrainSize.small)
              SizedBox(
                height: 20,
                child: label == null
                    ? null
                    : Semantics(
                        liveRegion: true,
                        label: label,
                        child: ExcludeSemantics(
                          child: FittedBox(
                            child: Text.rich(
                              TextSpan(
                                children: [
                                  for (final (i, s) in running.indexed) ...[
                                    if (i > 0) const TextSpan(text: '  ·  ', style: TextStyle(color: Color(0x99FFFFFF))),
                                    TextSpan(
                                      text: brainLabel(s)!.toUpperCase(),
                                      style: TextStyle(color: brainColours[s], shadows: [Shadow(color: brainColours[s]!, blurRadius: 12)]),
                                    ),
                                  ],
                                ],
                              ),
                              style: const TextStyle(fontSize: 11, letterSpacing: 2),
                            ),
                          ),
                        ),
                      ),
              ),
          ],
        ),
      ),
    );
  }
}

class _BrainPainter extends CustomPainter {
  _BrainPainter({
    required this.time,
    required this.still,
    required this.points,
    required this.network,
    required this.lit,
    required this.colours,
    required this.dot,
  }) : super(repaint: time);

  final ValueNotifier<double> time;
  final bool still;
  final List<BrainPoint> points;
  final ({List<BrainPoint> nodes, List<(int, int)> pairs}) network;
  final Float64List lit;
  final List<Color> colours;
  final ui.Image dot;

  @override
  void paint(Canvas canvas, Size size) {
    if (size.isEmpty) return;
    final t = still ? 2.0 : time.value;
    final yaw = still ? -0.7 : t * 0.22 - 0.7;
    const pitch = 0.32;
    final cy = math.cos(yaw), sy = math.sin(yaw), cp = math.cos(pitch), sp = math.sin(pitch);
    final aspect = size.width / size.height;
    final scale = math.min(0.98, aspect * 0.8) * size.height / 2;
    final cx = size.width / 2, cyy = size.height / 2;

    // Where a point lands after its swirl and the turn, and how near it is.
    (double, double, double) place(double x, double y, double z, double seed) {
      final a = t * (0.6 + seed) + seed * 40;
      x += 0.014 * math.cos(a * 1.3);
      y += 0.014 * math.sin(a * 1.7);
      z += 0.014 * math.sin(a);
      final f = 0.06 * math.sin(t * 0.5 + y * 4 + seed * 2);
      final c = math.cos(f), s = math.sin(f);
      final px = c * x - s * z, pz = s * x + c * z;
      // The turn: the same matrix as the website's.
      final qx = cy * px + sy * pz;
      final qy = sp * sy * px + cp * y - sp * cy * pz;
      final qz = -cp * sy * px + sp * y + cp * cy * pz;
      final w = 3.4 / (3.4 - qz);
      return (cx + qx * w * scale, cyy - (qy + 0.1) * w * scale, qz);
    }

    Color tone(BrainRegion r) => Color.lerp(Color.lerp(_rest, colours[r.index], 0.5)!, colours[r.index], lit[r.index])!;

    final paint = Paint()..blendMode = BlendMode.plus;
    final unit = size.height / 210;

    // The links, faint, brighter where lit.
    final nodes = network.nodes;
    final byRegion = List.generate(BrainRegion.values.length, (_) => <double>[]);
    for (final (i, j) in network.pairs) {
      final a = nodes[i], b = nodes[j];
      final (ax, ay, _) = place(a.x, a.y, a.z, a.seed);
      final (bx, by, _) = place(b.x, b.y, b.z, b.seed);
      byRegion[a.region.index].addAll([ax, ay, bx, by]);
    }
    for (final r in BrainRegion.values) {
      final l = lit[r.index];
      canvas.drawRawPoints(
        ui.PointMode.lines,
        Float32List.fromList(byRegion[r.index]),
        Paint()
          ..blendMode = BlendMode.plus
          ..strokeWidth = 0.6
          ..color = tone(r).withValues(alpha: 0.04 + 0.22 * l),
      );
    }

    // The points, the neurons and the pulses, each a stamped glowing dot.
    final count = points.length + nodes.length + network.pairs.length;
    final transforms = Float32List(count * 4);
    final rects = Float32List(count * 4);
    final tints = Int32List(count);
    var k = 0;
    void stamp(double x, double y, double radius, Color c, double alpha) {
      final s = radius * 2 / 32;
      transforms
        ..[k * 4] = s
        ..[k * 4 + 1] = 0
        ..[k * 4 + 2] = x - 16 * s
        ..[k * 4 + 3] = y - 16 * s;
      rects
        ..[k * 4] = 0
        ..[k * 4 + 1] = 0
        ..[k * 4 + 2] = 32
        ..[k * 4 + 3] = 32;
      tints[k] = c.withValues(alpha: alpha.clamp(0, 1)).toARGB32();
      k++;
    }

    void dotFor(BrainPoint p, double boost) {
      final (x, y, z) = place(p.x, p.y, p.z, p.seed);
      final l = lit[p.region.index];
      final wave = 0.5 + 0.5 * math.sin(p.x * 9 + p.y * 5 - t * 5);
      final twinkle = 0.75 + 0.25 * math.sin(t * 3 + p.seed * 60);
      final near = 0.55 + 0.45 * (z + 1.2) / 2.4;
      final alpha = (0.32 + 0.68 * l * (0.55 + 0.45 * wave)) * twinkle * near;
      stamp(x, y, unit * 2.2 * boost * (0.8 + 0.7 * l * wave) * (3.4 / (3.4 - z)), tone(p.region), alpha);
    }

    for (final p in points) {
      dotFor(p, 1);
    }
    for (final p in nodes) {
      dotFor(p, 2.4);
    }
    for (var n = 0; n < network.pairs.length; n++) {
      final (i, j) = network.pairs[n];
      final a = nodes[i], b = nodes[j];
      final l = lit[a.region.index];
      final seed = (n * 0.618) % 1;
      final f = ((t * (0.25 + 0.9 * l) * (0.6 + seed) + seed * 13) % 1 + 1) % 1;
      final (x, y, z) = place(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, a.z + (b.z - a.z) * f, seed);
      final c = Color.lerp(const Color(0xFFFFD999), colours[a.region.index], 0.5 + 0.5 * l)!;
      stamp(x, y, unit * (1.6 + 2.2 * l) * 1.6 * (3.4 / (3.4 - z)), c, (0.12 + 0.95 * l) * math.sin(f * math.pi));
    }

    canvas.drawRawAtlas(dot, transforms, rects, tints, BlendMode.modulate, null, paint);
  }

  @override
  bool shouldRepaint(_BrainPainter old) => true;
}
