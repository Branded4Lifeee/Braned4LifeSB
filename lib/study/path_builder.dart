/// The study path builder, as the website's (src/lib/studies.ts,
/// Studies.svelte): a topic goes to Siege, which lays out a path of passages,
/// each with a note and a question (web/worker/siege/path.ts). It becomes one
/// of your studies, to edit, follow and share. With no connection it starts
/// one from the verses closest in meaning.
library;

import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';

import '../data/bible_repository.dart';
import '../data/meaning.dart';
import '../i18n/i18n.dart';
import '../settings.dart';
import 'my_studies.dart';

/// A Siege token such as JHN.3.1-21 or ROM.8.28 as a step, or null.
StudyStep? tokenStep(BibleRepository repository, String token, [String note = '']) {
  final m = RegExp(r'^([1-4]?[A-Z]{2,4}[A-Z0-9]?)\.(\d+)(?:\.(\d+))?(?:-(\d+)(?:\.(\d+))?)?$').firstMatch(token);
  if (m == null) return null;
  final book = repository.books.where((b) => b.code == m[1]).firstOrNull;
  if (book == null) return null;
  final chapter = int.parse(m[2]!);
  final verse = int.tryParse(m[3] ?? '') ?? 0;
  var endChapter = chapter;
  var endVerse = verse;
  if (m[4] != null && m[5] != null) {
    endChapter = int.parse(m[4]!);
    endVerse = int.parse(m[5]!);
  } else if (m[4] != null) {
    if (verse != 0) {
      endVerse = int.parse(m[4]!);
    } else {
      endChapter = int.parse(m[4]!);
    }
  }
  return StudyStep(book.id, chapter, verse, endChapter, endVerse, note);
}

/// A step's note from Siege's title, note and question.
String builtNote(String title, String note, String question) => [
  title,
  note,
  if (question.isNotEmpty) '${t('Ask yourself:')} $question',
].where((s) => s.isNotEmpty).join('\n\n');

/// A study from Siege's answer, or null when it holds fewer than two steps.
MyStudy? studyFromBuilt(BibleRepository repository, String topic, Object? data) {
  if (data is! Map) return null;
  final steps = [
    for (final s in data['steps'] is List ? data['steps'] as List : const [])
      if (s is Map && s['ref'] is String)
        ?tokenStep(repository, s['ref'] as String, builtNote('${s['title'] ?? ''}', '${s['note'] ?? ''}', '${s['question'] ?? ''}')),
  ];
  if (steps.length < 2) return null;
  final title = '${data['title'] ?? ''}'.trim();
  return MyStudy(
    id: MyStudy.newId(),
    title: title.isEmpty ? topic : title,
    intro: '${data['intro'] ?? ''}',
    steps: steps,
    at: DateTime.now().millisecondsSinceEpoch,
  );
}

enum BuildProblem { limit, resting, offline, empty }

Future<(MyStudy?, BuildProblem?)> buildPath(
  BibleRepository repository,
  Settings settings,
  String topic,
  int steps,
) async {
  final client = HttpClient()
    ..userAgent = 'Branded4Life'
    ..connectionTimeout = const Duration(seconds: 10);
  try {
    final request = await client.postUrl(Uri.https('branded4life.net', '/StudyBible/api/siege/path'));
    request.headers.set('x-b4l-client', 'app');
    if (settings.accountToken.isNotEmpty) request.headers.set('authorization', 'Bearer ${settings.accountToken}');
    final bytes = utf8.encode(jsonEncode({'topic': topic, 'steps': steps, 'lang': Menus.code}));
    request.headers.contentType = ContentType.json;
    request.contentLength = bytes.length;
    request.add(bytes);
    final response = await request.close().timeout(const Duration(seconds: 150));
    final text = await response.transform(utf8.decoder).join();
    Object? data;
    try {
      data = jsonDecode(text);
    } on FormatException {
      data = null;
    }
    if (response.statusCode != 200) {
      final error = data is Map ? data['error'] : null;
      return (null, error == 'limit' ? BuildProblem.limit : error == 'resting' ? BuildProblem.resting : BuildProblem.empty);
    }
    final study = studyFromBuilt(repository, topic, data);
    return (study, study == null ? BuildProblem.empty : null);
  } on Exception {
    final near = await fromMeaning(repository, topic, steps);
    return (near, near == null ? BuildProblem.offline : null);
  } finally {
    client.close(force: true);
  }
}

/// With no connection: the verses closest in meaning, in Bible order.
Future<MyStudy?> fromMeaning(BibleRepository repository, String topic, int steps) async {
  final index = await MeaningIndex.shared();
  final hits = index?.find(topic, limit: steps, allow: (b) => b <= 39 || (b >= 55 && b <= 81)) ?? const <MeaningHit>[];
  if (hits.length < 2) return null;
  final list = [
    for (final h in hits)
      StudyStep(h.passage.book, h.passage.chapter, h.passage.verse ?? 1, h.passage.chapter, h.passage.verse ?? 1),
  ]..sort((a, b) => a.book != b.book ? a.book - b.book : a.chapter != b.chapter ? a.chapter - b.chapter : a.verse - b.verse);
  return MyStudy(id: MyStudy.newId(), title: topic, steps: list, at: DateTime.now().millisecondsSinceEpoch);
}

/// The card at the top of Your studies.
class PathForge extends StatefulWidget {
  const PathForge({super.key, required this.repository, required this.settings, required this.onMade});

  final BibleRepository repository;
  final Settings settings;
  final ValueChanged<MyStudy> onMade;

  @override
  State<PathForge> createState() => _PathForgeState();
}

class _PathForgeState extends State<PathForge> with SingleTickerProviderStateMixin {
  final _topic = TextEditingController();
  late final AnimationController _beat = AnimationController(vsync: this, duration: const Duration(milliseconds: 1400));
  var _size = 7;
  var _building = false;
  BuildProblem? _problem;

  @override
  void dispose() {
    _topic.dispose();
    _beat.dispose();
    super.dispose();
  }

  Future<void> _build() async {
    final topic = _topic.text.trim();
    if (topic.length < 2 || _building) return;
    setState(() {
      _building = true;
      _problem = null;
    });
    _beat.repeat();
    final (study, problem) = await buildPath(widget.repository, widget.settings, topic, _size);
    if (!mounted) return;
    _beat.stop();
    setState(() {
      _building = false;
      _problem = problem;
    });
    if (study != null) {
      _topic.clear();
      widget.onMade(putStudy(widget.settings, study));
    }
  }

  String _problemText(BuildProblem p) => switch (p) {
    BuildProblem.limit => t('That is all the questions for today. Siege is back tomorrow.'),
    BuildProblem.resting => t('Siege is resting until tomorrow; everyone has used today’s free questions. The rest of the app works as usual.'),
    BuildProblem.offline => t('Building a path needs a connection. Try again when you are online.'),
    BuildProblem.empty => t('Siege could not build that path. Try a different topic.'),
  };

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final gold = theme.colorScheme.primary;
    return Container(
      margin: const EdgeInsets.fromLTRB(16, 0, 16, 12),
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(24),
        border: Border.all(color: gold.withValues(alpha: 0.35)),
        gradient: RadialGradient(
          center: Alignment.topRight,
          radius: 1.4,
          colors: [gold.withValues(alpha: 0.2), theme.colorScheme.surface.withValues(alpha: 0.6)],
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  t('Build a study path').toUpperCase(),
                  style: theme.textTheme.labelSmall?.copyWith(color: gold, letterSpacing: 2.4),
                ),
              ),
              AnimatedBuilder(
                animation: _beat,
                builder: (context, _) => Row(
                  children: [
                    for (var i = 0; i < 5; i++)
                      Container(
                        width: 6,
                        height: 6,
                        margin: const EdgeInsets.only(left: 6),
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          color: gold.withValues(alpha: _building ? 0.3 + 0.7 * _pulse(i) : 0.5),
                          boxShadow: [BoxShadow(color: gold.withValues(alpha: _building ? 0.6 * _pulse(i) : 0.2), blurRadius: 8)],
                        ),
                      ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            t('Tell Siege what you want to study'),
            style: const TextStyle(fontFamily: 'Spectral', fontSize: 28, height: 1.1, fontWeight: FontWeight.w600),
          ),
          const SizedBox(height: 14),
          TextField(
            controller: _topic,
            enabled: !_building,
            maxLength: 300,
            textInputAction: TextInputAction.go,
            onSubmitted: (_) => _build(),
            onChanged: (_) => setState(() {}),
            decoration: InputDecoration(
              counterText: '',
              hintText: t('Forgiveness, the life of David, fear and faith…'),
              labelText: t('What you want to study'),
            ),
          ),
          const SizedBox(height: 10),
          Wrap(
            spacing: 8,
            children: [
              for (final n in const [5, 7, 10])
                ChoiceChip(
                  label: Text(fill(t('{n} steps'), {'n': n})),
                  selected: _size == n,
                  onSelected: _building ? null : (_) => setState(() => _size = n),
                ),
            ],
          ),
          const SizedBox(height: 12),
          FilledButton(
            style: FilledButton.styleFrom(minimumSize: const Size(0, 48)),
            onPressed: _building || _topic.text.trim().length < 2 ? null : _build,
            child: Text(_building ? t('Siege is laying out the path…') : t('Build the path')),
          ),
          if (_problem case final p?)
            Padding(
              padding: const EdgeInsets.only(top: 8),
              child: Text(_problemText(p), style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.error)),
            ),
          const SizedBox(height: 10),
          Text(
            t('Each step is a passage with a note and a question. You can change anything before you follow or share it.'),
            style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
          ),
        ],
      ),
    );
  }

  double _pulse(int i) {
    final x = (_beat.value * 5 - i) % 5;
    return x < 1 ? 1 - (x - 0.5).abs() * 2 : 0;
  }
}
