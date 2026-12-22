/// Verse stickers: a few words, cut out with an edge, 512 by 512 with a clear
/// background, for a chat.
library;

import 'dart:math';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';

import '../data/bible_repository.dart';
import '../i18n/i18n.dart';
import '../share/send_picture.dart';
import '../ui/cards.dart';
import '../ui/gallery.dart';
import 'moments.dart';
import 'say.dart';
import 'stage.dart';

final _styles = [
  (msg('Gold'), const [Color(0xFFFFF0C4), Color(0xFFDCB36A), Color(0xFF9A6A24)]),
  (msg('Ember'), const [Color(0xFFFFD98A), Color(0xFFF0812D), Color(0xFFA82D0C)]),
  (msg('Ink'), const [Color(0xFF3A2A1C), Color(0xFF2A1D10), Color(0xFF1A0F0A)]),
];
const _ink = 2;

/// Words on lines as even as they can be: as many lines as gives the largest
/// letters. [measure] is a line's width at size 1.
(List<String>, double) layWords(
  String words,
  double Function(String) measure,
  double width,
  double height,
) {
  final list = words.split(' ');
  var best = ([words], 0.0);
  // Every way of breaking up to seven words is few enough to try them all.
  for (var cut = 0; cut < 1 << (list.length - 1); cut++) {
    final lines = [list.first];
    for (var i = 1; i < list.length; i++) {
      if (cut & (1 << (i - 1)) != 0) {
        lines.add(list[i]);
      } else {
        lines.last += ' ${list[i]}';
      }
    }
    final size = min(
      width / lines.map(measure).reduce(max),
      height / (lines.length * 1.05),
    );
    if (size > best.$2) best = (lines, size);
  }
  return best;
}

class StickersPage extends StatefulWidget {
  const StickersPage({
    super.key,
    required this.repository,
    required this.moments,
  });

  final BibleRepository repository;
  final Moments moments;

  @override
  State<StickersPage> createState() => _StickersPageState();
}

class _StickersPageState extends State<StickersPage> {
  var _look = 0;

  Future<void> _send(StickerPainter painter) async {
    final recorder = ui.PictureRecorder();
    painter.paint(Canvas(recorder), const Size.square(512));
    final picture = recorder.endRecording();
    final image = await picture.toImage(512, 512);
    picture.dispose();
    if (mounted) await sendPicture(context, image, 'verse-sticker.png');
    image.dispose();
  }

  @override
  Widget build(BuildContext context) => GalleryScaffold(
    title: t('Verse stickers'),
    body: ListView(
      padding: const EdgeInsets.fromLTRB(16, 0, 16, 32),
      children: [
        Text(t('Tap one to share it or save it.'), style: proseOf(context)),
        const SizedBox(height: 10),
        Wrap(
          spacing: 8,
          children: [
            for (final (i, (name, _)) in _styles.indexed)
              ChoiceChip(
                label: Text(t(name)),
                selected: _look == i,
                onSelected: (_) => setState(() => _look = i),
              ),
          ],
        ),
        const SizedBox(height: 14),
        CardGrid(
          padding: EdgeInsets.zero,
          children: [
            for (final each in widget.moments.stickers)
              if (StickerPainter(
                    each.words,
                    placed(widget.repository, each.ref),
                    _look,
                  )
                  case final painter)
                Semantics(
                  button: true,
                  label: '${each.words}, ${painter.ref}',
                  excludeSemantics: true,
                  child: SoftCard(
                    padding: const EdgeInsets.all(6),
                    onTap: () => _send(painter),
                    child: SizedBox(
                      height: 150,
                      child: FittedBox(
                        child: RepaintBoundary(
                          child: CustomPaint(
                            size: const Size.square(512),
                            painter: painter,
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
          ],
        ),
      ],
    ),
  );
}

class StickerPainter extends CustomPainter {
  const StickerPainter(this.words, this.ref, this.look);

  final String words;
  final String ref;
  final int look;

  static TextPainter _text(String text, double size, Paint paint, bool small) =>
      TextPainter(
        text: TextSpan(
          text: text,
          style: TextStyle(
            fontFamily: small ? 'AtkinsonHyperlegible' : 'Spectral',
            fontWeight: small ? FontWeight.w700 : FontWeight.w600,
            fontSize: size,
            height: 1,
            foreground: paint,
          ),
        ),
        textDirection: TextDirection.ltr,
      )..layout();

  @override
  void paint(Canvas canvas, Size size) {
    final plain = Paint();
    final (lines, most) = layWords(words, (line) {
      final text = _text(line, 100, plain, false);
      final width = text.width / 100;
      text.dispose();
      return width;
    }, 420, 330);
    final px = min(most, 150.0);
    final step = px * 1.05;
    final top = 236 - (lines.length - 1) * step / 2;
    final under = top + (lines.length - 1) * step + px * 0.62 + 32;
    void each(Paint letters, Paint small) {
      for (final (i, line) in [...lines, ref].indexed) {
        final last = i == lines.length;
        final text = _text(line, last ? 30 : px, last ? small : letters, last);
        final y = last ? under : top + i * step;
        text.paint(canvas, Offset(-text.width / 2, y - text.height / 2));
        text.dispose();
      }
    }

    canvas
      ..save()
      ..translate(256, 0)
      ..rotate(-0.035);
    // The cut paper edge, then the letters in it.
    final edge = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 40
      ..strokeJoin = StrokeJoin.round
      ..color = look == _ink
          ? const Color(0xFFFFFAF0)
          : const Color(0xFF1A0F0A);
    each(edge, edge);
    each(
      Paint()
        ..shader = ui.Gradient.linear(
          Offset(0, top - px / 2),
          Offset(0, under),
          _styles[look].$2,
          const [0, 0.5, 1],
        ),
      Paint()
        ..color = look == _ink
            ? const Color(0xFF8A4A17)
            : const Color(0xFFF6EEE2),
    );
    canvas.restore();
  }

  @override
  bool shouldRepaint(StickerPainter old) =>
      old.words != words || old.ref != ref || old.look != look;
}
