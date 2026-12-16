/// Public studies: the studies people chose to list in the gallery
/// (web/worker/public.ts). Search them, put the newest or the most followed
/// first, and open one to read it before following it.
library;

import 'dart:async';
import 'dart:io';

import 'package:flutter/material.dart';

import '../data/bible_repository.dart';
import '../data/user_data.dart';
import '../i18n/i18n.dart';
import '../settings.dart';
import '../share/share_links.dart';
import 'share_study.dart' show openSharedLink;

/// The way in, on Your studies: a glowing card.
class GalleryDoor extends StatelessWidget {
  const GalleryDoor({super.key, required this.onTap});

  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final gold = theme.colorScheme.primary;
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
      child: Material(
        color: Colors.transparent,
        child: Ink(
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(20),
            border: Border.all(color: gold.withValues(alpha: 0.45)),
            gradient: RadialGradient(
              center: Alignment.topRight,
              radius: 1.6,
              colors: [
                gold.withValues(alpha: 0.22),
                theme.colorScheme.surfaceContainerHigh.withValues(alpha: 0.4),
              ],
            ),
          ),
          child: InkWell(
            borderRadius: BorderRadius.circular(20),
            onTap: onTap,
            child: Padding(
              padding: const EdgeInsets.fromLTRB(20, 20, 20, 20),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    t('Public studies').toUpperCase(),
                    style: theme.textTheme.labelSmall?.copyWith(
                      color: gold,
                      letterSpacing: 2.4,
                    ),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    t('Walk a path someone else laid'),
                    style: theme.textTheme.headlineSmall,
                  ),
                  const SizedBox(height: 4),
                  Text(
                    t(
                      'Studies shared by people everywhere, to search, follow and learn from',
                    ),
                    style: theme.textTheme.bodyMedium?.copyWith(
                      color: theme.colorScheme.onSurfaceVariant,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// The type of a page of listed studies, so tests can hand in their own.
typedef GalleryLoader =
    Future<({List<Listed> studies, bool more})> Function({
      String q,
      bool popular,
      int from,
    });

class GalleryScreen extends StatefulWidget {
  const GalleryScreen({
    super.key,
    required this.repository,
    required this.userData,
    required this.settings,
    this.load = listPublic,
    this.report,
  });

  final BibleRepository repository;
  final UserData userData;
  final Settings settings;
  final GalleryLoader load;

  /// Sends a report; markPublic when left out.
  final Future<bool> Function(String id)? report;

  @override
  State<GalleryScreen> createState() => _GalleryScreenState();
}

class _GalleryScreenState extends State<GalleryScreen> {
  final query = TextEditingController();
  List<Listed> items = [];
  bool more = false;
  bool loading = true;
  bool popular = false;
  String problem = '';
  final reported = <String>{};
  Timer? _timer;
  int _asked = 0;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _timer?.cancel();
    query.dispose();
    super.dispose();
  }

  Future<void> _load({bool append = false}) async {
    final ask = ++_asked;
    setState(() {
      loading = true;
      problem = '';
    });
    try {
      final got = await widget.load(
        q: query.text,
        popular: popular,
        from: append ? items.length : 0,
      );
      if (!mounted || ask != _asked) return;
      setState(() {
        items = append ? [...items, ...got.studies] : got.studies;
        more = got.more;
      });
    } on Object catch (e) {
      if (!mounted || ask != _asked) return;
      setState(
        () => problem = e is HttpException
            ? t(e.message)
            : t(
                'Could not open the gallery. Check the connection and try again.',
              ),
      );
    } finally {
      if (mounted && ask == _asked) setState(() => loading = false);
    }
  }

  void _typed(String _) {
    _timer?.cancel();
    _timer = Timer(const Duration(milliseconds: 300), _load);
  }

  String _bookName(String code) =>
      widget.repository.books.where((b) => b.code == code).firstOrNull?.name ??
      code;

  Future<void> _open(Listed s) async {
    final picked = await openSharedLink(
      context,
      repository: widget.repository,
      userData: widget.userData,
      settings: widget.settings,
      id: s.id,
    );
    if (picked != null && mounted) Navigator.of(context).pop(picked);
  }

  Future<void> _report(Listed s) async {
    final sure = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        content: Text(
          fill(
            t(
              'Report “{title}” as wrong or hurtful? Studies reported by several people are taken out.',
            ),
            {'title': s.title},
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: Text(t('Cancel')),
          ),
          TextButton(
            onPressed: () => Navigator.of(context).pop(true),
            child: Text(t('Report')),
          ),
        ],
      ),
    );
    if (sure != true || !mounted) return;
    setState(() => reported.add(s.id));
    await (widget.report ?? (id) => markPublic(id, 'report'))(s.id);
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final gold = theme.colorScheme.primary;
    final still = MediaQuery.disableAnimationsOf(context);
    return Scaffold(
      appBar: AppBar(title: Text(t('Public studies'))),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 32),
        children: [
          Container(
            padding: const EdgeInsets.fromLTRB(20, 24, 20, 18),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(26),
              border: Border.all(color: gold.withValues(alpha: 0.35)),
              gradient: RadialGradient(
                center: const Alignment(-0.9, -1),
                radius: 1.4,
                colors: [
                  gold.withValues(alpha: 0.3),
                  theme.colorScheme.surface,
                ],
              ),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  t('Paths laid by others'),
                  style: theme.textTheme.displaySmall?.copyWith(height: 1.05),
                ),
                const SizedBox(height: 10),
                Text(
                  t(
                    'Studies people everywhere have shared for anyone to walk. Open one to read it, then follow it step by step.',
                  ),
                  style: theme.textTheme.bodyMedium?.copyWith(
                    color: theme.colorScheme.onSurfaceVariant,
                  ),
                ),
                const SizedBox(height: 16),
                TextField(
                  controller: query,
                  onChanged: _typed,
                  maxLength: 80,
                  decoration: InputDecoration(
                    counterText: '',
                    prefixIcon: const Icon(Icons.search),
                    hintText: t('Search by title, book or theme'),
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(30),
                    ),
                  ),
                ),
                const SizedBox(height: 12),
                Wrap(
                  spacing: 8,
                  children: [
                    ChoiceChip(
                      label: Text(t('Newest')),
                      selected: !popular,
                      onSelected: (_) {
                        setState(() => popular = false);
                        _load();
                      },
                    ),
                    ChoiceChip(
                      label: Text(t('Most followed')),
                      selected: popular,
                      onSelected: (_) {
                        setState(() => popular = true);
                        _load();
                      },
                    ),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          if (problem.isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: Text(
                problem,
                style: TextStyle(color: theme.colorScheme.error),
              ),
            ),
          for (final (i, s) in items.indexed)
            _Rise(
              key: ValueKey(s.id),
              delay: still
                  ? Duration.zero
                  : Duration(milliseconds: 55 * (i % 9)),
              still: still,
              child: _StudyCard(
                study: s,
                bookName: _bookName,
                reported: reported.contains(s.id),
                onOpen: () => _open(s),
                onReport: () => _report(s),
              ),
            ),
          if (loading)
            const Padding(
              padding: EdgeInsets.all(24),
              child: Center(child: CircularProgressIndicator()),
            )
          else if (items.isEmpty && problem.isEmpty)
            Padding(
              padding: const EdgeInsets.all(24),
              child: Text(
                query.text.trim().isNotEmpty
                    ? t('No public study matches that yet.')
                    : t(
                        'No one has listed a study yet. Make one in Your studies and list it to be the first.',
                      ),
                textAlign: TextAlign.center,
              ),
            ),
          if (more && !loading)
            Center(
              child: OutlinedButton(
                onPressed: () => _load(append: true),
                child: Text(t('Show more')),
              ),
            ),
        ],
      ),
    );
  }
}

class _StudyCard extends StatelessWidget {
  const _StudyCard({
    required this.study,
    required this.bookName,
    required this.reported,
    required this.onOpen,
    required this.onReport,
  });

  final Listed study;
  final String Function(String code) bookName;
  final bool reported;
  final VoidCallback onOpen;
  final VoidCallback onReport;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final gold = theme.colorScheme.primary;
    return Padding(
      padding: const EdgeInsets.only(bottom: 14),
      child: Card(
        margin: EdgeInsets.zero,
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onOpen,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(18, 14, 8, 16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        fill(t('{n} steps'), {'n': study.steps}).toUpperCase(),
                        style: theme.textTheme.labelSmall?.copyWith(
                          color: gold,
                          letterSpacing: 2,
                        ),
                      ),
                    ),
                    TextButton(
                      onPressed: reported ? null : onReport,
                      child: Text(reported ? t('Reported') : t('Report')),
                    ),
                  ],
                ),
                Padding(
                  padding: const EdgeInsets.only(right: 10),
                  child: Text(study.title, style: theme.textTheme.titleLarge),
                ),
                if (study.intro.isNotEmpty)
                  Padding(
                    padding: const EdgeInsets.only(top: 6, right: 10),
                    child: Text(
                      study.intro,
                      maxLines: 3,
                      overflow: TextOverflow.ellipsis,
                      style: theme.textTheme.bodyMedium?.copyWith(
                        color: theme.colorScheme.onSurfaceVariant,
                      ),
                    ),
                  ),
                if (study.books.isNotEmpty)
                  Padding(
                    padding: const EdgeInsets.only(top: 10, right: 10),
                    child: Wrap(
                      spacing: 6,
                      runSpacing: 6,
                      children: [
                        for (final code in study.books.take(5))
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 10,
                              vertical: 3,
                            ),
                            decoration: BoxDecoration(
                              borderRadius: BorderRadius.circular(20),
                              border: Border.all(
                                color: gold.withValues(alpha: 0.4),
                              ),
                            ),
                            child: Text(
                              bookName(code),
                              style: theme.textTheme.labelMedium,
                            ),
                          ),
                      ],
                    ),
                  ),
                const SizedBox(height: 10),
                Text(
                  study.follows == 1
                      ? t('1 follower')
                      : fill(t('{n} followers'), {'n': study.follows}),
                  style: theme.textTheme.bodySmall,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// Rises into place once, a beat after the card above it.
class _Rise extends StatefulWidget {
  const _Rise({
    super.key,
    required this.delay,
    required this.still,
    required this.child,
  });

  final Duration delay;
  final bool still;
  final Widget child;

  @override
  State<_Rise> createState() => _RiseState();
}

class _RiseState extends State<_Rise> with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 520),
    value: widget.still ? 1 : 0,
  );
  Timer? _wait;

  @override
  void initState() {
    super.initState();
    if (!widget.still) _wait = Timer(widget.delay, _c.forward);
  }

  @override
  void dispose() {
    _wait?.cancel();
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final curve = CurvedAnimation(parent: _c, curve: Curves.easeOutQuart);
    return FadeTransition(
      opacity: curve,
      child: SlideTransition(
        position: Tween(
          begin: const Offset(0, 0.08),
          end: Offset.zero,
        ).animate(curve),
        child: widget.child,
      ),
    );
  }
}
