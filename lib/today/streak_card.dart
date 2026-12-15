import 'dart:math';

import 'package:flutter/material.dart';

import '../data/streak.dart';
import '../i18n/i18n.dart';

/// Days in a row with reading, as web/src/lib/Streak.svelte: a flame that is
/// lit once today's reading is done, the count rising to its number, and the
/// last seven days as a row of embers.
class StreakCard extends StatefulWidget {
  const StreakCard({super.key, required this.streak, required this.now});

  final Streak streak;
  final DateTime now;

  @override
  State<StreakCard> createState() => _StreakCardState();
}

class _StreakCardState extends State<StreakCard> with TickerProviderStateMixin {
  late final AnimationController _in = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 900),
  );
  late final AnimationController _flicker = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 2400),
  );
  int _from = 0;

  bool get _still => MediaQuery.maybeDisableAnimationsOf(context) ?? false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _start();
  }

  @override
  void didUpdateWidget(StreakCard old) {
    super.didUpdateWidget(old);
    if (old.streak.current != widget.streak.current) {
      _from = old.streak.current;
      _in.forward(from: 0);
    }
    _start();
  }

  void _start() {
    if (_still || const bool.fromEnvironment('FLUTTER_TEST')) {
      _in.value = 1;
      _flicker.stop();
      return;
    }
    if (_in.value == 0 && !_in.isAnimating) _in.forward();
    if (widget.streak.readToday && !_flicker.isAnimating) {
      _flicker.repeat();
    } else if (!widget.streak.readToday) {
      _flicker.stop();
    }
  }

  @override
  void dispose() {
    _in.dispose();
    _flicker.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final gold = theme.colorScheme.primary;
    const fire = Color(0xFFFF7A2F);
    final s = widget.streak;
    final lit = s.readToday;
    final days = [
      for (var i = 0; i < 7; i++)
        DateTime(widget.now.year, widget.now.month, widget.now.day + i - 6),
    ];
    final narrow = MaterialLocalizations.of(context).narrowWeekdays;
    return Semantics(
      container: true,
      label: t('Reading streak'),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 4),
        child: AnimatedBuilder(
          animation: _in,
          builder: (context, child) {
            final v = Curves.easeOutQuint.transform(
              (_in.value / 0.66).clamp(0.0, 1.0),
            );
            return Opacity(
              opacity: v,
              child: Transform.translate(offset: Offset(0, 14 * (1 - v)), child: child),
            );
          },
          child: Container(
            padding: const EdgeInsets.fromLTRB(20, 16, 20, 16),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(22),
              border: Border.all(
                color: gold.withValues(alpha: lit ? 0.65 : 0.3),
              ),
              gradient: RadialGradient(
                center: const Alignment(-1, 0),
                radius: 1.4,
                colors: [
                  fire.withValues(alpha: 0.14),
                  theme.colorScheme.surfaceContainer,
                ],
                stops: const [0, 0.6],
              ),
              boxShadow: [
                if (lit)
                  BoxShadow(
                    color: fire.withValues(alpha: 0.3),
                    blurRadius: 40,
                    offset: const Offset(0, 18),
                    spreadRadius: -24,
                  ),
              ],
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  children: [
                    Container(
                      width: 56,
                      height: 56,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        color: fire.withValues(alpha: 0.1),
                      ),
                      alignment: Alignment.center,
                      child: AnimatedBuilder(
                        animation: _flicker,
                        builder: (context, _) {
                          final f = sin(_flicker.value * 2 * pi);
                          return Transform.rotate(
                            angle: lit ? f * 0.03 : 0,
                            alignment: const Alignment(0, 0.8),
                            child: Transform.scale(
                            scaleX: lit ? 1 + f * 0.03 : 1,
                            scaleY: lit ? 1 - f * 0.02 : 1,
                            alignment: const Alignment(0, 0.8),
                            child: Icon(
                              Icons.local_fire_department,
                              size: 36,
                              color: lit ? const Color(0xFFF4B860) : theme.colorScheme.outline,
                              shadows: lit
                                  ? [Shadow(color: fire.withValues(alpha: 0.6), blurRadius: 12)]
                                  : null,
                            ),
                            ),
                          );
                        },
                      ),
                    ),
                    const SizedBox(width: 16),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          AnimatedBuilder(
                            animation: _in,
                            builder: (context, _) {
                              final p = Curves.easeOutQuart.transform(_in.value);
                              final n = (_from + (s.current - _from) * p).round();
                              return Text.rich(
                                TextSpan(
                                  children: [
                                    TextSpan(
                                      text: '$n',
                                      style: theme.textTheme.displaySmall?.copyWith(
                                        color: gold,
                                        fontWeight: FontWeight.w600,
                                        fontFeatures: const [FontFeature.tabularFigures()],
                                      ),
                                    ),
                                    TextSpan(
                                      text: ' ${s.current == 1 ? t('day in a row') : t('days in a row')}',
                                      style: theme.textTheme.titleMedium,
                                    ),
                                  ],
                                ),
                              );
                            },
                          ),
                          const SizedBox(height: 4),
                          Text(
                            lit
                                ? t('Today’s reading is done.')
                                : s.current > 0
                                    ? t('Read today to keep it going.')
                                    : t('Read today to start a new streak.'),
                            style: theme.textTheme.bodySmall,
                          ),
                          if (s.best > s.current)
                            Text(
                              fill(t('Best: {n}'), {'n': s.best}),
                              style: theme.textTheme.bodySmall?.copyWith(color: gold),
                            ),
                        ],
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 14),
                Semantics(
                  label: t('The last seven days'),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      for (final (i, on) in s.week.indexed)
                        Semantics(
                          label: on ? t('read') : t('not read'),
                          child: Column(
                            children: [
                              AnimatedBuilder(
                                animation: _in,
                                builder: (context, _) {
                                  final start = 0.13 + i * 0.05;
                                  final v = on
                                      ? Curves.easeOutBack.transform(
                                          ((_in.value - start) / 0.5).clamp(0.0, 1.0),
                                        )
                                      : 1.0;
                                  return Transform.scale(
                                    scale: on ? 0.3 + 0.7 * v : 1,
                                    child: Container(
                                      width: 14,
                                      height: 14,
                                      decoration: BoxDecoration(
                                        shape: BoxShape.circle,
                                        border: on
                                            ? null
                                            : Border.all(
                                                color: theme.colorScheme.outline.withValues(alpha: 0.5),
                                                width: 1.5,
                                              ),
                                        gradient: on
                                            ? const RadialGradient(
                                                center: Alignment(0, -0.2),
                                                colors: [Color(0xFFFFF1C9), Color(0xFFF4B860), fire],
                                                stops: [0, 0.45, 1],
                                              )
                                            : null,
                                        boxShadow: on
                                            ? [BoxShadow(color: fire.withValues(alpha: 0.6), blurRadius: 12, spreadRadius: -2)]
                                            : null,
                                      ),
                                    ),
                                  );
                                },
                              ),
                              const SizedBox(height: 6),
                              ExcludeSemantics(
                                child: Text(
                                  narrow[days[i].weekday % 7],
                                  style: theme.textTheme.labelSmall?.copyWith(
                                    fontWeight: i == 6 ? FontWeight.w700 : null,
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
            ),
          ),
        ),
      ),
    );
  }
}
