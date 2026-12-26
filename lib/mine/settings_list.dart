import 'package:flutter/material.dart';

import '../guide/guide.dart';
import '../i18n/i18n.dart';
import '../settings.dart';
import '../ui/cards.dart';
import '../ui/gallery.dart';

/// One setting, with the words it is found by.
typedef SettingsRow = ({String words, Widget row});
typedef SettingsGroup = ({String title, List<SettingsRow> rows});

/// All the settings under a few headings, and a field that finds one.
class SettingsList extends StatefulWidget {
  const SettingsList({super.key, required this.head, required this.groups});

  /// Shown while nothing is being looked for.
  final Widget head;
  final List<SettingsGroup> groups;

  @override
  State<SettingsList> createState() => _SettingsListState();
}

class _SettingsListState extends State<SettingsList> {
  final _field = TextEditingController();

  @override
  void dispose() {
    _field.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final asked = plain(_field.text).split(' ').where((w) => w.isNotEmpty);
    bool fits(String words) {
      final all = plain(words);
      return asked.every(all.contains);
    }

    final groups = [
      for (final group in widget.groups)
        (
          title: group.title,
          rows: [
            for (final each in group.rows)
              if (fits('${group.title} ${each.words}')) each.row,
          ],
        ),
    ];
    return ListView(
      padding: const EdgeInsets.only(bottom: 24),
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 4, 16, 12),
          child: TextField(
            controller: _field,
            onChanged: (_) => setState(() {}),
            textInputAction: TextInputAction.search,
            decoration: InputDecoration(
              prefixIcon: const Icon(Icons.search),
              hintText: t('Find a setting'),
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(20),
              ),
              suffixIcon: _field.text.isEmpty
                  ? null
                  : IconButton(
                      tooltip: t('Clear'),
                      icon: const Icon(Icons.close),
                      onPressed: () => setState(_field.clear),
                    ),
            ),
          ),
        ),
        if (asked.isEmpty) widget.head,
        if (groups.every((group) => group.rows.isEmpty))
          Padding(
            padding: const EdgeInsets.all(24),
            child: Text(t('No setting has that word.')),
          ),
        for (final group in groups)
          if (group.rows.isNotEmpty) ...[
            CardHeading(group.title),
            ...group.rows,
          ],
      ],
    );
  }
}

/// The sections of Explore, each to be shown or not.
class HideRoomsScreen extends StatelessWidget {
  const HideRoomsScreen({super.key, required this.settings});

  final Settings settings;

  @override
  Widget build(BuildContext context) => GalleryScaffold(
    title: t('Rooms you see in Explore'),
    plain: true,
    body: ListenableBuilder(
      listenable: Listenable.merge([settings, Guide.changes]),
      builder: (context, _) {
        final hidden = settings.hiddenRooms;
        return ListView(
          padding: const EdgeInsets.only(bottom: 24),
          children: [
            for (final door in Guide.now.value?.doors ?? const <Door>[])
              ExpansionTile(
                title: Text(g(door.title)),
                children: [
                  for (final section in door.sections)
                    SwitchListTile(
                      title: Text(g(section.title)),
                      value: !hidden.contains('${door.key}.${section.key}'),
                      onChanged: (on) =>
                          settings.hideRoom('${door.key}.${section.key}', !on),
                    ),
                ],
              ),
          ],
        );
      },
    ),
  );
}
