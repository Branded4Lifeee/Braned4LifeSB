import 'package:flutter/material.dart';

import '../data/bible_repository.dart';
import '../settings.dart';
import '../study/sermons_screen.dart';
import 'prayer_journal_screen.dart';

/// Praying through the list, as the website's: one waiting prayer at a time
/// on a dark page lit from below, with "Amen, next" to move on and Answered
/// to mark it. Swipe or tap to go between them.
class PrayThroughScreen extends StatefulWidget {
  const PrayThroughScreen({
    super.key,
    required this.repository,
    required this.settings,
    required this.onAnswer,
  });

  final BibleRepository repository;
  final Settings settings;
  final Future<void> Function(Prayer prayer) onAnswer;

  @override
  State<PrayThroughScreen> createState() => _PrayThroughScreenState();
}

class _PrayThroughScreenState extends State<PrayThroughScreen>
    with SingleTickerProviderStateMixin {
  final _pages = PageController();
  late final _breathe = AnimationController(
    vsync: this,
    duration: const Duration(seconds: 6),
  );
  var _at = 0;

  static const _ink = Color(0xFF0B0806);
  static const _paper = Color(0xFFF3E9D8);
  static const _flame = Color(0xFFF4B860);

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final still = (MediaQuery.maybeDisableAnimationsOf(context) ?? false) ||
        const bool.fromEnvironment('FLUTTER_TEST');
    if (still) {
      _breathe.stop();
    } else if (!_breathe.isAnimating) {
      _breathe.repeat(reverse: true);
    }
  }

  @override
  void dispose() {
    _pages.dispose();
    _breathe.dispose();
    super.dispose();
  }

  void _go(int page, int count) {
    if (page < 0 || page >= count) return;
    _pages.animateToPage(
      page,
      duration: const Duration(milliseconds: 420),
      curve: Curves.easeOutQuint,
    );
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Theme(
      data: theme.copyWith(
        colorScheme: theme.colorScheme.copyWith(primary: _flame),
        textTheme: theme.textTheme.apply(bodyColor: _paper, displayColor: _paper),
      ),
      child: Scaffold(
        backgroundColor: _ink,
        body: ListenableBuilder(
          listenable: widget.settings,
          builder: (context, _) {
            final waiting = [
              for (final p in prayersIn(widget.settings))
                if (p.answered.isEmpty) p,
            ];
            if (waiting.isEmpty) {
              WidgetsBinding.instance.addPostFrameCallback((_) {
                if (mounted) Navigator.of(context).maybePop();
              });
              return const SizedBox.shrink();
            }
            final at = _at.clamp(0, waiting.length - 1);
            return Stack(
              children: [
                Positioned.fill(
                  child: IgnorePointer(
                    child: AnimatedBuilder(
                      animation: _breathe,
                      builder: (context, _) => DecoratedBox(
                        decoration: BoxDecoration(
                          gradient: RadialGradient(
                            center: const Alignment(0, 1.2),
                            radius: 1.1,
                            colors: [
                              _flame.withValues(alpha: 0.28 - 0.12 * _breathe.value),
                              _ink.withValues(alpha: 0),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
                SafeArea(
                  child: Column(
                    children: [
                      Padding(
                        padding: const EdgeInsets.fromLTRB(20, 4, 4, 0),
                        child: Row(
                          children: [
                            Expanded(
                              child: Text(
                                '${at + 1} of ${waiting.length}',
                                style: theme.textTheme.bodySmall?.copyWith(
                                  color: _paper.withValues(alpha: 0.7),
                                ),
                              ),
                            ),
                            IconButton(
                              tooltip: 'Close',
                              color: _paper,
                              icon: const Icon(Icons.close),
                              onPressed: () => Navigator.of(context).pop(),
                            ),
                          ],
                        ),
                      ),
                      Expanded(
                        child: PageView.builder(
                          controller: _pages,
                          itemCount: waiting.length,
                          onPageChanged: (page) => setState(() => _at = page),
                          itemBuilder: (context, i) {
                            final prayer = waiting[i];
                            final refs = {
                              for (final ref in [
                                ...findRefs(widget.repository, prayer.text),
                                ...findRefs(widget.repository, prayer.note),
                              ])
                                ref.label: ref,
                            }.values;
                            return Center(
                              child: SingleChildScrollView(
                                padding: const EdgeInsets.symmetric(horizontal: 28, vertical: 16),
                                child: ConstrainedBox(
                                  constraints: const BoxConstraints(maxWidth: 640),
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        'Praying for ${daysFrom(prayer.date, todayText())} days',
                                        style: theme.textTheme.labelLarge?.copyWith(color: _flame),
                                      ),
                                      const SizedBox(height: 12),
                                      Text(
                                        prayer.text,
                                        style: const TextStyle(
                                          fontFamily: 'Spectral',
                                          fontSize: 28,
                                          height: 1.35,
                                          color: _paper,
                                        ),
                                      ),
                                      const SizedBox(height: 16),
                                      for (final ref in refs)
                                        VerseQuote(repository: widget.repository, ref: ref),
                                    ],
                                  ),
                                ),
                              ),
                            );
                          },
                        ),
                      ),
                      Padding(
                        padding: const EdgeInsets.fromLTRB(20, 8, 20, 16),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            IconButton.outlined(
                              tooltip: 'Previous',
                              color: _paper,
                              style: IconButton.styleFrom(
                                minimumSize: const Size(52, 52),
                                side: BorderSide(color: _flame.withValues(alpha: 0.45)),
                              ),
                              onPressed: at == 0 ? null : () => _go(at - 1, waiting.length),
                              icon: const Icon(Icons.arrow_back),
                            ),
                            const SizedBox(width: 12),
                            OutlinedButton(
                              style: OutlinedButton.styleFrom(
                                foregroundColor: _paper,
                                minimumSize: const Size(0, 52),
                                shape: const StadiumBorder(),
                                side: BorderSide(color: _flame.withValues(alpha: 0.45)),
                              ),
                              onPressed: () => widget.onAnswer(waiting[at]),
                              child: const Text('Answered'),
                            ),
                            const SizedBox(width: 12),
                            Flexible(
                              child: ConstrainedBox(
                                constraints: const BoxConstraints(maxWidth: 260),
                                child: SizedBox(
                                  width: double.infinity,
                                  child: FilledButton(
                                    style: FilledButton.styleFrom(
                                      backgroundColor: _flame,
                                      foregroundColor: const Color(0xFF1A1008),
                                      minimumSize: const Size(0, 52),
                                      shape: const StadiumBorder(),
                                      textStyle: const TextStyle(fontWeight: FontWeight.w700),
                                    ),
                                    onPressed: at < waiting.length - 1
                                        ? () => _go(at + 1, waiting.length)
                                        : () => Navigator.of(context).pop(),
                                    child: Text(at < waiting.length - 1 ? 'Amen, next' : 'Amen'),
                                  ),
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            );
          },
        ),
      ),
    );
  }
}
