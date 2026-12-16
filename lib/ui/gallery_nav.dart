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
    return Material(
      color: scheme.surfaceContainerLowest,
      child: DecoratedBox(
        decoration: BoxDecoration(
          border: Border(
            top: BorderSide(color: scheme.outlineVariant, width: 0.8),
          ),
        ),
        child: SafeArea(
          top: false,
          child: SizedBox(
            height: 68,
            child: LayoutBuilder(
              builder: (context, box) {
                final each = box.maxWidth / tabs.length;
                const inset = 8.0;
                return Stack(
                  children: [
                    // The ember: a soft lit pill that glides to the open place.
                    AnimatedPositioned(
                      duration: still
                          ? Duration.zero
                          : const Duration(milliseconds: 420),
                      curve: Curves.easeOutBack,
                      left: each * index + inset,
                      top: 8,
                      bottom: 8,
                      width: each - inset * 2,
                      child: IgnorePointer(
                        child: DecoratedBox(
                          decoration: BoxDecoration(
                            borderRadius: BorderRadius.circular(16),
                            color: scheme.primary.withValues(alpha: 0.12),
                            border: Border.all(
                              color: scheme.primary.withValues(alpha: 0.28),
                              width: 0.8,
                            ),
                            boxShadow: [
                              BoxShadow(
                                color: scheme.primary.withValues(alpha: 0.22),
                                blurRadius: 18,
                                spreadRadius: -4,
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                    Row(
                      children: [
                        for (final (i, (id, label, icon, lit)) in tabs.indexed)
                          Expanded(
                            child: TourTarget(
                              id: 'nav-$id',
                              child: Semantics(
                                selected: i == index,
                                button: true,
                                child: InkResponse(
                                  containedInkWell: true,
                                  highlightShape: BoxShape.rectangle,
                                  borderRadius: BorderRadius.circular(16),
                                  onTap: () {
                                    HapticFeedback.selectionClick();
                                    onChanged(i);
                                  },
                                  child: _Place(
                                    icon: i == index ? lit : icon,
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
                    ),
                  ],
                );
              },
            ),
          ),
        ),
      ),
    );
  }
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
    final glyph = Icon(icon, key: ValueKey(lit), size: 26, color: colour);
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
            color: colour,
            fontWeight: lit ? FontWeight.w600 : FontWeight.w400,
          ),
        ),
      ),
    ],
  );
}
