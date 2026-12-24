import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../i18n/i18n.dart';
import '../messages/messages_api.dart' show Unread;
import 'looks.dart';

/// The four places of the screening room, along the foot of the page.
class RoomNav extends StatelessWidget {
  const RoomNav({
    super.key,
    required this.look,
    required this.index,
    required this.onChanged,
    this.counts,
  });

  final RoomLook look;

  /// The place that is open, from 0 to 3.
  final int index;
  final ValueChanged<int> onChanged;

  /// Unread messages, shown on Home, where Messages has its poster.
  final Unread? counts;

  static final _places = [
    (msg('Home'), Icons.home_outlined, Icons.home),
    (msg('Bible'), Icons.menu_book_outlined, Icons.menu_book),
    (msg('Search'), Icons.search, Icons.search),
    (msg('You'), Icons.person_outline, Icons.person),
  ];

  @override
  Widget build(BuildContext context) {
    final colors = look.colors;
    return DecoratedBox(
      decoration: BoxDecoration(
        color: look.tabs.isEmpty ? colors.base : null,
        gradient: look.tabs.isEmpty
            ? null
            : LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                colors: look.tabs,
              ),
        image: look.key == 'scene-woods'
            ? const DecorationImage(
                image: AssetImage('assets/room/wood.webp'),
                repeat: ImageRepeat.repeat,
                scale: 900 / 520,
              )
            : null,
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          // The line on its edge; one color, or five panes of glass.
          SizedBox(
            height: 2,
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                for (final color
                    in look.edge.isEmpty ? [colors.line] : look.edge)
                  Expanded(child: ColoredBox(color: color)),
              ],
            ),
          ),
          SafeArea(
            top: false,
            minimum: const EdgeInsets.only(bottom: 6),
            child: Material(
              type: MaterialType.transparency,
              child: Row(
                children: [
                  for (final (i, (label, icon, lit)) in _places.indexed)
                    Expanded(
                      child: Semantics(
                        selected: i == index,
                        button: true,
                        child: InkResponse(
                          onTap: () {
                            HapticFeedback.selectionClick();
                            onChanged(i);
                          },
                          child: Padding(
                            padding: const EdgeInsets.fromLTRB(4, 8, 4, 4),
                            child: Column(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                _icon(
                                  Icon(
                                    i == index ? lit : icon,
                                    size: 26,
                                    color: i == index
                                        ? colors.accent
                                        : colors.muted,
                                  ),
                                  i == 0 ? counts : null,
                                ),
                                const SizedBox(height: 3),
                                Text(
                                  t(label),
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: TextStyle(
                                    fontSize: 13,
                                    fontWeight: i == index
                                        ? FontWeight.w700
                                        : FontWeight.w500,
                                    color: i == index
                                        ? colors.accent
                                        : colors.muted,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                    ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _icon(Widget icon, Unread? counts) => counts == null
      ? icon
      : ListenableBuilder(
          listenable: counts,
          builder: (context, _) => Badge.count(
            count: counts.count,
            isLabelVisible: counts.count > 0,
            backgroundColor: look.colors.accent,
            textColor: look.colors.base,
            child: icon,
          ),
        );
}
