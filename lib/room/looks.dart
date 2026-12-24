/// The fifteen themes of the screening room, as on the website
/// (web/src/lib/room/looks.ts and room.css).
library;

import 'dart:math';

import 'package:flutter/material.dart';

import '../i18n/i18n.dart';
import '../page/look.dart' show OwnLook;
import '../settings.dart';
import '../theme.dart';

/// Lights that drift over the big picture.
enum AirKind { up, fall, wander, still, rings }

typedef Air = ({Color color, int count, AirKind kind, double size});

/// The outline of a poster.
enum PosterCut { round, arch, torn }

class RoomLook {
  const RoomLook(
    this.key,
    this.label,
    this.font,
    this.colors, {
    this.dark = true,
    this.bw = const [],
    this.hero = const [],
    this.corner = const BorderRadius.all(Radius.circular(6)),
    this.cut = PosterCut.round,
    this.pad = 0,
    this.frame,
    this.shadow = const [],
    this.button = const BorderRadius.all(Radius.circular(8)),
    this.book = const BorderRadius.all(Radius.circular(6)),
    this.bookLine = BorderSide.none,
    this.tabs = const [],
    this.edge = const [],
    this.carved = const [],
    this.ornament,
    this.fade = (0.45, 0.98),
    this.air,
  });

  final String key;

  /// A message key.
  final String label;
  final RoomFont font;
  final OwnLook colors;
  final bool dark;

  /// How black and white pictures, and the big picture, are tinted: CSS
  /// filters by name and amount, in order. See [tint].
  final List<(String, double)> bw;
  final List<(String, double)> hero;

  /// A poster's corners, its outline, and the frame around the picture.
  final BorderRadius corner;
  final PosterCut cut;
  final double pad;
  final Gradient? frame;
  final List<BoxShadow> shadow;

  final BorderRadius button;
  final BorderRadius book;
  final BorderSide bookLine;

  /// The bar along the foot, top to bottom, and the line on its edge.
  final List<Color> tabs;
  final List<Color> edge;

  /// The shadow of headings cut into wood.
  final List<Shadow> carved;

  /// The strip after a row's heading, in assets/room.
  final String? ornament;

  /// Where the big picture starts to fade into the wall, and where it ends.
  final (double, double) fade;
  final Air? air;

  bool get scenic => key.startsWith('scene-');

  /// The colors only, or the letters too where the language has them.
  RoomFont get headings =>
      Menus.code == 'vi' &&
          !const {'Rokkitt', 'GrenzeGotisch', 'Philosopher'}.contains(font.family)
      ? _plain
      : font;

  /// The outline of a picture or a whole poster.
  ShapeBorder get shape => switch (cut) {
    PosterCut.round => RoundedRectangleBorder(borderRadius: corner),
    _ => CutBorder(cut),
  };

  ColorFilter? get bwFilter => tint(bw);
  ColorFilter? get heroFilter => tint(hero);
}

/// The theme that is on, or null for the classic look. A child's app keeps
/// its own look.
RoomLook? roomOf(Settings settings) =>
    settings.kidsMode ? null : roomLook(settings.room);

RoomLook? roomLook(String key) =>
    roomLooks.where((look) => look.key == key).firstOrNull;

const _plain = (family: serif, weight: FontWeight.w600, scale: 1.0);
const RoomFont _poster = (
  family: 'SofiaExtraCondensed',
  weight: FontWeight.w800,
  scale: 1.0,
);

OwnLook _colors(List<int> c, {bool dark = true}) => (
  base: Color(0xFF000000 | c[0]),
  surface: Color(0xFF000000 | c[1]),
  raised: Color(0xFF000000 | c[2]),
  line: Color(0xFF000000 | c[3]),
  text: Color(0xFF000000 | c[4]),
  muted: Color(0xFF000000 | c[5]),
  accent: Color(0xFF000000 | c[6]),
  glow: Color(0xFF000000 | c[7]),
  dark: dark,
);

const _tall = Radius.circular(999);
const _pill = BorderRadius.all(_tall);
const _gray = [('gray', 1.0)];

final roomLooks = <RoomLook>[
  RoomLook(
    'original',
    msg('Original'),
    _poster,
    _colors([0x000000, 0x121212, 0x1c1c1c, 0x2c2c2c, 0xffffff, 0xbdbdbd, 0xff5a45, 0xd8402f]),
    bw: _gray,
  ),
  RoomLook(
    'candle',
    msg('Candlelit'),
    _poster,
    _colors([0x0d0703, 0x1a100a, 0x26180c, 0x33210f, 0xfff6e6, 0xcdb898, 0xf2b552, 0xd9742a]),
    bw: const [('sepia', 0.35)],
    air: (color: const Color(0xFFFFB45A), count: 22, kind: AirKind.up, size: 1.5),
  ),
  RoomLook(
    'woods',
    msg('Woodsy'),
    _poster,
    _colors([0x110c07, 0x1e160e, 0x2b2115, 0x3a2b1b, 0xfbf3e2, 0xcbbd9f, 0xa9cc7e, 0x7d9a4a]),
    bw: const [('sepia', 0.3), ('saturate', 0.75)],
    air: (color: const Color(0xFFD9F27A), count: 16, kind: AirKind.wander, size: 1.7),
  ),
  RoomLook(
    'fantasy',
    msg('Fantasy'),
    _poster,
    _colors([0x080b20, 0x121636, 0x1b214a, 0x262e5a, 0xf6f5ff, 0xb4badb, 0x86e3c6, 0x5a6ad0]),
    bw: const [('sepia', 0.5), ('hue', 185), ('saturate', 1.6)],
    air: (color: const Color(0xFF9FF5DC), count: 26, kind: AirKind.up, size: 1.5),
  ),
  RoomLook(
    'glass',
    msg('Stained glass'),
    _poster,
    _colors([0x050508, 0x11111a, 0x1c1c2a, 0x2a2a3a, 0xffffff, 0xbfc0d2, 0xffcf40, 0x8f45d0]),
    bw: _gray,
    edge: const [Color(0xFFD6374A), Color(0xFF2F63DF), Color(0xFF16A070), Color(0xFFEEB02C), Color(0xFF8F45D0)],
  ),
  RoomLook(
    'scroll',
    msg('Old scroll'),
    _poster,
    _colors([0x17100a, 0x221810, 0x2e2114, 0x3d2d1b, 0xf5e4be, 0xc9b48b, 0xe9cd92, 0xa3743a]),
    bw: const [('sepia', 0.45)],
  ),
  RoomLook(
    'desert',
    msg('Desert dusk'),
    _poster,
    _colors([0x1a0f1f, 0x2a1828, 0x3a2130, 0x48293a, 0xfff3e6, 0xdcbfb0, 0xffa766, 0xc9593a]),
    bw: const [('sepia', 0.5), ('hue', -18), ('saturate', 1.5)],
    air: (color: const Color(0xFFFFF1D6), count: 34, kind: AirKind.still, size: 1.2),
  ),
  RoomLook(
    'water',
    msg('Deep water'),
    _poster,
    _colors([0x02161c, 0x07242b, 0x0d323b, 0x11404a, 0xf0fffc, 0xa5cdca, 0x6fe3d6, 0x1f8c9c]),
    bw: const [('sepia', 0.5), ('hue', 130), ('saturate', 1.4)],
    air: (color: const Color(0xFFD6FFF6), count: 14, kind: AirKind.rings, size: 3),
  ),
  RoomLook(
    'scene-candle',
    msg('Candlelit'),
    (family: serif, weight: FontWeight.w400, scale: 1),
    _colors([0x140c07, 0x1c120b, 0x25180f, 0x3a281a, 0xf7ebd8, 0xcbb69a, 0xeeb65a, 0xd9742a]),
    corner: const BorderRadius.all(Radius.circular(8)),
    shadow: const [BoxShadow(color: Color(0x66E08A2A), blurRadius: 26, spreadRadius: -12, offset: Offset(0, 14))],
    button: _pill,
    book: const BorderRadius.vertical(top: Radius.circular(4), bottom: Radius.circular(2)),
    bookLine: const BorderSide(color: Color(0x55EEB65A)),
    tabs: const [Color(0xFF25180F), Color(0xFF140C07)],
    ornament: 'line',
    fade: (0.52, 0.98),
    air: (color: const Color(0xFFFFB45A), count: 26, kind: AirKind.up, size: 1.6),
  ),
  RoomLook(
    'scene-woods',
    msg('Woodsy'),
    (family: 'Rokkitt', weight: FontWeight.w700, scale: 1.06),
    _colors([0x21170f, 0x2c2015, 0x38281a, 0x4d3925, 0xf8ecd6, 0xd6c3a2, 0xa9cc7e, 0x7d9a4a]),
    corner: const BorderRadius.all(Radius.circular(3)),
    pad: 8,
    frame: const LinearGradient(
      begin: Alignment.topLeft,
      end: Alignment.bottomRight,
      colors: [Color(0xFFA87846), Color(0xFF6A4526), Color(0xFF855A33), Color(0xFF4C2F19)],
      stops: [0, 0.45, 0.55, 1],
    ),
    shadow: const [BoxShadow(color: Color(0xBB000000), blurRadius: 16, spreadRadius: -4, offset: Offset(0, 10))],
    book: const BorderRadius.all(Radius.circular(3)),
    bookLine: const BorderSide(color: Color(0xFF7D5431), width: 6),
    carved: const [
      Shadow(color: Color(0x24FFFFFF), offset: Offset(0, 1)),
      Shadow(color: Color(0xCC000000), offset: Offset(0, -1), blurRadius: 1),
    ],
    ornament: 'orn-woods',
    fade: (0.52, 0.98),
    air: (color: const Color(0xFFD9F27A), count: 18, kind: AirKind.wander, size: 1.8),
  ),
  RoomLook(
    'scene-fantasy',
    msg('Fantasy'),
    (family: 'GrenzeGotisch', weight: FontWeight.w600, scale: 1.05),
    _colors([0x111634, 0x191f43, 0x212852, 0x2f3768, 0xf1efe2, 0xb7bddb, 0x86e3c6, 0x5a6ad0]),
    bw: const [('gray', 0.75), ('hue', 185), ('saturate', 2.2)],
    hero: const [('bright', 1.12), ('saturate', 1.15), ('hue', -8)],
    cut: PosterCut.arch,
    pad: 3,
    frame: const LinearGradient(
      begin: Alignment.topCenter,
      end: Alignment.bottomCenter,
      colors: [Color(0xFFF0D58A), Color(0xFF8D6A2C)],
    ),
    button: const BorderRadius.only(
      topLeft: Radius.circular(6),
      topRight: Radius.circular(18),
      bottomRight: Radius.circular(6),
      bottomLeft: Radius.circular(18),
    ),
    tabs: const [Color(0xFF212852), Color(0xFF111634)],
    ornament: 'orn-fantasy',
    fade: (0.52, 0.98),
    air: (color: const Color(0xFF9FF5DC), count: 30, kind: AirKind.up, size: 1.6),
  ),
  RoomLook(
    'scene-glass',
    msg('Stained glass'),
    (family: 'RoomGlass', weight: FontWeight.w400, scale: 1),
    _colors([0x0d0d16, 0x161622, 0x20202f, 0x34344a, 0xfbf7ea, 0xbfc0d2, 0xffcf40, 0x8f45d0]),
    bw: const [('gray', 1), ('contrast', 1.05)],
    corner: const BorderRadius.vertical(top: _tall),
    pad: 5,
    frame: const LinearGradient(colors: [Color(0xFF050508), Color(0xFF050508)]),
    shadow: const [BoxShadow(color: Color(0xFF4A4A5C), spreadRadius: 1)],
    button: const BorderRadius.all(Radius.circular(4)),
    book: const BorderRadius.vertical(top: _tall),
    bookLine: const BorderSide(color: Color(0xFF050508), width: 4),
    tabs: const [Color(0xFF07070D), Color(0xFF07070D)],
    ornament: 'orn-glass',
    fade: (0.52, 0.98),
    air: (color: const Color(0xFFFFE9A8), count: 18, kind: AirKind.fall, size: 1.2),
  ),
  RoomLook(
    'scene-scroll',
    msg('Old scroll'),
    (family: 'RoomScroll', weight: FontWeight.w400, scale: 1.06),
    _colors([0xdfc799, 0xd6bc8b, 0xcdb07c, 0xb79862, 0x2b190b, 0x573d23, 0x86201a, 0xa3743a], dark: false),
    dark: false,
    bw: const [('sepia', 0.55), ('contrast', 0.92), ('bright', 1.12)],
    hero: const [('sepia', 0.32), ('contrast', 0.96), ('bright', 1.08)],
    cut: PosterCut.torn,
    button: const BorderRadius.all(Radius.circular(3)),
    tabs: const [Color(0xFFC9A66C), Color(0xFFDFC799), Color(0xFFDFC799)],
    ornament: 'orn-scroll',
    fade: (0.78, 0.99),
  ),
  RoomLook(
    'scene-desert',
    msg('Desert dusk'),
    (family: 'ElMessiri', weight: FontWeight.w600, scale: 0.94),
    _colors([0x35202f, 0x432838, 0x50303f, 0x674152, 0xfff0df, 0xe3c3b1, 0xffa766, 0xc9593a]),
    bw: const [('hue', -12), ('saturate', 1.35)],
    corner: const BorderRadius.vertical(top: _tall, bottom: Radius.circular(10)),
    button: _pill,
    book: const BorderRadius.vertical(top: _tall, bottom: Radius.circular(8)),
    tabs: const [Color(0xFF5B2F36), Color(0xFF35202F)],
    ornament: 'orn-desert',
    fade: (0.52, 0.98),
    air: (color: const Color(0xFFFFF1D6), count: 40, kind: AirKind.still, size: 1.3),
  ),
  RoomLook(
    'scene-water',
    msg('Deep water'),
    (family: 'Philosopher', weight: FontWeight.w700, scale: 0.98),
    _colors([0x06303a, 0x0a3d48, 0x0f4a55, 0x195b67, 0xecfdf8, 0xabd6d3, 0xffb48c, 0x1f8c9c]),
    bw: const [('gray', 0.7), ('hue', 140), ('saturate', 1.8)],
    hero: const [('sepia', 0.7), ('hue', 138), ('saturate', 1.5), ('bright', 1.2)],
    corner: const BorderRadius.only(
      topLeft: Radius.circular(30),
      topRight: Radius.circular(30),
      bottomRight: Radius.circular(6),
      bottomLeft: Radius.circular(30),
    ),
    button: const BorderRadius.only(
      topLeft: Radius.circular(24),
      topRight: Radius.circular(24),
      bottomRight: Radius.circular(6),
      bottomLeft: Radius.circular(24),
    ),
    book: const BorderRadius.only(
      topLeft: Radius.circular(30),
      topRight: Radius.circular(30),
      bottomRight: Radius.circular(6),
      bottomLeft: Radius.circular(30),
    ),
    bookLine: const BorderSide(color: Color(0x339FF0E4)),
    tabs: const [Color(0xFF0F4A55), Color(0xFF06303A)],
    ornament: 'orn-water',
    fade: (0.52, 0.98),
    air: (color: const Color(0xFFD6FFF6), count: 20, kind: AirKind.rings, size: 3.4),
  ),
];

/// The CSS filters of the website as one color matrix, so that a picture is
/// tinted while it is painted and needs no layer of its own.
ColorFilter? tint(List<(String, double)> filters) {
  if (filters.isEmpty) return null;
  // Rows of red, green and blue, each with a fourth number that is added.
  var all = <List<double>>[
    [1, 0, 0, 0],
    [0, 1, 0, 0],
    [0, 0, 1, 0],
  ];
  for (final (name, n) in filters) {
    final next = _filter(name, n);
    all = [
      for (var r = 0; r < 3; r++)
        [
          for (var c = 0; c < 4; c++)
            next[r][0] * all[0][c] +
                next[r][1] * all[1][c] +
                next[r][2] * all[2][c] +
                (c == 3 ? next[r][3] : 0),
        ],
    ];
  }
  return ColorFilter.matrix([
    for (final row in all) ...[row[0], row[1], row[2], 0, row[3]],
    0, 0, 0, 1, 0, //
  ]);
}

List<List<double>> _filter(String name, double n) {
  List<List<double>> saturate(double s) => [
    [0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s, 0],
    [0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s, 0],
    [0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s, 0],
  ];
  switch (name) {
    case 'gray':
      return saturate(1 - n);
    case 'saturate':
      return saturate(n);
    case 'sepia':
      final k = 1 - n;
      return [
        [0.393 + 0.607 * k, 0.769 - 0.769 * k, 0.189 - 0.189 * k, 0],
        [0.349 - 0.349 * k, 0.686 + 0.314 * k, 0.168 - 0.168 * k, 0],
        [0.272 - 0.272 * k, 0.534 - 0.534 * k, 0.131 + 0.869 * k, 0],
      ];
    case 'hue':
      final c = cos(n * pi / 180);
      final s = sin(n * pi / 180);
      return [
        [0.213 + c * 0.787 - s * 0.213, 0.715 - c * 0.715 - s * 0.715, 0.072 - c * 0.072 + s * 0.928, 0],
        [0.213 - c * 0.213 + s * 0.143, 0.715 + c * 0.285 + s * 0.140, 0.072 - c * 0.072 - s * 0.283, 0],
        [0.213 - c * 0.213 - s * 0.787, 0.715 - c * 0.715 + s * 0.715, 0.072 + c * 0.928 + s * 0.072, 0],
      ];
    case 'contrast':
      final add = 127.5 * (1 - n);
      return [
        [n, 0, 0, add],
        [0, n, 0, add],
        [0, 0, n, add],
      ];
    default: // bright
      return [
        [n, 0, 0, 0],
        [0, n, 0, 0],
        [0, 0, n, 0],
      ];
  }
}

/// The pointed arch of the fantasy theme and the torn sheet of the scroll.
class CutBorder extends ShapeBorder {
  const CutBorder(this.cut);

  final PosterCut cut;

  @override
  EdgeInsetsGeometry get dimensions => EdgeInsets.zero;

  static const _torn = [
    (1.0, 2.0), (9.0, 0.6), (18.0, 2.2), (31.0, 0.8), (44.0, 2.0), (58.0, 0.5), //
    (70.0, 2.1), (84.0, 0.9), (99.0, 1.8), (98.2, 14.0), (99.5, 27.0), (98.0, 41.0),
    (99.3, 56.0), (98.3, 70.0), (99.6, 84.0), (98.0, 98.5), (86.0, 99.5), (73.0, 98.0),
    (60.0, 99.3), (47.0, 98.2), (33.0, 99.6), (20.0, 98.1), (8.0, 99.4), (1.5, 98.0),
    (0.4, 85.0), (1.9, 71.0), (0.6, 57.0), (2.0, 43.0), (0.5, 29.0), (1.7, 15.0),
  ];

  @override
  Path getOuterPath(Rect rect, {TextDirection? textDirection}) {
    double x(double v) => rect.left + rect.width * v / 100;
    double y(double v) => rect.top + rect.height * v / 100;
    if (cut == PosterCut.torn) {
      return Path()
        ..addPolygon([for (final (a, b) in _torn) Offset(x(a), y(b))], true);
    }
    return Path()
      ..moveTo(x(50), y(0))
      ..cubicTo(x(58), y(12), x(100), y(16), x(100), y(40))
      ..lineTo(x(100), y(100))
      ..lineTo(x(0), y(100))
      ..lineTo(x(0), y(40))
      ..cubicTo(x(0), y(16), x(42), y(12), x(50), y(0))
      ..close();
  }

  @override
  Path getInnerPath(Rect rect, {TextDirection? textDirection}) =>
      getOuterPath(rect, textDirection: textDirection);

  @override
  void paint(Canvas canvas, Rect rect, {TextDirection? textDirection}) {}

  @override
  ShapeBorder scale(double t) => this;
}
