/// Breathe a verse: four seconds in, six out, with a gentle buzz at each
/// turn. With less motion asked for, only the words change.
library;

import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../data/bible_repository.dart';
import '../data/refs.dart';
import '../i18n/i18n.dart';
import 'moments.dart';
import 'say.dart';
import 'stage.dart';

class BreathePage extends StatefulWidget {
  const BreathePage({
    super.key,
    required this.repository,
    required this.moments,
  });

  final BibleRepository repository;
  final Moments moments;

  @override
  State<BreathePage> createState() => _BreathePageState();
}

class _BreathePageState extends State<BreathePage> {
  static const _in = Duration(seconds: 4);
  static const _out = Duration(seconds: 6);

  var _n = 0;
  var _inward = true;
  var _breaths = 0;
  Timer? _timer;

  /// The flame starts small and swells with the first breath.
  var _begun = false;

  @override
  void initState() {
    super.initState();
    _start();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) setState(() => _begun = true);
    });
  }

  void _start() {
    _timer?.cancel();
    _inward = true;
    _breaths = 0;
    _timer = Timer(_in, _turn);
  }

  void _turn() {
    setState(() {
      _inward = !_inward;
      if (_inward) _breaths++;
    });
    _inward ? HapticFeedback.lightImpact() : HapticFeedback.mediumImpact();
    _timer = Timer(_inward ? _in : _out, _turn);
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final verse = widget.moments.breathe[_n];
    final still = MediaQuery.disableAnimationsOf(context);
    return Stage(
      label: t('Breathe a verse'),
      foot: [
        Pill(
          t('Another verse'),
          onTap: () => setState(() {
            _n = (_n + 1) % widget.moments.breathe.length;
            _start();
          }),
        ),
      ],
      child: Builder(
        builder: (context) => Column(
          children: [
            Expanded(
              child: Stack(
                alignment: Alignment.center,
                children: [
                  AnimatedScale(
                    scale: still
                        ? 0.85
                        : _inward && _begun
                        ? 1
                        : 0.55,
                    duration: still
                        ? Duration.zero
                        : _inward
                        ? _in
                        : _out,
                    curve: Curves.easeInOut,
                    child: const RepaintBoundary(
                      child: AspectRatio(
                        aspectRatio: 1,
                        child: DecoratedBox(
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            gradient: RadialGradient(
                              colors: [
                                Color(0x8CFFC76B),
                                Color(0x59D9742A),
                                Color(0x00D9742A),
                              ],
                              stops: [0, 0.45, 1],
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
                  Middle(
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          _inward ? t('Breathe in') : t('Breathe out'),
                          style: const TextStyle(
                            fontSize: 15,
                            fontWeight: FontWeight.w600,
                            letterSpacing: 0.5,
                            color: stageGold,
                          ),
                        ),
                        const SizedBox(height: 12),
                        AnimatedSwitcher(
                          duration: Duration(milliseconds: still ? 0 : 900),
                          child: Text(
                            _inward ? verse.into : verse.out,
                            key: ValueKey('$_n$_inward'),
                            textAlign: TextAlign.center,
                            style: stageTitle(context, 34),
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            SizedBox(
              height: 24,
              child: _breaths == 0
                  ? null
                  : Text(
                      fill(t('{n} breaths'), {'n': _breaths}),
                      style: quietOf(context),
                    ),
            ),
            TextButton(
              onPressed: () => Navigator.of(
                context,
              ).pop(resolveRef(widget.repository, verse.ref)),
              child: Text(placed(widget.repository, verse.ref)),
            ),
          ],
        ),
      ),
    );
  }
}
