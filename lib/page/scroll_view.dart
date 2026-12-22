/// Scroll mode: the book as one parchment between two wooden rods, unrolling
/// sideways, column after column. Chapters are sewn on as you come to them.
library;

import 'dart:math';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../data/bible_repository.dart';
import '../i18n/i18n.dart';

const _ink = Color(0xFF2B1A0B);
const _red = Color(0xFF8F3414);

/// Closes with the chapter it was left at.
class ParchmentPage extends StatefulWidget {
  const ParchmentPage({
    super.key,
    required this.repository,
    required this.passage,
  });

  final BibleRepository repository;
  final Passage passage;

  @override
  State<ParchmentPage> createState() => _ParchmentPageState();
}

class _ParchmentPageState extends State<ParchmentPage> {
  late final _book = widget.repository.book(widget.passage.book);
  final _scroll = ScrollController();

  /// The columns cut so far, each with its chapter, for a column of [_size].
  final _columns = <(int, InlineSpan)>[];
  Size? _size;
  late int _sewn;
  var _wide = 1.0;

  @override
  void initState() {
    super.initState();
    _sewn = widget.passage.chapter - 1;
  }

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  static const _style = TextStyle(
    fontFamily: 'Spectral',
    fontSize: 18,
    height: 1.62,
    color: _ink,
  );

  /// Cuts the next chapter into columns. Its text is laid out once at the
  /// width of a column, and each column takes the lines that fit.
  void _sew(Size size, TextScaler scaler) {
    if (_sewn >= _book.chapters) return;
    final chapter = ++_sewn;
    final first = _columns.isEmpty;
    final head = [
      if (first)
        TextSpan(
          text: '${_book.name}\n',
          style: const TextStyle(fontSize: 32, height: 1.3, color: _red),
        ),
      if (_book.chapters > 1)
        TextSpan(
          text: '$chapter  ',
          style: const TextStyle(color: _red, fontWeight: FontWeight.w600),
        ),
    ];
    final words = [
      for (final v in widget.repository.chapter(Passage(_book.id, chapter)))
        if (v.label != '0') v.english.replaceAll(RegExp(r'\s+'), ' ').trim(),
    ].join(' ');
    final headLength = head.fold(0, (n, s) => n + s.text!.length);
    InlineSpan span(int from, int to) {
      final children = <InlineSpan>[];
      var at = 0;
      for (final piece in [...head, TextSpan(text: words)]) {
        final end = at + piece.text!.length;
        final (a, b) = (max(from, at), min(to, end));
        if (b > a) {
          children.add(
            TextSpan(
              text: piece.text!.substring(a - at, b - at),
              style: piece.style,
            ),
          );
        }
        at = end;
      }
      return TextSpan(style: _style, children: children);
    }

    final length = headLength + words.length;
    final painter = TextPainter(
      text: span(0, length),
      textDirection: TextDirection.ltr,
      textScaler: scaler,
      textAlign: TextAlign.justify,
    )..layout(maxWidth: size.width);
    var top = 0.0;
    var from = 0;
    var y = 0.0;
    for (final line in painter.computeLineMetrics()) {
      if (y + line.height - top > size.height && y > top) {
        final to = painter.getPositionForOffset(Offset(0, y + 1)).offset;
        _columns.add((chapter, span(from, to)));
        from = to;
        top = y;
      }
      y += line.height;
    }
    if (from < length) _columns.add((chapter, span(from, length)));
    painter.dispose();
  }

  void _leave() {
    final middle = _scroll.hasClients
        ? (_scroll.offset + _scroll.position.viewportDimension / 2) ~/ _wide
        : 0;
    final chapter = _columns.isEmpty
        ? widget.passage.chapter
        : _columns[middle.clamp(0, _columns.length - 1)].$1;
    Navigator.of(context).pop(
      chapter == widget.passage.chapter ? null : Passage(_book.id, chapter),
    );
  }

  @override
  Widget build(BuildContext context) {
    final scaler = MediaQuery.textScalerOf(context).clamp(maxScaleFactor: 1.6);
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (gone, _) {
        if (!gone) _leave();
      },
      child: AnnotatedRegion<SystemUiOverlayStyle>(
        value: SystemUiOverlayStyle.light,
        child: Scaffold(
          body: Container(
            constraints: const BoxConstraints.expand(),
            decoration: const BoxDecoration(
              gradient: RadialGradient(
                radius: 1,
                colors: [Color(0xFF3A2413), Color(0xFF160C06)],
              ),
            ),
            child: SafeArea(
              child: LayoutBuilder(
                builder: (context, box) {
                  final rod = (box.maxWidth * 0.05).clamp(18.0, 34.0);
                  final height = min(box.maxHeight - 130, 660.0);
                  final column = Size(
                    min(300, box.maxWidth * 0.74),
                    height - 68,
                  );
                  if (_size != column) {
                    _size = column;
                    _columns.clear();
                    _sewn = widget.passage.chapter - 1;
                    _sew(column, scaler);
                  }
                  _wide = column.width + 40;
                  return Stack(
                    alignment: Alignment.center,
                    children: [
                      Container(
                        height: height,
                        margin: EdgeInsets.symmetric(horizontal: rod),
                        decoration: const BoxDecoration(
                          gradient: LinearGradient(
                            begin: Alignment.topCenter,
                            end: Alignment.bottomCenter,
                            colors: [
                              Color(0xFFC9A774),
                              Color(0xFFE5CF9F),
                              Color(0xFFE5CF9F),
                              Color(0xFFC6A370),
                            ],
                            stops: [0, 0.08, 0.92, 1],
                          ),
                        ),
                        child: ListView.builder(
                          controller: _scroll,
                          scrollDirection: Axis.horizontal,
                          itemExtent: _wide,
                          itemCount: _sewn < _book.chapters
                              ? _columns.length + 1
                              : _columns.length,
                          itemBuilder: (context, i) {
                            // The next chapter is sewn on as its place comes
                            // into view.
                            if (i >= _columns.length) {
                              WidgetsBinding.instance.addPostFrameCallback((_) {
                                if (mounted && i >= _columns.length) {
                                  setState(() => _sew(column, scaler));
                                }
                              });
                              return const SizedBox.shrink();
                            }
                            return RepaintBoundary(
                              child: Container(
                                decoration: const BoxDecoration(
                                  border: Border(
                                    right: BorderSide(color: Color(0x295A320F)),
                                  ),
                                ),
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 19.5,
                                  vertical: 34,
                                ),
                                child: OverflowBox(
                                  alignment: Alignment.topLeft,
                                  minWidth: column.width,
                                  maxWidth: column.width,
                                  maxHeight: double.infinity,
                                  child: Text.rich(
                                    _columns[i].$2,
                                    textAlign: TextAlign.justify,
                                    textScaler: scaler,
                                  ),
                                ),
                              ),
                            );
                          },
                        ),
                      ),
                      for (final left in const [true, false])
                        Positioned(
                          left: left ? 2 : null,
                          right: left ? null : 2,
                          width: rod,
                          height: height + 70,
                          child: IgnorePointer(
                            child: RepaintBoundary(
                              child: CustomPaint(painter: _RodPainter(_scroll)),
                            ),
                          ),
                        ),
                      Positioned(
                        top: 6,
                        right: 8,
                        child: IconButton(
                          tooltip: t('Close'),
                          style: IconButton.styleFrom(
                            minimumSize: const Size.square(48),
                            backgroundColor: const Color(0x1AFFFFFF),
                            foregroundColor: const Color(0xFFF3E4C6),
                          ),
                          icon: const Icon(Icons.close),
                          onPressed: _leave,
                        ),
                      ),
                    ],
                  );
                },
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// A turned wooden rod, whose grooves roll as the parchment moves.
class _RodPainter extends CustomPainter {
  _RodPainter(this.scroll) : super(repaint: scroll);

  final ScrollController scroll;

  @override
  void paint(Canvas canvas, Size size) {
    final box = RRect.fromRectAndRadius(
      Offset.zero & size,
      const Radius.circular(12),
    );
    canvas.drawRRect(
      box,
      Paint()
        ..shader = const LinearGradient(
          colors: [Color(0xFF2C1507), Color(0xFF8D5426), Color(0xFF40200B)],
          stops: [0, 0.45, 1],
        ).createShader(Offset.zero & size),
    );
    final far = scroll.hasClients ? scroll.offset : 0.0;
    final groove = Paint()
      ..color = const Color(0x30000000)
      ..strokeWidth = 2;
    for (var x = 9 - far % 9; x < size.width; x += 9) {
      if (x < 2 || x > size.width - 2) continue;
      canvas.drawLine(Offset(x, 6), Offset(x, size.height - 6), groove);
    }
  }

  @override
  bool shouldRepaint(_RodPainter old) => old.scroll != scroll;
}
