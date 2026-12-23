/// The sermon companion: listens in church with the person's leave, writes
/// the words down on their own phone, then makes notes of what was preached.
/// The listening itself is siege_engine.dart's.
library;

import 'dart:async';

import 'package:flutter/material.dart';

import '../i18n/i18n.dart';
import '../study/sermons_screen.dart';
import 'siege_brain.dart';
import 'siege_engine.dart';
import 'siege_screen.dart';
import 'siege_service.dart';
import 'studio_parts.dart';

/// The notes Siege made of a sermon that was heard.
class Outline {
  Outline(this.json);
  final Map<String, dynamic> json;

  String _s(Object? x) => x is String ? x : '';
  List<Map> _maps(String key) => [
    for (final x in json[key] is List ? json[key] as List : const [])
      if (x is Map) x,
  ];

  String get title => _s(json['title']);
  String get idea => _s(json['idea']);
  String get passage => _s(json['passage']);
  List<({String title, String says, String ref})> get points => [
    for (final p in _maps('points'))
      (title: _s(p['title']), says: _s(p['says']), ref: _s(p['ref'])),
  ];
  List<({String ref, String why})> get verses => [
    for (final v in _maps('verses'))
      if (_s(v['ref']).isNotEmpty) (ref: _s(v['ref']), why: _s(v['why'])),
  ];
  List<String> get live => stringsOf(json['live']);
  List<String> get ask => stringsOf(json['ask']);

  /// As it goes into the sermon notes.
  String text(String Function(String ref) name) => [
    if (idea.isNotEmpty) idea,
    if (passage.isNotEmpty) name(passage),
    for (final p in points)
      '${p.title}\n${p.says}${p.ref.isEmpty ? '' : ' (${name(p.ref)})'}',
    if (verses.isNotEmpty)
      '${t('Other passages')}\n${[for (final v in verses) '- ${name(v.ref)}: ${v.why}'].join('\n')}',
    if (live.isNotEmpty)
      '${t('To live out')}\n${[for (final x in live) '- $x'].join('\n')}',
    if (ask.isNotEmpty)
      '${t('To talk about')}\n${[for (final x in ask) '- $x'].join('\n')}',
  ].join('\n\n');
}

class SermonListenScreen extends StatefulWidget {
  const SermonListenScreen({
    super.key,
    required this.siege,
    required this.bible,
    required this.onGo,
    this.engine,
  });

  final Siege siege;
  final SiegeBible bible;
  final ValueChanged<String> onGo;
  final SiegeEngine? engine;

  @override
  State<SermonListenScreen> createState() => _SermonListenScreenState();
}

class _SermonListenScreenState extends State<SermonListenScreen> {
  Siege get siege => widget.siege;
  late final engine = widget.engine ?? SiegeEngine.shared;

  bool agreed = false;
  bool busy = false;
  bool saved = false;
  bool showWords = false;
  Object? problem;
  Outline? outline;

  @override
  void initState() {
    super.initState();
    // What an earlier sitting heard is kept in the engine, so it is opened at once.
    WidgetsBinding.instance.addPostFrameCallback((_) => _open());
  }

  Future<bool> _open() async {
    try {
      await engine.start(context);
      return true;
    } on EngineLost {
      if (mounted)
        setState(() => problem = const StudioError(SiegeError.offline));
      return false;
    }
  }

  Future<void> _begin() async {
    setState(() => problem = null);
    if (await _open()) await engine.listen();
  }

  Future<void> _notes() async {
    if (engine.words.length < 300) {
      setState(
        () => problem = t(
          'Too little was heard to make notes from. Listen a little longer.',
        ),
      );
      return;
    }
    setState(() {
      problem = null;
      busy = true;
    });
    try {
      outline = Outline(await siege.make('outline', {'words': engine.words}));
      saved = false;
    } on StudioError catch (e) {
      problem = e.why == SiegeError.offline
          ? t(
              'This needs a connection. What was heard is kept on this device, so the notes can be made later.',
            )
          : e;
    }
    if (mounted) setState(() => busy = false);
  }

  void _save() {
    final o = outline!;
    final now = DateTime.now();
    saveSermons(siege.settings, [
      ...sermonsOf(siege.settings),
      Sermon(
        id: Siege.newId(),
        title: o.title.isEmpty ? t('A sermon I heard') : o.title,
        date: now.toIso8601String().substring(0, 10),
        text: o.text(widget.bible.name),
        at: now.millisecondsSinceEpoch,
      ),
    ]);
    setState(() => saved = true);
  }

  Future<void> _throwAway() async {
    final sure = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(t('Throw it away')),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: Text(t('Cancel')),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            child: Text(t('Yes, throw it away')),
          ),
        ],
      ),
    );
    if (sure == true) engine.forgetSermon();
  }

  String get _tail {
    final w = engine.words;
    return w.length <= 220
        ? w
        : w.substring(w.length - 220).replaceFirst(RegExp(r'^\S*\s'), '');
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: engine,
    builder: (context, _) {
      if (busy)
        return SiegeAtWork(
          title: t('Listen to a sermon with me'),
          doing: t('Siege is making your notes'),
        );
      if (engine.sermon != 'off') return _live(context);
      return StudioPage(
        title: outline == null
            ? t('Listen to a sermon with me')
            : outline!.title.isEmpty
            ? t('A sermon I heard')
            : outline!.title,
        children: outline == null ? _start(context) : _made(context, outline!),
      );
    },
  );

  Widget _live(BuildContext context) {
    final live = engine.sermon == 'listening';
    final s = engine.sermonSeconds;
    final scheme = Theme.of(context).colorScheme;
    return PopScope(
      canPop: !live,
      child: Scaffold(
        appBar: AppBar(
          title: Text(t('Listen to a sermon with me')),
          automaticallyImplyLeading: !live,
        ),
        body: SafeArea(
          child: Center(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(24),
              child: Column(
                children: [
                  SiegeBrain(
                    stage: live && engine.behind > 0
                        ? BrainStage.writing
                        : BrainStage.idle,
                    size: BrainSize.large,
                  ),
                  const SizedBox(height: 12),
                  ExcludeSemantics(
                    child: Text(
                      '${s ~/ 60}:${'${s % 60}'.padLeft(2, '0')}',
                      style: TextStyle(
                        fontSize: 56,
                        height: 1.1,
                        fontWeight: FontWeight.w500,
                        color: scheme.primary,
                        fontFeatures: const [FontFeature.tabularFigures()],
                        shadows: [
                          Shadow(
                            color: scheme.primary.withValues(alpha: 0.7),
                            blurRadius: 10 + engine.sermonLevel * 60,
                          ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: 8),
                  Semantics(
                    liveRegion: true,
                    child: Text(
                      switch (engine.sermon) {
                        'fetching' => fill(t('Getting ready, {n}%'), {
                          'n': (engine.earsGot * 100).round(),
                        }),
                        'waking' => t('Getting ready…'),
                        'listening' => t('Listening to the sermon'),
                        _ => t('Writing down the last words'),
                      },
                      textAlign: TextAlign.center,
                      style: bigStyle(context),
                    ),
                  ),
                  if (live) ...[
                    const SizedBox(height: 16),
                    ConstrainedBox(
                      constraints: const BoxConstraints(minHeight: 110),
                      child: Text(
                        engine.words.isEmpty
                            ? t(
                                'The words appear here a little after they are spoken.',
                              )
                            : _tail,
                        textAlign: TextAlign.center,
                        style: sayStyle(context),
                      ),
                    ),
                    const SizedBox(height: 16),
                    FilledButton(
                      style: bigButton,
                      onPressed: engine.sermonOver,
                      child: Text(t('The sermon is over')),
                    ),
                    const SizedBox(height: 12),
                    Text(
                      t('Keep this page open. The screen stays on by itself.'),
                      textAlign: TextAlign.center,
                      style: softStyle(context),
                    ),
                  ],
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  List<Widget> _start(BuildContext context) {
    final wrong = engine.problem;
    return [
      if (problem case final String said)
        Text(said, style: TextStyle(color: Theme.of(context).colorScheme.error))
      else if (problem case final e?)
        StudioProblem(siege: siege, error: e)
      else if (wrong.isNotEmpty)
        Text(
          switch (wrong) {
            'microphone' => t(
              'The microphone is not allowed. Allow it in the phone’s settings and try again.',
            ),
            'offline' => t('This needs a connection.'),
            _ =>
              '${t('Siege could not listen on this device.')} ${engine.why}'
                  .trim(),
          },
          style: TextStyle(color: Theme.of(context).colorScheme.error),
        ),
      if (engine.words.isNotEmpty) ...[
        Text(
          fill(t('{n} min heard so far.'), {
            'n': (engine.sermonSeconds / 60).round().clamp(1, 9999),
          }),
          style: bigStyle(context),
        ),
        Text(_tail, style: sayStyle(context)),
        FilledButton(
          style: bigButton,
          onPressed: _notes,
          child: Text(t('Make my notes')),
        ),
        Wrap(
          spacing: 12,
          children: [
            OutlinedButton(
              onPressed: _begin,
              child: Text(t('Keep listening')),
            ),
            TextButton(
              onPressed: _throwAway,
              child: Text(t('Throw it away')),
            ),
          ],
        ),
      ] else ...[
        Text(
          t(
            'Lay your phone down in church. Siege writes the sermon down as it is preached, then gives you the outline, the verses and what to do with it.',
          ),
          style: sayStyle(context),
        ),
        for (final (icon, text) in [
          (
            Icons.phone_android,
            t(
              'The listening happens on this phone. The sound is never kept or sent.',
            ),
          ),
          (
            Icons.lock_outline,
            t(
              'The words are sent once, when you ask for the notes, and are not kept.',
            ),
          ),
          if (!engine.earsKept)
            (
              Icons.download_outlined,
              fill(t('The first time it gets {mb} MB, so do it at home.'), {
                'mb': earsMb,
              }),
            ),
        ])
          Row(
            children: [
              Icon(icon, size: 22),
              const SizedBox(width: 12),
              Expanded(child: Text(text)),
            ],
          ),
        CheckboxListTile(
          contentPadding: EdgeInsets.zero,
          controlAffinity: ListTileControlAffinity.leading,
          value: agreed,
          onChanged: (v) => setState(() => agreed = v ?? false),
          title: Text(t('My church is fine with me doing this')),
        ),
        FilledButton(
          style: bigButton,
          onPressed: agreed ? _begin : null,
          child: Text(t('Start listening')),
        ),
      ],
    ];
  }

  List<Widget> _made(BuildContext context, Outline o) {
    Widget chip(String ref) => ActionChip(
      label: Text(widget.bible.name(ref)),
      onPressed: () => widget.onGo(ref),
    );
    return [
      if (o.idea.isNotEmpty) Text(o.idea, style: bigStyle(context)),
      if (o.passage.isNotEmpty)
        VerseCard(
          ref: o.passage,
          bible: widget.bible,
          onGo: widget.onGo,
          most: 8,
        ),
      for (final (i, p) in o.points.indexed)
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            SizedBox(
              width: 46,
              child: Text(
                '${i + 1}',
                style: TextStyle(
                  fontSize: 38,
                  height: 1,
                  color: Theme.of(context).colorScheme.primary,
                ),
              ),
            ),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    p.title,
                    style: Theme.of(context).textTheme.titleMedium?.copyWith(
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(p.says),
                  if (p.ref.isNotEmpty) chip(p.ref),
                ],
              ),
            ),
          ],
        ),
      if (o.verses.isNotEmpty)
        Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            StudioHeading(t('Other passages')),
            for (final v in o.verses) ...[chip(v.ref), Text(v.why)],
          ],
        ),
      if (o.live.isNotEmpty)
        StudioCard(
          children: [
            StudioHeading(t('To live out')),
            for (final x in o.live) Text(x, style: sayStyle(context)),
          ],
        ),
      if (o.ask.isNotEmpty)
        Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            StudioHeading(t('To talk about')),
            for (final x in o.ask)
              Padding(
                padding: const EdgeInsets.only(top: 6),
                child: Text('•  $x'),
              ),
          ],
        ),
      Text(
        t(
          'Made from what this phone heard, so a word here or there may be wrong.',
        ),
        style: softStyle(context),
      ),
      FilledButton(
        style: bigButton,
        onPressed: saved ? null : _save,
        child: Text(
          saved ? t('Saved to sermon notes') : t('Save to Sermon notes'),
        ),
      ),
      Wrap(
        spacing: 12,
        children: [
          OutlinedButton(
            onPressed: () => setState(() => showWords = !showWords),
            child: Text(t('Every word heard')),
          ),
          TextButton(
            onPressed: () {
              engine.forgetSermon();
              setState(() => outline = null);
            },
            child: Text(t('Listen to another sermon')),
          ),
        ],
      ),
      if (showWords) SelectableText(engine.words, style: softStyle(context)),
    ];
  }
}
