/// Talking with Siege, hands free: it listens, thinks, answers in its own
/// voice, then listens again. Tap the brain to finish a question early or to
/// stop Siege speaking. The conversation is kept like any other.
library;

import 'dart:async';
import 'dart:typed_data';

import 'package:flutter/material.dart';

import '../i18n/i18n.dart';
import '../ui/urgent_help.dart';
import 'siege_brain.dart';
import 'siege_engine.dart';
import 'siege_service.dart';
import 'studio_parts.dart';

/// Opens the engine, with its ears to [talk], and asks before the voice is
/// fetched the first time.
/// False when it did not come to it; [context] is told why.
Future<bool> readyToSpeak(
  BuildContext context,
  SiegeEngine engine, {
  bool talk = false,
}) async {
  final tell = ScaffoldMessenger.of(context);
  try {
    // Hearing the person is the page's work.
    if (talk) await engine.start(context);
    if (!context.mounted) return false;
    await engine.prepare(context);
  } on EngineLost {
    tell.showSnackBar(
      SnackBar(
        content: Text(t('Siege’s voice needs a connection the first time.')),
      ),
    );
    return false;
  }
  if (engine.voiceKept) return true;
  if (!context.mounted) return false;
  return await showDialog<bool>(
        context: context,
        builder: (context) => AlertDialog(
          title: Text(t('Get Siege’s voice?')),
          content: Text(
            fill(
              t(
                'A one-time download of {mb} MB. After that Siege speaks on this device.',
              ),
              {'mb': engine.voiceMb},
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(context, false),
              child: Text(t('Not now')),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(context, true),
              child: Text(t('Get the voice')),
            ),
          ],
        ),
      ) ??
      false;
}

/// Opens the talking page, once the voice is there or on its way.
Future<void> talkWithSiege(
  BuildContext context,
  Siege siege, {
  SiegeEngine? engine,
}) async {
  final e = engine ?? SiegeEngine.shared;
  if (!await readyToSpeak(context, e, talk: true) || !context.mounted) return;
  await Navigator.of(context).push(
    MaterialPageRoute<void>(builder: (_) => TalkScreen(siege: siege, engine: e)),
  );
}

enum _Now { waking, listening, hearing, thinking, speaking, paused }

class TalkScreen extends StatefulWidget {
  const TalkScreen({super.key, required this.siege, required this.engine});

  final Siege siege;
  final SiegeEngine engine;

  @override
  State<TalkScreen> createState() => _TalkScreenState();
}

class _TalkScreenState extends State<TalkScreen> {
  Siege get siege => widget.siege;
  SiegeEngine get engine => widget.engine;

  _Now now = _Now.waking;
  String asked = '';
  String problem = '';

  @override
  void initState() {
    super.initState();
    unawaited(SiegeEngine.stayOn(true));
    engine.addListener(_woke);
    engine.wake();
    WidgetsBinding.instance.addPostFrameCallback((_) => _woke());
  }

  /// The first question is asked for as soon as the voice is awake.
  void _woke() {
    if (!mounted || now != _Now.waking) return;
    if (engine.voice == 'ready') unawaited(_listen());
    if (engine.voice == 'failed') _pause(_noVoice);
  }

  @override
  void dispose() {
    engine.removeListener(_woke);
    engine.stop();
    engine.hush();
    unawaited(SiegeEngine.stayOn(false));
    super.dispose();
  }

  String get _noVoice => t(
    'Siege’s voice could not start on this device. The answer is in the conversation.',
  );

  void _pause([String why = '']) => setState(() {
    problem = why;
    now = _Now.paused;
  });

  Future<void> _listen() async {
    setState(() {
      problem = '';
      now = _Now.listening;
    });
    final Uint8List? sound;
    try {
      sound = await engine.ask();
    } on EngineLost {
      if (mounted)
        _pause(
          t(
            'The microphone is not allowed. Allow it in the phone’s settings and try again.',
          ),
        );
      return;
    }
    if (!mounted) return;
    if (sound == null)
      return _pause(
        t('I did not hear anything. Tap and speak a little closer to the phone.'),
      );
    setState(() => now = _Now.hearing);
    final String said;
    try {
      final d = await siege.show('hear', sound, 'audio/wav');
      said = '${d['text'] ?? ''}'.trim();
    } on StudioError catch (e) {
      if (mounted)
        _pause(
          e.why == SiegeError.limit
              ? t(
                  'That is all the talking for today. You can still type to Siege if you have questions left.',
                )
              : problemText(siege, e),
        );
      return;
    }
    if (!mounted) return;
    if (said.isEmpty) return _pause(t('I did not catch that. Tap and say it again.'));
    setState(() {
      asked = said;
      now = _Now.thinking;
    });
    await siege.ask(said);
    if (!mounted) return;
    final last = siege.conversation?.said.lastOrNull;
    if (siege.error case final e?) return _pause(problemText(siege, StudioError(e)));
    if (last == null || last.mine) return _pause();
    await _answer(last);
  }

  Future<void> _answer(Said last) async {
    setState(() => now = _Now.speaking);
    try {
      await engine.say(last.at, last.content);
    } on EngineLost {
      if (mounted) _pause(_noVoice);
      return;
    }
    if (!mounted) return;
    // Someone in danger is shown the helplines, and not hurried on.
    last.crisis ? _pause() : unawaited(_listen());
  }

  void _tap() {
    switch (now) {
      case _Now.listening:
        engine.finish();
      case _Now.speaking:
        engine.hush();
      case _Now.paused:
        unawaited(_listen());
      case _Now.waking || _Now.hearing || _Now.thinking:
        break;
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: Text(t('Talk with Siege'))),
    body: ListenableBuilder(
      listenable: Listenable.merge([siege, engine]),
      builder: (context, _) {
        final scheme = Theme.of(context).colorScheme;
        final title = switch (now) {
          _Now.waking when engine.voice == 'fetching' => fill(
            t('Getting the voice, {n}%'),
            {'n': (engine.voiceGot * 100).round()},
          ),
          _Now.waking => t('Waking Siege’s voice…'),
          _Now.listening => t('Listening'),
          _Now.speaking when engine.heard => t('Siege is speaking'),
          _Now.paused => t('Tap to talk'),
          _ => t('Thinking…'),
        };
        final under = problem.isNotEmpty
            ? problem
            : now == _Now.speaking && engine.line.isNotEmpty
            ? engine.line
            : (now == _Now.thinking || now == _Now.speaking) && asked.isNotEmpty
            ? '“$asked”'
            : now == _Now.listening
            ? t('Ask anything about the Bible. Siege answers when you stop.')
            : '';
        final loud = now == _Now.listening ? engine.level : 0.0;
        return SafeArea(
          child: Column(
            children: [
              if (siege.crisis ||
                  (siege.conversation?.said.lastOrNull?.crisis ?? false))
                const Padding(
                  padding: EdgeInsets.all(16),
                  child: UrgentHelpCard(),
                ),
              Expanded(
                child: Center(
                  child: SingleChildScrollView(
                    padding: const EdgeInsets.symmetric(horizontal: 24),
                    child: Column(
                      children: [
                        Semantics(
                          button: true,
                          label: switch (now) {
                            _Now.listening => t('Finish my question'),
                            _Now.speaking => t('Stop Siege speaking'),
                            _ => title,
                          },
                          child: GestureDetector(
                            behavior: HitTestBehavior.opaque,
                            onTap: _tap,
                            child: AnimatedContainer(
                              duration: calm(context, 120),
                              decoration: BoxDecoration(
                                shape: BoxShape.circle,
                                boxShadow: [
                                  BoxShadow(
                                    color: scheme.primary.withValues(
                                      alpha: now == _Now.speaking
                                          ? 0.35
                                          : 0.1 + loud * 0.5,
                                    ),
                                    blurRadius: 40 + loud * 80,
                                    spreadRadius: loud * 24,
                                  ),
                                ],
                              ),
                              child: SiegeBrain(
                                stage: switch (now) {
                                  _Now.speaking => BrainStage.done,
                                  _Now.hearing => BrainStage.deciding,
                                  _Now.thinking => brainStageOf(
                                    siege.status?.text,
                                    writing: siege.partial.isNotEmpty,
                                  ),
                                  _ => BrainStage.idle,
                                },
                                fired: siege.fired,
                                size: BrainSize.large,
                              ),
                            ),
                          ),
                        ),
                        const SizedBox(height: 28),
                        Semantics(
                          liveRegion: now != _Now.waking,
                          child: Text(
                            title,
                            textAlign: TextAlign.center,
                            style: Theme.of(context).textTheme.headlineMedium
                                ?.copyWith(color: scheme.primary),
                          ),
                        ),
                        const SizedBox(height: 14),
                        ConstrainedBox(
                          constraints: const BoxConstraints(minHeight: 96),
                          child: Text(
                            under,
                            textAlign: TextAlign.center,
                            style: sayStyle(context),
                          ),
                        ),
                        if (engine.voice == 'failed' && engine.why.isNotEmpty)
                          Text(engine.why, style: softStyle(context)),
                      ],
                    ),
                  ),
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(24, 0, 24, 20),
                child: OutlinedButton(
                  style: bigButton,
                  onPressed: () => Navigator.pop(context),
                  child: Text(t('End')),
                ),
              ),
            ],
          ),
        );
      },
    ),
  );
}
