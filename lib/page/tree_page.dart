/// A root grown into a tree: three letters at the foot, a word on each branch.
library;

import 'package:flutter/material.dart';

import '../data/bible_repository.dart';
import '../i18n/i18n.dart';
import '../moments/stage.dart';
import '../ui/cards.dart';
import '../ui/film.dart';
import '../ui/gallery.dart';
import 'page.dart';
import 'pages.dart';

class TreePage extends StatefulWidget {
  const TreePage({super.key, required this.repository, required this.reading});

  final BibleRepository repository;
  final Reading reading;

  @override
  State<TreePage> createState() => _TreePageState();
}

class _TreePageState extends State<TreePage> {
  final _scroll = ScrollController();
  var _at = 0;
  var _chosen = 0;

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final family = widget.reading.families[_at];
    final words = family.words;
    final hebrew = words.first.strong.startsWith('H');
    final font = hebrew ? 'NotoSerifHebrew' : 'Spectral';
    // Branches leave the trunk left and right in turn, from the foot up.
    final spots = [
      for (var i = 0; i < words.length; i++)
        Offset(
          i.isOdd ? 0.73 : 0.27,
          0.78 - i * 0.68 / (words.length == 1 ? 1 : words.length - 1),
        ),
    ];
    final chosen = words[_chosen];
    return GalleryScaffold(
      title: t('Family of a word'),
      body: ListView(
        controller: _scroll,
        padding: const EdgeInsets.fromLTRB(16, 0, 16, 32),
        children: [
          PageIntro(
            t(
              'Hebrew grows words from three letters, and Greek from a stem. Pull one root and the whole family comes up.',
            ),
          ),
          TweenAnimationBuilder<double>(
            key: ValueKey(_at),
            tween: Tween(begin: filmMotion(context) ? 0 : 1, end: 1),
            duration: Duration(milliseconds: 700 + 90 * words.length),
            builder: (context, grown, _) => SizedBox(
              height: 150 + words.length * 66,
              child: LayoutBuilder(
                builder: (context, box) {
                  final size = box.biggest;
                  return Stack(
                    clipBehavior: Clip.none,
                    children: [
                      Positioned.fill(
                        child: CustomPaint(
                          painter: _TreePainter(
                            spots,
                            _chosen,
                            grown,
                            scheme.primary,
                          ),
                        ),
                      ),
                      for (final (i, word) in words.indexed)
                        Positioned(
                          left: spots[i].dx * size.width - 75,
                          top: spots[i].dy * size.height - 34,
                          width: 150,
                          child: Opacity(
                            opacity: _part(grown, i),
                            child: Center(
                              child: _Leaf(
                                word: word,
                                font: font,
                                on: i == _chosen,
                                onTap: () => setState(() => _chosen = i),
                              ),
                            ),
                          ),
                        ),
                      Positioned(
                        left: 24,
                        right: 24,
                        bottom: 0,
                        child: Column(
                          children: [
                            ColoredBox(
                              color: scheme.surface,
                              child: Padding(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 18,
                                ),
                                child: Text(
                                  family.written,
                                  style: TextStyle(
                                    fontFamily: font,
                                    fontSize: 36,
                                    height: 1.35,
                                    color: scheme.primary,
                                  ),
                                ),
                              ),
                            ),
                            Text(
                              family.means,
                              textAlign: TextAlign.center,
                              style: quietOf(context),
                            ),
                          ],
                        ),
                      ),
                    ],
                  );
                },
              ),
            ),
          ),
          const SizedBox(height: 18),
          SoftCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  chosen.letters,
                  style: galleryTitle(
                    context,
                    23,
                  ).copyWith(color: scheme.primary),
                ),
                const SizedBox(height: 4),
                Text(chosen.means, style: quietOf(context)),
                const SizedBox(height: 10),
                VerseWords(chosen.ref, repository: widget.repository),
              ],
            ),
          ),
          const SizedBox(height: 26),
          Text(t('Every family'), style: galleryTitle(context, 21)),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            children: [
              for (final (i, each) in widget.reading.families.indexed)
                ChoiceChip(
                  label: Text(
                    '${each.words.first.letters} · '
                    '${each.words.first.means.split(',').first}',
                  ),
                  selected: i == _at,
                  onSelected: (_) {
                    setState(() {
                      _at = i;
                      _chosen = 0;
                    });
                    _scroll.jumpTo(0);
                  },
                ),
            ],
          ),
        ],
      ),
    );
  }

  /// How far the word in that place has come out.
  double _part(double grown, int i) {
    final all = widget.reading.families[_at].words.length;
    return ((grown * (all + 4) - i - 1) / 3).clamp(0.0, 1.0);
  }
}

class _Leaf extends StatelessWidget {
  const _Leaf({
    required this.word,
    required this.font,
    required this.on,
    required this.onTap,
  });

  final FamilyWord word;
  final String font;
  final bool on;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final shape = RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(20),
      side: BorderSide(color: scheme.primary.withValues(alpha: on ? 1 : 0.34)),
    );
    return Material(
      shape: shape,
      color: on
          ? Color.alphaBlend(
              scheme.primary.withValues(alpha: 0.18),
              scheme.surfaceContainerHigh,
            )
          : scheme.surfaceContainerHigh,
      child: InkWell(
        customBorder: shape,
        onTap: onTap,
        child: ConstrainedBox(
          constraints: const BoxConstraints(minWidth: 108),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(14, 6, 14, 8),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  word.word,
                  maxLines: 1,
                  style: TextStyle(fontFamily: font, fontSize: 21, height: 1.4),
                ),
                Text(
                  word.letters,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: quietOf(context).copyWith(fontSize: 13, height: 1.2),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _TreePainter extends CustomPainter {
  _TreePainter(this.spots, this.chosen, this.grown, this.color);

  final List<Offset> spots;
  final int chosen;
  final double grown;
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    final (w, h) = (size.width, size.height);
    final paint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round;
    canvas.drawPath(
      Path()
        ..moveTo(w * 0.5, h * 0.92)
        ..cubicTo(w * 0.49, h * 0.7, w * 0.51, h * 0.5, w * 0.5, h * 0.1),
      paint
        ..strokeWidth = 7
        ..color = color.withValues(alpha: 0.28),
    );
    for (final (i, spot) in spots.indexed) {
      final out = ((grown * (spots.length + 4) - i) / 3).clamp(0.0, 1.0);
      final y = spot.dy * h;
      canvas.drawPath(
        Path()
          ..moveTo(w * 0.5, y + h * 0.09)
          ..cubicTo(
            w * 0.5,
            y + h * 0.02,
            w * (spot.dx > 0.5 ? 0.6 : 0.4),
            y,
            spot.dx * w,
            y,
          ),
        paint
          ..strokeWidth = i == chosen ? 3 : 2
          ..color = color.withValues(alpha: (i == chosen ? 1 : 0.5) * out),
      );
    }
  }

  @override
  bool shouldRepaint(_TreePainter old) =>
      old.grown != grown ||
      old.chosen != chosen ||
      old.color != color ||
      old.spots.length != spots.length;
}
