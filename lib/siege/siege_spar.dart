/// Argue with me: Siege plays the skeptic so a person can practice giving an
/// answer, then scores them on Scripture and on kindness.
library;

import 'dart:async';

import 'package:flutter/material.dart';

import '../i18n/i18n.dart';
import '../ui/urgent_help.dart';
import 'siege_screen.dart';
import 'siege_service.dart';
import 'studio_parts.dart';

const _most = 6;

final _ideas = [
  msg('The resurrection is just a legend'),
  msg('A loving God would not allow this much pain'),
  msg('The Bible has been changed too many times'),
  msg('All religions lead to the same place'),
  msg('Science has made God unnecessary'),
  msg('Christians are hypocrites'),
];
final _levels = [
  ('gentle', msg('A curious friend')),
  ('fair', msg('A fair skeptic')),
  ('tough', msg('A tough critic')),
];

class SparScreen extends StatefulWidget {
  const SparScreen({
    super.key,
    required this.siege,
    required this.bible,
    required this.onGo,
    this.topic = '',
  });

  final Siege siege;
  final SiegeBible bible;
  final ValueChanged<String> onGo;
  final String topic;

  @override
  State<SparScreen> createState() => _SparScreenState();
}

class _SparScreenState extends State<SparScreen> {
  late final _topic = TextEditingController(text: widget.topic);
  final _draft = TextEditingController();
  final _scroll = ScrollController();
  String level = 'fair';
  bool started = false;
  final said = <({bool me, String text})>[];
  String busy = '';
  StudioError? problem;
  Map<String, dynamic>? score;

  int get mine => said.where((s) => s.me).length;

  @override
  void dispose() {
    _topic.dispose();
    _draft.dispose();
    _scroll.dispose();
    super.dispose();
  }

  void _down() => WidgetsBinding.instance.addPostFrameCallback((_) {
    if (_scroll.hasClients)
      _scroll.animateTo(
        _scroll.position.maxScrollExtent,
        duration: const Duration(milliseconds: 300),
        curve: Curves.easeOut,
      );
  });

  Future<void> _turn({bool end = false}) async {
    final last = end || mine >= _most;
    setState(() {
      busy = last ? 'score' : 'turn';
      problem = null;
    });
    _down();
    try {
      // A score needs the person's words last; the skeptic's unanswered line
      // is left out.
      final sent = last && said.isNotEmpty && !said.last.me
          ? said.sublist(0, said.length - 1)
          : said;
      final d = await widget.siege.make('spar', {
        'topic': _topic.text.trim(),
        'level': level,
        'said': [
          for (final s in sent) {'who': s.me ? 'me' : 'siege', 'text': s.text},
        ],
        'end': last,
      });
      if (d['scripture'] is num) {
        score = d;
      } else {
        said.add((me: false, text: '${d['text'] ?? ''}'));
      }
    } on StudioError catch (e) {
      problem = e;
    }
    if (!mounted) return;
    setState(() => busy = '');
    _down();
  }

  void _begin() {
    setState(() {
      said.clear();
      score = null;
      started = true;
    });
    unawaited(_turn());
  }

  void _reply() {
    final text = _draft.text.trim();
    if (text.isEmpty || busy.isNotEmpty) return;
    said.add((me: true, text: text));
    _draft.clear();
    unawaited(_turn());
  }

  @override
  Widget build(BuildContext context) {
    if (busy == 'score')
      return SiegeAtWork(
        title: t('Argue with me'),
        doing: t('Siege is scoring you'),
      );
    if (score case final score?) return _scored(context, score);
    return started ? _ring(context) : _choose(context);
  }

  Widget _choose(BuildContext context) => StudioPage(
    title: t('Argue with me'),
    children: [
      Text(
        t(
          'Siege plays the skeptic so you can practice your answer, then scores you on Scripture and kindness.',
        ),
        style: sayStyle(context),
      ),
      IdeaChips(ideas: _ideas, into: _topic),
      TextField(
        controller: _topic,
        maxLength: 300,
        minLines: 1,
        maxLines: 3,
        decoration: InputDecoration(
          counterText: '',
          labelText: t('Or write the challenge yourself'),
          border: const OutlineInputBorder(),
        ),
      ),
      StudioHeading(t('Who you face')),
      Wrap(
        spacing: 8,
        children: [
          for (final (k, name) in _levels)
            ChoiceChip(
              label: Text(t(name)),
              selected: level == k,
              onSelected: (_) => setState(() => level = k),
            ),
        ],
      ),
      ListenableBuilder(
        listenable: _topic,
        builder: (context, _) => FilledButton(
          style: bigButton,
          onPressed: _topic.text.trim().length < 4 ? null : _begin,
          child: Text(t('Start')),
        ),
      ),
    ],
  );

  Widget _ring(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final waiting = said.isNotEmpty && !said.last.me && busy.isEmpty;
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (did, _) {
        if (!did) setState(() => started = false);
      },
      child: StudioPage(
        title: t('Argue with me'),
        controller: _scroll,
        bottom: problem?.crisis ?? false
            ? null
            : SafeArea(
                top: false,
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(14, 6, 14, 10),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      TextField(
                        controller: _draft,
                        enabled: waiting,
                        minLines: 1,
                        maxLines: 5,
                        maxLength: 1200,
                        decoration: InputDecoration(
                          counterText: '',
                          hintText: t('Your answer'),
                          border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(20),
                          ),
                        ),
                      ),
                      const SizedBox(height: 6),
                      Row(
                        children: [
                          Expanded(
                            child: Text(
                              fill(t('Answer {n} of {all}'), {
                                'n': (mine + 1).clamp(1, _most),
                                'all': _most,
                              }),
                              style: softStyle(context),
                            ),
                          ),
                          if (mine > 0)
                            TextButton(
                              onPressed: busy.isNotEmpty
                                  ? null
                                  : () => _turn(end: true),
                              child: Text(t('Score me now')),
                            ),
                          ListenableBuilder(
                            listenable: _draft,
                            builder: (context, _) => FilledButton(
                              onPressed: waiting && _draft.text.trim().isNotEmpty
                                  ? _reply
                                  : null,
                              child: Text(t('Answer')),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
        children: [
          Text(_topic.text, style: bigStyle(context)),
          for (final s in said)
            Align(
              alignment: s.me ? Alignment.centerRight : Alignment.centerLeft,
              child: Container(
                margin: EdgeInsets.only(
                  left: s.me ? 40 : 0,
                  right: s.me ? 0 : 24,
                ),
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: s.me
                      ? scheme.primaryContainer
                      : scheme.error.withValues(alpha: 0.14),
                  borderRadius: BorderRadius.circular(18),
                ),
                child: Text(
                  s.text,
                  style: TextStyle(
                    height: 1.5,
                    color: s.me ? scheme.onPrimaryContainer : scheme.onSurface,
                  ),
                ),
              ),
            ),
          if (busy.isNotEmpty)
            Semantics(liveRegion: true, child: Text(t('Thinking…'))),
          if (problem case final e?) ...[
            if (e.crisis)
              const UrgentHelpCard()
            else ...[
              StudioProblem(siege: widget.siege, error: e),
              OutlinedButton(
                onPressed: () => _turn(end: said.isNotEmpty && !said.last.me),
                child: Text(t('Try again')),
              ),
            ],
          ],
        ],
      ),
    );
  }

  Widget _scored(BuildContext context, Map<String, dynamic> s) {
    String words(String key) => s[key] is String ? s[key] as String : '';
    Widget dial(String key, String name) {
      final n = (s[key] as num? ?? 0).round();
      return Expanded(
        child: Semantics(
          label: fill(t('{name}: {n} out of 10'), {'name': name, 'n': n}),
          excludeSemantics: true,
          child: TweenAnimationBuilder<double>(
            tween: Tween(begin: 0, end: n / 10),
            duration: calm(context, 1100),
            curve: Curves.easeOutCubic,
            builder: (context, value, _) => Column(
              children: [
                SizedBox.square(
                  dimension: 124,
                  child: Stack(
                    fit: StackFit.expand,
                    children: [
                      CircularProgressIndicator(
                        value: value,
                        strokeWidth: 10,
                        strokeCap: StrokeCap.round,
                        backgroundColor: Theme.of(
                          context,
                        ).colorScheme.primary.withValues(alpha: 0.15),
                      ),
                      Center(
                        child: Text(
                          '$n',
                          style: const TextStyle(
                            fontSize: 46,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 10),
                Text(name, style: Theme.of(context).textTheme.titleMedium),
              ],
            ),
          ),
        ),
      );
    }

    return StudioPage(
      title: t('How you did'),
      children: [
        Row(
          children: [
            dial('scripture', t('Scripture')),
            dial('kindness', t('Kindness')),
          ],
        ),
        for (final key in const ['scriptureWhy', 'kindnessWhy'])
          if (words(key).isNotEmpty) Text(words(key)),
        if (words('best').isNotEmpty)
          StudioCard(
            children: [
              StudioHeading(t('Your best moment')),
              Text(words('best')),
            ],
          ),
        if (words('stronger').isNotEmpty)
          StudioCard(
            children: [
              StudioHeading(t('A stronger answer for next time')),
              Text(words('stronger'), style: sayStyle(context)),
            ],
          ),
        for (final v in s['verses'] is List ? s['verses'] as List : const [])
          if (v is Map && v['ref'] is String)
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('${v['why'] ?? ''}'),
                const SizedBox(height: 8),
                VerseCard(
                  ref: v['ref'] as String,
                  bible: widget.bible,
                  onGo: widget.onGo,
                ),
              ],
            ),
        FilledButton(
          style: bigButton,
          onPressed: _begin,
          child: Text(t('Try it again')),
        ),
        OutlinedButton(
          style: bigButton,
          onPressed: () => setState(() {
            started = false;
            score = null;
          }),
          child: Text(t('Another challenge')),
        ),
      ],
    );
  }
}
