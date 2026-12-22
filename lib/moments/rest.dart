/// Hospital mode: very large words, one short verse at a time, read aloud if
/// asked, and everything within reach of one thumb.
library;

import 'package:flutter/material.dart';

import '../data/bible_repository.dart';
import '../i18n/i18n.dart';
import 'moments.dart';
import 'say.dart';
import 'stage.dart';

class RestPage extends StatefulWidget {
  const RestPage({super.key, required this.repository, required this.moments});

  final BibleRepository repository;
  final Moments moments;

  @override
  State<RestPage> createState() => _RestPageState();
}

class _RestPageState extends State<RestPage> {
  late final _refs = widget.moments.rest;
  var _i = 0;
  var _aloud = false;
  var _run = 0;

  @override
  void dispose() {
    _run++;
    MomentHooks.speech?.stop();
    super.dispose();
  }

  void _step(int by) {
    setState(() => _i = (_i + by + _refs.length) % _refs.length);
    if (_aloud) _read();
  }

  /// Reads this verse and, after a rest, the next, until it is stopped.
  Future<void> _read() async {
    final speech = MomentHooks.speech;
    if (speech == null) return;
    MomentHooks.quiet?.call();
    final mine = ++_run;
    await speech.stop();
    while (mounted && mine == _run && _aloud) {
      try {
        await speech.speak(wordsAt(widget.repository, _refs[_i]), speed: 0.8);
      } on Object {
        if (mounted) setState(() => _aloud = false);
        return;
      }
      await Future<void>.delayed(const Duration(milliseconds: 2500));
      if (!mounted || mine != _run || !_aloud) return;
      setState(() => _i = (_i + 1) % _refs.length);
    }
  }

  void _toggle() {
    setState(() => _aloud = !_aloud);
    if (_aloud) {
      _read();
    } else {
      _run++;
      MomentHooks.speech?.stop();
    }
  }

  @override
  Widget build(BuildContext context) {
    final words = wordsAt(widget.repository, _refs[_i]);
    return Stage(
      label: t('Hospital mode'),
      foot: [
        Pill(t('Back'), onTap: () => _step(-1)),
        if (MomentHooks.speech != null)
          Pill(
            _aloud ? t('Stop') : t('Read it to me'),
            on: _aloud,
            onTap: _toggle,
          ),
        Pill(t('Next'), main: true, onTap: () => _step(1)),
      ],
      child: Builder(
        builder: (context) => Column(
          children: [
            const Padding(
              padding: EdgeInsets.fromLTRB(24, 8, 24, 8),
              child: HelpFirst(),
            ),
            Expanded(
              child: Middle(
                child: Arrive(
                  key: ValueKey(_i),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Semantics(
                        liveRegion: !_aloud,
                        child: Text(
                          words,
                          textAlign: TextAlign.center,
                          style: stageTitle(
                            context,
                            words.length > 110 ? 34 : 42,
                          ).copyWith(height: 1.35),
                        ),
                      ),
                      const SizedBox(height: 16),
                      Text(
                        placed(widget.repository, _refs[_i]),
                        style: const TextStyle(fontSize: 18, color: stageGold),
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
