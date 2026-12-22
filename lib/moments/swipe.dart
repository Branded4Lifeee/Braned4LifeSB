/// One verse at a time: the chapter as full screens to swipe, like stories.
/// With the pace on, the words light one after another at your speed, rest at
/// every comma, and turn the verse for you.
library;

import 'dart:async';

import 'package:flutter/material.dart';

import '../data/bible_repository.dart';
import '../i18n/i18n.dart';
import '../settings.dart';
import 'moments.dart';
import 'stage.dart';

/// Closes with the verse to go to in the reader.
class SwipePage extends StatefulWidget {
  const SwipePage({
    super.key,
    required this.repository,
    required this.settings,
    required this.passage,
    required this.onFinished,
  });

  final BibleRepository repository;
  final Settings settings;

  /// The chapter, and the verse to start at.
  final Passage passage;

  /// The end of the chapter was reached.
  final VoidCallback onFinished;

  @override
  State<SwipePage> createState() => _SwipePageState();
}

class _SwipePageState extends State<SwipePage> {
  late final _verses = versesOf(widget.repository, widget.passage);
  late var _i = _verses
      .indexWhere((v) => v.number >= (widget.passage.verse ?? 1))
      .clamp(0, _verses.length);
  late final _pages = PageController(initialPage: _i);
  late final _next = widget.repository.adjacent(widget.passage, 1);
  var _told = false;

  late var _wpm = widget.settings.pace;
  var _pacing = false;
  final _word = ValueNotifier(-1);
  Timer? _beat;

  @override
  void dispose() {
    _beat?.cancel();
    _word.dispose();
    _pages.dispose();
    super.dispose();
  }

  bool get _ended => _i >= _verses.length;

  void _to(int page) {
    if (page < 0 || page > _verses.length || !_pages.hasClients) return;
    if (MediaQuery.disableAnimationsOf(context)) {
      _pages.jumpToPage(page);
    } else {
      _pages.animateToPage(
        page,
        duration: const Duration(milliseconds: 380),
        curve: const Cubic(0.22, 1, 0.36, 1),
      );
    }
  }

  void _turned(int page) {
    setState(() => _i = page);
    if (_ended) {
      _setPace(false);
      if (!_told) {
        _told = true;
        widget.onFinished();
      }
    } else if (_pacing) {
      _light();
    }
  }

  void _setPace(bool on) {
    _beat?.cancel();
    setState(() => _pacing = on);
    if (!on) return;
    if (_ended) {
      _to(0);
    } else {
      _light();
    }
  }

  /// Lights the words of the verse on screen, one after another.
  void _light() {
    _beat?.cancel();
    final words = oneLine(_verses[_i].english).split(' ');
    _word.value = -1;
    void beat() {
      final k = _word.value + 1;
      if (k >= words.length) {
        _to(_i + 1);
        return;
      }
      _word.value = k;
      _beat = Timer(paceOf(words[k], _wpm), beat);
    }

    _beat = Timer(const Duration(milliseconds: 500), beat);
  }

  Passage _here() => Passage(
    widget.passage.book,
    widget.passage.chapter,
    _verses[_i.clamp(0, _verses.length - 1)].number,
  );

  void _close() => Navigator.of(context).pop(_here());

  static double _size(int letters) => letters > 320
      ? 21
      : letters > 180
      ? 26
      : letters > 90
      ? 32
      : 40;

  Widget _verse(BuildContext context, int n) {
    final verse = _verses[n];
    final text = oneLine(verse.english);
    final style = stageTitle(context, _size(text.length)).copyWith(height: 1.4);
    final paced = _pacing && n == _i;
    final book = widget.repository.book(widget.passage.book).name;
    return Middle(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (!paced)
            Text(text, textAlign: TextAlign.center, style: style)
          else
            ValueListenableBuilder(
              valueListenable: _word,
              builder: (context, lit, _) => Text.rich(
                TextSpan(
                  children: [
                    for (final (k, word) in text.split(' ').indexed)
                      TextSpan(
                        text: k == 0 ? word : ' $word',
                        style: TextStyle(
                          color: k == lit
                              ? stageGold
                              : style.color!.withValues(
                                  alpha: k < lit ? 0.9 : 0.3,
                                ),
                        ),
                      ),
                  ],
                ),
                textAlign: TextAlign.center,
                style: style,
              ),
            ),
          const SizedBox(height: 20),
          Text(
            '$book ${widget.passage.chapter}:${verse.label}',
            style: const TextStyle(fontSize: 15, color: stageGold),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) => PopScope(
    canPop: false,
    onPopInvokedWithResult: (popped, _) {
      if (!popped) _close();
    },
    child: Stage(
      label: t('One verse at a time'),
      onClose: _close,
      foot: [
        Pill(
          _pacing ? t('Stop') : t('Set the pace'),
          on: _pacing,
          onTap: () => _setPace(!_pacing),
        ),
        if (_pacing)
          Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(fill(t('{n} words a minute'), {'n': _wpm})),
              Slider(
                min: 60,
                max: 420,
                divisions: 36,
                value: _wpm.toDouble(),
                onChanged: (wpm) => setState(() => _wpm = wpm.round()),
                onChangeEnd: (wpm) => widget.settings.pace = wpm.round(),
              ),
            ],
          ),
      ],
      child: Builder(
        builder: (context) => Column(
          children: [
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 24),
              child: ExcludeSemantics(
                child: LinearProgressIndicator(
                  minHeight: 3,
                  borderRadius: BorderRadius.circular(2),
                  backgroundColor: const Color(0x26FFFFFF),
                  value: ((_i + 1) / _verses.length).clamp(0, 1),
                ),
              ),
            ),
            Expanded(
              child: Stack(
                children: [
                  PageView.builder(
                    controller: _pages,
                    onPageChanged: _turned,
                    itemCount: _verses.length + 1,
                    itemBuilder: (context, n) => n < _verses.length
                        ? _verse(context, n)
                        : Middle(
                            child: Column(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Text(
                                  t('That is the whole chapter.'),
                                  textAlign: TextAlign.center,
                                  style: stageTitle(context),
                                ),
                                if (_next case final next?) ...[
                                  const SizedBox(height: 24),
                                  Pill(
                                    '${widget.repository.book(next.book).name} '
                                    '${next.chapter}',
                                    main: true,
                                    onTap: () =>
                                        Navigator.of(context).pop(next),
                                  ),
                                ],
                              ],
                            ),
                          ),
                  ),
                  // The edges turn the verse with a tap, as in a story.
                  for (final (side, by, name) in [
                    (Alignment.centerLeft, -1, t('Verse before')),
                    (Alignment.centerRight, 1, t('Next verse')),
                  ])
                    Align(
                      alignment: side,
                      child: FractionallySizedBox(
                        widthFactor: 0.16,
                        heightFactor: 1,
                        child: Semantics(
                          button: true,
                          label: name,
                          child: GestureDetector(
                            behavior: HitTestBehavior.translucent,
                            onTap: () => _to(_i + by),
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
    ),
  );
}
