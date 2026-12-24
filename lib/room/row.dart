import 'package:flutter/material.dart';

import 'looks.dart';
import 'picture.dart';

typedef PosterItem = ({String picture, String title, VoidCallback onTap});

const _label = TextStyle(fontWeight: FontWeight.w700, height: 1.2);

TextStyle _under(RoomLook look) =>
    _label.copyWith(fontSize: look.scenic ? 17 : 15, color: look.colors.text);

/// A picture with its name under it.
class Poster extends StatelessWidget {
  const Poster({
    super.key,
    required this.look,
    required this.item,
    required this.height,
  });

  final RoomLook look;
  final PosterItem item;

  /// Of the picture, without its frame.
  final double height;

  @override
  Widget build(BuildContext context) => Press(
    onTap: item.onTap,
    label: item.title,
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        Framed(id: item.picture, look: look, height: height),
        const SizedBox(height: 7),
        Text(item.title, style: _under(look)),
      ],
    ),
  );
}

/// One row of posters under its name.
class PosterRow extends StatelessWidget {
  const PosterRow({
    super.key,
    required this.look,
    required this.title,
    required this.items,
    this.wide = false,
  });

  final RoomLook look;
  final String title;
  final List<PosterItem> items;

  /// Lying pictures instead of standing ones.
  final bool wide;

  /// The height of the longest name, so that the row is no taller.
  double _names(BuildContext context, double width) {
    final style = DefaultTextStyle.of(context).style.merge(_under(look));
    final scaler = MediaQuery.textScalerOf(context);
    var most = 0.0;
    for (final item in items) {
      final painter = TextPainter(
        text: TextSpan(text: item.title, style: style),
        textDirection: TextDirection.ltr,
        textScaler: scaler,
      )..layout(maxWidth: width);
      if (painter.height > most) most = painter.height;
      painter.dispose();
    }
    return most;
  }

  @override
  Widget build(BuildContext context) {
    final (width, height) = switch ((look.scenic, wide)) {
      (false, false) => (128.0, 186.0),
      (false, true) => (218.0, 124.0),
      (true, false) => (146.0, 214.0),
      (true, true) => (250.0, 150.0),
    };
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        RowTitle(look: look, title: title),
        SizedBox(
          height: height + look.pad * 2 + 7 + _names(context, width).ceil() + 9,
          child: ListView.separated(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.fromLTRB(18, 4, 18, 4),
            itemCount: items.length,
            separatorBuilder: (_, _) => const SizedBox(width: 10),
            itemBuilder: (context, i) => Align(
              alignment: Alignment.topCenter,
              child: SizedBox(
                width: width,
                child: Poster(look: look, item: items[i], height: height),
              ),
            ),
          ),
        ),
      ],
    );
  }
}

/// A row's name, with the theme's ornament after it.
class RowTitle extends StatelessWidget {
  const RowTitle({super.key, required this.look, required this.title});

  final RoomLook look;
  final String title;

  @override
  Widget build(BuildContext context) => Padding(
    padding: EdgeInsets.fromLTRB(18, look.scenic ? 32 : 24, 0, 6),
    child: LayoutBuilder(
      builder: (context, box) => Row(
        children: [
          ConstrainedBox(
            // Leaves a little of the ornament beside a long name.
            constraints: BoxConstraints(maxWidth: box.maxWidth - 50),
            child: Semantics(
              header: true,
              child: Text(title, style: roomTitle(look, 28)),
            ),
          ),
          const SizedBox(width: 14),
          Expanded(child: _ornament() ?? const SizedBox()),
        ],
      ),
    ),
  );

  Widget? _ornament() {
    final name = look.ornament;
    if (name == null) return null;
    if (name == 'line') {
      return SizedBox(
        height: 1,
        child: DecoratedBox(
          decoration: BoxDecoration(
            gradient: LinearGradient(
              colors: [
                look.colors.accent.withValues(alpha: 0.8),
                look.colors.accent.withValues(alpha: 0),
              ],
              stops: const [0, 0.7],
            ),
          ),
        ),
      );
    }
    return ShaderMask(
      blendMode: BlendMode.dstIn,
      shaderCallback: (box) => const LinearGradient(
        colors: [Color(0xCCFFFFFF), Color(0x00FFFFFF)],
        stops: [0.45, 1],
      ).createShader(box),
      child: SizedBox(
        height: 14,
        child: DecoratedBox(
          decoration: BoxDecoration(
            image: DecorationImage(
              image: AssetImage('assets/room/$name.webp'),
              repeat: ImageRepeat.repeatX,
              alignment: Alignment.centerLeft,
              scale: 3,
            ),
          ),
        ),
      ),
    );
  }
}
