/// Before the hard talk: two minutes of Scripture and prayer, a step at a
/// time.
library;

import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../data/bible_repository.dart';
import '../i18n/i18n.dart';
import 'moments.dart';
import 'stage.dart';

class TalkPage extends StatefulWidget {
  const TalkPage({super.key, required this.repository, required this.moments});

  final BibleRepository repository;
  final Moments moments;

  @override
  State<TalkPage> createState() => _TalkPageState();
}

class _TalkPageState extends State<TalkPage> {
  late final _steps = widget.moments.talk;
  var _i = 0;
  var _held = false;
  late var _left = _steps.first.seconds;
  late final _timer = Timer.periodic(const Duration(seconds: 1), (_) {
    if (_held || _i >= _steps.length) return;
    _left > 1 ? setState(() => _left--) : _next();
  });

  @override
  void initState() {
    super.initState();
    _timer;
  }

  @override
  void dispose() {
    _timer.cancel();
    super.dispose();
  }

  void _next() {
    HapticFeedback.lightImpact();
    setState(() {
      _i++;
      _left = _i < _steps.length ? _steps[_i].seconds : 0;
    });
  }

  @override
  Widget build(BuildContext context) {
    final step = _i < _steps.length ? _steps[_i] : null;
    return Stage(
      label: t('Before the hard talk'),
      foot: step == null
          ? [
              Pill(
                t('Done'),
                main: true,
                onTap: () => Navigator.of(context).pop(),
              ),
            ]
          : [
              Pill(
                _held ? t('Go on') : t('Pause'),
                on: _held,
                onTap: () => setState(() => _held = !_held),
              ),
              Pill(t('Next'), main: true, onTap: _next),
            ],
      child: Builder(
        builder: (context) => Column(
          children: [
            ExcludeSemantics(
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 24),
                child: Row(
                  children: [
                    for (final (k, each) in _steps.indexed)
                      Expanded(
                        child: Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 3),
                          child: LinearProgressIndicator(
                            minHeight: 3,
                            borderRadius: BorderRadius.circular(2),
                            backgroundColor: const Color(0x26FFFFFF),
                            value: k < _i
                                ? 1
                                : k > _i
                                ? 0
                                : 1 - _left / each.seconds,
                          ),
                        ),
                      ),
                  ],
                ),
              ),
            ),
            Expanded(
              child: Middle(
                child: Arrive(
                  key: ValueKey(_i),
                  child: step == null
                      ? Text(
                          t('You are ready. Go gently.'),
                          textAlign: TextAlign.center,
                          style: stageTitle(context, 34),
                        )
                      : Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Text(
                              step.title,
                              textAlign: TextAlign.center,
                              style: stageTitle(
                                context,
                                34,
                              ).copyWith(color: stageGold),
                            ),
                            const SizedBox(height: 20),
                            VerseWords(
                              step.ref,
                              repository: widget.repository,
                              big: true,
                            ),
                            const SizedBox(height: 12),
                            Text(
                              step.ask,
                              textAlign: TextAlign.center,
                              style: quietOf(context).copyWith(fontSize: 17),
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
