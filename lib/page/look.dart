/// A reading look made from a picture, and the short code that shares it. The
/// website (web/src/lib/page/look.ts) makes the same looks from the same codes.
library;

import 'dart:math';
import 'dart:typed_data';

import 'package:flutter/painting.dart';

/// Two hues (0 to 1), how strong they are, and dark or light.
typedef Recipe = ({double page, double light, double strength, bool dark});

typedef OwnLook = ({
  Color base,
  Color glow,
  Color surface,
  Color raised,
  Color line,
  Color text,
  Color muted,
  Color accent,
  bool dark,
});

Color _hsl(double h, double s, double l) {
  int f(double n) {
    final k = (n + h * 12) % 12;
    final c = l - s * min(l, 1 - l) * max(-1.0, min(min(k - 3, 9 - k), 1.0));
    return (c * 255).round().clamp(0, 255);
  }

  return Color.fromARGB(255, f(0), f(8), f(4));
}

/// A whole look from a recipe. Text always stands out.
OwnLook lookFrom(Recipe r) {
  final s = r.strength.clamp(0.0, 1.0);
  final (page, light) = (r.page, r.light);
  return r.dark
      ? (
          base: _hsl(page, 0.1 + s * 0.32, 0.05),
          glow: _hsl(light, 0.35 + s * 0.4, 0.5),
          surface: _hsl(page, 0.08 + s * 0.28, 0.08),
          raised: _hsl(page, 0.08 + s * 0.26, 0.115),
          line: _hsl(page, 0.08 + s * 0.2, 0.2),
          text: _hsl(page, 0.12 + s * 0.14, 0.92),
          muted: _hsl(page, 0.06 + s * 0.12, 0.68),
          accent: _hsl(light, 0.4 + s * 0.35, 0.68),
          dark: true,
        )
      : (
          base: _hsl(page, 0.16 + s * 0.4, 0.955),
          glow: _hsl(light, 0.3 + s * 0.4, 0.62),
          surface: _hsl(page, 0.14 + s * 0.34, 0.915),
          raised: _hsl(page, 0.16 + s * 0.4, 0.985),
          line: _hsl(page, 0.1 + s * 0.24, 0.82),
          text: _hsl(page, 0.16 + s * 0.2, 0.11),
          muted: _hsl(page, 0.08 + s * 0.12, 0.35),
          accent: _hsl(light, 0.4 + s * 0.35, 0.3),
          dark: false,
        );
}

const _letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/// The recipe as a code short enough to say, such as B4L-7K2M9X.
String lookCode(Recipe r) {
  int n =
      ((((r.page * 255).round() & 255) * 256 +
                      ((r.light * 255).round() & 255)) *
                  64 +
              min<int>(63, (r.strength * 63).round())) *
          2 +
      (r.dark ? 1 : 0);
  // The last letter checks the others, so a slip of the finger is noticed.
  var out = '';
  var sum = 0;
  for (var i = 0; i < 5; i++) {
    out = _letters[n % 32] + out;
    sum += (n % 32) * (i + 3);
    n ~/= 32;
  }
  return 'B4L-$out${_letters[sum % 32]}';
}

/// The recipe of a code, or null if it was mistyped.
Recipe? lookOf(String code) {
  final c = code
      .toUpperCase()
      .replaceAll(RegExp('[^A-Z0-9]'), '')
      .replaceFirst(RegExp('^B4L'), '');
  if (c.length != 6 || c.split('').any((x) => !_letters.contains(x))) {
    return null;
  }
  var n = 0;
  for (final x in c.substring(0, 5).split('')) {
    n = n * 32 + _letters.indexOf(x);
  }
  final recipe = (
    page: (n ~/ 32768 & 255) / 255,
    light: (n ~/ 128 & 255) / 255,
    strength: (n ~/ 2 & 63) / 63,
    dark: n.isOdd,
  );
  return lookCode(recipe) == 'B4L-$c' ? recipe : null;
}

/// The two hues that matter in a picture (pixels as RGBA), and how strong and
/// how dark it is.
Recipe recipeOf(Uint8List pixels) {
  final bins = List.filled(24, 0.0);
  var light = 0.0;
  var strong = 0.0;
  var count = 0;
  for (var i = 0; i + 3 < pixels.length; i += 4) {
    final r = pixels[i] / 255;
    final g = pixels[i + 1] / 255;
    final b = pixels[i + 2] / 255;
    final top = max(r, max(g, b));
    final low = min(r, min(g, b));
    final c = top - low;
    count++;
    light += (top + low) / 2;
    strong += c;
    if (c < 0.08) continue;
    final h = top == r
        ? ((g - b) / c + 6) % 6
        : top == g
        ? (b - r) / c + 2
        : (r - g) / c + 4;
    bins[(h / 6 * 24).floor() % 24] += c;
  }
  final smooth = [
    for (var i = 0; i < 24; i++)
      bins[i] + (bins[(i + 1) % 24] + bins[(i + 23) % 24]) / 2,
  ];
  final page = smooth.indexOf(smooth.reduce(max));
  // The second hue is the strongest one that is really another colour.
  var second = page;
  var best = 0.0;
  for (final (i, n) in smooth.indexed) {
    final away = min((i - page + 24) % 24, (page - i + 24) % 24);
    if (away >= 4 && n > best) (best, second) = (n, i);
  }
  if (best < smooth[page] * 0.12) second = page;
  return (
    page: (page + 0.5) / 24,
    light: (second + 0.5) / 24,
    strength: min(1.0, strong / max(1, count) * 2.4),
    dark: light / max(1, count) < 0.55,
  );
}
