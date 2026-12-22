/// 3 a.m. mode: a dark screen, a calm voice, one psalm and one prayer. The
/// crisis line comes first.
library;

import 'package:flutter/material.dart';

import '../data/bible_repository.dart';
import '../data/refs.dart';
import '../i18n/i18n.dart';
import '../kids/kids.dart' show dayNumber;
import 'moments.dart';
import 'say.dart';
import 'stage.dart';

class NightPage extends StatefulWidget {
  const NightPage({super.key, required this.repository, required this.moments});

  final BibleRepository repository;
  final Moments moments;

  @override
  State<NightPage> createState() => _NightPageState();
}

class _NightPageState extends State<NightPage> {
  late var _turn = dayNumber(DateTime.now());
  final _scroll = ScrollController();

  /// The line being read, and which reading it belongs to.
  int? _lit;
  var _run = 0;
  var _keys = <GlobalKey>[];

  String get _psalm {
    final all = widget.moments.nightPsalms;
    return all[_turn % all.length];
  }

  List<String> get _lines {
    final prayers = widget.moments.nightPrayers;
    return [
      for (final v in versesOf(
        widget.repository,
        resolveRef(widget.repository, _psalm)!,
      ))
        oneLine(v.english),
      prayers[_turn % prayers.length],
    ];
  }

  @override
  void dispose() {
    _run++;
    MomentHooks.speech?.stop();
    _scroll.dispose();
    super.dispose();
  }

  Future<void> _read(List<String> lines) async {
    final speech = MomentHooks.speech;
    if (speech == null) return;
    MomentHooks.quiet?.call();
    final mine = ++_run;
    final still = MediaQuery.disableAnimationsOf(context);
    for (final (i, line) in lines.indexed) {
      if (!mounted || mine != _run) return;
      setState(() => _lit = i);
      if (_keys[i].currentContext case final at? when at.mounted) {
        Scrollable.ensureVisible(
          at,
          alignment: 0.5,
          duration: still
              ? Duration.zero
              : const Duration(milliseconds: 600),
        ).ignore();
      }
      try {
        await speech.speak(line, speed: 0.78);
      } on Object {
        break;
      }
    }
    if (mounted && mine == _run) setState(() => _lit = null);
  }

  void _stop() {
    _run++;
    MomentHooks.speech?.stop();
    setState(() => _lit = null);
  }

  @override
  Widget build(BuildContext context) {
    final lines = _lines;
    if (_keys.length != lines.length) {
      _keys = [for (final _ in lines) GlobalKey()];
    }
    return Stage(
      label: t('3 a.m.'),
      night: true,
      foot: [
        if (MomentHooks.speech != null)
          Pill(
            _lit != null ? t('Stop') : t('Read it to me'),
            main: true,
            onTap: () => _lit != null ? _stop() : _read(lines),
          ),
        Pill(
          t('Another psalm'),
          onTap: () {
            _stop();
            setState(() => _turn++);
            if (_scroll.hasClients) _scroll.jumpTo(0);
          },
        ),
      ],
      child: Builder(
        builder: (context) {
          final scheme = Theme.of(context).colorScheme;
          return ListView(
            controller: _scroll,
            padding: const EdgeInsets.fromLTRB(24, 8, 24, 32),
            // Every line is kept built, so that reading can bring it to sight.
            scrollCacheExtent: const ScrollCacheExtent.pixels(20000),
            children: [
              const HelpFirst(),
              const SizedBox(height: 40),
              Text(
                placed(widget.repository, _psalm),
                style: stageTitle(
                  context,
                ).copyWith(color: stageGold.withValues(alpha: 0.85)),
              ),
              const SizedBox(height: 16),
              for (final (i, line) in lines.indexed) ...[
                if (i == lines.length - 1)
                  Container(
                    height: 1,
                    margin: const EdgeInsets.symmetric(vertical: 24),
                    color: stageGold.withValues(alpha: 0.3),
                  ),
                AnimatedDefaultTextStyle(
                  key: _keys[i],
                  duration: const Duration(milliseconds: 500),
                  style: TextStyle(
                    fontFamily: 'Spectral',
                    fontSize: 23,
                    height: 1.6,
                    color: _lit == null || _lit == i
                        ? scheme.onSurface
                        : scheme.onSurface.withValues(alpha: 0.4),
                  ),
                  child: Padding(
                    padding: const EdgeInsets.only(bottom: 14),
                    child: Text(line),
                  ),
                ),
              ],
            ],
          );
        },
      ),
    );
  }
}
