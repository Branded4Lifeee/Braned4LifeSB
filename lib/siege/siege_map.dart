/// Your map: everything a person has asked Siege, drawn as a mind that grew.
/// Each subject is a cluster; a question about something already asked joins
/// its cluster, a new subject grows a new one. Made on the phone from the
/// conversations kept there. As web/src/lib/siege/map/map.ts.
library;

import 'dart:math';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';

import '../i18n/i18n.dart';
import 'siege_answer.dart';
import 'siege_brain.dart';
import 'siege_service.dart';
import 'studio_parts.dart';

/// A question, or a passage one led to.
class Spark {
  Spark({required this.question, required this.at});
  final bool question;
  final int at;
  Offset place = Offset.zero;

  /// Its turn to appear, 0 to 1.
  double turn = 0;
}

class Cluster {
  Cluster({
    required this.name,
    required this.colour,
    required this.r,
    required this.sparks,
    required this.of,
  });

  final String name;
  final Color colour;
  final double r;
  final List<Spark> sparks;

  /// The conversations in it, newest first.
  final List<Conversation> of;
  double x = 0;
  double y = 0;
}

typedef Grown = ({List<Cluster> clusters, List<(int, int)> joins});

final _small =
    'about above after again against also always another anyone because been before being below between bible book chapter christian christians could deeper does doing dont each else even ever every explain from give goes have help here himself into jesus just know like lord made make many mean means more most much must need original other over passage people person please pray read really said same scripture shall should siege some someone still such tell than that their them then there these they thing things think this those through today truly under until upon used verse verses very want were what when where which while whole will with word words would write wrote your yourself god christ faith'
        .split(' ')
        .toSet();
final _word = RegExp(r'\p{L}{4,}', unicode: true);

/// The words that carry a question.
Set<String> subjects(String text) => {
  for (final m in _word.allMatches(text.toLowerCase()))
    if (!_small.contains(m[0])) m[0]!,
};

/// Cut to its start, so "forgive" meets "forgiveness".
String _stem(String w) => w.length > 6 ? w.substring(0, 6) : w;

/// Even spread without rows: each next one a golden angle further round.
Offset _spot(int n) => Offset.fromDirection(n * 2.399963, sqrt(n + 0.5));

class _Seed {
  final stems = <String, ({int n, String word})>{};
  final chapters = <String>{};
  final talks = <Conversation>[];
}

Grown grow(List<Conversation> list) {
  int began(Conversation c) => c.said.firstOrNull?.at ?? c.at;
  final talks = [
    for (final c in list)
      if (c.said.any((s) => s.mine)) c,
  ]..sort((a, b) => began(a).compareTo(began(b)));
  final seeds = <_Seed>[];
  for (final c in talks) {
    final words = subjects(
      [
        for (final s in c.said)
          if (s.mine) s.content,
      ].join(' '),
    );
    // Only the passages of the first answers say what it is about.
    final chapters = {
      for (final ref in c.said.expand((s) => s.refs).take(6))
        if (parseRef(ref) case final p?) '${p.code}.${p.c1}',
    };
    _Seed? best;
    var top = 1;
    for (final s in seeds) {
      final score =
          words.where((w) => s.stems.containsKey(_stem(w))).length * 2 +
          chapters.where(s.chapters.contains).length;
      if (score > top) {
        best = s;
        top = score;
      }
    }
    if (best == null) seeds.add(best = _Seed());
    for (final w in words) {
      final had = best.stems[_stem(w)];
      best.stems[_stem(w)] = (n: (had?.n ?? 0) + 1, word: had?.word ?? w);
    }
    best.chapters.addAll(chapters);
    best.talks.add(c);
  }
  final clusters = <Cluster>[];
  for (final (i, s) in seeds.indexed) {
    final sparks = <Spark>[];
    final seen = <String>{};
    for (final c in s.talks) {
      for (final said in c.said) {
        if (said.mine) sparks.add(Spark(question: true, at: said.at));
        for (final ref in said.refs.take(6)) {
          if (seen.add(ref)) sparks.add(Spark(question: false, at: said.at));
        }
      }
    }
    final word = (s.stems.values.toList()
          ..sort(
            (a, b) =>
                b.n != a.n ? b.n - a.n : b.word.length - a.word.length,
          ))
        .firstOrNull
        ?.word;
    final name = word ?? s.talks.first.title;
    final r = 16 + sqrt(sparks.length) * 11;
    for (final (n, p) in sparks.indexed) {
      p.place = _spot(n) * ((r - 6) / sqrt(sparks.length + 0.5));
    }
    clusters.add(
      Cluster(
        name: name.isEmpty
            ? ''
            : name.characters.first.toUpperCase() +
                  name.characters.skip(1).take(27).toString(),
        colour: brainAreas[(i * 7) % (brainAreas.length - 5)].colour,
        r: r,
        sparks: sparks,
        of: s.talks.reversed.toList(),
      ),
    );
  }
  // The largest subjects sit in the middle.
  for (final (i, c)
      in ([...clusters]..sort((a, b) => b.r.compareTo(a.r))).indexed) {
    final p = _spot(i);
    c
      ..x = p.dx * 80
      ..y = p.dy * 62;
  }
  // They push each other apart and drift back to the middle until nothing
  // overlaps.
  for (var round = 0; round < 160; round++) {
    for (var i = 0; i < clusters.length; i++) {
      for (var j = i + 1; j < clusters.length; j++) {
        final (a, b) = (clusters[i], clusters[j]);
        final dx = b.x == a.x ? 0.1 : b.x - a.x;
        final dy = b.y == a.y ? 0.1 : b.y - a.y;
        final d = sqrt(dx * dx + dy * dy);
        // Room below each for its name.
        final want = a.r + b.r + 26;
        if (d >= want) continue;
        final push = (want - d) / 2 / d;
        a.x -= dx * push;
        a.y -= dy * push;
        b.x += dx * push;
        b.y += dy * push;
      }
    }
    if (round < 120) {
      for (final c in clusters) {
        c.x *= 0.992;
        c.y *= 0.985;
      }
    }
  }
  // Each spark's turn is its place in the order asked, not the days between.
  final order = [for (final c in clusters) ...c.sparks]
    ..sort((a, b) => a.at.compareTo(b.at));
  for (final (i, p) in order.indexed) {
    p.turn = i / max(1, order.length);
  }
  return (
    clusters: clusters,
    joins: [
      for (var i = 0; i < seeds.length; i++)
        for (var j = i + 1; j < seeds.length; j++)
          if (seeds[i].chapters.any(seeds[j].chapters.contains)) (i, j),
    ],
  );
}

/// Closes with the conversation to open, if one was chosen.
class MapScreen extends StatefulWidget {
  const MapScreen({super.key, required this.siege});
  final Siege siege;

  @override
  State<MapScreen> createState() => _MapScreenState();
}

class _MapScreenState extends State<MapScreen>
    with SingleTickerProviderStateMixin {
  late final map = grow(widget.siege.conversations);
  static const _takes = Duration(milliseconds: 5200);
  late final _clock = AnimationController.unbounded(vsync: this);
  int? picked;

  void _replay() {
    if (MediaQuery.disableAnimationsOf(context)) {
      _clock.value = 100;
      return;
    }
    // Seconds since it began to grow; it breathes on for as long as it is open.
    const long = 3600.0;
    _clock
      ..value = 0
      ..animateTo(long, duration: const Duration(seconds: 3600));
  }

  bool _began = false;
  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_began) return;
    _began = true;
    _replay();
  }

  @override
  void dispose() {
    _clock.dispose();
    super.dispose();
  }

  void _tap(Offset at, Size size) {
    final (scale, middle) = _fit(map.clusters, size);
    final p = (at - middle) / scale;
    int? best;
    var near = double.infinity;
    for (final (i, c) in map.clusters.indexed) {
      final d = (Offset(c.x, c.y) - p).distance;
      if (d < c.r + 18 && d < near) {
        best = i;
        near = d;
      }
    }
    setState(() => picked = best == picked ? null : best);
  }

  @override
  Widget build(BuildContext context) {
    final still = MediaQuery.disableAnimationsOf(context);
    final clusters = map.clusters;
    if (clusters.isEmpty)
      return StudioPage(
        title: t('Your map'),
        children: [
          Text(
            t(
              'Your map is empty. Ask Siege something and the first subject begins to grow.',
            ),
            style: sayStyle(context),
          ),
          FilledButton(
            style: bigButton,
            onPressed: () => Navigator.pop(context),
            child: Text(t('Ask Siege')),
          ),
        ],
      );
    final size = Size(
      MediaQuery.sizeOf(context).width,
      (MediaQuery.sizeOf(context).height * 0.5).clamp(260, 520),
    );
    final chosen = picked == null ? null : clusters[picked!];
    return Scaffold(
      appBar: AppBar(title: Text(t('Your map'))),
      body: ListView(
        padding: const EdgeInsets.only(bottom: 32),
        children: [
          ExcludeSemantics(
            child: GestureDetector(
              onTapUp: (d) => _tap(d.localPosition, size),
              child: RepaintBoundary(
                child: CustomPaint(
                  size: size,
                  painter: _MapPainter(
                    map: map,
                    clock: _clock,
                    takes: _takes.inMilliseconds / 1000,
                    still: still,
                    picked: picked,
                    light: Theme.of(context).brightness == Brightness.light,
                    ink: Theme.of(context).colorScheme.onSurface,
                  ),
                ),
              ),
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(18, 12, 18, 0),
            child: chosen != null
                ? Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        chosen.name,
                        style: bigStyle(context)?.copyWith(
                          color:
                              Theme.of(context).brightness == Brightness.dark
                              ? chosen.colour
                              : null,
                        ),
                      ),
                      for (final c in chosen.of)
                        ListTile(
                          contentPadding: EdgeInsets.zero,
                          title: Text(c.title),
                          subtitle: Text(
                            MaterialLocalizations.of(context).formatMediumDate(
                              DateTime.fromMillisecondsSinceEpoch(c.at),
                            ),
                          ),
                          trailing: const Icon(Icons.chevron_right),
                          onTap: () => Navigator.pop(context, c.id),
                        ),
                    ],
                  )
                : Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        fill(
                          t(
                            '{n} subjects and {all} sparks so far. Every new subject you ask about grows a new one. Tap one to open it.',
                          ),
                          {
                            'n': clusters.length,
                            'all': clusters.fold<int>(
                              0,
                              (n, c) => n + c.sparks.length,
                            ),
                          },
                        ),
                        style: softStyle(context),
                      ),
                      const SizedBox(height: 12),
                      // The same map as a list, for those who cannot see or
                      // tap the picture.
                      Wrap(
                        spacing: 8,
                        children: [
                          for (final (i, c) in clusters.indexed)
                            ActionChip(
                              avatar: Icon(
                                Icons.circle,
                                size: 12,
                                color: c.colour,
                              ),
                              label: Text(c.name),
                              onPressed: () => setState(() => picked = i),
                            ),
                        ],
                      ),
                      if (!still)
                        TextButton.icon(
                          icon: const Icon(Icons.replay),
                          label: Text(t('Watch it grow again')),
                          onPressed: _replay,
                        ),
                    ],
                  ),
          ),
        ],
      ),
    );
  }
}

/// Where the map sits: all of it, with a little air.
(double, Offset) _fit(List<Cluster> clusters, Size size) {
  var box = Rect.zero;
  for (final c in clusters) {
    final reach = c.r * 1.5;
    box = box.expandToInclude(
      Rect.fromLTRB(c.x - reach, c.y - reach, c.x + reach, c.y + reach + 8),
    );
  }
  final s = min(
    1.7,
    min((size.width - 4) / box.width, (size.height - 4) / box.height),
  );
  return (s, size.center(Offset.zero) - box.center * s);
}

class _MapPainter extends CustomPainter {
  _MapPainter({
    required this.map,
    required this.clock,
    required this.takes,
    required this.still,
    required this.picked,
    required this.light,
    required this.ink,
  }) : super(repaint: clock);

  final Grown map;
  final Animation<double> clock;
  final double takes;
  final bool still;
  final int? picked;
  final bool light;
  final Color ink;

  @override
  void paint(Canvas canvas, Size size) {
    final now = clock.value;
    final age = still ? 2.0 : now / takes;
    double grown(Spark p) => ((age - p.turn) * 7).clamp(0.0, 1.0);
    double born(Cluster c) => c.sparks.isEmpty ? 1 : grown(c.sparks.first);
    final (s, middle) = _fit(map.clusters, size);
    Offset place(Cluster c) => middle + Offset(c.x, c.y) * s;
    final blend = light ? BlendMode.multiply : BlendMode.plus;
    for (final (a, b) in map.joins) {
      final (p, q) = (map.clusters[a], map.clusters[b]);
      final g = min(born(p), born(q));
      if (g == 0) continue;
      final (from, to) = (place(p), place(q));
      final bend = ((a * 7 + b * 3) % 5) - 2;
      final across = Offset(to.dy - from.dy, from.dx - to.dx) * (0.09 * bend);
      final line = Path()
        ..moveTo(from.dx, from.dy)
        ..quadraticBezierTo(
          (from.dx + to.dx) / 2 + across.dx,
          (from.dy + to.dy) / 2 + across.dy,
          to.dx,
          to.dy,
        );
      canvas.drawPath(
        line,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = 1.3
          ..blendMode = blend
          ..shader = ui.Gradient.linear(from, to, [
            p.colour.withValues(alpha: 0.5 * g),
            q.colour.withValues(alpha: 0.5 * g),
          ]),
      );
      if (!still) {
        // A thought running along the path.
        final f = (now / 3.8 + a * 0.37 + b * 0.21) % 1;
        final control = (from + to) / 2 + across;
        final at =
            from * ((1 - f) * (1 - f)) +
            control * (2 * f * (1 - f)) +
            to * (f * f);
        canvas.drawCircle(
          at,
          1.8,
          Paint()
            ..blendMode = blend
            ..color = q.colour.withValues(alpha: 0.8 * g),
        );
      }
    }
    for (final (i, c) in map.clusters.indexed) {
      final g = born(c);
      if (g == 0) continue;
      final dim = picked != null && picked != i ? 0.35 : 1.0;
      final breath = still ? 1.0 : 1 + sin(now / 1.5 + i) * 0.05;
      final at = place(c);
      final r = c.r * s * 1.5 * g * breath;
      canvas.drawCircle(
        at,
        r,
        Paint()
          ..blendMode = blend
          ..shader = ui.Gradient.radial(at, r, [
            c.colour.withValues(alpha: 0.42 * dim),
            c.colour.withValues(alpha: 0),
          ]),
      );
      final thread = Paint()
        ..blendMode = blend
        ..strokeWidth = 0.8;
      final dot = Paint()..blendMode = blend;
      for (final p in c.sparks) {
        final e = grown(p);
        if (e == 0) continue;
        final to = at + p.place * s;
        canvas.drawLine(
          at,
          to,
          thread..color = c.colour.withValues(alpha: 0.3 * e * dim),
        );
        // Each one flashes a little as it is born.
        canvas.drawCircle(
          to,
          (p.question ? 4.2 : 2.1) * max(0.7, s) * (1 + sin(e * pi) * 0.9),
          dot
            ..color = c.colour.withValues(
              alpha: (p.question ? 1 : 0.75) * e * dim,
            ),
        );
      }
    }
    for (final (i, c) in map.clusters.indexed) {
      if (map.clusters.length > 14 && c.r <= 40 && picked != i) continue;
      final faded = born(c) * (picked != null && picked != i ? 0.4 : 1);
      if (faded == 0) continue;
      final name = TextPainter(
        text: TextSpan(
          text: c.name,
          style: TextStyle(
            fontSize: 12.5,
            fontWeight: FontWeight.w600,
            color: ink.withValues(alpha: faded),
          ),
        ),
        textDirection: TextDirection.ltr,
      )..layout();
      name.paint(
        canvas,
        place(c) + Offset(-name.width / 2, c.r * s + 4),
      );
      name.dispose();
    }
  }

  @override
  bool shouldRepaint(_MapPainter old) =>
      old.picked != picked || old.light != light || old.still != still;
}
