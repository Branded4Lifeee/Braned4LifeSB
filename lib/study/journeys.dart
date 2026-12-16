/// Journeys in motion, as the website's journeys.ts: Abraham, the Exodus, the
/// life of Jesus and Paul's journeys, with the stops in assets/journeys.json.
/// Positions are map units: x is longitude squeezed, y is latitude turned over,
/// the same as the website's map.ts.
library;

import 'dart:convert';
import 'dart:math' as math;
import 'dart:ui';

import 'package:flutter/services.dart';

class JourneyStop {
  const JourneyStop(this.name, this.lat, this.lon, this.ref, this.note);

  final String name;
  final double lat;
  final double lon;

  /// Book code, chapter and verse, such as "ACT 13:2".
  final String ref;
  final String note;

  Offset get point => project(lat, lon);
}

class Journey {
  const Journey(this.id, this.title, this.era, this.line, this.stops);

  final String id;
  final String title;
  final String era;
  final String line;
  final List<JourneyStop> stops;

  List<Offset> get points => [for (final s in stops) s.point];
}

List<Journey> readJourneys(String text) => [
  for (final j in jsonDecode(text) as List)
    Journey(
      j['id'] as String,
      j['title'] as String,
      j['era'] as String,
      j['line'] as String,
      [
        for (final s in j['stops'] as List)
          JourneyStop(
            s['name'] as String,
            (s['lat'] as num).toDouble(),
            (s['lon'] as num).toDouble(),
            s['ref'] as String,
            s['note'] as String,
          ),
      ],
    ),
];

Future<List<Journey>>? _loaded;

Future<List<Journey>> loadJourneys() => _loaded ??= rootBundle
    .loadString('assets/journeys.json')
    .then(readJourneys);

const _north = 46.0;
const _west = 10.0;
const _narrow = 0.85;

Offset project(double lat, double lon) =>
    Offset((lon - _west) * _narrow, _north - lat);

/// Each leg's bend, a little to the left of the straight line.
Offset control(Offset a, Offset b) {
  final mid = (a + b) / 2;
  final d = b - a;
  return Offset(mid.dx - d.dy * 0.18, mid.dy + d.dx * 0.18);
}

/// The point [t] of the way along leg a to b.
Offset along(Offset a, Offset b, double t) {
  final c = control(a, b);
  return Offset.lerp(Offset.lerp(a, c, t)!, Offset.lerp(c, b, t)!, t)!;
}

/// The leg a to b as a path, drawn as far as [t].
Path legPath(Offset a, Offset b, [double t = 1]) {
  final c1 = Offset.lerp(a, control(a, b), t)!;
  final end = along(a, b, t);
  return Path()
    ..moveTo(a.dx, a.dy)
    ..quadraticBezierTo(c1.dx, c1.dy, end.dx, end.dy);
}

/// Where the light is at progress [p] (stop index plus the way along the next leg).
Offset lightAt(List<Offset> pts, double p) {
  final clamped = p.clamp(0, pts.length - 1).toDouble();
  final i = math.min(pts.length - 2, clamped.floor());
  if (i < 0) return pts.first;
  return along(pts[i], pts[i + 1], clamped - i);
}

double legSpan(List<Offset> pts, int i) {
  final k = i.clamp(0, pts.length - 2);
  return ((pts[k + 1] - pts[k]).distance * 1.7 + 3).clamp(5, 34).toDouble();
}

double _smooth(double e0, double e1, double x) {
  final t = ((x - e0) / (e1 - e0)).clamp(0.0, 1.0);
  return t * t * (3 - 2 * t);
}

typedef MapView = ({Offset center, double span});

/// Where the view wants to be at progress [p].
MapView cameraAt(List<Offset> pts, double p) {
  final clamped = p.clamp(0, pts.length - 1).toDouble();
  final i = math.min(pts.length - 2, clamped.floor());
  final t = clamped - i;
  final here = lightAt(pts, clamped);
  final middle = along(pts[i], pts[i + 1], 0.5);
  return (
    center: Offset.lerp(here, middle, 0.5)!,
    span: lerpDouble(legSpan(pts, i), legSpan(pts, i + 1), _smooth(0.7, 1, t))!,
  );
}

/// The whole journey in view.
MapView overview(List<Offset> pts) {
  final xs = [for (final p in pts) p.dx];
  final ys = [for (final p in pts) p.dy];
  final x0 = xs.reduce(math.min), x1 = xs.reduce(math.max);
  final y0 = ys.reduce(math.min), y1 = ys.reduce(math.max);
  return (
    center: Offset((x0 + x1) / 2, (y0 + y1) / 2),
    span: (math.max(x1 - x0, y1 - y0) * 1.35 + 2).clamp(6, 44).toDouble(),
  );
}

/// Seconds the light takes over leg [i].
double legSeconds(List<Offset> pts, int i) =>
    ((pts[i + 1] - pts[i]).distance * 0.35).clamp(1.4, 4.5).toDouble();

/// The book code, chapter and verse of a stop.
({String code, int chapter, int verse})? refOf(String ref) {
  final m = RegExp(r'^([1-3]?[A-Z]{2,3}) (\d+):(\d+)$').firstMatch(ref);
  return m == null
      ? null
      : (code: m[1]!, chapter: int.parse(m[2]!), verse: int.parse(m[3]!));
}
