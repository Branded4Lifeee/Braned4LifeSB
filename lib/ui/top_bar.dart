import 'package:flutter/material.dart';

import '../i18n/i18n.dart';
import '../siege/siege_service.dart';
import '../tour/tour_target.dart';
import 'gallery.dart';

/// The bar at the head of every place but the reader, as on the website:
/// the mark, where the reader is (tap to go anywhere), search, Siege and the
/// reading display.
class TopBar extends StatelessWidget {
  const TopBar({
    super.key,
    required this.place,
    required this.onPlace,
    required this.onSearch,
    required this.onSiege,
    required this.onDisplay,
  });

  /// The book and chapter the reader is at, such as "Genesis 1".
  final String place;
  final VoidCallback onPlace;
  final VoidCallback onSearch;
  final VoidCallback onSiege;
  final VoidCallback onDisplay;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final siege = Siege.current;
    return Material(
      color: scheme.surface.withValues(alpha: 0.96),
      child: SafeArea(
        bottom: false,
        child: Container(
          height: 56,
          padding: const EdgeInsets.symmetric(horizontal: 8),
          decoration: BoxDecoration(
            border: Border(
              bottom: BorderSide(
                color: scheme.outlineVariant.withValues(alpha: 0.55),
                width: 0.8,
              ),
            ),
          ),
          child: Row(
            children: [
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 8),
                child: ClipOval(
                  child: Image.asset(
                    'assets/brand/mark.webp',
                    width: 30,
                    height: 30,
                    // The mark is only a picture; the app's name is read out
                    // by the place button.
                    excludeFromSemantics: true,
                  ),
                ),
              ),
              Expanded(
                child: Center(
                  child: TextButton(
                    style: TextButton.styleFrom(
                      foregroundColor: scheme.onSurface,
                      minimumSize: const Size(48, 44),
                      padding: const EdgeInsets.symmetric(horizontal: 12),
                      shape: const StadiumBorder(),
                    ),
                    onPressed: onPlace,
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Flexible(
                          child: Text(
                            place,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: galleryTitle(
                              context,
                              18,
                            ).copyWith(fontWeight: FontWeight.w400),
                          ),
                        ),
                        const SizedBox(width: 4),
                        Icon(
                          Icons.keyboard_arrow_down_rounded,
                          size: 18,
                          color: scheme.primary,
                        ),
                      ],
                    ),
                  ),
                ),
              ),
              TourTarget(
                id: 'search',
                child: IconButton(
                  tooltip: t('Search'),
                  icon: const Icon(Icons.search),
                  onPressed: onSearch,
                ),
              ),
              if (siege != null)
                ListenableBuilder(
                  listenable: siege,
                  builder: (context, _) => !siege.on
                      ? const SizedBox.shrink()
                      : IconButton(
                          tooltip: t('Ask Siege'),
                          icon: const Icon(Icons.chat_bubble_outline_rounded),
                          onPressed: onSiege,
                        ),
                ),
              IconButton(
                tooltip: t('Reading display'),
                onPressed: onDisplay,
                icon: Text(
                  'Aa',
                  style: TextStyle(
                    fontFamily: 'Spectral',
                    fontSize: 18,
                    letterSpacing: 0.4,
                    color: scheme.onSurface,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
