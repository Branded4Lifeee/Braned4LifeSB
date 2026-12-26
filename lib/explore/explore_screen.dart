import 'package:flutter/material.dart';

import '../guide/guide.dart';
import '../guide/help.dart';
import '../i18n/i18n.dart';
import '../settings.dart';
import '../ui/cards.dart';
import '../ui/gallery.dart';

/// Explore: a search, six doors with a picture each, and the shelf. The
/// website has the same page in web/src/lib/Doors.svelte.
class ExploreScreen extends StatelessWidget {
  const ExploreScreen({
    super.key,
    required this.settings,
    required this.onSearch,
  });

  final Settings settings;
  final VoidCallback onSearch;

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: Listenable.merge([settings, Guide.changes]),
    builder: (context, _) {
      final guide = Guide.now.value;
      if (guide == null) return const SizedBox.shrink();
      final shelf = guide.leaves(onShelf(settings));
      final doors = guide.doorsFor(settings.hiddenRooms);
      return SingleChildScrollView(
        padding: const EdgeInsets.only(bottom: 24),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            TabHeader(title: t('Explore'), view: 'explore'),
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 0, 16, 20),
              child: _search(context),
            ),
            CardGrid(
              children: [
                for (final (i, door) in doors.indexed)
                  ArtTile(
                    order: i,
                    art: heroArt(door.art),
                    lit: door.lit,
                    title: g(door.title),
                    under: g(door.under),
                    height: 188,
                    onTap: () => Navigator.of(context).push<void>(
                      MaterialPageRoute(
                        builder: (_) => DoorPage(door, settings: settings),
                      ),
                    ),
                  ),
              ],
            ),
            if (shelf.isNotEmpty) ...[
              CardHeading(t('My shelf')),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                child: Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    for (final page in shelf)
                      ActionChip(
                        avatar: Icon(page.icon, size: 20),
                        label: Text(page.title),
                        materialTapTargetSize: MaterialTapTargetSize.padded,
                        padding: const EdgeInsets.all(10),
                        onPressed: () => Guide.open?.call(context, page.view),
                      ),
                  ],
                ),
              ),
            ],
          ],
        ),
      );
    },
  );

  Widget _search(BuildContext context) {
    final theme = Theme.of(context);
    return Material(
      color: theme.colorScheme.surfaceContainerLow,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(20),
        side: BorderSide(
          color: Color.alphaBlend(
            theme.colorScheme.primary.withValues(alpha: 0.18),
            theme.colorScheme.outlineVariant,
          ),
        ),
      ),
      child: InkWell(
        borderRadius: BorderRadius.circular(20),
        onTap: onSearch,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 16),
          child: Row(
            children: [
              Icon(Icons.search, color: theme.colorScheme.onSurfaceVariant),
              const SizedBox(width: 12),
              Expanded(
                child: Text(
                  t('What do you need? Try “can’t sleep”'),
                  style: theme.textTheme.bodyLarge?.copyWith(
                    color: theme.colorScheme.onSurfaceVariant,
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

/// Behind a door: its sections as a row of names, and the pages of one.
class DoorPage extends StatefulWidget {
  const DoorPage(this.door, {super.key, required this.settings});

  final Door door;
  final Settings settings;

  @override
  State<DoorPage> createState() => _DoorPageState();
}

class _DoorPageState extends State<DoorPage> {
  /// The section each door was left at, while the app runs.
  static final _left = <String, String>{};

  late var _section = _left[widget.door.key];
  late List<String> _tips;

  @override
  void initState() {
    super.initState();
    final key = widget.door.key;
    // Once for each door, and never again.
    _tips = widget.settings.tipsSeen.contains(key)
        ? const []
        : Guide.now.value?.tipsFor(key) ?? const [];
    if (_tips.isNotEmpty) {
      WidgetsBinding.instance.addPostFrameCallback(
        (_) => widget.settings.sawTips(key),
      );
    }
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: Listenable.merge([widget.settings, Guide.changes]),
    builder: (context, _) {
      final guide = Guide.now.value!;
      final door = widget.door;
      final settings = widget.settings;
      final sections = guide.sectionsFor(door, settings.hiddenRooms);
      final here =
          sections.where((s) => s.key == _section).firstOrNull ??
          sections.first;
      final scheme = Theme.of(context).colorScheme;
      return GuideView(
        'explore',
        child: GalleryScaffold(
          title: g(door.title),
          art: heroArt(door.art),
          body: ListView(
            padding: const EdgeInsets.only(bottom: 32),
            children: [
              SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                padding: const EdgeInsets.fromLTRB(16, 4, 16, 8),
                child: Row(
                  children: [
                    for (final s in sections)
                      Padding(
                        padding: const EdgeInsets.only(right: 8),
                        child: ChoiceChip(
                          key: ValueKey('section.${s.key}'),
                          label: Text(g(s.title)),
                          selected: s == here,
                          showCheckmark: false,
                          materialTapTargetSize: MaterialTapTargetSize.padded,
                          padding: const EdgeInsets.all(10),
                          onSelected: (_) => setState(
                            () => _section = _left[door.key] = s.key,
                          ),
                        ),
                      ),
                  ],
                ),
              ),
              if (_tips.isNotEmpty)
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 4, 16, 8),
                  child: SoftCard(
                    lit: true,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        for (final tip in _tips)
                          Padding(
                            padding: const EdgeInsets.only(bottom: 8),
                            child: Text(
                              g(tip),
                              style: const TextStyle(height: 1.45),
                            ),
                          ),
                        TextButton(
                          onPressed: () => setState(() => _tips = const []),
                          child: Text(t('Got it')),
                        ),
                      ],
                    ),
                  ),
                ),
              for (final page in guide.cardsOf(here))
                GalleryRow(
                  key: ValueKey(page.view),
                  leading: Icon(page.icon),
                  title: page.title,
                  under: page.under,
                  onTap: () => Guide.open?.call(context, page.view),
                  trailing: IconButton(
                    tooltip: fill(t('Keep {page} on my shelf'), {
                      'page': page.title,
                    }),
                    isSelected: settings.pins.contains(page.view),
                    icon: const Icon(Icons.bookmark_border),
                    selectedIcon: Icon(Icons.bookmark, color: scheme.primary),
                    onPressed: () => settings.pin(page.view),
                  ),
                ),
            ],
          ),
        ),
      );
    },
  );
}
