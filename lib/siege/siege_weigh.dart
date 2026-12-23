/// Weigh it in Scripture: a hard question, with two views one after the
/// other, the passages each rests on, and then what they share and what the
/// Bible says plainly. Nobody votes on Scripture, and what Christians
/// everywhere confess gets a straight answer.
library;

import 'package:flutter/material.dart';

import '../i18n/i18n.dart';
import 'siege_screen.dart';
import 'siege_service.dart';
import 'siege_spar.dart';
import 'studio_parts.dart';

final _ideas = [
  msg('If God is good, why is there suffering?'),
  msg('Can a saved person ever be lost?'),
  msg('Do we choose God, or does God choose us?'),
  msg('Should Christians ever go to war?'),
  msg('Does God still do miracles today?'),
];

/// Closes with a question to talk over with Siege, if that was chosen.
class WeighScreen extends StatefulWidget {
  const WeighScreen({
    super.key,
    required this.siege,
    required this.bible,
    required this.onGo,
  });

  final Siege siege;
  final SiegeBible bible;
  final ValueChanged<String> onGo;

  @override
  State<WeighScreen> createState() => _WeighScreenState();
}

class _WeighScreenState extends State<WeighScreen> {
  final _question = TextEditingController();
  bool busy = false;
  Object? problem;
  Map<String, dynamic>? found;
  int part = 0;

  @override
  void dispose() {
    _question.dispose();
    super.dispose();
  }

  Future<void> _begin() async {
    setState(() {
      busy = true;
      problem = null;
    });
    try {
      final d = await widget.siege.make('trial', {
        'question': _question.text.trim(),
      });
      if (d['refused'] case final String why) {
        problem = why;
      } else if (d['core'] is String || _sides(d).length == 2) {
        found = d;
        part = 0;
      } else {
        problem = const StudioError(SiegeError.empty);
      }
    } on StudioError catch (e) {
      problem = e;
    }
    if (mounted) setState(() => busy = false);
  }

  List<Map> _sides(Map d) => [
    for (final s in d['sides'] is List ? d['sides'] as List : const [])
      if (s is Map) s,
  ];

  String _of(Map d, String key) => d[key] is String ? d[key] as String : '';

  Widget _evidence(Map from) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      for (final e
          in from['evidence'] is List ? from['evidence'] as List : const [])
        if (e is Map && e['ref'] is String)
          Padding(
            padding: const EdgeInsets.only(bottom: 18),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('${e['says'] ?? ''}'),
                const SizedBox(height: 8),
                VerseCard(
                  ref: e['ref'] as String,
                  bible: widget.bible,
                  onGo: widget.onGo,
                ),
              ],
            ),
          ),
    ],
  );

  Widget _another() => OutlinedButton(
    style: bigButton,
    onPressed: () => setState(() {
      found = null;
      _question.clear();
    }),
    child: Text(t('Another question')),
  );

  @override
  Widget build(BuildContext context) {
    if (busy)
      return SiegeAtWork(
        title: t('Weigh it in Scripture'),
        doing: t('Siege is gathering the passages'),
      );
    final d = found;
    if (d == null) return _ask(context);
    final question = _of(d, 'question').isEmpty
        ? _question.text
        : _of(d, 'question');
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (did, _) {
        if (!did) setState(() => found = null);
      },
      child: StudioPage(
        // A new page for each part, so it opens at its top.
        key: ValueKey(part),
        title: t('Weigh it in Scripture'),
        children: [
          Text(question, style: bigStyle(context)),
          ...d['core'] is String
              ? _sure(context, d)
              : _views(context, d, question),
        ],
      ),
    );
  }

  Widget _ask(BuildContext context) => StudioPage(
    title: t('Weigh it in Scripture'),
    children: [
      Text(
        t(
          'Bring a question Christians answer differently. Siege lays out both views with their verses, then what they share.',
        ),
        style: sayStyle(context),
      ),
      if (problem case final String said)
        Text(said, style: TextStyle(color: Theme.of(context).colorScheme.error))
      else if (problem case final e?)
        StudioProblem(siege: widget.siege, error: e),
      TextField(
        controller: _question,
        minLines: 2,
        maxLines: 4,
        maxLength: 300,
        decoration: InputDecoration(
          counterText: '',
          labelText: t('Your question'),
          border: const OutlineInputBorder(),
        ),
      ),
      ListenableBuilder(
        listenable: _question,
        builder: (context, _) => FilledButton(
          style: bigButton,
          onPressed: _question.text.trim().length < 4 ? null : _begin,
          child: Text(t('Show me both views')),
        ),
      ),
      IdeaChips(ideas: _ideas, into: _question),
    ],
  );

  List<Widget> _sure(BuildContext context, Map d) => [
    StudioCard(
      children: [
        StudioHeading(t('What Christians everywhere confess')),
        Text(_of(d, 'core'), style: sayStyle(context)),
      ],
    ),
    _evidence(d),
    if (_of(d, 'stake').isNotEmpty) ...[
      StudioHeading(t('Why it matters')),
      Text(_of(d, 'stake')),
    ],
    FilledButton(
      style: bigButton,
      onPressed: () => Navigator.of(context).push(
        MaterialPageRoute<void>(
          builder: (_) => SparScreen(
            siege: widget.siege,
            bible: widget.bible,
            onGo: widget.onGo,
            topic: _question.text,
          ),
        ),
      ),
      child: Text(t('Practice answering it')),
    ),
    _another(),
  ];

  List<Widget> _views(BuildContext context, Map d, String question) {
    final sides = _sides(d);
    final light = Theme.of(context).brightness == Brightness.light;
    final colours = [
      light ? const Color(0xFF8A5A00) : const Color(0xFFF0B45A),
      light ? const Color(0xFF1C5F99) : const Color(0xFF7DBDF5),
      Theme.of(context).colorScheme.primary,
    ];
    final names = [_of(sides[0], 'name'), _of(sides[1], 'name'), t('What they share')];
    return [
      Semantics(
        container: true,
        label: t('Both views'),
        child: Wrap(
          spacing: 8,
          runSpacing: 4,
          children: [
            for (final (i, name) in names.indexed)
              ChoiceChip(
                label: Text(name),
                selected: part == i,
                showCheckmark: false,
                selectedColor: colours[i].withValues(alpha: 0.22),
                side: BorderSide(color: colours[i].withValues(alpha: 0.6)),
                onSelected: (_) => setState(() => part = i),
              ),
          ],
        ),
      ),
      if (part < 2) ...[
        StudioCard(
          colour: colours[part],
          children: [
            Text(_of(sides[part], 'opening'), style: sayStyle(context)),
          ],
        ),
        StudioHeading(t('Its passages')),
        _evidence(sides[part]),
        if (_of(sides[part], 'cross').isNotEmpty)
          StudioCard(
            colour: colours[1 - part],
            children: [
              StudioHeading(t('A hard question for this view')),
              Text(_of(sides[part], 'cross'), style: sayStyle(context)),
              if (_of(sides[part], 'answer').isNotEmpty)
                Text(_of(sides[part], 'answer')),
            ],
          ),
        FilledButton(
          style: bigButton,
          onPressed: () => setState(() => part++),
          child: Text(part == 0 ? t('See the other view') : t('What they share')),
        ),
      ] else ...[
        for (final (key, heading) in [
          ('common', t('What both sides hold together')),
          ('plain', t('What the Bible says plainly')),
          ('stake', t('Why it matters')),
        ])
          if (_of(d, key).isNotEmpty)
            StudioCard(
              children: [
                StudioHeading(heading),
                Text(_of(d, key), style: sayStyle(context)),
              ],
            ),
        FilledButton(
          style: bigButton,
          onPressed: () => Navigator.pop(
            context,
            fill(
              t(
                'I just read both views on this question: “{q}”. Help me think it through with Scripture.',
              ),
              {'q': question},
            ),
          ),
          child: Text(t('Talk it over with Siege')),
        ),
        _another(),
      ],
    ];
  }
}
