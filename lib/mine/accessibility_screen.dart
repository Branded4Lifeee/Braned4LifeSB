import 'package:flutter/material.dart';

import '../i18n/i18n.dart';
import '../reading_font.dart';
import '../settings.dart';
import '../ui/gallery.dart';

/// The accessibility helps: one switch that turns them all on, then each on
/// its own, over a verse that shows at once what they do.
class AccessibilityScreen extends StatelessWidget {
  const AccessibilityScreen({super.key, required this.settings});

  final Settings settings;

  @override
  Widget build(BuildContext context) => GalleryScaffold(
    title: t('Accessibility'),
    plain: true,
    body: ListenableBuilder(
      listenable: settings,
      builder: (context, _) {
        final scheme = Theme.of(context).colorScheme;
        final all = settings.allAccess;
        final helps = [
          (
            key: 'easy',
            icon: Icons.text_fields,
            name: t('Easier reading'),
            under: t(
              'Clear letters with more space between letters, words and lines, everywhere. Helps with dyslexia.',
            ),
            on: settings.easyReading,
            set: (bool v) => settings.easyReading = v,
          ),
          (
            key: 'big',
            icon: Icons.format_size,
            name: t('Larger text and buttons'),
            under: t(
              'Everything a size up, and every button big enough to tap easily.',
            ),
            on: settings.biggerText,
            set: (bool v) => settings.biggerText = v,
          ),
          (
            key: 'contrast',
            icon: Icons.contrast,
            name: t('Stronger contrast'),
            under: t('Quiet grey text and edges made clearer.'),
            on: settings.strongContrast,
            set: (bool v) => settings.strongContrast = v,
          ),
          (
            key: 'calm',
            icon: Icons.motion_photos_pause_outlined,
            name: t('Calm motion'),
            under: t('No moving light, sparks or animation.'),
            on: settings.calmMotion,
            set: (bool v) => settings.calmMotion = v,
          ),
        ];
        return ListView(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 32),
          children: [
            _Sample(all: all),
            const SizedBox(height: 16),
            Semantics(
              container: true,
              child: Material(
                color: all
                    ? scheme.primary
                    : scheme.primary.withValues(alpha: 0.12),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(18),
                  side: BorderSide(color: scheme.primary, width: 1.4),
                ),
                clipBehavior: Clip.antiAlias,
                child: SwitchListTile(
                  key: const ValueKey('access.all'),
                  contentPadding: const EdgeInsets.symmetric(
                    horizontal: 18,
                    vertical: 8,
                  ),
                  secondary: Icon(
                    Icons.accessibility_new,
                    size: 30,
                    color: all ? scheme.onPrimary : scheme.primary,
                  ),
                  title: Text(
                    t('Accessibility mode'),
                    style: TextStyle(
                      fontWeight: FontWeight.w700,
                      fontSize: 18,
                      color: all ? scheme.onPrimary : scheme.onSurface,
                    ),
                  ),
                  subtitle: Text(
                    all
                        ? t('Everything below is on')
                        : t('Turn everything below on at once'),
                    style: TextStyle(
                      color: all
                          ? scheme.onPrimary.withValues(alpha: 0.85)
                          : scheme.onSurfaceVariant,
                    ),
                  ),
                  activeThumbColor: scheme.onPrimary,
                  activeTrackColor: scheme.onPrimary.withValues(alpha: 0.35),
                  value: all,
                  onChanged: (v) => settings.allAccess = v,
                ),
              ),
            ),
            const SizedBox(height: 8),
            for (final help in helps)
              SwitchListTile(
                key: ValueKey('access.${help.key}'),
                contentPadding: const EdgeInsets.symmetric(horizontal: 4),
                secondary: Icon(help.icon),
                title: Text(help.name),
                subtitle: Text(help.under),
                value: help.on,
                onChanged: help.set,
              ),
            const SizedBox(height: 12),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 4),
              child: Text(
                t(
                  'Screen readers such as TalkBack read every page, button and verse aloud. The size of text set on your phone is always followed too.',
                ),
                style: TextStyle(color: scheme.onSurfaceVariant, height: 1.4),
              ),
            ),
          ],
        );
      },
    ),
  );
}

/// A verse set as the Bible is set, so each help shows as it is turned on.
class _Sample extends StatelessWidget {
  const _Sample({required this.all});

  final bool all;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final room = readingRoom(context);
    const size = 20.0;
    return Container(
      padding: const EdgeInsets.fromLTRB(22, 22, 22, 18),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(22),
        color: scheme.surfaceContainerLow,
        border: Border.all(
          color: all ? scheme.primary : scheme.outlineVariant,
          width: all ? 1.6 : 0.8,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          ExcludeSemantics(
            child: Text(
              'Aa',
              style: TextStyle(
                fontFamily: readingFamily(context),
                fontSize: 54,
                height: 1,
                fontWeight: FontWeight.w600,
                color: scheme.primary,
              ),
            ),
          ),
          const SizedBox(height: 12),
          Text(
            t(
              'For God so loved the world, that he gave his only begotten Son.',
            ),
            style: TextStyle(
              fontFamily: readingFamily(context),
              fontSize: size,
              height: 1.5 * readingSpacing(context),
              letterSpacing: size * room.letters,
              wordSpacing: size * room.words,
              color: scheme.onSurface,
            ),
          ),
          const SizedBox(height: 8),
          Text(
            'John 3:16',
            style: TextStyle(
              color: scheme.onSurfaceVariant,
              fontWeight: FontWeight.w600,
            ),
          ),
        ],
      ),
    );
  }
}
