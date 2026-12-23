/// Siege's brain: thousands of glowing points in the folded shape of a brain,
/// with neurons that fire from the middle of each area and sparks that run
/// between areas. It lights only for what Siege is really doing: the threads
/// the server tells of. The same shape, areas and colours as the website
/// (web/src/lib/siege/brain.ts, brainGL.ts).
library;

import 'dart:async';
import 'dart:isolate';
import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/scheduler.dart';

import '../i18n/i18n.dart';

enum BrainStage { idle, deciding, reading, searching, words, checking, writing, done }

typedef Vec = (double, double, double);

/// Where an area sits: a place, how far it reaches, and how strongly.
typedef Spot = (double x, double y, double z, double radius, double strength);

/// The same spot on both sides of the brain.
List<Spot> _both(double x, double y, double z, double r, [double left = 1, double right = 0.9]) => [
  (x, y, -z, r, left),
  (x, y, z, r, right),
];

/// x runs back (-) to front (+), y down to up, z from the brain's left (-) to
/// its right (+). Language sits on the left, as it does in most people.
final List<({String code, String label, Color colour, List<Spot> at})> brainAreas = [
  (code: 'think', label: msg('brain|Thinking'), colour: Color.fromARGB(255, 168, 120, 255), at: _both(0.76, 0.34, 0.28, 0.3)),
  (code: 'ask', label: msg('brain|What you’re asking'), colour: Color.fromARGB(255, 205, 165, 255), at: _both(0.93, 0.2, 0.07, 0.2)),
  (code: 'feel', label: msg('brain|How you feel'), colour: Color.fromARGB(255, 255, 120, 140), at: _both(0.3, -0.2, 0.27, 0.17)),
  (code: 'read', label: msg('brain|Reading'), colour: Color.fromARGB(255, 70, 155, 255), at: _both(-0.95, 0.08, 0.2, 0.27)),
  (code: 'kind', label: msg('brain|Kind of writing'), colour: Color.fromARGB(255, 110, 200, 255), at: [(-0.55, -0.25, -0.38, 0.19, 1)]),
  (code: 'search', label: msg('brain|Searching'), colour: Color.fromARGB(255, 40, 220, 190), at: _both(-0.04, -0.19, 0.3, 0.2)),
  (code: 'topics', label: msg('brain|Topics'), colour: Color.fromARGB(255, 95, 230, 130), at: _both(0.5, -0.26, 0.42, 0.2)),
  (code: 'people', label: msg('brain|People'), colour: Color.fromARGB(255, 160, 235, 110), at: [(-0.18, -0.27, 0.44, 0.2, 1), (-0.14, -0.32, -0.44, 0.14, 0.6)]),
  (code: 'places', label: msg('brain|Places'), colour: Color.fromARGB(255, 60, 210, 235), at: _both(-0.4, 0.02, 0.13, 0.18)),
  (code: 'when', label: msg('brain|When it happened'), colour: Color.fromARGB(255, 215, 225, 120), at: _both(-0.5, 0.62, 0.1, 0.21)),
  (code: 'words', label: msg('brain|Original words'), colour: Color.fromARGB(255, 255, 150, 45), at: [(-0.3, 0, -0.57, 0.22, 1)]),
  (code: 'grammar', label: msg('brain|Grammar'), colour: Color.fromARGB(255, 255, 185, 90), at: [(0.2, 0.08, -0.6, 0.18, 1)]),
  (code: 'connect', label: msg('brain|Connecting'), colour: Color.fromARGB(255, 255, 215, 80), at: _both(-0.56, 0.38, 0.48, 0.22, 1, 0.6)),
  (code: 'whole', label: msg('brain|The whole Bible'), colour: Color.fromARGB(255, 255, 235, 150), at: [(-0.18, 0.5, 0.5, 0.28, 1), (-0.18, 0.56, -0.46, 0.2, 0.7)]),
  (code: 'remember', label: msg('brain|Remembering you'), colour: Color.fromARGB(255, 130, 240, 205), at: _both(-0.3, 0.3, 0.07, 0.19)),
  (code: 'differ', label: msg('brain|Where Christians differ'), colour: Color.fromARGB(255, 215, 110, 255), at: [(0.48, 0.5, 0.36, 0.24, 1), (0.44, 0.56, -0.32, 0.16, 0.6)]),
  (code: 'check', label: msg('brain|Checking'), colour: Color.fromARGB(255, 255, 105, 180), at: _both(0.42, 0.32, 0.06, 0.2)),
  (code: 'doubt', label: msg('brain|Looking for mistakes'), colour: Color.fromARGB(255, 255, 70, 120), at: [(0.56, 0.02, 0.52, 0.22, 1)]),
  (code: 'choose', label: msg('brain|Choosing words'), colour: Color.fromARGB(255, 255, 110, 60), at: [(0.54, 0, -0.55, 0.2, 1)]),
  (code: 'write', label: msg('brain|Writing'), colour: Color.fromARGB(255, 255, 75, 50), at: [(0.05, 0.68, -0.35, 0.2, 1), (-0.66, -0.4, 0.22, 0.25, 0.6), (-0.66, -0.4, -0.22, 0.22, 0.4)]),
  (code: 'setting', label: msg('brain|Setting'), colour: Color.fromARGB(255, 90, 200, 255), at: [(0.52, 0.5, -0.26, 0, 0)]),
  (code: 'languages', label: msg('brain|Languages'), colour: Color.fromARGB(255, 255, 170, 60), at: [(0.76, 0, -0.24, 0, 0)]),
  (code: 'bible', label: msg('brain|Whole Bible'), colour: Color.fromARGB(255, 255, 235, 130), at: [(0.78, 0.2, -0.16, 0, 0)]),
  (code: 'pastor', label: msg('brain|Pastor'), colour: Color.fromARGB(255, 120, 240, 170), at: [(0.56, 0.08, -0.42, 0, 0)]),
  (code: 'skeptic', label: msg('brain|Skeptic'), colour: Color.fromARGB(255, 255, 90, 140), at: [(0.56, 0.34, -0.46, 0, 0)]),
];

/// The last five areas are the thinkers, which have no surface of their own.
final int _surface = brainAreas.length - 5;
final Map<String, int> _index = {for (final (i, a) in brainAreas.indexed) a.code: i};

/// The areas joined by a path, by their place in [brainAreas].
const brainPaths = <(int, int)>[
  (3, 0), (3, 4), (4, 10), (3, 10), (10, 11), (11, 18), (10, 18), (18, 19), (12, 0), (12, 10), (5, 12), (5, 0), (5, 6), (6, 0), (6, 2), (2, 1), (2, 0), (1, 0), (14, 1), (14, 5),
  (5, 16), (16, 0), (16, 3), (8, 5), (8, 3), (8, 9), (9, 12), (7, 8), (7, 5), (13, 12), (13, 0), (13, 15), (15, 0), (17, 16), (17, 15), (17, 5), (16, 18), (9, 0), (13, 9), (0, 18),
  (20, 8), (20, 9), (20, 7), (20, 4), (21, 10), (21, 11), (21, 3), (22, 13), (22, 12), (22, 5), (23, 2), (23, 1), (23, 6), (24, 17), (24, 16), (24, 15),
  (20, 0), (21, 0), (22, 0), (23, 0), (24, 0),
];

/// The areas a stage lights when the server names none.
const brainLit = <BrainStage, List<String>>{
  BrainStage.idle: [],
  BrainStage.deciding: ['think'],
  BrainStage.reading: ['read'],
  BrainStage.searching: ['search'],
  BrainStage.words: ['words', 'grammar'],
  BrainStage.checking: ['check'],
  BrainStage.writing: ['choose', 'write'],
  BrainStage.done: [],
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

/// One thread of Siege's work starting or ending, as the server told it.
class Fired {
  const Fired(this.id, {required this.start, this.areas = const [], this.from = const []});

  /// An older server names no areas, so its line says which.
  factory Fired.of(Map e) {
    final areas = [
      for (final a in (e['areas'] is List ? e['areas'] as List : const []))
        if (_index.containsKey(a)) a as String,
    ];
    return Fired(
      '${e['id'] ?? ''}',
      start: e['state'] == 'start',
      areas: areas.isEmpty ? brainLit[brainStageOf('${e['text'] ?? ''}')]! : areas,
      from: [for (final x in (e['from'] is List ? e['from'] as List : const [])) '$x'],
    );
  }

  final String id;
  final bool start;
  final List<String> areas;

  /// The threads whose findings set it off.
  final List<String> from;
}

// Lookups take a few thousandths of a second, too quick to see. Each is shown
// in the order it really ran, stretched to these times (seconds).
const _apart = 0.13;
const _shown = 1.7;

/// How long a signal between two areas glows.
const _signal = 1.8;

class _Running {
  _Running(this.areas, this.from);
  final List<int> areas;
  final double from;
  double to = double.infinity;
  List<int> paths = const [];
}

/// How lit each area and path is. It only ever answers to [fire] and
/// [setStage]: nothing glows for show, beyond the faint resting glow.
class Mind {
  Mind([Map<String, int>? used]) : used = used ?? {};

  /// How often each path has been used on this phone, "a-b" by area code.
  final Map<String, int> used;
  final level = Float64List(brainAreas.length);
  final flow = Float64List(brainPaths.length);
  BrainStage _stage = BrainStage.idle;
  final _running = <String, _Running>{};
  final _signals = <int, double>{};
  double _clear = 0;
  double _at = 0;

  static final _choose = _index['choose']!;

  /// While the answer is written, words run from the thinking to the hand.
  static final _hand = {...brainRoute(0, _choose), ...brainRoute(_choose, _index['write']!)};

  void setStage(BrainStage stage) {
    if (stage == BrainStage.writing && _stage != stage) _send([0], [_choose], _at);
    _stage = stage;
  }

  /// A new question: what the last one lit fades out on its own.
  void forget() => _running.clear();

  void fire(Fired e) {
    if (!e.start) {
      final had = _running[e.id];
      if (had == null) return;
      had.to = math.max(_at, had.from + _shown);
      // What it found goes back to where the thinking is done.
      _send(had.areas, [0], had.to - 0.5);
      return;
    }
    if (e.areas.isEmpty) return;
    final from = math.max(_at, _clear);
    _clear = from + _apart;
    final areas = [for (final a in e.areas) _index[a]!];
    // Set off by other threads, or by the thinking itself.
    final sources = [for (final id in e.from) ?_running[id]];
    var start = from;
    for (final s in sources) {
      start = math.max(start, math.min(s.from + _shown * 0.6, from + 1.2));
    }
    final run = _running[e.id] = _Running(areas, start);
    _send(sources.isEmpty ? const [0] : {for (final s in sources) s.areas.first}, areas, start - 0.3);
    // A thinker works together with the areas it leans on.
    if (areas.first >= _surface) {
      run.paths = [for (final b in areas.skip(1)) ...brainRoute(areas.first, b)];
      _send([areas.first], areas.skip(1), start);
    }
  }

  void _send(Iterable<int> from, Iterable<int> to, double when) {
    for (final a in from) {
      for (final b in to) {
        for (final p in brainRoute(a, b)) {
          _signals[p] = math.max(_signals[p] ?? 0, math.max(when, _at) + _signal);
          used.update(_keyOf(p), (n) => n + 1, ifAbsent: () => 1);
        }
      }
    }
  }

  /// How worn in a path is, 0 to 1: the more Siege has used it here, the more it shows.
  double worn(int path) => 1 - math.exp(-(used[_keyOf(path)] ?? 0) / 60);

  /// The areas at work now, brightest first, at most [most], then in their own order.
  List<int> lit([int most = 6]) {
    final on = [
      for (var i = 0; i < level.length; i++)
        if (level[i] > 0.45) i,
    ]..sort((a, b) => level[b].compareTo(level[a]));
    return on.take(most).toList()..sort();
  }

  /// Moves everything on to [now] (seconds). Areas swell and fade; none snaps on or off.
  void step(double now, {bool settle = false}) {
    final dt = settle ? 10.0 : (now - _at).clamp(0.0, 0.1);
    _at = math.max(_at, now);
    final goal = Float64List(level.length);
    final busy = {if (_stage == BrainStage.writing) ..._hand};
    // The thinking part holds the question from start to finish.
    if (_stage != BrainStage.idle && _stage != BrainStage.done) goal[0] = _stage == BrainStage.deciding ? 1 : 0.7;
    for (final a in brainLit[_stage]!) {
      goal[_index[a]!] = 1;
    }
    if (_running.length > 60) _running.removeWhere((_, r) => now > r.to);
    for (final r in _running.values) {
      if (now > r.to || (now < r.from && !settle)) continue;
      for (final (i, a) in r.areas.indexed) {
        goal[a] = math.max(goal[a], i == 0 ? 1 : 0.8);
      }
      busy.addAll(r.paths);
    }
    for (var i = 0; i < goal.length; i++) {
      final rest = i >= _surface
          ? 0.0
          : switch (_stage) {
              BrainStage.done => 0.34,
              BrainStage.idle => 0.17 + 0.05 * math.sin(now * 0.9 + i * 1.9),
              _ => 0.07 + 0.04 * math.sin(now * 1.1 + i * 1.9),
            };
      final to = math.max(rest, goal[i]);
      level[i] += (to - level[i]) * (1 - math.exp(-dt / (to > level[i] ? 0.38 : 0.85)));
    }
    for (var p = 0; p < flow.length; p++) {
      final until = _signals[p] ?? 0;
      final to = until > now && until - now <= _signal + 0.05
          ? 1.0
          : busy.contains(p)
          ? 0.85
          : 0.0;
      flow[p] += (to - flow[p]) * (1 - math.exp(-dt / (to > 0 ? 0.3 : 0.7)));
    }
  }
}

String _keyOf(int path) => '${brainAreas[brainPaths[path].$1].code}-${brainAreas[brainPaths[path].$2].code}';

final _routes = <int, List<int>>{};

/// The fewest paths that lead from one area to another; never through a thinker.
List<int> brainRoute(int a, int b) => _routes.putIfAbsent(a * 100 + b, () {
  if (a == b) return const [];
  final came = <int, (int, int)>{a: (-1, -1)};
  final queue = [a];
  for (var i = 0; i < queue.length && !came.containsKey(b); i++) {
    final u = queue[i];
    if (u != a && u >= _surface) continue;
    for (final (p, (m, n)) in brainPaths.indexed) {
      final v = m == u
          ? n
          : n == u
          ? m
          : null;
      if (v == null || came.containsKey(v)) continue;
      came[v] = (u, p);
      queue.add(v);
    }
  }
  final out = <int>[];
  for (var at = b; at != a && came.containsKey(at); at = came[at]!.$1) {
    out.insert(0, came[at]!.$2);
  }
  return out;
});

// The shape ------------------------------------------------------------------

/// The same small seeded random as the website, so both draw the same brain.
double Function() brainRandom(int seed) {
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

double _hash(int x, int y, int z) {
  var h = ((x * 374761393) ^ (y * 668265263) ^ (z * 610839777)) & 0xFFFFFFFF;
  h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF;
  return (h ^ (h >> 16)) / 4294967296;
}

double _fade(double t) => t * t * t * (t * (t * 6 - 15) + 10);
double _mix(double a, double b, double t) => a + (b - a) * t;
double _sq(double x) => x * x;

/// Smooth noise from -1 to 1.
double _noise(double x, double y, double z) {
  final i = x.floor(), j = y.floor(), k = z.floor();
  final u = _fade(x - i), v = _fade(y - j), w = _fade(z - k);
  double row(int b, int c) => _mix(_hash(i, j + b, k + c), _hash(i + 1, j + b, k + c), u);
  return _mix(_mix(row(0, 0), row(1, 0), v), _mix(row(0, 1), row(1, 1), v), w) * 2 - 1;
}

/// How deep in a fold of the surface a place is: 1 at the bottom of a groove.
double _groove(double x, double y, double z) {
  final wx = _noise(x * 2.2 + 9, y * 2.2, z * 2.2) * 0.5;
  final wy = _noise(x * 2.2, y * 2.2 + 7, z * 2.2) * 0.5;
  final wz = _noise(x * 2.2, y * 2.2, z * 2.2 + 5) * 0.5;
  return math.exp(-_sq(_noise((x + wx) * 5.2, (y + wy) * 5.2, (z + wz) * 5.2) * 13));
}

/// The two areas a place belongs to most, and how much.
(int, double, int, double) brainAreasAt(Vec p) {
  final (px, py, pz) = p;
  final ragged = 1.15 * (0.55 + 0.9 * (_noise(px * 5 + 3, py * 5, pz * 5) * 0.9 + 0.5));
  var a = 0, b = 0;
  var wa = 0.0, wb = 0.0;
  for (var i = 0; i < _surface; i++) {
    var m = 0.0;
    for (final (x, y, z, r, k) in brainAreas[i].at) {
      m = math.max(m, k * math.exp(-1.15 * (_sq(px - x) + _sq(py - y) + _sq(pz - z)) / (r * r)));
    }
    if (m > wa) {
      b = a;
      wb = wa;
      a = i;
      wa = m;
    } else if (m > wb) {
      b = i;
      wb = m;
    }
  }
  return (a, math.min(1, wa * ragged), b, math.min(1, wb * ragged));
}

double _oval(double x, double y, double z, Vec c, Vec r) =>
    _sq((x - c.$1) / r.$1) + _sq((y - c.$2) / r.$2) + _sq((z - c.$3) / r.$3);

/// One place on the brain's surface, at random: where it is, which way is out,
/// and how deep in a fold.
({Vec p, Vec n, double groove}) brainPlace(double Function() r) {
  final part = r();
  while (true) {
    final u = r() * 2 - 1, a = r() * math.pi * 2, s = math.sqrt(1 - u * u);
    final side = r() < 0.5 ? 1.0 : -1.0;
    final dx = s * math.cos(a), dz = s * math.sin(a);
    if (part >= 0.97) {
      final t = r(), w = 0.115 - 0.035 * t;
      return (
        p: (-0.3 - t * 0.13 + math.cos(a) * w, -0.32 - t * 0.55, math.sin(a) * w),
        n: (math.cos(a), 0, math.sin(a)),
        groove: 0.25,
      );
    }
    final half = part < 0.7, lobe = !half && part < 0.86;
    final Vec c = half
        ? (0, 0.12, side * 0.235)
        : lobe
        ? (0.12, -0.23, side * 0.41)
        : (-0.66, -0.4, side * 0.22);
    final Vec size = half
        ? (1.04, 0.7, 0.385)
        : lobe
        ? (0.6, 0.27, 0.225)
        : (0.33, 0.23, 0.3);
    final x = c.$1 + dx * size.$1, z = c.$3 + dz * size.$3;
    var y = c.$2 + u * size.$2;
    final nx = dx / size.$1, ny = u / size.$2, nz = dz / size.$3;
    final long = math.sqrt(nx * nx + ny * ny + nz * nz);
    final Vec n = (nx / long, ny / long, nz / long);
    if (half) {
      if (y < -0.22) y = -0.22 + (y + 0.22) * 0.35;
      if (z * side < 0.015) continue;
      y *= 1 - 0.12 * math.max(0, x);
      if (_oval(x, y, z, (0.12, -0.23, side * 0.41), (0.58, 0.25, 0.2)) < 1) continue;
    } else if (_oval(x, y, z, (0, 0.12, side * 0.235), lobe ? (1, 0.66, 0.365) : (1, 0.6, 0.365)) < (lobe ? 1 : 0.95)) {
      continue;
    }
    final small = !half && !lobe;
    final g = small ? 0.5 + 0.5 * math.sin(y * 95 + math.sin(z * 9) * 1.5 + x * 8) : _groove(x, y, z);
    final deep = g * (small ? 0.02 : 0.075);
    return (p: (x - n.$1 * deep, y - n.$2 * deep, z - n.$3 * deep), n: n, groove: g);
  }
}

bool _inside(Vec p) {
  final (x, y, z) = p;
  return [1.0, -1.0].any(
    (s) =>
        (_oval(x, y, z, (0, 0.12, s * 0.235), (0.97, 0.63, 0.35)) < 1 && y > -0.27) ||
        _oval(x, y, z, (0.12, -0.23, s * 0.41), (0.56, 0.24, 0.2)) < 1 ||
        _oval(x, y, z, (-0.66, -0.4, s * 0.22), (0.31, 0.21, 0.28)) < 1,
  );
}

double _apart2(Vec a, Vec b) => _sq(a.$1 - b.$1) + _sq(a.$2 - b.$2) + _sq(a.$3 - b.$3);

/// A branch of neurons firing outward from the middle of an area.
typedef BrainBranch = ({int area, double strength, double late, Vec seat, List<({Vec a, Vec m, Vec b, int depth})> links});

/// The neurons, and from each area's middle the branch of them it fires.
({List<Vec> nodes, List<BrainBranch> branches}) brainNeurons(int count, int most, {int seed = 11}) {
  final r = brainRandom(seed);
  final nodes = <Vec>[];
  while (nodes.length < count) {
    final (:p, :n, :groove) = brainPlace(r);
    if (groove > 0.45) continue;
    final deep = r() < 0.6 ? 0.03 + r() * 0.05 : 0.1 + r() * 0.22;
    nodes.add((p.$1 - n.$1 * deep, p.$2 - n.$2 * deep, p.$3 - n.$3 * deep));
  }
  final near = math.max(6, (count / 60).round());
  for (final area in brainAreas.take(_surface)) {
    for (final (x, y, z, size, _) in area.at) {
      for (var i = 0; i < near; i++) {
        final Vec p = (
          x + (r() + r() - 1) * size * 0.9,
          y + (r() + r() - 1) * size * 0.8,
          z * 0.93 + (r() + r() - 1) * size * 0.6,
        );
        if (_inside(p)) nodes.add(p);
      }
    }
  }
  final joined = List.generate(nodes.length, (_) => <({int to, Vec m})>[]);
  for (final (i, a) in nodes.indexed) {
    final best = <(double, int)>[];
    for (final (j, b) in nodes.indexed) {
      final d = _apart2(a, b);
      if (j == i || d > 0.06 || (best.length == 4 && d >= best[3].$1)) continue;
      best
        ..add((d, j))
        ..sort((m, n) => m.$1.compareTo(n.$1));
      if (best.length > 4) best.removeLast();
    }
    for (final (_, j) in best) {
      if (joined[i].any((e) => e.to == j)) continue;
      final b = nodes[j];
      double bent(double v, double w) => (v + w) / 2 + (r() - 0.5) * 0.07;
      final Vec m = (bent(a.$1, b.$1), bent(a.$2, b.$2), bent(a.$3, b.$3));
      joined[i].add((to: j, m: m));
      joined[j].add((to: i, m: m));
    }
  }
  final branches = <BrainBranch>[];
  for (final (ai, area) in brainAreas.take(_surface).indexed) {
    for (final (n, (x, y, z, size, strength)) in area.at.indexed) {
      final Vec c = (x, y, z * 0.93);
      var seat = 0;
      for (final (i, p) in nodes.indexed) {
        if (joined[i].length > 2 && _apart2(p, c) < _apart2(nodes[seat], c)) seat = i;
      }
      final depth = {seat: 0};
      final queue = [seat];
      final links = <({Vec a, Vec m, Vec b, int depth})>[];
      for (var q = 0; q < queue.length && links.length < most; q++) {
        final from = queue[q];
        for (final (:to, :m) in joined[from]) {
          if (depth.containsKey(to) || _apart2(nodes[to], c) > _sq(size * 2)) continue;
          depth[to] = depth[from]! + 1;
          links.add((a: nodes[from], m: m, b: nodes[to], depth: depth[from]!));
          queue.add(to);
        }
      }
      branches.add((area: ai, strength: strength, late: n * 0.8 + ai * 0.37, seat: nodes[seat], links: links));
    }
  }
  return (nodes: nodes, branches: branches);
}

/// The bundles along each path, on the left and, where both areas are on both
/// sides, on the right: four places a smooth curve passes through.
List<({int path, List<Vec> points})> brainTracts() {
  Vec middle(int i, int n) {
    final (x, y, z, _, _) = brainAreas[i].at[n];
    return (x, y, z * 0.92);
  }

  List<Vec> curve(Vec a, Vec b, int i) {
    final long = math.sqrt(_apart2(a, b));
    final lift = (((i * 0.618) % 1) - 0.35) * 0.34 * long;
    Vec at(double f) {
      final w = math.sin(math.pi * f), y = _mix(a.$2, b.$2, f);
      return (
        _mix(a.$1, b.$1, f),
        y + lift * w + (y < 0.05 ? 0.1 * w * long : 0),
        _mix(a.$3, b.$3, f) * (1 - 0.3 * w * math.min(1, long)),
      );
    }

    return [a, at(1 / 3), at(2 / 3), b];
  }

  return [
    for (final (path, (a, b)) in brainPaths.indexed) ...[
      (path: path, points: curve(middle(a, 0), middle(b, 0), path)),
      if (path % 3 == 0 && brainAreas[a].at.length > 1 && brainAreas[b].at.length > 1)
        (path: path, points: curve(middle(a, 1), middle(b, 1), path)),
    ],
  ];
}

/// A place along a tract, 0 to 1.
Vec _along(List<Vec> q, double f) {
  final x = (f * 3).clamp(0.0, 2.99999);
  final i = x.floor(), t = x - i;
  final a = q[math.max(0, i - 1)], b = q[i], c = q[i + 1], d = q[math.min(3, i + 2)];
  double on(double a, double b, double c, double d) =>
      0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  return (on(a.$1, b.$1, c.$1, d.$1), on(a.$2, b.$2, c.$2, d.$2), on(a.$3, b.$3, c.$3, d.$3));
}

const _points = 10000;
const _fibres = 3;
const _fibreSteps = 10;
const _sparks = 14;

/// Everything that is placed once, as plain numbers ready to turn and draw.
class _Shape {
  _Shape() {
    final r = brainRandom(7);
    for (var i = 0; i < _points; i++) {
      final (:p, :n, :groove) = brainPlace(r);
      final size = r();
      final (a, wa, b, wb) = brainAreasAt(p);
      surface.setAll(i * 9, [p.$1, p.$2, p.$3, n.$1, n.$2, n.$3, math.pow(1 - groove, 1.6).toDouble(), size, 0]);
      weights
        ..[i * 2] = wa
        ..[i * 2 + 1] = wb;
      areas
        ..[i * 2] = a
        ..[i * 2 + 1] = b;
    }
    branches = brainNeurons(320, 45).branches;
    for (final t in tracts) {
      final strays = [
        for (var i = 0; i < _fibres; i++)
          () {
            final h = r() * 2 * math.pi, m = math.sqrt(r()) * 0.036;
            return (math.cos(h) * m, math.sin(h) * m, (r() - 0.5) * 0.05);
          }(),
      ];
      fibres.add([
        for (final s in strays)
          for (var i = 0; i <= _fibreSteps; i++)
            () {
              final f = i / _fibreSteps, w = 0.3 + 0.7 * math.sin(math.pi * f);
              final (x, y, z) = _along(t.points, f);
              return (x + s.$1 * w, y + s.$2 * w, z + s.$3 * w);
            }(),
      ]);
      sparks.add([
        for (var i = 0; i < _sparks; i++)
          (
            stray: strays[i % _fibres],
            at: r(),
            speed: (0.24 + r() * 0.22) * (r() < 0.35 ? -1 : 1),
            hot: r() > 0.82,
          ),
      ]);
    }
  }

  final surface = Float32List(_points * 9);
  final weights = Float32List(_points * 2);
  final areas = Uint8List(_points * 2);
  late final List<BrainBranch> branches;
  final tracts = brainTracts();
  final fibres = <List<Vec>>[];
  final sparks = <List<({Vec stray, double at, double speed, bool hot})>>[];

  late final int stamps =
      _points + branches.fold<int>(0, (n, b) => n + b.links.length + 2) + tracts.length * _sparks + 10;
}

enum BrainSize { full, large, medium, small }

/// The brain, drawn through drawRawAtlas: one soft glowing dot, stamped
/// thousands of times with its own colour and size.
class SiegeBrain extends StatefulWidget {
  const SiegeBrain({super.key, required this.stage, this.fired = const [], this.size = BrainSize.large, this.paths, this.onRest});

  final BrainStage stage;

  /// Everything Siege did for this question, in order. A new list is a new question.
  final List<Fired> fired;
  final BrainSize size;

  /// The paths used before on this phone; counted up as Siege uses them.
  final Map<String, int>? paths;

  /// Siege finished: a good time to keep [paths].
  final VoidCallback? onRest;

  @override
  State<SiegeBrain> createState() => _SiegeBrainState();
}

class _SiegeBrainState extends State<SiegeBrain> with SingleTickerProviderStateMixin {
  static _Shape? _shape;
  static ui.Image? _dot;

  late final Ticker _ticker = createTicker(_tick);
  late final _mind = Mind(widget.paths);
  final _time = ValueNotifier<double>(0);
  final _names = ValueNotifier<List<int>>(const []);

  /// How much of the surface is drawn; halved on a phone that can't keep up.
  final _detail = ValueNotifier<int>(_points);
  int _slow = 0;
  int _told = 0;
  List<Fired> _heard = const [];
  double _namedAt = 0;
  Duration _last = Duration.zero;
  bool _still = false;

  @override
  void initState() {
    super.initState();
    if (_dot == null) unawaited(_make());
    _hear();
  }

  /// Works out the shape away from the page, so opening Siege does not stutter.
  static Future<void>? _making;
  Future<void> _make() async {
    await (_making ??= _draw());
    if (mounted) setState(() {});
  }

  static Future<void> _draw() async {
    _shape = await Isolate.run(_Shape.new);
    const middle = Offset(16, 16);
    final recorder = ui.PictureRecorder();
    Canvas(recorder).drawCircle(
      middle,
      16,
      Paint()
        ..shader = ui.Gradient.radial(
          middle,
          16,
          [for (final a in const [1.0, 0.816, 0.444, 0.161, 0.0]) Color.fromRGBO(255, 255, 255, a)],
          const [0, 0.25, 0.5, 0.75, 1],
        ),
    );
    _dot = await recorder.endRecording().toImage(32, 32);
  }

  bool get _working => widget.stage != BrainStage.idle && widget.stage != BrainStage.done;

  /// Tells the mind the stage and the threads it has not heard of yet.
  void _hear() {
    final all = widget.fired;
    if (!identical(all, _heard) && _told > 0) {
      _told = 0;
      _mind.forget();
    }
    _heard = all;
    _mind.setStage(widget.stage);
    while (_told < all.length) {
      _mind.fire(all[_told++]);
    }
  }

  void _settle() {
    _mind.step(_time.value, settle: true);
    _time.value += 0.0001;
    _name();
  }

  void _name() {
    final now = _working ? _mind.lit() : const <int>[];
    if (listEquals(now, _names.value)) return;
    // Named after the frame: this may run while the page is being built.
    if (SchedulerBinding.instance.schedulerPhase == SchedulerPhase.persistentCallbacks) {
      SchedulerBinding.instance.addPostFrameCallback((_) {
        if (mounted) _names.value = now;
      });
    } else {
      _names.value = now;
    }
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _still = MediaQuery.disableAnimationsOf(context);
    if (_still) {
      _ticker.stop();
      _settle();
    } else if (!_ticker.isActive) {
      _last = Duration.zero;
      _ticker.start();
    }
  }

  @override
  void didUpdateWidget(SiegeBrain old) {
    super.didUpdateWidget(old);
    _hear();
    if (_still) _settle();
    if (old.stage != widget.stage && !_working) widget.onRest?.call();
  }

  void _tick(Duration now) {
    final spent = (now - _last).inMicroseconds / 1e6;
    _last = now;
    // Frames that keep running slow draw half as many points.
    _slow = spent > 0.034 && spent < 0.4 ? _slow + 1 : math.max(0, _slow - 1);
    if (_slow > 45 && _detail.value > _points ~/ 4) {
      _detail.value ~/= 2;
      _slow = 0;
    }
    final at = _time.value + spent;
    _mind.step(at);
    _time.value = at;
    if (at - _namedAt > 0.22) {
      _namedAt = at;
      _name();
    }
  }

  @override
  void dispose() {
    widget.onRest?.call();
    _ticker.dispose();
    _time.dispose();
    _names.dispose();
    _detail.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final height = switch (widget.size) {
      BrainSize.full => math.min(MediaQuery.sizeOf(context).height * 0.42, 360.0),
      BrainSize.large => 230.0,
      BrainSize.medium => 190.0,
      BrainSize.small => 64.0,
    };
    final dark = Theme.of(context).brightness == Brightness.dark;
    return AnimatedContainer(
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
                        ground: !dark,
                        shape: _shape!,
                        mind: _mind,
                        detail: _detail,
                        dot: _dot!,
                        thin: 1 / MediaQuery.devicePixelRatioOf(context),
                      ),
              ),
            ),
          ),
          if (_working && widget.size != BrainSize.small)
            SizedBox(
              height: 44,
              child: ValueListenableBuilder(
                valueListenable: _names,
                builder: (context, names, _) => _Names(names, dark: dark),
              ),
            ),
        ],
      ),
    );
  }
}

/// The areas at work, each named in its own colour.
class _Names extends StatelessWidget {
  const _Names(this.names, {required this.dark});
  final List<int> names;
  final bool dark;

  @override
  Widget build(BuildContext context) {
    final said = [for (final i in names) t(brainAreas[i].label)];
    if (said.isEmpty) return const SizedBox();
    return Semantics(
      label: said.join(' · '),
      child: ExcludeSemantics(
        child: ClipRect(
          child: OverflowBox(
            alignment: Alignment.topCenter,
            maxHeight: double.infinity,
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 12),
              child: Wrap(
                alignment: WrapAlignment.center,
                spacing: 14,
                runSpacing: 2,
                children: [
                  for (final (n, i) in names.indexed)
                    Text(
                      '• ${said[n]}',
                      style: TextStyle(
                        fontSize: 13,
                        height: 1.5,
                        color: dark ? brainAreas[i].colour : Color.lerp(brainAreas[i].colour, Colors.black, 0.5),
                      ),
                    ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _BrainPainter extends CustomPainter {
  _BrainPainter({
    required this.time,
    required this.still,
    required this.ground,
    required this.shape,
    required this.mind,
    required this.detail,
    required this.dot,
    required this.thin,
  }) : super(repaint: time);

  final ValueNotifier<double> time;
  final bool still;

  /// The glow is light added to dark, so on a light page it brings its own dark ground.
  final bool ground;
  final _Shape shape;
  final Mind mind;
  final ValueNotifier<int> detail;
  final ui.Image dot;
  final double thin;

  static final _reds = Float64List.fromList([for (final a in brainAreas) a.colour.r]);
  static final _greens = Float64List.fromList([for (final a in brainAreas) a.colour.g]);
  static final _blues = Float64List.fromList([for (final a in brainAreas) a.colour.b]);

  // Filled anew each frame, and shared, since only one brain is drawn at a time.
  static Float32List _transforms = Float32List(0);
  static Float32List _rects = Float32List(0);
  static Int32List _tints = Int32List(0);

  @override
  void paint(Canvas canvas, Size size) {
    if (size.isEmpty) return;
    if (_tints.length < shape.stamps) {
      _transforms = Float32List(shape.stamps * 4);
      _rects = Float32List(shape.stamps * 4);
      _tints = Int32List(shape.stamps);
      for (var i = 0; i < shape.stamps; i++) {
        _rects
          ..[i * 4 + 2] = 32
          ..[i * 4 + 3] = 32;
      }
    }
    if (ground) {
      final middle = Offset(size.width / 2, size.height / 2);
      canvas
        ..save()
        ..translate(middle.dx, middle.dy)
        ..scale(size.width / 2, size.height / 2)
        ..drawCircle(
          Offset.zero,
          1,
          Paint()
            ..shader = ui.Gradient.radial(Offset.zero, 1, const [Color(0xFF0B0806), Color(0x000B0806)], const [0.5, 1]),
        )
        ..restore();
    }

    final t = still ? 2.0 : time.value;
    // Seen from its left, where the words are, swaying slowly to show its depth.
    final yaw = math.pi + (still ? 0.3 : 0.12 + 0.55 * math.sin(t * 0.16));
    final pitch = 0.17 + (still ? 0 : 0.05 * math.sin(t * 0.33));
    final cy = math.cos(yaw), sy = math.sin(yaw), cp = math.cos(pitch), sp = math.sin(pitch);
    final m10 = sp * sy, m12 = -sp * cy, m20 = -cp * sy, m22 = cp * cy;
    // As large as fits: the brain is about 2.5 wide and 2.0 tall here.
    final unit = math.min(size.width / 2.62, size.height / 2.02);
    final cx = size.width / 2, cyy = size.height / 2;
    // The render these sizes were chosen in drew the brain 412 pixels to the unit.
    final dotSize = math.max(0.42 * thin, unit / 412);

    var sx = 0.0, syy = 0.0, near = 0.0, dim = 0.0;
    void project(double x, double y, double z) {
      final depth = m20 * x + sp * y + m22 * z;
      near = 3.6 / (3.6 - depth);
      sx = cx + (cy * x + sy * z) * near * unit;
      syy = cyy - (m10 * x + cp * y + m12 * z + 0.1) * near * unit;
      final d = ((depth + 0.7) / 1.2).clamp(0.0, 1.0);
      dim = 0.5 + 0.5 * d * d * (3 - 2 * d);
    }

    var k = 0;
    void stamp(double across, double r, double g, double b, double alpha) {
      if (alpha < 0.004) return;
      final s = across / 32;
      _transforms
        ..[k * 4] = s
        ..[k * 4 + 1] = 0
        ..[k * 4 + 2] = sx - 16 * s
        ..[k * 4 + 3] = syy - 16 * s;
      _tints[k++] =
          ((alpha >= 1 ? 255 : (alpha * 255).toInt()) << 24) |
          ((r * 255).toInt() << 16) |
          ((g * 255).toInt() << 8) |
          (b * 255).toInt();
    }

    // The folded surface, only where it faces us.
    final level = mind.level;
    final count = detail.value;
    // Fewer points shine brighter and larger, as on the website.
    final fewer = 90000 / count;
    final bright = 0.72 * math.pow(fewer, 0.35), grow = dotSize * 1.1 * math.pow(fewer, 0.22);
    final surface = shape.surface, weights = shape.weights, areas = shape.areas;
    for (var i = 0; i < count; i++) {
      final o = i * 9;
      final nx = surface[o + 3], ny = surface[o + 4], nz = surface[o + 5];
      final mz = m20 * nx + sp * ny + m22 * nz;
      if (mz < -0.13) continue;
      final e = ((mz + 0.15) / 0.6).clamp(0.0, 1.0);
      final face = e * e * (3 - 2 * e);
      final mx = cy * nx + sy * nz, my = m10 * nx + cp * ny + m12 * nz;
      final light = 0.3 + 0.7 * math.max(0.0, -0.354 * mx + 0.758 * my + 0.548 * mz);
      final x = surface[o], y = surface[o + 1];
      final a = areas[i * 2], b = areas[i * 2 + 1];
      final la = weights[i * 2] * level[a], lb = weights[i * 2 + 1] * level[b];
      final l = math.min(la + lb, 1.2);
      final wave = 0.6 + 0.4 * math.sin(x * 8 + y * 6 - t * 4);
      final edge = 1 - mz.abs();
      final shine =
          ((0.03 + 0.97 * surface[o + 6]) * light * (0.05 + 0.95 * face * face) + edge * edge * math.sqrt(math.max(0, edge)) * face * 0.03) *
          (0.75 + l * (1.7 + 0.6 * wave));
      final big = surface[o + 7];
      final sum = math.max(la + lb, 0.001), h = math.min(1.0, l * 1.7), ka = la / sum * h, kb = lb / sum * h;
      project(x, y, surface[o + 2]);
      stamp(
        grow * (2.6 + 1.5 * big) * near,
        0.62 * (1 - h) + _reds[a] * ka + _reds[b] * kb,
        0.47 * (1 - h) + _greens[a] * ka + _greens[b] * kb,
        0.40 * (1 - h) + _blues[a] * ka + _blues[b] * kb,
        shine * (0.7 + 0.6 * big) * bright,
      );
    }

    void lines(List<double> at, Color colour, double alpha) {
      if (at.isEmpty || alpha < 0.01) return;
      canvas.drawRawPoints(
        ui.PointMode.lines,
        Float32List.fromList(at),
        Paint()
          ..blendMode = BlendMode.plus
          ..strokeWidth = math.max(thin, 0.6)
          ..color = colour.withValues(alpha: math.min(1, alpha)),
      );
    }

    // The branch of neurons each lit area fires: a wave runs outward along it.
    for (final b in shape.branches) {
      final l = level[b.area];
      if (l < 0.08) continue;
      final colour = brainAreas[b.area].colour;
      final bands = List.generate(6, (_) => <double>[]);
      for (final link in b.links) {
        double wave(double depth) {
          final f = (t + b.late) * 0.62 - depth * 0.115;
          final y = f - f.floorToDouble() - 0.5;
          return b.strength * math.exp(-depth * 0.07) * (0.10 + 0.68 * math.exp(-(y * y) / 0.029));
        }

        project(link.a.$1, link.a.$2, link.a.$3);
        final ax = sx, ay = syy;
        project(link.m.$1, link.m.$2, link.m.$3);
        final mx = sx, my = syy, md = dim;
        project(link.b.$1, link.b.$2, link.b.$3);
        final bx = sx, by = syy;
        // Bent through its middle, as the website draws it.
        final hx = (ax + 2 * mx + bx) / 4, hy = (ay + 2 * my + by) / 4;
        for (final (x1, y1, x2, y2, d) in [(ax, ay, hx, hy, 0.25), (hx, hy, bx, by, 0.75)]) {
          final w = wave(link.depth + d) * md;
          bands[(w * 7.5).toInt().clamp(0, 5)].addAll([x1, y1, x2, y2]);
        }
        final w = wave(link.depth + 1.0), q = 0.3 * w;
        final alpha = 1.35 * l * l * w * dim;
        stamp(
          dotSize * 11 * near,
          _mix(_reds[b.area], 1, q),
          _mix(_greens[b.area], 1, q),
          _mix(_blues[b.area], 1, q),
          alpha,
        );
      }
      for (final (i, band) in bands.indexed) {
        final w = (i + 0.5) / 7.5;
        lines(band, Color.lerp(colour, Colors.white, 0.3 * w)!, 1.35 * l * l * w);
      }
    }

    // The bundles between areas, and the sparks that run along them.
    for (final (n, tract) in shape.tracts.indexed) {
      final flow = mind.flow[tract.path], worn = mind.worn(tract.path);
      final glow = 0.15 * flow * flow + 0.13 * worn;
      final (a, b) = brainPaths[tract.path];
      if (glow > 0.01) {
        final halves = [<double>[], <double>[]];
        for (var s = 0; s < _fibres; s++) {
          var px = 0.0, py = 0.0;
          for (var i = 0; i <= _fibreSteps; i++) {
            final p = shape.fibres[n][s * (_fibreSteps + 1) + i];
            project(p.$1, p.$2, p.$3);
            if (i > 0) halves[i * 2 <= _fibreSteps ? 0 : 1].addAll([px, py, sx, syy]);
            px = sx;
            py = syy;
          }
        }
        // Fewer fibres than the website draws, so each is brighter.
        lines(halves[0], Color.lerp(brainAreas[a].colour, brainAreas[b].colour, 0.25)!, glow * 1.8);
        lines(halves[1], Color.lerp(brainAreas[a].colour, brainAreas[b].colour, 0.75)!, glow * 1.8);
      }
      if (flow < 0.06) continue;
      for (final s in shape.sparks[n]) {
        var f = (t * s.speed.abs() + s.at) % 1;
        final ends = math.sin(math.pi * f);
        if (s.speed < 0) f = 1 - f;
        final (x, y, z) = _along(tract.points, f);
        final w = 0.3 + 0.7 * ends, hot = s.hot ? 0.6 : 0.0;
        project(x + s.stray.$1 * w, y + s.stray.$2 * w, z + s.stray.$3 * w);
        stamp(
          dotSize * (s.hot ? 14 : 8) * near,
          _mix(_mix(_reds[a], _reds[b], f), 1, hot),
          _mix(_mix(_greens[a], _greens[b], f), 1, hot),
          _mix(_mix(_blues[a], _blues[b], f), 1, hot),
          flow * flow * math.pow(math.max(0, ends), 0.7) * (s.hot ? 1.1 : 0.65) * dim,
        );
      }
    }

    // The glow in the middle of each area, and of each thinker.
    void seat(int area, Vec p, double wide, double white, double small, double smallWhite) {
      final l = level[area];
      project(p.$1, p.$2, p.$3);
      final alpha = l * l * dim * (0.8 + 0.2 * math.sin(t * 2.4 + area)) * 0.8;
      for (final (across, w) in [(wide, white), (small, smallWhite)]) {
        stamp(
          dotSize * across * near,
          _mix(_reds[area], 1, w),
          _mix(_greens[area], 1, w),
          _mix(_blues[area], 1, w),
          alpha,
        );
      }
    }

    for (final b in shape.branches) {
      seat(b.area, b.seat, 58 * b.strength, 0.1, 15, 0.8);
    }
    for (var i = _surface; i < brainAreas.length; i++) {
      final (x, y, z, _, _) = brainAreas[i].at.first;
      seat(i, (x, y, z), 84, 0.05, 20, 0.85);
    }

    canvas.drawRawAtlas(
      dot,
      Float32List.sublistView(_transforms, 0, k * 4),
      Float32List.sublistView(_rects, 0, k * 4),
      Int32List.sublistView(_tints, 0, k),
      BlendMode.modulate,
      null,
      Paint()
        ..blendMode = BlendMode.plus
        ..filterQuality = FilterQuality.low,
    );
  }

  @override
  bool shouldRepaint(_BrainPainter old) => true;
}
