/// Today's way into the Every day rooms: how long there is, and the evening's
/// question about the one thing chosen in the morning.
library;

import 'package:flutter/material.dart';

import '../data/streak.dart';
import '../i18n/i18n.dart';
import '../rooms/daily.dart';
import '../settings.dart';
import '../ui/cards.dart';

class DayStart extends StatefulWidget {
  const DayStart({
    super.key,
    required this.settings,
    required this.onOpen,
    required this.now,
  });

  final Settings settings;

  /// Opens a room, with the minutes there are for Start my day.
  final Future<void> Function(String key, {int? minutes}) onOpen;
  final DateTime now;

  @override
  State<DayStart> createState() => _DayStartState();
}

class _DayStartState extends State<DayStart> {
  var _choosing = false;

  /// Into a room; what was chosen or done there shows on coming back.
  Future<void> _go(String key, {int? minutes}) async {
    await widget.onOpen(key, minutes: minutes);
    if (mounted) setState(() {});
  }

  static const _dark = Color(0xFF17100A);
  static const _pale = Color(0xFFF4D9A4);

  Widget _deed(BuildContext context, Deed deed) {
    final scheme = Theme.of(context).colorScheme;
    final today = dayKey(widget.now);
    final past = deed.day.compareTo(today) < 0;
    final asks = past || (deed.day == today && widget.now.hour >= 17);
    if (!asks && deed.day != today) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
      child: SoftCard(
        lit: true,
        onTap: () => _go('deed'),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              asks ? t('How did it go?') : t('One thing for today'),
              style: TextStyle(
                color: scheme.primary,
                fontWeight: FontWeight.w700,
              ),
            ),
            const SizedBox(height: 4),
            Text(
              deed.what,
              style: const TextStyle(
                fontFamily: 'Spectral',
                fontSize: 21,
                height: 1.25,
              ),
            ),
            if (asks)
              Padding(
                padding: const EdgeInsets.only(top: 12),
                child: Wrap(
                  spacing: 10,
                  children: [
                    FilledButton(
                      onPressed: () =>
                          answerDeed(widget.settings, 'done', now: widget.now),
                      child: Text(t('Done')),
                    ),
                    TextButton(
                      onPressed: () => _go('deed'),
                      child: Text(t('Not today')),
                    ),
                  ],
                ),
              ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final deed = deedNow(widget.settings);
    final scheme = Theme.of(context).colorScheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (deed != null) _deed(context, deed),
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
          child: Material(
            clipBehavior: Clip.antiAlias,
            borderRadius: BorderRadius.circular(26),
            child: Ink(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: [const Color(0xFFE0813A), scheme.primary],
                ),
              ),
              child: AnimatedSize(
                duration: MediaQuery.disableAnimationsOf(context)
                    ? Duration.zero
                    : const Duration(milliseconds: 320),
                curve: Curves.easeOutCubic,
                child: _choosing ? _times() : _button(),
              ),
            ),
          ),
        ),
      ],
    );
  }

  Widget _button() => InkWell(
    onTap: () => setState(() => _choosing = true),
    child: Padding(
      padding: const EdgeInsets.all(20),
      child: Row(
        children: [
          const CircleAvatar(
            radius: 31,
            backgroundColor: _dark,
            child: Icon(Icons.play_arrow_rounded, size: 40, color: _pale),
          ),
          const SizedBox(width: 18),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  t('Start my day'),
                  style: const TextStyle(
                    fontFamily: 'Spectral',
                    fontWeight: FontWeight.w600,
                    fontSize: 31,
                    height: 1.05,
                    color: _dark,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  t('It plays by itself. You only listen.'),
                  style: const TextStyle(color: _dark, fontSize: 15),
                ),
              ],
            ),
          ),
        ],
      ),
    ),
  );

  Widget _times() => Padding(
    padding: const EdgeInsets.all(14),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(8, 2, 8, 12),
          child: Text(
            t('How long do you have?'),
            style: const TextStyle(
              fontFamily: 'Spectral',
              fontWeight: FontWeight.w600,
              fontSize: 21,
              color: _dark,
            ),
          ),
        ),
        Row(
          children: [
            for (final n in const [5, 10, 20])
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 4),
                  child: Material(
                    color: _dark,
                    borderRadius: BorderRadius.circular(18),
                    child: InkWell(
                      borderRadius: BorderRadius.circular(18),
                      onTap: () {
                        setState(() => _choosing = false);
                        _go('begin', minutes: n);
                      },
                      child: Padding(
                        padding: const EdgeInsets.symmetric(vertical: 12),
                        child: Column(
                          children: [
                            Text(
                              '$n',
                              style: const TextStyle(
                                fontFamily: 'Spectral',
                                fontWeight: FontWeight.w600,
                                fontSize: 46,
                                height: 1.05,
                                color: _pale,
                              ),
                            ),
                            Text(
                              t('minutes'),
                              style: const TextStyle(color: _pale),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
              ),
          ],
        ),
      ],
    ),
  );
}
