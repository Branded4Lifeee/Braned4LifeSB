/// Character profiles, as web/src/lib/study/PersonProfile.svelte: drawn from
/// a Tyndale article on a person and the family trees. Every passage the
/// article points to is a moment to read, and the books they appear in light
/// up a strip of all sixty-six. Pops with a [Passage] to read.
library;

import 'dart:math';

import 'package:flutter/material.dart';

import '../data/bible_repository.dart';
import '../data/charts.dart';
import '../data/tyndale.dart';
import '../i18n/i18n.dart';
import '../siege/siege_screen.dart';
import '../siege/siege_service.dart';
import 'charts_screen.dart';
import 'tyndale_text.dart';
import 'tyndale_views.dart';

/// The sixty-six books by id: 1 to 39, then 55 (Matthew) to 81 (Revelation).
final canonBooks = [for (var b = 1; b <= 39; b++) b, for (var b = 55; b <= 81; b++) b];
bool isNewTestament(int book) => book >= 55 && book <= 81;

/// One passage per chapter the article points to, earliest verse, in Bible
/// order.
List<Passage> personMoments(String body) {
  final seen = <String, Passage>{};
  for (final m in RegExp(r'<a r="(\d+)\.(\d+)\.(\d+)">').allMatches(body)) {
    final book = int.parse(m[1]!);
    final chapter = int.parse(m[2]!);
    final verse = int.parse(m[3]!);
    if (book < 1) continue;
    final key = '$book.$chapter';
    final had = seen[key];
    if (had == null || verse < had.verse!) seen[key] = Passage(book, chapter, verse);
  }
  return seen.values.toList()
    ..sort((a, b) => a.book != b.book ? a.book - b.book : a.chapter - b.chapter);
}

/// The article's first sentence, without its references in brackets.
String personWho(String body) {
  final first = body
      .split('\n')
      .firstWhere(
        (l) => l.trim().isNotEmpty && !l.startsWith('# ') && !l.startsWith('- ') && !l.startsWith('> '),
        orElse: () => '',
      );
  final plain = first
      .replaceAll(RegExp(r'<[^>]*>'), '')
      .replaceAll('&amp;', '&')
      .replaceAll(RegExp(r'\s*\((?:see\s+)?[^()]*\d[^()]*\)'), '')
      .replaceAllMapped(RegExp(r'\s+([,.;])'), (m) => m[1]!)
      .replaceAll(RegExp(r'\s+'), ' ')
      .trim();
  final end = RegExp(r'[.!?](\s|$)').firstMatch(plain);
  return end != null && end.start > 0 ? plain.substring(0, end.start + 1) : plain;
}

class PersonProfileScreen extends StatefulWidget {
  const PersonProfileScreen({super.key, required this.repository, required this.article});

  final BibleRepository repository;
  final Article article;

  @override
  State<PersonProfileScreen> createState() => _PersonProfileScreenState();
}

class _PersonProfileScreenState extends State<PersonProfileScreen> with SingleTickerProviderStateMixin {
  late final String body = widget.repository.tyndale.body(widget.article);
  late final List<Passage> moments = personMoments(body);
  late final Set<int> books = {for (final m in moments) m.book};
  late final String who = personWho(body);
  late final AnimationController _in = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1400),
  )..forward();
  List<(FamilyTree, String)> _trees = const [];

  @override
  void initState() {
    super.initState();
    Charts.load().then((charts) {
      if (!mounted) return;
      setState(() {
        _trees = [
          for (final tree in charts.trees)
            for (final row in tree.rows.where((r) => r.heading == null && r.name == widget.article.title).take(1))
              (tree, row.note),
        ];
      });
    }, onError: (_) {});
  }

  @override
  void dispose() {
    _in.dispose();
    super.dispose();
  }

  String get _testaments {
    final old = books.any((b) => b <= 39);
    final nu = books.any(isNewTestament);
    return old && nu ? t('Both Testaments') : nu ? t('New Testament') : t('Old Testament');
  }

  String _label(Passage p) {
    final b = widget.repository.books.where((b) => b.id == p.book).firstOrNull;
    if (b == null) return '${p.chapter}:${p.verse}';
    return b.chapters == 1 ? '${b.name} ${p.verse}' : '${b.name} ${p.chapter}';
  }

  void _ask() {
    final siege = Siege.current;
    final bible = SiegeHooks.bible;
    final go = SiegeHooks.go;
    if (siege == null || bible == null || go == null) return;
    siege.newConversation();
    openSiege(context, siege: siege, repository: bible, onGo: go);
    siege.ask(fill(t('Who was {name}, and what can we learn from their life?'), {'name': widget.article.title}));
  }

  Animation<double> _part(double from, double to) =>
      CurvedAnimation(parent: _in, curve: Interval(from, to, curve: Curves.easeOutCubic));

  Widget _rise(double from, Widget child) {
    final a = _part(from, min(from + 0.5, 1));
    return AnimatedBuilder(
      animation: a,
      builder: (context, child) => Opacity(
        opacity: a.value,
        child: Transform.translate(offset: Offset(0, 16 * (1 - a.value)), child: child),
      ),
      child: child,
    );
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final gold = theme.colorScheme.primary;
    final muted = theme.colorScheme.onSurfaceVariant;
    final name = widget.article.title;
    final count = _part(0.15, 0.85);
    final siege = Siege.current;
    return Scaffold(
      appBar: AppBar(),
      body: ListView(
        padding: EdgeInsets.fromLTRB(20, 0, 20, MediaQuery.paddingOf(context).bottom + 32),
        children: [
          Stack(
            clipBehavior: Clip.none,
            children: [
              Positioned(
                right: -8,
                top: -40,
                child: _rise(
                  0,
                  ShaderMask(
                    shaderCallback: (r) => LinearGradient(
                      begin: Alignment.topLeft,
                      end: Alignment.bottomRight,
                      colors: [gold.withValues(alpha: 0.4), gold.withValues(alpha: 0)],
                    ).createShader(r),
                    child: Text(
                      name.characters.first,
                      style: const TextStyle(fontFamily: 'Spectral', fontSize: 220, height: 1, fontWeight: FontWeight.w700, color: Colors.white),
                    ),
                  ),
                ),
              ),
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const SizedBox(height: 12),
                  Text(
                    '${t('Person')} · $_testaments'.toUpperCase(),
                    style: theme.textTheme.labelMedium?.copyWith(color: gold, letterSpacing: 2.6),
                  ),
                  const SizedBox(height: 8),
                  _rise(0.05, Text(name, style: const TextStyle(fontFamily: 'Spectral', fontSize: 50, height: 1, fontWeight: FontWeight.w600))),
                  const SizedBox(height: 12),
                  if (who.isNotEmpty)
                    _rise(0.12, Text(who, style: TextStyle(fontFamily: 'Spectral', fontSize: 20, height: 1.45, color: theme.colorScheme.onSurface.withValues(alpha: 0.85)))),
                ],
              ),
            ],
          ),
          const SizedBox(height: 20),
          AnimatedBuilder(
            animation: count,
            builder: (context, _) => Row(
              children: [
                for (final (n, one, many) in [
                  (books.length, t('book'), t('books')),
                  (moments.length, t('passage to read'), t('passages to read')),
                ]) ...[
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        '${(n * count.value).round()}',
                        style: TextStyle(fontFamily: 'Spectral', fontSize: 40, height: 1, color: gold, fontFeatures: const [FontFeature.tabularFigures()]),
                      ),
                      Text(n == 1 ? one : many, style: theme.textTheme.bodySmall?.copyWith(color: muted)),
                    ],
                  ),
                  const SizedBox(width: 32),
                ],
              ],
            ),
          ),
          const SizedBox(height: 16),
          Semantics(
            label: t('Where they appear in the Bible'),
            child: SizedBox(
              height: 46,
              child: AnimatedBuilder(
                animation: _in,
                builder: (context, _) => Row(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    for (final (i, b) in canonBooks.indexed) ...[
                      if (i == 39) const SizedBox(width: 8),
                      Expanded(child: _tick(b, i, gold, theme)),
                    ],
                  ],
                ),
              ),
            ),
          ),
          const SizedBox(height: 6),
          Row(
            children: [
              Expanded(
                child: Text(_bookName(1), overflow: TextOverflow.ellipsis, style: theme.textTheme.labelSmall?.copyWith(color: muted)),
              ),
              Expanded(
                child: Text(
                  _bookName(81),
                  textAlign: TextAlign.end,
                  overflow: TextOverflow.ellipsis,
                  style: theme.textTheme.labelSmall?.copyWith(color: muted),
                ),
              ),
            ],
          ),
          const SizedBox(height: 20),
          Wrap(
            spacing: 10,
            runSpacing: 10,
            children: [
              if (moments.isNotEmpty)
                FilledButton(
                  style: FilledButton.styleFrom(minimumSize: const Size(0, 48)),
                  onPressed: () => Navigator.of(context).pop(moments.first),
                  child: Text(t('Read where they first appear')),
                ),
              if (siege != null)
                ListenableBuilder(
                  listenable: siege,
                  builder: (context, _) => !siege.on
                      ? const SizedBox.shrink()
                      : OutlinedButton(
                          style: OutlinedButton.styleFrom(minimumSize: const Size(0, 48)),
                          onPressed: _ask,
                          child: Text(fill(t('Ask Siege about {name}'), {'name': name})),
                        ),
                ),
            ],
          ),
          if (moments.isNotEmpty) ...[
            _heading(context, t('Their story, passage by passage')),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                for (final m in moments)
                  ActionChip(
                    label: Text(_label(m)),
                    shape: StadiumBorder(side: BorderSide(color: gold.withValues(alpha: 0.4))),
                    backgroundColor: gold.withValues(alpha: 0.1),
                    onPressed: () => Navigator.of(context).pop(m),
                  ),
              ],
            ),
          ],
          if (_trees.isNotEmpty) ...[
            _heading(context, t('In the family trees')),
            for (final (tree, note) in _trees)
              ListTile(
                contentPadding: EdgeInsets.zero,
                title: Text(tree.title),
                subtitle: Text(note.isEmpty ? t('Named in this family tree') : note),
                trailing: const Icon(Icons.chevron_right),
                onTap: () async {
                  final picked = await Navigator.of(context).push<Passage>(
                    MaterialPageRoute(builder: (_) => FamilyTreeScreen(repository: widget.repository, tree: tree)),
                  );
                  if (picked != null && context.mounted) Navigator.of(context).pop(picked);
                },
              ),
          ],
          _heading(context, fill(t('About {name}'), {'name': name})),
          TyndaleText(body: body, onGo: (passage) => Navigator.of(context).pop(passage)),
          const TyndaleCreditLine(),
        ],
      ),
    );
  }

  String _bookName(int id) => widget.repository.books.where((b) => b.id == id).firstOrNull?.name ?? '';

  Widget _tick(int book, int index, Color gold, ThemeData theme) {
    final lit = books.contains(book);
    if (!lit) {
      return Container(
        height: 14,
        margin: const EdgeInsets.symmetric(horizontal: 0.5),
        decoration: BoxDecoration(color: theme.colorScheme.outlineVariant.withValues(alpha: 0.6), borderRadius: BorderRadius.circular(2)),
      );
    }
    final start = 0.15 + index / canonBooks.length * 0.5;
    final k = Curves.easeOutCubic.transform(((_in.value - start) / 0.3).clamp(0.0, 1.0));
    return GestureDetector(
      onTap: () => Navigator.of(context).pop(moments.firstWhere((m) => m.book == book)),
      child: Tooltip(
        message: _bookName(book),
        child: Container(
          height: 14 + 32 * k,
          margin: const EdgeInsets.symmetric(horizontal: 0.5),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(2),
            gradient: LinearGradient(begin: Alignment.bottomCenter, end: Alignment.topCenter, colors: [gold, Color.lerp(gold, Colors.white, 0.5)!]),
            boxShadow: [BoxShadow(color: gold.withValues(alpha: 0.6 * k), blurRadius: 10)],
          ),
        ),
      ),
    );
  }

  Widget _heading(BuildContext context, String text) => Padding(
    padding: const EdgeInsets.fromLTRB(0, 28, 0, 10),
    child: Text(text, style: const TextStyle(fontFamily: 'Spectral', fontSize: 24, fontWeight: FontWeight.w500)),
  );
}
