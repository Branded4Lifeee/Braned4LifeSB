import 'package:flutter/material.dart';

import '../i18n/i18n.dart';
import '../settings.dart';
import '../ui/gallery.dart';
import 'looks.dart';
import 'picture.dart';
import 'scenery.dart';

/// The fifteen themes in two groups. Picking one puts it on at once.
class RoomLooks extends StatelessWidget {
  const RoomLooks({super.key, required this.settings});

  final Settings settings;

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: settings,
    builder: (context, _) => Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final (title, scenic) in [
          (t('Color themes'), false),
          (t('Themes with scenery'), true),
        ]) ...[
          Padding(
            padding: const EdgeInsets.fromLTRB(0, 18, 0, 10),
            child: Text(
              title,
              style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
            ),
          ),
          LayoutBuilder(
            builder: (context, box) {
              const gap = 10.0;
              final across = ((box.maxWidth + gap) / 112).floor().clamp(2, 8);
              final width = (box.maxWidth - gap * (across - 1)) / across;
              return Wrap(
                spacing: gap,
                runSpacing: 14,
                children: [
                  for (final look in roomLooks)
                    if (look.scenic == scenic)
                      SizedBox(
                        width: width - 0.01,
                        child: _Mini(
                          look: look,
                          on: settings.room == look.key,
                          onTap: () => settings.room = look.key,
                        ),
                      ),
                ],
              );
            },
          ),
        ],
      ],
    ),
  );
}

/// One theme in miniature, in its own colors whatever theme is on.
class _Mini extends StatelessWidget {
  const _Mini({required this.look, required this.on, required this.onTap});

  final RoomLook look;
  final bool on;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Press(
    onTap: onTap,
    selected: on,
    label: t(look.label),
    child: Container(
      foregroundDecoration: BoxDecoration(
        borderRadius: BorderRadius.circular(10),
        border: Border.all(
          color: on ? look.colors.accent : look.colors.line,
          width: on ? 3 : 2,
        ),
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(10),
        child: Stack(
          children: [
            Positioned.fill(child: RoomWall(look: look)),
            Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                SizedBox(
                  height: 84,
                  child: ShaderMask(
                    blendMode: BlendMode.dstIn,
                    shaderCallback: (box) => const LinearGradient(
                      begin: Alignment.topCenter,
                      end: Alignment.bottomCenter,
                      colors: [Colors.white, Color(0x00FFFFFF)],
                      stops: [0.45, 1],
                    ).createShader(box),
                    child: DecoratedBox(
                      decoration: BoxDecoration(
                        image: DecorationImage(
                          image: roomPicture('p436176'),
                          fit: BoxFit.cover,
                          colorFilter: look.heroFilter,
                        ),
                      ),
                    ),
                  ),
                ),
                Transform.translate(
                  offset: const Offset(0, -10),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 8),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        FittedBox(
                          fit: BoxFit.scaleDown,
                          child: Text(
                            t(look.label),
                            style: roomTitle(look, look.scenic ? 16 : 20),
                          ),
                        ),
                        Container(
                          width: 26,
                          height: 8,
                          margin: const EdgeInsets.symmetric(vertical: 7),
                          decoration: BoxDecoration(
                            color: look.colors.accent,
                            borderRadius: BorderRadius.circular(3),
                          ),
                        ),
                        Row(
                          children: [
                            for (final (i, id)
                                in const ['p436572', 'd68', 'p13200'].indexed) ...[
                              if (i > 0) const SizedBox(width: 4),
                              Expanded(
                                child: Framed(
                                  id: id,
                                  look: look,
                                  height: 36,
                                  pad: look.pad > 2 ? 2 : look.pad,
                                  panes: false,
                                ),
                              ),
                            ],
                          ],
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    ),
  );
}

/// The themes as a sheet over Home, with the way back to the classic look.
Future<void> pickRoomLook(BuildContext context, Settings settings) =>
    showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      useSafeArea: true,
      isScrollControlled: true,
      builder: (sheet) => ConstrainedBox(
        constraints: BoxConstraints(
          maxHeight: MediaQuery.sizeOf(sheet).height * 0.85,
        ),
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(20, 0, 20, 24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                t('Pick a theme'),
                style: Theme.of(sheet).textTheme.headlineMedium,
              ),
              RoomLooks(settings: settings),
              const SizedBox(height: 22),
              OutlinedButton(
                style: OutlinedButton.styleFrom(minimumSize: const Size(0, 50)),
                onPressed: () {
                  Navigator.of(sheet).pop();
                  settings.room = '';
                },
                child: Text(t('Back to the classic look')),
              ),
            ],
          ),
        ),
      ),
    );

/// The offer to try the screening room, on Today until it is answered.
class RoomInvite extends StatelessWidget {
  const RoomInvite({super.key, required this.settings});

  final Settings settings;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 16),
      child: Material(
        color: scheme.surfaceContainerLow,
        clipBehavior: Clip.antiAlias,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(20),
          side: BorderSide(color: scheme.outlineVariant),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const _InvitePicture(),
            Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    t('Try the screening room'),
                    style: Theme.of(context).textTheme.headlineSmall,
                  ),
                  const SizedBox(height: 8),
                  Text(_what()),
                  const SizedBox(height: 16),
                  Wrap(
                    spacing: 8,
                    children: [
                      FilledButton(
                        onPressed: () => _try(settings),
                        child: Text(t('Try it')),
                      ),
                      TextButton(
                        onPressed: () => settings.roomAsked = true,
                        child: Text(t('Not now')),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

void _try(Settings settings) {
  settings
    ..room = roomLooks.first.key
    ..roomAsked = true;
}

String _what() => t(
  'A new look with pictures instead of menus, in 15 themes. Everything you’ve saved stays put, and you can switch back any time.',
);

class _InvitePicture extends StatelessWidget {
  const _InvitePicture();

  @override
  Widget build(BuildContext context) => Image(
    image: roomPicture('p436176'),
    height: 130,
    fit: BoxFit.cover,
    alignment: const Alignment(0, -0.3),
    excludeFromSemantics: true,
  );
}

/// The screening room in Settings: on, off and which theme.
class RoomSettingsScreen extends StatelessWidget {
  const RoomSettingsScreen({super.key, required this.settings});

  final Settings settings;

  @override
  Widget build(BuildContext context) => GalleryScaffold(
    title: t('The screening room'),
    plain: true,
    body: ListenableBuilder(
      listenable: settings,
      builder: (context, _) => ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 32),
        children: roomLook(settings.room) == null
            ? [
                const ClipRRect(
                  borderRadius: BorderRadius.all(Radius.circular(16)),
                  child: _InvitePicture(),
                ),
                const SizedBox(height: 16),
                Text(_what()),
                const SizedBox(height: 16),
                FilledButton(
                  style: FilledButton.styleFrom(minimumSize: const Size(0, 50)),
                  onPressed: () => _try(settings),
                  child: Text(t('Try it')),
                ),
              ]
            : [
                OutlinedButton(
                  style: OutlinedButton.styleFrom(minimumSize: const Size(0, 50)),
                  onPressed: () => settings.room = '',
                  child: Text(t('Back to the classic look')),
                ),
                RoomLooks(settings: settings),
              ],
      ),
    ),
  );
}
