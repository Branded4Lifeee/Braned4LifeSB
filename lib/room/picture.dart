import 'dart:typed_data';

import 'package:flutter/material.dart';

import '../art/art_content.dart';
import '../rooms/rooms_store.dart';
import '../theme.dart';
import '../ui/embers.dart';
import 'looks.dart';

/// A picture by its short name: d and a number is an engraving, p a painting
/// and t an old photograph. All of them are in the app.
ImageProvider roomPicture(String id, {bool large = false}) {
  if (id[0] == 'd') {
    final one = engraving(int.parse(id.substring(1)));
    return AssetImage(large ? one.hero ?? one.thumbnail : one.thumbnail);
  }
  return AssetImage('assets/room/pictures/${_file(id)}.webp');
}

String _file(String id) =>
    '${id[0] == 'p' ? 'painting' : 'then'}-${id.substring(1)}';

/// The picture at the top of the page. A painting is shown small and at once,
/// then as large as the website has it, which is fetched once and kept.
class LargePicture extends StatefulWidget {
  const LargePicture({super.key, required this.id, required this.look});

  final String id;
  final RoomLook look;

  @override
  State<LargePicture> createState() => _LargePictureState();
}

class _LargePictureState extends State<LargePicture> {
  Uint8List? _large;

  @override
  void initState() {
    super.initState();
    _fetch();
  }

  @override
  void didUpdateWidget(LargePicture old) {
    super.didUpdateWidget(old);
    if (old.id == widget.id) return;
    _large = null;
    _fetch();
  }

  Future<void> _fetch() async {
    final id = widget.id;
    if (id[0] == 'd' || Embers.testing) return;
    try {
      final got = await const RoomsStore().sight('${_file(id)}.webp');
      if (got != null && mounted && widget.id == id) {
        setState(() => _large = got.bytes);
      }
    } on Object {
      // The small one stays.
    }
  }

  @override
  Widget build(BuildContext context) {
    final look = widget.look;
    final (from, to) = look.fade;
    Widget picture(ImageProvider image) => DecoratedBox(
      decoration: BoxDecoration(
        image: DecorationImage(
          image: image,
          fit: BoxFit.cover,
          alignment: const Alignment(0, -0.4),
          colorFilter: widget.id[0] == 'p' ? look.heroFilter : look.bwFilter,
        ),
      ),
      child: const SizedBox.expand(),
    );
    return ClipRect(
      child: ShaderMask(
        blendMode: BlendMode.dstIn,
        shaderCallback: (box) => LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: const [Colors.white, Color(0x00FFFFFF)],
          stops: [from, to],
        ).createShader(box),
        // A little larger than its frame, so the edges of an old canvas stay
        // out of sight.
        child: Transform.scale(
          scale: 1.05,
          child: Stack(
            fit: StackFit.expand,
            children: [
              picture(roomPicture(widget.id, large: true)),
              if (_large case final bytes?) picture(MemoryImage(bytes)),
            ],
          ),
        ),
      ),
    );
  }
}

/// A picture cut and framed as the theme does it.
class Framed extends StatelessWidget {
  const Framed({
    super.key,
    required this.id,
    required this.look,
    required this.height,
    this.pad,
    this.panes = true,
  });

  final String id;
  final RoomLook look;
  final double height;

  /// The width of the frame, where it is not the theme's own.
  final double? pad;
  final bool panes;

  @override
  Widget build(BuildContext context) {
    final frame = look.frame;
    final glass = panes && look.key == 'scene-glass';
    return DecoratedBox(
      decoration: ShapeDecoration(
        shape: look.shape,
        color: frame == null && look.cut == PosterCut.round
            ? look.colors.raised
            : null,
        gradient: frame,
        shadows: pad == null ? look.shadow : null,
      ),
      child: Padding(
        padding: EdgeInsets.all(pad ?? look.pad),
        child: DecoratedBox(
          decoration: ShapeDecoration(
            shape: look.shape,
            image: DecorationImage(
              image: roomPicture(id),
              fit: BoxFit.cover,
              alignment: const Alignment(0, -0.5),
              colorFilter: id[0] == 'p' ? null : look.bwFilter,
            ),
          ),
          child: SizedBox(
            height: height,
            width: double.infinity,
            child: glass
                ? ClipPath(
                    clipper: ShapeBorderClipper(shape: look.shape),
                    child: CustomPaint(painter: _Panes(id)),
                  )
                : null,
          ),
        ),
      ),
    );
  }
}

/// Colored panes over a poster in the stained glass theme.
class _Panes extends CustomPainter {
  const _Panes(this.id);

  final String id;

  static const _colors = [
    Color(0x99C62B3B),
    Color(0x992456CF),
    Color(0x99138F63),
    Color(0x99E8A21C),
    Color(0x997D35BD),
  ];

  @override
  void paint(Canvas canvas, Size size) {
    final n = id.codeUnits.fold(0, (a, c) => a + c);
    final lead = Paint()
      ..color = const Color(0xFF050508)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 4;
    Path shape(List<(double, double)> at, {bool close = true}) => Path()
      ..addPolygon([
        for (final (x, y) in at)
          Offset(x * size.width / 100, y * size.height / 100),
      ], close);
    for (final (path, color) in [
      (shape(const [(0, 0), (100, 0), (100, 26), (50, 12), (0, 26)]), _colors[n % 5]),
      (shape(const [(0, 100), (0, 80), (40, 88), (100, 74), (100, 100)]), _colors[(n + 2) % 5]),
    ]) {
      canvas
        ..drawPath(path, Paint()..color = color)
        ..drawPath(path, lead);
    }
    canvas.drawPath(shape(const [(50, 0), (50, 12)], close: false), lead);
  }

  @override
  bool shouldRepaint(_Panes old) => old.id != id;
}

/// A button that gives way a little under the finger.
class Press extends StatefulWidget {
  const Press({
    super.key,
    required this.onTap,
    required this.child,
    this.label,
    this.selected,
  });

  final VoidCallback onTap;
  final Widget child;
  final String? label;
  final bool? selected;

  @override
  State<Press> createState() => _PressState();
}

class _PressState extends State<Press> {
  var _down = false;

  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    selected: widget.selected,
    label: widget.label,
    excludeSemantics: widget.label != null,
    child: AnimatedScale(
      scale: _down ? 0.97 : 1,
      duration: MediaQuery.disableAnimationsOf(context)
          ? Duration.zero
          : const Duration(milliseconds: 140),
      curve: Curves.easeOutCubic,
      child: InkWell(
        splashFactory: NoSplash.splashFactory,
        highlightColor: Colors.transparent,
        borderRadius: const BorderRadius.all(Radius.circular(8)),
        onTap: widget.onTap,
        onHighlightChanged: (down) => setState(() => _down = down),
        child: widget.child,
      ),
    ),
  );
}

/// The big letters of a theme.
TextStyle roomTitle(RoomLook look, double size, {Color? color}) {
  final RoomFont font = look.headings;
  return TextStyle(
    fontFamily: font.family,
    fontWeight: font.weight,
    fontSize: size * font.scale,
    height: 1,
    color: color ?? look.colors.text,
    shadows: look.carved.isEmpty ? null : look.carved,
  );
}

/// The filled button of a theme; [quiet] is the lighter second one.
class RoomButton extends StatelessWidget {
  const RoomButton({
    super.key,
    required this.look,
    required this.label,
    required this.onTap,
    this.icon,
    this.quiet = false,
    this.wide = false,
  });

  final RoomLook look;
  final String label;
  final VoidCallback onTap;
  final IconData? icon;
  final bool quiet;
  final bool wide;

  @override
  Widget build(BuildContext context) => FilledButton(
    onPressed: onTap,
    style: FilledButton.styleFrom(
      backgroundColor: quiet ? look.colors.text : look.colors.accent,
      foregroundColor: look.colors.base,
      minimumSize: Size(wide ? double.infinity : 0, 50),
      padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 8),
      shape: RoundedRectangleBorder(borderRadius: look.button),
      textStyle: Theme.of(context).textTheme.labelLarge?.copyWith(
        fontSize: 16,
        fontWeight: FontWeight.w700,
      ),
    ),
    child: Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        if (icon case final icon?) ...[Icon(icon, size: 20), const SizedBox(width: 6)],
        Flexible(child: Text(label, textAlign: TextAlign.center)),
      ],
    ),
  );
}
