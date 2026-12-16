import 'dart:io';
import 'dart:math';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:path_provider/path_provider.dart';

import '../device/device.dart';

/// One card of the year as a story.
class StorySlide {
  const StorySlide({
    required this.eyebrow,
    this.number,
    this.word,
    required this.line,
    this.sub,
    this.bars,
    this.best = 0,
    this.list = const [],
    this.quote,
    this.quoteSub,
    this.end = false,
  });

  final String eyebrow;

  /// A number that counts up, or else a [word] shown large.
  final int? number;
  final String? word;
  final String line;
  final String? sub;

  /// Twelve months of chapters, with the [best] one lit.
  final List<int>? bars;
  final int best;
  final List<String> list;
  final String? quote;
  final String? quoteSub;

  /// The closing card, with the share button.
  final bool end;
}

/// The facts the share picture shows.
typedef YearPicture = ({int year, int chapters, int days, List<(String, String)> rows});

/// The year as a story, as web/src/lib/RecapStory.svelte: full-screen cards
/// one after another, each with its own light, numbers that count up, and a
/// picture to share at the end. Tap the right to go on, the left to go back,
/// hold to pause.
class YearStory extends StatefulWidget {
  const YearStory({
    super.key,
    required this.slides,
    required this.picture,
    this.device,
  });

  final List<StorySlide> slides;
  final YearPicture picture;
  final Device? device;

  @override
  State<YearStory> createState() => _YearStoryState();
}

class _YearStoryState extends State<YearStory> with TickerProviderStateMixin {
  static const _stay = Duration(milliseconds: 5600);
  static const _hues = [32.0, 18.0, 42.0, 8.0, 50.0, 26.0, 38.0, 14.0, 45.0];
  static const _paper = Color(0xFFF6ECDA);

  late final _clock = AnimationController(vsync: this, duration: _stay)
    ..addStatusListener((s) {
      if (s == AnimationStatus.completed) _go(_at + 1);
    });
  late final _enter = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1100),
  );
  late final _drift = AnimationController(
    vsync: this,
    duration: const Duration(seconds: 14),
  );
  var _at = 0;
  var _still = false;
  var _sharing = false;
  DateTime _down = DateTime.now();

  StorySlide get _slide => widget.slides[_at];
  Color _hue(double l, [double a = 1]) =>
      HSLColor.fromAHSL(a, _hues[_at % _hues.length], 0.9, l).toColor();

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _still = (MediaQuery.maybeDisableAnimationsOf(context) ?? false) ||
        const bool.fromEnvironment('FLUTTER_TEST');
    if (_enter.value == 0 && !_enter.isAnimating) _go(0);
    if (!_still && !_drift.isAnimating) _drift.repeat(reverse: true);
  }

  @override
  void dispose() {
    _clock.dispose();
    _enter.dispose();
    _drift.dispose();
    super.dispose();
  }

  void _go(int i) {
    if (i >= widget.slides.length) {
      Navigator.of(context).maybePop();
      return;
    }
    setState(() => _at = max(0, i));
    if (_still) {
      _enter.value = 1;
    } else {
      _enter.forward(from: 0);
    }
    if (_slide.end) {
      _clock.stop();
      _clock.value = 1;
    } else {
      _clock.forward(from: 0);
    }
  }

  Future<void> _share() async {
    final device = widget.device;
    if (device == null) return;
    setState(() => _sharing = true);
    final messenger = ScaffoldMessenger.of(context);
    try {
      final bytes = await yearPicture(widget.picture);
      final folder = Directory('${(await getTemporaryDirectory()).path}/share');
      await folder.create(recursive: true);
      final name = 'my-${widget.picture.year}-in-the-bible.png';
      await File('${folder.path}/$name').writeAsBytes(bytes);
      await device.sharePicture(name);
    } on PlatformException {
      messenger.showSnackBar(
        const SnackBar(content: Text('The phone could not send the picture.')),
      );
    } on FileSystemException {
      messenger.showSnackBar(
        const SnackBar(content: Text('The picture could not be made.')),
      );
    } finally {
      if (mounted) setState(() => _sharing = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = _slide;
    final theme = Theme.of(context);
    final width = MediaQuery.sizeOf(context).width;
    return Scaffold(
      backgroundColor: const Color(0xFF070504),
      body: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTapDown: (_) {
          _down = DateTime.now();
          _clock.stop();
        },
        onTapUp: (d) {
          final held = DateTime.now().difference(_down).inMilliseconds > 280;
          if (held) {
            if (!s.end) _clock.forward();
            return;
          }
          _go(d.localPosition.dx < width * 0.3 ? _at - 1 : _at + 1);
        },
        onLongPressStart: (_) => _clock.stop(),
        onLongPressEnd: (_) {
          if (!s.end) _clock.forward();
        },
        child: Stack(
          children: [
            Positioned.fill(
              child: AnimatedBuilder(
                animation: _drift,
                builder: (context, _) => AnimatedContainer(
                  duration: const Duration(milliseconds: 900),
                  decoration: BoxDecoration(
                    gradient: RadialGradient(
                      center: Alignment(-0.4 + 0.15 * _drift.value, 0.6 - 0.1 * _drift.value),
                      radius: 1.1 + 0.1 * _drift.value,
                      colors: [_hue(0.55, 0.42), _hue(0.55, 0)],
                    ),
                  ),
                ),
              ),
            ),
            SafeArea(
              child: Column(
                children: [
                  Padding(
                    padding: const EdgeInsets.fromLTRB(16, 12, 4, 0),
                    child: Row(
                      children: [
                        Expanded(
                          child: AnimatedBuilder(
                            animation: _clock,
                            builder: (context, _) => Row(
                              children: [
                                for (var i = 0; i < widget.slides.length; i++)
                                  Expanded(
                                    child: Container(
                                      height: 3,
                                      margin: const EdgeInsets.symmetric(horizontal: 2),
                                      decoration: BoxDecoration(
                                        borderRadius: BorderRadius.circular(3),
                                        color: _paper.withValues(alpha: 0.22),
                                      ),
                                      alignment: Alignment.centerLeft,
                                      child: FractionallySizedBox(
                                        widthFactor: i < _at ? 1 : i == _at ? _clock.value : 0,
                                        child: Container(color: _paper),
                                      ),
                                    ),
                                  ),
                              ],
                            ),
                          ),
                        ),
                        IconButton(
                          tooltip: 'Close',
                          color: _paper,
                          icon: const Icon(Icons.close),
                          onPressed: () => Navigator.of(context).pop(),
                        ),
                      ],
                    ),
                  ),
                  Expanded(
                    child: Center(
                      child: SingleChildScrollView(
                        padding: const EdgeInsets.fromLTRB(24, 16, 24, 24),
                        child: ConstrainedBox(
                          constraints: const BoxConstraints(maxWidth: 560),
                          child: AnimatedBuilder(
                            animation: _enter,
                            builder: (context, _) => _card(s, theme),
                          ),
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  /// A child that rises into place, [step] beats after the card begins.
  Widget _rise(int step, Widget child) {
    final start = step * 0.08;
    final v = Curves.easeOutQuint.transform(
      ((_enter.value - start) / 0.6).clamp(0.0, 1.0),
    );
    return Opacity(
      opacity: v,
      child: Transform.translate(offset: Offset(0, 26 * (1 - v)), child: child),
    );
  }

  Widget _card(StorySlide s, ThemeData theme) {
    final count = s.number == null
        ? null
        : (s.number! * Curves.easeOutQuart.transform(_enter.value)).round();
    final bigStyle = TextStyle(
      fontFamily: 'Spectral',
      fontWeight: FontWeight.w600,
      height: 0.95,
      letterSpacing: -2,
      fontSize: s.word != null ? 64 : 120,
      foreground: Paint()
        ..shader = LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [const Color(0xFFFFF7E6), _hue(0.62)],
        ).createShader(const Rect.fromLTWH(0, 0, 0, 130)),
    );
    var step = 0;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _rise(step++, Text(
          s.eyebrow.toUpperCase(),
          style: theme.textTheme.labelMedium?.copyWith(color: _hue(0.72), letterSpacing: 3),
        )),
        const SizedBox(height: 8),
        if (count != null) _rise(step++, Text('$count', style: bigStyle)),
        if (s.word != null) _rise(step++, Text(s.word!, style: bigStyle)),
        const SizedBox(height: 8),
        _rise(step++, Text(
          s.line,
          style: const TextStyle(fontFamily: 'Spectral', fontSize: 26, height: 1.3, color: _paper),
        )),
        if (s.sub != null) ...[
          const SizedBox(height: 6),
          _rise(step++, Text(s.sub!, style: theme.textTheme.bodyLarge?.copyWith(color: _paper.withValues(alpha: 0.72)))),
        ],
        if (s.bars case final bars?) ...[
          const SizedBox(height: 24),
          SizedBox(
            height: 200,
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                for (var i = 0; i < bars.length; i++)
                  Expanded(
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 3),
                      child: Column(
                        mainAxisAlignment: MainAxisAlignment.end,
                        children: [
                          Flexible(
                            child: FractionallySizedBox(
                              heightFactor: max(0.03, bars[i] / max(1, bars.reduce(max))) *
                                  Curves.easeOutQuint.transform(((_enter.value - 0.25 - i * 0.03) / 0.6).clamp(0.0, 1.0)),
                              child: Container(
                                decoration: BoxDecoration(
                                  borderRadius: const BorderRadius.vertical(top: Radius.circular(6), bottom: Radius.circular(2)),
                                  color: i == s.best ? null : _paper.withValues(alpha: 0.3),
                                  gradient: i == s.best
                                      ? LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [const Color(0xFFFFF1C9), _hue(0.58)])
                                      : null,
                                  boxShadow: i == s.best ? [BoxShadow(color: _hue(0.55, 0.6), blurRadius: 24)] : null,
                                ),
                              ),
                            ),
                          ),
                          const SizedBox(height: 6),
                          Text('JFMAMJJASOND'[i], style: theme.textTheme.labelSmall?.copyWith(color: _paper.withValues(alpha: 0.6))),
                        ],
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ],
        for (final item in s.list)
          _rise(step++, Container(
            margin: const EdgeInsets.only(top: 10),
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(14),
              color: _paper.withValues(alpha: 0.07),
              border: Border.all(color: _paper.withValues(alpha: 0.12)),
            ),
            child: Text(item, style: const TextStyle(fontFamily: 'Spectral', fontSize: 20, color: _paper)),
          )),
        if (s.quote != null)
          _rise(step++, Container(
            margin: const EdgeInsets.only(top: 18),
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(18),
              color: _paper.withValues(alpha: 0.07),
              border: Border(left: BorderSide(color: _hue(0.62), width: 3)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('“${s.quote}”', style: const TextStyle(fontFamily: 'Spectral', fontSize: 19, height: 1.45, color: _paper)),
                if (s.quoteSub != null) ...[
                  const SizedBox(height: 8),
                  Text(s.quoteSub!, style: theme.textTheme.bodySmall?.copyWith(color: _hue(0.72))),
                ],
              ],
            ),
          )),
        if (s.end) ...[
          const SizedBox(height: 28),
          _rise(step++, FilledButton(
            style: FilledButton.styleFrom(
              minimumSize: const Size.fromHeight(56),
              backgroundColor: const Color(0xFFF4B860),
              foregroundColor: const Color(0xFF1A1008),
              shape: const StadiumBorder(),
              textStyle: const TextStyle(fontWeight: FontWeight.w700, fontSize: 16),
            ),
            onPressed: _sharing || widget.device == null ? null : _share,
            child: const Text('Share my year'),
          )),
          const SizedBox(height: 10),
          _rise(step++, OutlinedButton(
            style: OutlinedButton.styleFrom(
              minimumSize: const Size.fromHeight(48),
              foregroundColor: _paper,
              side: BorderSide(color: _paper.withValues(alpha: 0.3)),
              shape: const StadiumBorder(),
            ),
            onPressed: () => _go(0),
            child: const Text('Watch again'),
          )),
        ],
      ],
    );
  }
}

/// A 1080 by 1350 picture of the year, as the website draws it.
Future<Uint8List> yearPicture(YearPicture y) async {
  final recorder = ui.PictureRecorder();
  final canvas = Canvas(recorder);
  const size = Size(1080, 1350);
  canvas.drawRect(Offset.zero & size, Paint()..color = const Color(0xFF070504));
  canvas.drawRect(
    Offset.zero & size,
    Paint()
      ..shader = ui.Gradient.radial(
        const Offset(320, 1050),
        900,
        [const Color(0x73FF8C32), const Color(0x00FF8C32)],
      ),
  );
  void text(String s, Offset at, TextStyle style, {double width = 900}) {
    final p = TextPainter(
      text: TextSpan(text: s, style: style),
      textDirection: TextDirection.ltr,
      maxLines: 2,
      ellipsis: '…',
    )..layout(maxWidth: width);
    p.paint(canvas, at);
  }

  const gold = Color(0xFFF4B860);
  const paper = Color(0xFFF6ECDA);
  text('MY ${y.year} IN THE BIBLE', const Offset(90, 120),
      const TextStyle(color: gold, fontSize: 34, fontWeight: FontWeight.w600, letterSpacing: 4));
  text('${y.chapters}', const Offset(80, 180), TextStyle(
    fontFamily: 'Spectral',
    fontSize: 260,
    fontWeight: FontWeight.w600,
    height: 1,
    foreground: Paint()
      ..shader = ui.Gradient.linear(const Offset(0, 220), const Offset(0, 470), [const Color(0xFFFFF7E6), const Color(0xFFF4A04A)]),
  ));
  text('chapters read, on ${y.days} ${y.days == 1 ? 'day' : 'days'}', const Offset(90, 480),
      const TextStyle(fontFamily: 'Spectral', fontSize: 48, color: paper));
  var top = 640.0;
  for (final (n, label) in y.rows.take(5)) {
    text(n, Offset(90, top), const TextStyle(fontFamily: 'Spectral', fontSize: 64, fontWeight: FontWeight.w600, color: gold), width: 150);
    text(label, Offset(250, top + 14), const TextStyle(fontSize: 40, color: paper), width: 760);
    top += 110;
  }
  text('Branded 4 Life Study Bible', const Offset(90, 1240), TextStyle(fontSize: 32, color: paper.withValues(alpha: 0.6)));
  final picture = recorder.endRecording();
  final image = await picture.toImage(1080, 1350);
  final data = await image.toByteData(format: ui.ImageByteFormat.png);
  image.dispose();
  picture.dispose();
  return data!.buffer.asUint8List();
}
