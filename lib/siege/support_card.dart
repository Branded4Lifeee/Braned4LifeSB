import 'dart:io' show Platform;

import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../i18n/i18n.dart';

/// Support the app on Ko-fi, shown once the owner's Ko-fi page is set. A gift
/// made with the same email as the reader's account unlocks Siege's fuller
/// answers, Go deeper and sermon plans on its own (web/worker/siege/kofi.ts).
class SupportCard extends StatefulWidget {
  const SupportCard({
    super.key,
    required this.page,
    this.unlocked = false,
    this.compact = false,
    this.open,
  });

  /// The Ko-fi page; the card is not shown when it is empty.
  final String page;
  final bool unlocked;
  final bool compact;

  /// Opens the page; by default in the browser.
  final void Function(Uri page)? open;

  @override
  State<SupportCard> createState() => _SupportCardState();
}

class _SupportCardState extends State<SupportCard>
    with SingleTickerProviderStateMixin {
  // The glow breathes, slowly, unless the phone asks for still motion.
  late final _breath = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 4800),
  );

  /// Tests run without it, since an endless animation never settles.
  static final bool _testing = Platform.environment.containsKey('FLUTTER_TEST');

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _breathe();
  }

  @override
  void didUpdateWidget(SupportCard old) {
    super.didUpdateWidget(old);
    _breathe();
  }

  void _breathe() {
    final still =
        _testing ||
        widget.page.isEmpty ||
        MediaQuery.disableAnimationsOf(context);
    if (still) {
      _breath.stop();
    } else if (!_breath.isAnimating) {
      _breath.repeat(reverse: true);
    }
  }

  @override
  void dispose() {
    _breath.dispose();
    super.dispose();
  }

  void _give() {
    final page = Uri.parse(widget.page);
    if (widget.open case final open?) return open(page);
    launchUrl(page, mode: LaunchMode.externalApplication);
  }

  @override
  Widget build(BuildContext context) {
    if (widget.page.isEmpty) return const SizedBox.shrink();
    const gold = Color(0xFFDCB36A);
    const body = TextStyle(color: Color(0xFFE3D8C8), height: 1.5);
    return Padding(
      padding: EdgeInsets.symmetric(
        horizontal: widget.compact ? 0 : 16,
        vertical: 12,
      ),
      child: DecoratedBox(
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(22),
          gradient: const LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [Color(0xFF2A160C), Color(0xFF0B0807)],
            stops: [0, 0.7],
          ),
          border: Border.all(color: gold.withValues(alpha: 0.4)),
          boxShadow: [
            BoxShadow(
              color: const Color(0xFFD9742A).withValues(alpha: 0.35),
              blurRadius: 50,
              offset: const Offset(0, 20),
              spreadRadius: -20,
            ),
          ],
        ),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(22),
          child: Stack(
            children: [
              Positioned(
                right: -40,
                top: -40,
                child: ExcludeSemantics(
                  child: AnimatedBuilder(
                    animation: _breath,
                    builder: (context, _) {
                      final t = Curves.easeInOut.transform(_breath.value);
                      return Transform.scale(
                        scale: 1 + t * 0.12,
                        child: Container(
                          width: 180,
                          height: 180,
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            gradient: RadialGradient(
                              colors: [
                                const Color(
                                  0xFFFFB35C,
                                ).withValues(alpha: 0.75 + t * 0.25),
                                const Color(0x55D9742A),
                                Colors.transparent,
                              ],
                              stops: const [0, 0.35, 0.7],
                            ),
                          ),
                        ),
                      );
                    },
                  ),
                ),
              ),
              Padding(
                padding: EdgeInsets.fromLTRB(
                  22,
                  widget.compact ? 20 : 26,
                  22,
                  22,
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      t('Keep the fire lit').toUpperCase(),
                      style: const TextStyle(
                        color: gold,
                        fontSize: 11.5,
                        letterSpacing: 2,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Semantics(
                      header: true,
                      child: Text(
                        widget.unlocked
                            ? t('Thank you for your support')
                            : t('Support the Study Bible'),
                        style: const TextStyle(
                          fontFamily: 'Spectral',
                          fontSize: 28,
                          height: 1.1,
                          fontWeight: FontWeight.w600,
                          color: Color(0xFFFFF6E8),
                        ),
                      ),
                    ),
                    const SizedBox(height: 10),
                    if (!widget.compact) ...[
                      Text(
                        t(
                          'The Bible, the studies and Siege stay free for everyone. Gifts keep the servers running and the work going.',
                        ),
                        style: body,
                      ),
                      const SizedBox(height: 10),
                    ],
                    if (widget.unlocked)
                      Text(
                        t(
                          'Siege’s fuller answers, Go deeper and sermon plans are on for your account.',
                        ),
                        style: body.copyWith(color: const Color(0xFFBCAE9C)),
                      )
                    else
                      for (final (i, step) in [
                        t('Give any amount on Ko-fi, once or monthly.'),
                        t('Use the same email as your account here.'),
                        t(
                          'Siege’s fuller answers, Go deeper and sermon plans turn on by themselves.',
                        ),
                      ].indexed)
                        Padding(
                          padding: const EdgeInsets.only(bottom: 4),
                          child: Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              SizedBox(
                                width: 22,
                                child: Text(
                                  '${i + 1}.',
                                  style: body.copyWith(
                                    color: gold,
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                              ),
                              Expanded(child: Text(step, style: body)),
                            ],
                          ),
                        ),
                    const SizedBox(height: 16),
                    FilledButton(
                      key: const ValueKey('support.give'),
                      style: FilledButton.styleFrom(
                        backgroundColor: const Color(0xFFE9A55A),
                        foregroundColor: const Color(0xFF1A0E06),
                        minimumSize: const Size(64, 48),
                        padding: const EdgeInsets.symmetric(horizontal: 26),
                        textStyle: const TextStyle(fontWeight: FontWeight.w700),
                      ),
                      onPressed: _give,
                      child: Text(
                        widget.unlocked
                            ? t('Give again on Ko-fi')
                            : t('Give on Ko-fi'),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
