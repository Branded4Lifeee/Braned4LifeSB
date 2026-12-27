/// Gravel breathes in his pauses, which the owner did not want to hear
/// (2026-12-26): the breaths are taken out, the ends trimmed, and a comma is
/// given its time. web/src/lib/siege/voice/clean.ts does the same.
library;

import 'dart:math' as math;
import 'dart:typed_data';

const gravelRate = 24000;

/// Ten milliseconds, and the twenty that are listened to around them.
const _hop = 240;
const _long = 480;

/// Quiet enough to be a pause, against the loud parts of the sentence.
const _quiet = -32.0;

/// Seconds of quiet at a comma.
const _comma = 0.26;

/// How loud the loud parts are: the level only one slice in twenty is over.
double _loud(Float64List db) {
  final s = Float64List.fromList(db)..sort();
  final p = 0.95 * (s.length - 1);
  final i = p.floor();
  return s[i] + (p - i) * ((i + 1 < s.length ? s[i + 1] : s[i]) - s[i]);
}

double _decibels(double power) => 10 * math.log(power + 1e-9) / math.ln10;

Float64List _table(double Function(int i) of) =>
    Float64List.fromList([for (var i = 0; i < _long; i++) of(i)]);
final _cos = _table((i) => math.cos(2 * math.pi * i / _long));
final _sin = _table((i) => math.sin(2 * math.pi * i / _long));
final _edge = _table((i) => 0.5 - 0.5 * math.cos(2 * math.pi * i / (_long - 1)));

/// How much a slice is like plain noise, 0 to 1: a breath is, a voice is not.
double _hiss(Float64List slice) {
  var logs = 0.0, sum = 0.0;
  for (var k = 0; k <= _long ~/ 2; k++) {
    var re = 0.0, im = 0.0;
    for (var n = 0, p = 0; n < _long; n++) {
      final v = slice[n] * _edge[n];
      re += v * _cos[p];
      im -= v * _sin[p];
      p += k;
      if (p >= _long) p -= _long;
    }
    final e = re * re + im * im + 1e-12;
    logs += math.log(e);
    sum += e;
  }
  const n = _long ~/ 2 + 1;
  return math.exp(logs / n) / (sum / n);
}

Float32List _unbreathe(Float32List a) {
  final count = a.length ~/ _hop;
  final db = Float64List(count);
  final slices = <Float64List>[];
  for (var i = 0; i < count; i++) {
    final s = Float64List(_long);
    var e = 0.0;
    for (var k = 0; k < _long; k++) {
      final at = i * _hop - _hop ~/ 2 + k;
      if (at < 0 || at >= a.length) continue;
      s[k] = a[at];
      e += s[k] * s[k];
    }
    slices.add(s);
    db[i] = _decibels(e / _long);
  }
  final top = _loud(db);
  final low = [for (final d in db) d - top < _quiet];
  final maybe = [
    for (var i = 0; i < count; i++)
      low[i] || (db[i] - top < -17 && _hiss(slices[i]) > 0.1),
  ];
  final mute = List.filled(count, false);
  for (var i = 0; i < count;) {
    if (!maybe[i]) {
      i++;
      continue;
    }
    var j = i, quiet = 0;
    while (j < count && maybe[j]) {
      if (low[j++]) quiet++;
    }
    // Long enough to be a pause, with real quiet in it, or the end of the
    // sentence.
    if (j - i >= 12 && (quiet >= 3 || j >= count - 2)) {
      mute.fillRange(i + 2, j < count - 2 ? j - 2 : count, true);
    }
    i = j;
  }
  // Sixteen milliseconds from sound to silence, so nothing clicks.
  const soft = 384;
  double gain(int k) => mute[(k ~/ _hop).clamp(0, count - 1)] ? 0 : 1;
  final out = Float32List(a.length);
  var sum = 0.0;
  for (var k = -soft ~/ 2; k < soft ~/ 2; k++) {
    sum += gain(k);
  }
  for (var k = 0; k < a.length; k++) {
    out[k] = a[k] * (sum / soft);
    sum += gain(k + soft ~/ 2) - gain(k - soft ~/ 2);
  }
  return out;
}

/// The quiet stretches, from and to in samples.
List<(int, int)> _gaps(Float32List y) {
  final count = y.length ~/ _hop;
  final db = Float64List(count);
  for (var i = 0; i < count; i++) {
    var e = 0.0;
    for (var k = 0; k < _hop; k++) {
      e += y[i * _hop + k] * y[i * _hop + k];
    }
    db[i] = _decibels(e / _hop);
  }
  final top = _loud(db);
  final out = <(int, int)>[];
  for (var i = 0; i < count;) {
    var j = i;
    while (j < count && db[j] - top < _quiet) {
      j++;
    }
    if (j > i) out.add((i * _hop, j * _hop));
    i = j + 1;
  }
  return out;
}

/// One sentence, [text], as it is to be heard.
Float32List cleanSpeech(Float32List raw, String text) {
  if (raw.length < _long) return Float32List(0);
  var y = _unbreathe(raw);
  final around = _gaps(y);
  final from = around.isNotEmpty && around.first.$1 == 0 ? around.first.$2 : 0;
  final to = around.isNotEmpty && around.last.$2 >= y.length - _long
      ? around.last.$1
      : y.length;
  if (from >= to) return Float32List(0);
  y = y.sublist(math.max(0, from - 480), math.min(y.length, to + 960));
  if (RegExp('[,:;]').hasMatch(text)) {
    final parts = BytesBuilder(copy: false);
    void add(Float32List part) =>
        parts.add(part.buffer.asUint8List(part.offsetInBytes, part.lengthInBytes));
    var at = 0;
    for (final (a, b) in _gaps(y)) {
      final long = (b - a) / gravelRate;
      if (long < 0.07 || long >= _comma || a == 0 || b >= y.length - _long) {
        continue;
      }
      final middle = (a + b) ~/ 2;
      add(y.sublist(at, middle));
      add(Float32List(((_comma - long) * gravelRate).floor()));
      at = middle;
    }
    add(y.sublist(at));
    y = parts.takeBytes().buffer.asFloat32List();
  }
  // Every sentence as loud as the one before.
  var power = 0.0;
  for (final v in y) {
    power += v * v;
  }
  final by = 0.09 / math.sqrt(math.max(power / y.length, 1e-12));
  for (var i = 0; i < y.length; i++) {
    y[i] = (y[i] * by).clamp(-1.0, 1.0);
  }
  return y;
}

/// The sound as a WAV file, 16 bits, with [rest] seconds of quiet after it.
Uint8List wavOf(Float32List sound, double rest) {
  final samples = sound.length + (rest * gravelRate).round();
  final out = ByteData(44 + samples * 2);
  void letters(int at, String s) {
    for (var i = 0; i < s.length; i++) {
      out.setUint8(at + i, s.codeUnitAt(i));
    }
  }

  letters(0, 'RIFF');
  out.setUint32(4, 36 + samples * 2, Endian.little);
  letters(8, 'WAVEfmt ');
  out
    ..setUint32(16, 16, Endian.little)
    ..setUint16(20, 1, Endian.little)
    ..setUint16(22, 1, Endian.little)
    ..setUint32(24, gravelRate, Endian.little)
    ..setUint32(28, gravelRate * 2, Endian.little)
    ..setUint16(32, 2, Endian.little)
    ..setUint16(34, 16, Endian.little);
  letters(36, 'data');
  out.setUint32(40, samples * 2, Endian.little);
  for (var i = 0; i < sound.length; i++) {
    out.setInt16(44 + i * 2, (sound[i] * 32767).round(), Endian.little);
  }
  return out.buffer.asUint8List();
}
