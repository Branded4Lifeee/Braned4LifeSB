/// Coloring pages: the old engravings, lightened, with the color laid under
/// the lines so they always stay clean. The phone's share list can save or
/// print it, colored or blank.
library;

import 'dart:ui' as ui;

import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../art/art_content.dart';
import '../art/art_image.dart';
import '../data/bible_repository.dart';
import '../i18n/i18n.dart';
import '../share/send_picture.dart';
import '../stories/picture_store.dart';
import '../ui/cards.dart';
import '../ui/gallery.dart';
import 'moments.dart';
import 'stage.dart';

final _colours = [
  (const Color(0xFFC0392B), msg('Red')),
  (const Color(0xFFE67E22), msg('Orange')),
  (const Color(0xFFF1C40F), msg('Yellow')),
  (const Color(0xFF6AB04C), msg('Green')),
  (const Color(0xFF1F7A5C), msg('Dark green')),
  (const Color(0xFF5DADE2), msg('Sky blue')),
  (const Color(0xFF2E5AA8), msg('Blue')),
  (const Color(0xFF7D5BA6), msg('Purple')),
  (const Color(0xFFE29AC0), msg('Pink')),
  (const Color(0xFFD8A47F), msg('Tan')),
  (const Color(0xFF8B5A2B), msg('Brown')),
  (const Color(0xFF8D8D8D), msg('Gray')),
];

class ColoringPage extends StatelessWidget {
  const ColoringPage({
    super.key,
    required this.repository,
    required this.moments,
  });

  final BibleRepository repository;
  final Moments moments;

  @override
  Widget build(BuildContext context) => GalleryScaffold(
    title: t('Coloring pages'),
    body: ListView(
      padding: const EdgeInsets.only(bottom: 32),
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
          child: Text(
            t('Pick a picture. Color it here, or print it for the table.'),
            style: proseOf(context),
          ),
        ),
        CardGrid(
          children: [
            for (final (i, art) in moments.coloring.map(engraving).indexed)
              ArtTile(
                order: i.clamp(0, 5),
                height: 220,
                art: AssetImage(art.hero ?? art.thumbnail),
                title: art.title,
                onTap: () => openOver(
                  context,
                  PaintPage(repository: repository, art: art),
                ),
              ),
          ],
        ),
      ],
    ),
  );
}

/// One line drawn, in the picture's own pixels.
class PaintStroke {
  PaintStroke(this.colour, this.width, Offset start)
    : path = Path()..moveTo(start.dx, start.dy) {
    // A dot, if the finger never moves.
    path.lineTo(start.dx + 0.1, start.dy);
  }

  /// White where it rubs out: the paper shows again.
  final Color colour;
  final double width;
  final Path path;
}

class PaintPage extends StatefulWidget {
  const PaintPage({super.key, required this.repository, required this.art});

  final BibleRepository repository;
  final Engraving art;

  @override
  State<PaintPage> createState() => _PaintPageState();
}

class _PaintPageState extends State<PaintPage> {
  ui.Image? _lines;
  var _failed = false;
  final _strokes = <PaintStroke>[];

  /// Counts what is drawn, so only the picture is painted again.
  final _drawn = ValueNotifier(0);
  var _colour = _colours[1].$1;
  var _size = 22.0;
  var _erase = false;
  var _loading = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_loading) return;
    _loading = true;
    _load(Pictures.of(context));
  }

  Future<void> _load(PictureStore? store) async {
    try {
      final file = store?.peek(PictureSet.art, widget.art.key)?.first;
      final bytes = file != null
          ? await file.readAsBytes()
          : (await rootBundle.load(
              widget.art.hero ?? widget.art.thumbnail,
            )).buffer.asUint8List();
      final codec = await ui.instantiateImageCodec(bytes, targetWidth: 1200);
      final image = (await codec.getNextFrame()).image;
      codec.dispose();
      if (!mounted) return image.dispose();
      setState(() => _lines = image);
    } on Object {
      if (mounted) setState(() => _failed = true);
    }
  }

  @override
  void dispose() {
    _lines?.dispose();
    _drawn.dispose();
    super.dispose();
  }

  Future<void> _share() async {
    final lines = _lines!;
    final recorder = ui.PictureRecorder();
    final size = Size(lines.width.toDouble(), lines.height.toDouble());
    ColoringPainter(lines, _strokes).paint(Canvas(recorder), size);
    final picture = recorder.endRecording();
    final image = await picture.toImage(lines.width, lines.height);
    picture.dispose();
    if (mounted) await sendPicture(context, image, 'coloring-page.png');
    image.dispose();
  }

  Widget _sheet(ui.Image lines) => AspectRatio(
    aspectRatio: lines.width / lines.height,
    child: LayoutBuilder(
      builder: (context, box) {
        final scale = lines.width / box.maxWidth;
        return Semantics(
          label: widget.art.title,
          image: true,
          child: GestureDetector(
            dragStartBehavior: DragStartBehavior.down,
            onPanStart: (e) {
              _strokes.add(
                PaintStroke(
                  _erase ? const Color(0xFFFFFFFF) : _colour,
                  _size * scale,
                  e.localPosition * scale,
                ),
              );
              _drawn.value++;
            },
            onPanUpdate: (e) {
              final at = e.localPosition * scale;
              _strokes.last.path.lineTo(at.dx, at.dy);
              _drawn.value++;
            },
            child: ClipRRect(
              borderRadius: BorderRadius.circular(12),
              child: RepaintBoundary(
                child: CustomPaint(
                  painter: ColoringPainter(lines, _strokes, _drawn),
                ),
              ),
            ),
          ),
        );
      },
    ),
  );

  Widget _tools(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsets.fromLTRB(12, 8, 12, 8),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          SizedBox(
            height: 48,
            child: ListView(
              scrollDirection: Axis.horizontal,
              children: [
                for (final (colour, name) in _colours)
                  Semantics(
                    button: true,
                    selected: !_erase && colour == _colour,
                    label: t(name),
                    child: InkResponse(
                      radius: 24,
                      onTap: () => setState(() {
                        _colour = colour;
                        _erase = false;
                      }),
                      child: Padding(
                        padding: const EdgeInsets.all(5),
                        child: AnimatedContainer(
                          duration: const Duration(milliseconds: 160),
                          width: 38,
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            color: colour,
                            border: Border.all(
                              width: !_erase && colour == _colour ? 3 : 1,
                              color: !_erase && colour == _colour
                                  ? scheme.onSurface
                                  : scheme.outlineVariant,
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ),
          Row(
            children: [
              Expanded(
                child: Slider(
                  min: 5,
                  max: 60,
                  value: _size,
                  label: t('Brush'),
                  semanticFormatterCallback: (_) => t('Brush'),
                  onChanged: (size) => setState(() => _size = size),
                ),
              ),
              ChoiceChip(
                label: Text(t('Eraser')),
                selected: _erase,
                onSelected: (on) => setState(() => _erase = on),
              ),
              ValueListenableBuilder(
                valueListenable: _drawn,
                builder: (context, _, _) => IconButton(
                  tooltip: t('Undo'),
                  icon: const Icon(Icons.undo),
                  onPressed: _strokes.isEmpty
                      ? null
                      : () {
                          _strokes.removeLast();
                          _drawn.value++;
                        },
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final lines = _lines;
    return GalleryScaffold(
      title: widget.art.title,
      plain: true,
      actions: [
        IconButton(
          tooltip: t('Read the story'),
          icon: const Icon(Icons.menu_book_outlined),
          onPressed: () => Navigator.of(context).pop(
            widget.repository.reference(widget.art.passage.split('-').first),
          ),
        ),
        IconButton(
          tooltip: t('Share'),
          icon: const Icon(Icons.share_outlined),
          onPressed: lines == null ? null : _share,
        ),
      ],
      bottom: lines == null ? null : _tools(context),
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: _failed
              ? Text(t('This picture could not be loaded.'))
              : lines == null
              ? const SizedBox.shrink()
              : _sheet(lines),
        ),
      ),
    );
  }
}

class ColoringPainter extends CustomPainter {
  ColoringPainter(this.lines, this.strokes, [Listenable? drawn])
    : super(repaint: drawn);

  final ui.Image lines;
  final List<PaintStroke> strokes;

  /// Mid greys lift to paper; only the darker cuts stay as lines.
  static const _lift = ColorFilter.matrix([
    0.37, 0.73, 0.136, 0, 38, //
    0.37, 0.73, 0.136, 0, 38, //
    0.37, 0.73, 0.136, 0, 38, //
    0, 0, 0, 1, 0,
  ]);

  @override
  void paint(Canvas canvas, Size size) {
    canvas
      ..save()
      ..scale(size.width / lines.width)
      ..drawPaint(Paint()..color = const Color(0xFFFFFFFF));
    for (final stroke in strokes) {
      canvas.drawPath(
        stroke.path,
        Paint()
          ..color = stroke.colour
          ..style = PaintingStyle.stroke
          ..strokeWidth = stroke.width
          ..strokeCap = StrokeCap.round
          ..strokeJoin = StrokeJoin.round,
      );
    }
    canvas
      ..drawImage(
        lines,
        Offset.zero,
        Paint()
          ..colorFilter = _lift
          ..blendMode = BlendMode.multiply
          ..filterQuality = FilterQuality.medium,
      )
      ..restore();
  }

  @override
  bool shouldRepaint(ColoringPainter old) => old.lines != lines;
}
