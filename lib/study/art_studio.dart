import 'dart:io';
import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:path_provider/path_provider.dart';

import '../device/device.dart';
import '../i18n/i18n.dart';

/// The verse art studio: a verse set over a painted backdrop or the reader's
/// own photo, in a chosen typeface, layout and frame, saved as a picture.
/// The website draws the same designs in web/src/lib/art/studio.ts.

enum ArtFrame {
  post(Size(1080, 1350)),
  story(Size(1080, 1920)),
  square(Size(1080, 1080));

  const ArtFrame(this.size);
  final Size size;
}

enum ArtLayout { centre, lower, editorial }

enum ArtFace {
  serif('Spectral'),
  slab('ZillaSlab'),
  clear('AtkinsonHyperlegible');

  const ArtFace(this.family);
  final String family;
}

/// A painted backdrop: its colours top to bottom, a glow, and its ink.
class ArtPaint {
  const ArtPaint(this.stops, this.glow, this.ink, this.accent);

  final List<Color> stops;
  final Color glow;
  final Color ink;
  final Color accent;
}

enum ArtBackdrop {
  ember(
    ArtPaint(
      [Color(0xFF1A0F0A), Color(0xFF0B0807), Color(0xFF2A1208)],
      Color(0xFFD9742A),
      Color(0xFFF6EEE2),
      Color(0xFFDCB36A),
    ),
  ),
  dawn(
    ArtPaint(
      [Color(0xFF2B1D3A), Color(0xFFA14D4B), Color(0xFFF1B26B)],
      Color(0xFFFFD59A),
      Color(0xFFFFF8EE),
      Color(0xFFFFE1A8),
    ),
  ),
  deep(
    ArtPaint(
      [Color(0xFF04121C), Color(0xFF0A2E44), Color(0xFF0F4C5C)],
      Color(0xFF5FC6D8),
      Color(0xFFEAF6F8),
      Color(0xFF9FE3EE),
    ),
  ),
  olive(
    ArtPaint(
      [Color(0xFF1C2214), Color(0xFF3D4A26), Color(0xFF6F7A3F)],
      Color(0xFFD8D28A),
      Color(0xFFF6F3E3),
      Color(0xFFE6DC96),
    ),
  ),
  stars(
    ArtPaint(
      [Color(0xFF05060F), Color(0xFF0D1330), Color(0xFF1B1446)],
      Color(0xFF8F8CFF),
      Color(0xFFF1F0FF),
      Color(0xFFD8C27A),
    ),
  ),
  parchment(
    ArtPaint(
      [Color(0xFFF4EAD4), Color(0xFFEADBB8), Color(0xFFD9C393)],
      Color(0xFFFFFFFF),
      Color(0xFF2A1D10),
      Color(0xFF8A4A17),
    ),
  ),
  photo(null);

  const ArtBackdrop(this.paint);
  final ArtPaint? paint;
}

/// Everything the reader chose.
class ArtDesign {
  const ArtDesign({
    required this.verse,
    required this.reference,
    this.frame = ArtFrame.post,
    this.layout = ArtLayout.centre,
    this.face = ArtFace.serif,
    this.backdrop = ArtBackdrop.ember,
    this.bright = const {},
    this.film = true,
  });

  final String verse;
  final String reference;
  final ArtFrame frame;
  final ArtLayout layout;
  final ArtFace face;
  final ArtBackdrop backdrop;

  /// The words, by number, set in the accent and in italic.
  final Set<int> bright;

  /// Darker edges and a little grain.
  final bool film;

  ArtDesign copyWith({
    ArtFrame? frame,
    ArtLayout? layout,
    ArtFace? face,
    ArtBackdrop? backdrop,
    Set<int>? bright,
    bool? film,
  }) => ArtDesign(
    verse: verse,
    reference: reference,
    frame: frame ?? this.frame,
    layout: layout ?? this.layout,
    face: face ?? this.face,
    backdrop: backdrop ?? this.backdrop,
    bright: bright ?? this.bright,
    film: film ?? this.film,
  );
}

/// The verse as words, the way the studio numbers them.
List<String> artWords(String verse) =>
    verse.trim().split(RegExp(r'\s+')).where((w) => w.isNotEmpty).toList();

/// The size the words start at for a verse of this many letters.
double artStartSize(int letters, ArtFrame frame) {
  final base = letters > 300
      ? 46.0
      : letters > 180
      ? 58.0
      : letters > 90
      ? 72.0
      : 92.0;
  return switch (frame) {
    ArtFrame.story => base + 8,
    ArtFrame.square => base - 6,
    ArtFrame.post => base,
  };
}

/// A repeatable run of numbers, so the preview and the picture match.
class _Seeded {
  _Seeded(this._seed);
  int _seed;
  double next() {
    _seed = (_seed * 16807) % 2147483647;
    return _seed / 2147483647;
  }
}

/// Paints [design] at full size onto [canvas].
void paintArt(Canvas canvas, ArtDesign design, {ui.Image? photo}) {
  final size = design.frame.size;
  final w = size.width;
  final h = size.height;
  final all = Offset.zero & size;
  final painted = design.backdrop == ArtBackdrop.photo && photo != null
      ? null
      : (design.backdrop.paint ?? ArtBackdrop.ember.paint!);

  if (painted == null) {
    final scale = math.max(w / photo!.width, h / photo.height);
    final pw = photo.width * scale;
    final ph = photo.height * scale;
    canvas.drawImageRect(
      photo,
      Offset.zero & Size(photo.width.toDouble(), photo.height.toDouble()),
      Rect.fromLTWH((w - pw) / 2, (h - ph) / 2, pw, ph),
      Paint()..filterQuality = FilterQuality.high,
    );
    final lower = design.layout == ArtLayout.lower;
    canvas.drawRect(
      all,
      Paint()
        ..shader = ui.Gradient.linear(
          Offset.zero,
          Offset(0, h),
          [
            Colors.black.withValues(alpha: lower ? 0.15 : 0.6),
            Colors.black.withValues(alpha: lower ? 0.55 : 0.6),
            Colors.black.withValues(alpha: lower ? 0.92 : 0.6),
          ],
          [0, 0.5, 1],
        ),
    );
  } else {
    canvas.drawRect(
      all,
      Paint()
        ..shader = ui.Gradient.linear(
          Offset.zero,
          Offset(w * 0.3, h),
          painted.stops,
          [
            for (var i = 0; i < painted.stops.length; i++)
              i / (painted.stops.length - 1),
          ],
        ),
    );
    canvas.drawRect(
      all,
      Paint()
        ..shader = ui.Gradient.radial(Offset(w * 0.25, h * 0.12), h * 0.75, [
          painted.glow.withValues(alpha: 0.4),
          painted.glow.withValues(alpha: 0),
        ]),
    );
    if (design.backdrop == ArtBackdrop.stars) {
      final r = _Seeded(7);
      for (var i = 0; i < 220; i++) {
        final radius = r.next() * 2.2 + 0.3;
        final dot = Paint()
          ..color = Colors.white.withValues(alpha: 0.25 + r.next() * 0.7);
        canvas.drawCircle(Offset(r.next() * w, r.next() * h), radius, dot);
      }
    }
    if (design.backdrop == ArtBackdrop.ember) {
      final r = _Seeded(11);
      for (var i = 0; i < 60; i++) {
        final at = Offset(r.next() * w, h * (0.45 + r.next() * 0.55));
        final radius = 1 + r.next() * 3.5;
        canvas.drawCircle(
          at,
          radius * 4,
          Paint()
            ..shader = ui.Gradient.radial(at, radius * 4, [
              const Color(0xE6FFBE6E),
              const Color(0x00FF7828),
            ]),
        );
      }
    }
  }

  final ink = painted?.ink ?? Colors.white;
  final accent = painted?.accent ?? const Color(0xFFF3C97A);
  final words = artWords(design.verse);
  final editorial = design.layout == ArtLayout.editorial;
  final margin = editorial ? 110.0 : 100.0;
  final width = w - margin * 2;
  final room = design.layout == ArtLayout.lower ? h * 0.42 : h * 0.6;
  final family = design.face.family;
  final shadow = painted == null
      ? [Shadow(color: Colors.black.withValues(alpha: 0.55), blurRadius: 18)]
      : null;

  TextPainter layOut(double size) {
    final painter = TextPainter(
      textDirection: TextDirection.ltr,
      textAlign: editorial ? TextAlign.left : TextAlign.center,
      text: TextSpan(
        style: TextStyle(
          fontFamily: family,
          fontSize: size,
          height: 1.32,
          color: ink,
          shadows: shadow,
        ),
        children: [
          for (var i = 0; i < words.length; i++)
            TextSpan(
              text: i == words.length - 1 ? words[i] : '${words[i]} ',
              style: design.bright.contains(i)
                  ? TextStyle(
                      color: accent,
                      fontStyle: FontStyle.italic,
                      fontWeight: FontWeight.w600,
                    )
                  : null,
            ),
        ],
      ),
    )..layout(maxWidth: width);
    return painter;
  }

  var fontSize = artStartSize(words.join(' ').length, design.frame);
  var laid = layOut(fontSize);
  while (laid.height > room && fontSize > 28) {
    laid.dispose();
    fontSize -= 2;
    laid = layOut(fontSize);
  }
  final block = laid.height;
  final top = switch (design.layout) {
    ArtLayout.lower => h - margin - 120 - block,
    ArtLayout.editorial => h * 0.2,
    ArtLayout.centre => (h - block) / 2 - 30,
  };

  if (painted != null && painted.ink.computeLuminance() > 0.5) {
    // A soft pool of shade under light words, so they hold on a bright sky.
    final centre = Offset(w / 2, top + block / 2);
    canvas.drawRect(
      all,
      Paint()
        ..shader = ui.Gradient.radial(centre, math.max(block, w * 0.6), [
          Colors.black.withValues(alpha: 0.32),
          Colors.black.withValues(alpha: 0),
        ]),
    );
  }

  if (editorial) {
    // A giant opening quote mark, as on a magazine page.
    final mark = TextPainter(
      textDirection: TextDirection.ltr,
      text: TextSpan(
        text: '“',
        style: TextStyle(
          fontFamily: 'Spectral',
          fontSize: fontSize * 3.2,
          height: 1,
          fontWeight: FontWeight.w600,
          color: accent.withValues(alpha: 0.9),
        ),
      ),
    )..layout();
    mark.paint(canvas, Offset(margin - fontSize * 0.15, top - fontSize * 2.4));
    mark.dispose();
  }

  laid.paint(canvas, Offset(margin, top));
  laid.dispose();

  // Words with no reference, such as a title, stand without the rule.
  final after = top + block + 34;
  final rule = Paint()..color = accent;
  final ruleLeft = editorial ? margin : w / 2 - 35;
  if (design.reference.isNotEmpty) {
    canvas.drawRect(Rect.fromLTWH(ruleLeft, after, 70, 3), rule);
  }
  final reference = TextPainter(
    textDirection: TextDirection.ltr,
    textAlign: editorial ? TextAlign.left : TextAlign.center,
    text: TextSpan(
      text: design.reference.toUpperCase(),
      style: TextStyle(
        fontFamily: family,
        fontSize: math.max(30, fontSize * 0.46).roundToDouble(),
        fontWeight: FontWeight.w600,
        letterSpacing: 3,
        color: accent,
      ),
    ),
  )..layout(maxWidth: width);
  reference.paint(
    canvas,
    Offset(editorial ? margin : (w - reference.width) / 2, after + 26),
  );
  reference.dispose();

  if (design.film) {
    canvas.drawRect(
      all,
      Paint()
        ..shader = ui.Gradient.radial(
          Offset(w / 2, h / 2),
          math.max(w, h) * 0.75,
          [Colors.transparent, Colors.black.withValues(alpha: 0.55)],
          [math.min(w, h) * 0.35 / (math.max(w, h) * 0.75), 1],
        ),
    );
    final r = _Seeded(3);
    final light = <Offset>[];
    final dark = <Offset>[];
    for (var i = 0; i < 9000; i++) {
      (r.next() > 0.5 ? light : dark).add(Offset(r.next() * w, r.next() * h));
    }
    canvas.drawPoints(
      ui.PointMode.points,
      light,
      Paint()
        ..color = Colors.white.withValues(alpha: 0.05)
        ..strokeWidth = 2,
    );
    canvas.drawPoints(
      ui.PointMode.points,
      dark,
      Paint()
        ..color = Colors.black.withValues(alpha: 0.07)
        ..strokeWidth = 2,
    );
  }

  final name = TextPainter(
    textDirection: TextDirection.ltr,
    text: TextSpan(
      text: 'Branded 4 Life · branded4life.net',
      style: TextStyle(
        fontFamily: 'Spectral',
        fontSize: 26,
        color: ink.withValues(alpha: 0.7),
      ),
    ),
  )..layout();
  name.paint(canvas, Offset((w - name.width) / 2, h - 70));
  name.dispose();
}

/// The design as a PNG, at full size.
Future<Uint8List> artPicture(ArtDesign design, {ui.Image? photo}) async {
  final recorder = ui.PictureRecorder();
  paintArt(Canvas(recorder), design, photo: photo);
  final picture = recorder.endRecording();
  final size = design.frame.size;
  final image = await picture.toImage(size.width.toInt(), size.height.toInt());
  final data = await image.toByteData(format: ui.ImageByteFormat.png);
  image.dispose();
  picture.dispose();
  return data!.buffer.asUint8List();
}

/// A design at whatever size there is room for.
class ArtPreview extends StatelessWidget {
  const ArtPreview(this.design, {super.key, this.photo});

  final ArtDesign design;
  final ui.Image? photo;

  @override
  Widget build(BuildContext context) => RepaintBoundary(
    child: CustomPaint(
      painter: _ArtPainter(design, photo),
      size: Size.infinite,
    ),
  );
}

class _ArtPainter extends CustomPainter {
  _ArtPainter(this.design, this.photo);

  final ArtDesign design;
  final ui.Image? photo;

  @override
  void paint(Canvas canvas, Size size) {
    final full = design.frame.size;
    canvas.clipRect(Offset.zero & size);
    canvas.scale(size.width / full.width);
    paintArt(canvas, design, photo: photo);
  }

  @override
  bool shouldRepaint(_ArtPainter old) =>
      old.design != design || old.photo != photo;
}

const _gold = Color(0xFFDCB36A);
const _ivory = Color(0xFFF2EBDF);
const _mist = Color(0xFFA99E8F);

/// The studio: the picture as it will be saved, and the controls under it.
class ArtStudioScreen extends StatefulWidget {
  const ArtStudioScreen({
    super.key,
    required this.verse,
    required this.reference,
    required this.device,
    this.folder = getTemporaryDirectory,
    this.onCard,
    this.caption,
  });

  final String verse;
  final String reference;
  final Device device;

  /// Goes along beside the picture, such as a link.
  final String? caption;

  /// Opens the plain card in the home screen widget's look, which can carry
  /// the Hebrew or Greek; null where there is none to offer.
  final VoidCallback? onCard;

  /// Where the picture is put for the phone to send it from.
  final Future<Directory> Function() folder;

  @override
  State<ArtStudioScreen> createState() => _ArtStudioScreenState();
}

class _ArtStudioScreenState extends State<ArtStudioScreen> {
  late ArtDesign design = ArtDesign(
    verse: widget.verse,
    reference: widget.reference,
  );
  ui.Image? photo;
  bool busy = false;

  @override
  void dispose() {
    photo?.dispose();
    super.dispose();
  }

  void _set(ArtDesign next) => setState(() => design = next);

  Future<void> _choosePhoto() async {
    final messenger = ScaffoldMessenger.of(context);
    try {
      final bytes = await widget.device.openPhoto();
      if (bytes == null) return;
      final codec = await ui.instantiateImageCodec(bytes, targetWidth: 1600);
      final frame = await codec.getNextFrame();
      codec.dispose();
      if (!mounted) return;
      setState(() {
        photo?.dispose();
        photo = frame.image;
        design = design.copyWith(backdrop: ArtBackdrop.photo);
      });
    } on Exception {
      messenger.showSnackBar(
        SnackBar(content: Text(t('That photo could not be opened.'))),
      );
    }
  }

  Future<void> _share() async {
    final messenger = ScaffoldMessenger.of(context);
    setState(() => busy = true);
    try {
      final bytes = await artPicture(design, photo: photo);
      final folder = Directory('${(await widget.folder()).path}/share');
      await folder.create(recursive: true);
      const name = 'verse.png';
      await File('${folder.path}/$name').writeAsBytes(bytes);
      await widget.device.sharePicture(name, widget.caption);
    } on PlatformException {
      messenger.showSnackBar(
        SnackBar(content: Text(t('The phone could not send the picture.'))),
      );
    } on FileSystemException {
      messenger.showSnackBar(
        SnackBar(content: Text(t('The picture could not be saved.'))),
      );
    }
    if (mounted) setState(() => busy = false);
  }

  @override
  Widget build(BuildContext context) {
    final calm = MediaQuery.disableAnimationsOf(context);
    final words = artWords(design.verse);
    final frameSize = design.frame.size;
    return Theme(
      data: ThemeData(
        brightness: Brightness.dark,
        colorScheme: ColorScheme.fromSeed(
          seedColor: _gold,
          brightness: Brightness.dark,
          primary: _gold,
        ),
        fontFamily: Theme.of(context).textTheme.bodyMedium?.fontFamily,
      ),
      child: Scaffold(
        backgroundColor: const Color(0xFF070505),
        appBar: AppBar(
          backgroundColor: Colors.transparent,
          foregroundColor: _ivory,
          centerTitle: true,
          title: Text(
            t('Verse art studio'),
            style: const TextStyle(
              fontFamily: 'Spectral',
              fontWeight: FontWeight.w600,
              fontSize: 21,
            ),
          ),
          actions: [
            if (widget.onCard case final card?)
              IconButton(
                tooltip: t('Card with the original language'),
                icon: const Icon(Icons.translate),
                onPressed: card,
              ),
            Padding(
              padding: const EdgeInsets.only(right: 12),
              child: FilledButton(
                key: const ValueKey('studio.share'),
                style: FilledButton.styleFrom(
                  backgroundColor: const Color(0xFFE9A55A),
                  foregroundColor: const Color(0xFF1A0E06),
                  minimumSize: const Size(64, 44),
                ),
                onPressed: busy ? null : _share,
                child: Text(busy ? t('Drawing…') : t('Share')),
              ),
            ),
          ],
        ),
        body: Column(
          children: [
            Expanded(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(20, 4, 20, 12),
                child: Center(
                  child: AnimatedSwitcher(
                    duration: calm
                        ? Duration.zero
                        : const Duration(milliseconds: 380),
                    switchInCurve: Curves.easeOutCubic,
                    transitionBuilder: (child, animation) => FadeTransition(
                      opacity: animation,
                      child: ScaleTransition(
                        scale: Tween(begin: 0.96, end: 1.0).animate(animation),
                        child: child,
                      ),
                    ),
                    child: AspectRatio(
                      key: ValueKey(design.frame),
                      aspectRatio: frameSize.aspectRatio,
                      child: DecoratedBox(
                        decoration: BoxDecoration(
                          borderRadius: BorderRadius.circular(14),
                          boxShadow: const [
                            BoxShadow(
                              color: Colors.black,
                              blurRadius: 60,
                              offset: Offset(0, 24),
                            ),
                          ],
                        ),
                        child: ClipRRect(
                          borderRadius: BorderRadius.circular(14),
                          child: Semantics(
                            image: true,
                            label: '${design.verse} ${design.reference}',
                            child: ArtPreview(design, photo: photo),
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
            Material(
              color: const Color(0xE60B0807),
              shape: const Border(top: BorderSide(color: Color(0x14FFFFFF))),
              child: ConstrainedBox(
                constraints: BoxConstraints(
                  maxHeight: MediaQuery.sizeOf(context).height * 0.46,
                ),
                child: SafeArea(
                  top: false,
                  child: ListView(
                    shrinkWrap: true,
                    padding: const EdgeInsets.fromLTRB(16, 6, 16, 16),
                    children: [
                      _Heading(t('Shape')),
                      _Glide(
                        calm: calm,
                        labels: [t('Post'), t('Story'), t('Square')],
                        at: design.frame.index,
                        onPick: (i) =>
                            _set(design.copyWith(frame: ArtFrame.values[i])),
                      ),
                      _Heading(t('Backdrop')),
                      SizedBox(
                        height: 92,
                        child: ListView(
                          scrollDirection: Axis.horizontal,
                          children: [
                            for (final (each, name) in [
                              (ArtBackdrop.ember, t('Embers')),
                              (ArtBackdrop.dawn, t('Dawn')),
                              (ArtBackdrop.deep, t('Deep water')),
                              (ArtBackdrop.olive, t('Olive grove')),
                              (ArtBackdrop.stars, t('Starfield')),
                              (ArtBackdrop.parchment, t('Parchment')),
                            ])
                              _Swatch(
                                key: ValueKey('studio.${each.name}'),
                                name: name,
                                on: design.backdrop == each,
                                calm: calm,
                                fill: BoxDecoration(
                                  shape: BoxShape.circle,
                                  gradient: LinearGradient(
                                    begin: Alignment.topLeft,
                                    end: Alignment.bottomRight,
                                    colors: each.paint!.stops,
                                  ),
                                ),
                                onTap: () =>
                                    _set(design.copyWith(backdrop: each)),
                              ),
                            _Swatch(
                              key: const ValueKey('studio.photo'),
                              name: t('Your photo'),
                              on: design.backdrop == ArtBackdrop.photo,
                              calm: calm,
                              fill: const BoxDecoration(
                                shape: BoxShape.circle,
                                color: Color(0x14FFFFFF),
                              ),
                              icon: Icons.add_photo_alternate_outlined,
                              onTap: _choosePhoto,
                            ),
                          ],
                        ),
                      ),
                      _Heading(t('Typeface')),
                      Row(
                        children: [
                          for (final (each, name) in [
                            (ArtFace.serif, t('Classic')),
                            (ArtFace.slab, t('Slab')),
                            (ArtFace.clear, t('Clear')),
                          ])
                            _Tile(
                              key: ValueKey('studio.${each.name}'),
                              on: design.face == each,
                              name: name,
                              onTap: () => _set(design.copyWith(face: each)),
                              child: Text(
                                'Aa',
                                style: TextStyle(
                                  fontFamily: each.family,
                                  fontSize: 26,
                                ),
                              ),
                            ),
                        ],
                      ),
                      _Heading(t('Layout')),
                      Row(
                        children: [
                          for (final (each, name) in [
                            (ArtLayout.centre, t('Centred')),
                            (ArtLayout.lower, t('Lower third')),
                            (ArtLayout.editorial, t('Editorial')),
                          ])
                            _Tile(
                              key: ValueKey('studio.${each.name}'),
                              on: design.layout == each,
                              name: name,
                              onTap: () => _set(design.copyWith(layout: each)),
                              child: _Mini(each),
                            ),
                        ],
                      ),
                      _Heading(t('Light up words')),
                      Padding(
                        padding: const EdgeInsets.only(bottom: 8),
                        child: Text(
                          t('Tap words to set them in gold'),
                          style: const TextStyle(color: _mist, fontSize: 13),
                        ),
                      ),
                      Wrap(
                        spacing: 6,
                        runSpacing: 6,
                        children: [
                          for (var i = 0; i < words.length; i++)
                            FilterChip(
                              key: ValueKey('studio.word.$i'),
                              label: Text(
                                words[i],
                                style: TextStyle(
                                  fontFamily: 'Spectral',
                                  fontStyle: design.bright.contains(i)
                                      ? FontStyle.italic
                                      : FontStyle.normal,
                                  color: design.bright.contains(i)
                                      ? const Color(0xFF1A0E06)
                                      : _ivory,
                                ),
                              ),
                              showCheckmark: false,
                              selected: design.bright.contains(i),
                              selectedColor: _gold,
                              backgroundColor: const Color(0x0AFFFFFF),
                              side: const BorderSide(color: Color(0x1FFFFFFF)),
                              shape: const StadiumBorder(),
                              onSelected: (on) => _set(
                                design.copyWith(
                                  bright: on
                                      ? {...design.bright, i}
                                      : ({...design.bright}..remove(i)),
                                ),
                              ),
                            ),
                        ],
                      ),
                      const SizedBox(height: 8),
                      SwitchListTile(
                        key: const ValueKey('studio.film'),
                        contentPadding: EdgeInsets.zero,
                        title: Text(t('Film')),
                        subtitle: Text(
                          t('Darker edges and a little grain'),
                          style: const TextStyle(color: _mist),
                        ),
                        value: design.film,
                        onChanged: (on) => _set(design.copyWith(film: on)),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Heading extends StatelessWidget {
  const _Heading(this.text);
  final String text;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: 14, bottom: 8),
    child: Semantics(
      header: true,
      child: Text(
        text.toUpperCase(),
        style: const TextStyle(
          color: _gold,
          fontSize: 11.5,
          letterSpacing: 2,
          fontWeight: FontWeight.w600,
        ),
      ),
    ),
  );
}

/// Three choices on a track, with a gold pill that glides to the one picked.
class _Glide extends StatelessWidget {
  const _Glide({
    required this.labels,
    required this.at,
    required this.onPick,
    required this.calm,
  });

  final List<String> labels;
  final int at;
  final ValueChanged<int> onPick;
  final bool calm;

  @override
  Widget build(BuildContext context) => Container(
    height: 48,
    padding: const EdgeInsets.all(4),
    decoration: BoxDecoration(
      color: const Color(0x0DFFFFFF),
      borderRadius: BorderRadius.circular(999),
      border: Border.all(color: const Color(0x14FFFFFF)),
    ),
    child: Stack(
      children: [
        AnimatedAlign(
          duration: calm ? Duration.zero : const Duration(milliseconds: 360),
          curve: Curves.easeOutQuint,
          alignment: Alignment(-1 + at * (2 / (labels.length - 1)), 0),
          child: FractionallySizedBox(
            widthFactor: 1 / labels.length,
            heightFactor: 1,
            child: const DecoratedBox(
              decoration: BoxDecoration(
                borderRadius: BorderRadius.all(Radius.circular(999)),
                gradient: LinearGradient(
                  colors: [Color(0xFFF0C77C), Color(0xFFD9742A)],
                ),
              ),
            ),
          ),
        ),
        Row(
          children: [
            for (var i = 0; i < labels.length; i++)
              Expanded(
                child: Semantics(
                  button: true,
                  selected: i == at,
                  child: InkWell(
                    key: ValueKey('studio.frame.$i'),
                    borderRadius: BorderRadius.circular(999),
                    onTap: () => onPick(i),
                    child: Center(
                      child: Text(
                        labels[i],
                        style: TextStyle(
                          fontWeight: FontWeight.w600,
                          color: i == at ? const Color(0xFF1A0E06) : _mist,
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

class _Swatch extends StatelessWidget {
  const _Swatch({
    super.key,
    required this.name,
    required this.on,
    required this.fill,
    required this.onTap,
    required this.calm,
    this.icon,
  });

  final String name;
  final bool on;
  final BoxDecoration fill;
  final VoidCallback onTap;
  final bool calm;
  final IconData? icon;

  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    selected: on,
    label: name,
    excludeSemantics: true,
    child: InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(12),
      child: SizedBox(
        width: 80,
        child: Column(
          children: [
            const SizedBox(height: 4),
            AnimatedScale(
              scale: on ? 1.08 : 1,
              duration: calm
                  ? Duration.zero
                  : const Duration(milliseconds: 220),
              curve: Curves.easeOutBack,
              child: Container(
                width: 56,
                height: 56,
                padding: const EdgeInsets.all(3),
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  border: Border.all(
                    color: on ? _gold : const Color(0x1AFFFFFF),
                    width: on ? 2 : 1,
                  ),
                ),
                child: DecoratedBox(
                  decoration: fill,
                  child: icon == null
                      ? null
                      : Icon(icon, color: _ivory, size: 22),
                ),
              ),
            ),
            const SizedBox(height: 6),
            Text(
              name,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(fontSize: 12, color: on ? _ivory : _mist),
            ),
          ],
        ),
      ),
    ),
  );
}

class _Tile extends StatelessWidget {
  const _Tile({
    super.key,
    required this.on,
    required this.name,
    required this.onTap,
    required this.child,
  });

  final bool on;
  final String name;
  final VoidCallback onTap;
  final Widget child;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(right: 10),
    child: Semantics(
      button: true,
      selected: on,
      label: name,
      excludeSemantics: true,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(12),
        child: Column(
          children: [
            AnimatedContainer(
              duration: const Duration(milliseconds: 200),
              width: 76,
              height: 58,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(12),
                color: on ? const Color(0x1FDCB36A) : const Color(0x08FFFFFF),
                border: Border.all(color: on ? _gold : const Color(0x1FFFFFFF)),
              ),
              child: DefaultTextStyle.merge(
                style: TextStyle(color: on ? const Color(0xFFF6E2B5) : _ivory),
                child: child,
              ),
            ),
            const SizedBox(height: 6),
            Text(
              name,
              style: TextStyle(fontSize: 12, color: on ? _ivory : _mist),
            ),
          ],
        ),
      ),
    ),
  );
}

/// A little drawing of where the words sit in a layout.
class _Mini extends StatelessWidget {
  const _Mini(this.layout);
  final ArtLayout layout;

  @override
  Widget build(BuildContext context) {
    Widget bar(double w, [Color c = _mist]) => Container(
      width: w,
      height: 3,
      margin: const EdgeInsets.symmetric(vertical: 2),
      decoration: BoxDecoration(
        color: c,
        borderRadius: BorderRadius.circular(2),
      ),
    );
    final left = layout == ArtLayout.editorial;
    return SizedBox(
      width: 34,
      height: 42,
      child: Column(
        mainAxisAlignment: switch (layout) {
          ArtLayout.centre => MainAxisAlignment.center,
          ArtLayout.lower => MainAxisAlignment.end,
          ArtLayout.editorial => MainAxisAlignment.start,
        },
        crossAxisAlignment: left
            ? CrossAxisAlignment.start
            : CrossAxisAlignment.center,
        children: [
          if (left) const SizedBox(height: 6),
          bar(30),
          bar(24),
          bar(12, _gold),
          if (!left) const SizedBox(height: 4),
        ],
      ),
    );
  }
}
