import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../i18n/i18n.dart';
import '../messages/messages_api.dart' show Unread;
import '../tour/tour_target.dart';

/// The bar along the foot with the five places of the app.
class GalleryNav extends StatelessWidget {
  const GalleryNav({
    super.key,
    required this.index,
    required this.onChanged,
    this.counts,
  });

  final int index;
  final ValueChanged<int> onChanged;

  /// Unread messages, shown on Together.
  final Unread? counts;

  /// Each place: the id the tour points at, its name, and its line icon,
  /// drawn filled while the place is open.
  static final tabs = [
    ('today', msg('Today'), Icons.wb_sunny_outlined, Icons.wb_sunny),
    ('read', msg('Bible'), Icons.menu_book_outlined, Icons.menu_book),
    ('explore', msg('Explore'), Icons.explore_outlined, Icons.explore),
    ('together', msg('Together'), Icons.group_outlined, Icons.group),
    ('yours', msg('You'), Icons.person_outline, Icons.person),
  ];

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final still = MediaQuery.disableAnimationsOf(context);
    // As the website's dock: a rounded pill floating over the foot of the
    // page, with one light behind the open place that glides to the next.
    return Material(
      color: scheme.surface,
      child: SafeArea(
        top: false,
        minimum: const EdgeInsets.only(bottom: 10),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(12, 6, 12, 0),
          child: LayoutBuilder(
            builder: (context, box) {
              const pad = 5.0;
              const gap = 2.0;
              final each = ((box.maxWidth - pad * 2 - gap * 4 - 2) / tabs.length)
                  .clamp(52.0, 70.0);
              final width = each * tabs.length + gap * 4 + pad * 2 + 2;
              return Center(
                child: Container(
                  width: width,
                  height: 64,
                  padding: const EdgeInsets.all(pad),
                  decoration: BoxDecoration(
                    color: scheme.surfaceContainerLow,
                    borderRadius: BorderRadius.circular(999),
                    border: Border.all(
                      color: scheme.outlineVariant.withValues(alpha: 0.8),
                    ),
                    boxShadow: const [
                      BoxShadow(
                        color: Color(0x8C000000),
                        blurRadius: 40,
                        spreadRadius: -20,
                        offset: Offset(0, 18),
                      ),
                    ],
                  ),
                  child: Stack(
                    children: [
                      AnimatedPositioned(
                        duration: still
                            ? Duration.zero
                            : const Duration(milliseconds: 300),
                        curve: const Cubic(0.22, 1, 0.36, 1),
                        left: (each + gap) * index,
                        top: 0,
                        bottom: 0,
                        width: each,
                        child: IgnorePointer(child: _Ember(scheme: scheme)),
                      ),
                      Row(
                        children: [
                          for (final (i, (id, label, icon, _))
                              in tabs.indexed) ...[
                            if (i > 0) const SizedBox(width: gap),
                            SizedBox(
                              width: each,
                              child: TourTarget(
                                id: 'nav-$id',
                                child: Semantics(
                                  selected: i == index,
                                  button: true,
                                  child: InkResponse(
                                    containedInkWell: true,
                                    highlightShape: BoxShape.rectangle,
                                    borderRadius: BorderRadius.circular(999),
                                    onTap: () {
                                      HapticFeedback.selectionClick();
                                      onChanged(i);
                                    },
                                    child: _Place(
                                      icon: icon,
                                      lit: i == index,
                                      label: t(label),
                                      colour: i == index
                                          ? scheme.primary
                                          : scheme.onSurfaceVariant,
                                      count: id == 'together' ? counts : null,
                                    ),
                                  ),
                                ),
                              ),
                            ),
                          ],
                        ],
                      ),
                    ],
                  ),
                ),
              );
            },
          ),
        ),
      ),
    );
  }
}

/// The light behind the open place: warm from above, with a gold rim.
class _Ember extends StatelessWidget {
  const _Ember({required this.scheme});

  final ColorScheme scheme;

  @override
  Widget build(BuildContext context) => DecoratedBox(
    decoration: BoxDecoration(
      borderRadius: BorderRadius.circular(999),
      border: Border.all(color: scheme.primary.withValues(alpha: 0.3)),
      gradient: RadialGradient(
        center: const Alignment(0, -1),
        radius: 0.9,
        colors: [
          const Color(0xFFD9742A).withValues(alpha: 0.35),
          scheme.primary.withValues(alpha: 0.14),
        ],
      ),
      boxShadow: const [
        BoxShadow(
          color: Color(0x99000000),
          blurRadius: 16,
          spreadRadius: -8,
          offset: Offset(0, 6),
        ),
      ],
    ),
  );
}

class _Place extends StatelessWidget {
  const _Place({
    required this.icon,
    required this.lit,
    required this.label,
    required this.colour,
    this.count,
  });

  final IconData icon;
  final bool lit;
  final String label;
  final Color colour;
  final Unread? count;

  Widget _icon(BuildContext context) {
    final glyph = Icon(icon, key: ValueKey(lit), size: 24, color: colour);
    final count = this.count;
    if (count == null) return glyph;
    final scheme = Theme.of(context).colorScheme;
    return ListenableBuilder(
      key: ValueKey(lit),
      listenable: count,
      builder: (context, _) => Badge(
        isLabelVisible: count.count > 0,
        label: Text(count.count > 99 ? '99+' : '${count.count}'),
        backgroundColor: scheme.primary,
        textColor: scheme.onPrimary,
        child: glyph,
      ),
    );
  }

  @override
  Widget build(BuildContext context) => Column(
    mainAxisAlignment: MainAxisAlignment.center,
    children: [
      AnimatedScale(
        scale: lit ? 1.08 : 1,
        duration: const Duration(milliseconds: 260),
        curve: Curves.easeOutBack,
        child: AnimatedSwitcher(
          duration: const Duration(milliseconds: 220),
          child: _icon(context),
        ),
      ),
      const SizedBox(height: 2),
      // The bar keeps its height, so its words grow only so far.
      MediaQuery.withClampedTextScaling(
        maxScaleFactor: 1.3,
        child: Text(
          label,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: TextStyle(
            fontSize: 11.5,
            letterSpacing: 0.3,
            color: colour,
            fontWeight: lit ? FontWeight.w600 : FontWeight.w400,
          ),
        ),
      ),
    ],
  );
}
