/// The Together tab: reading with a friend, the group plans followed, and the
/// studies others shared. The same as the website's Together page.
library;

import 'package:flutter/material.dart';

import '../data/bible_repository.dart';
import '../data/user_data.dart';
import '../i18n/i18n.dart';
import '../plans/group_plans.dart';
import '../plans_screen.dart';
import '../settings.dart';
import '../study/my_studies.dart';
import '../study/studies_screen.dart';
import '../theme.dart';
import '../ui/gallery.dart';
import 'together.dart';

class TogetherHub extends StatelessWidget {
  const TogetherHub({
    super.key,
    required this.repository,
    required this.settings,
    required this.userData,
    required this.onGo,
    required this.onFriend,
  });

  final BibleRepository repository;
  final Settings settings;
  final UserData userData;
  final ValueChanged<Passage> onGo;

  /// Opens the reader with the sheet for reading with a friend.
  final VoidCallback onFriend;

  Future<void> _open(BuildContext context, WidgetBuilder page) async {
    final picked = await Navigator.of(
      context,
    ).push<Passage>(MaterialPageRoute(builder: page));
    if (picked != null && context.mounted) onGo(picked);
  }

  Widget _plans(BuildContext _) => PlansScreen(
    repository: repository,
    settings: settings,
    userData: userData,
  );

  Widget _studies(BuildContext _) => StudiesScreen(
    repository: repository,
    settings: settings,
    userData: userData,
  );

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: Listenable.merge([settings, together]),
    builder: (context, _) {
      final groups = [
        for (final plan in settings.ownPlans)
          if (plan.key.startsWith(groupKey(''))) plan,
      ];
      final followed = [
        for (final study in studiesOf(settings))
          if (study.followed) study,
      ];
      return ListView(
        padding: EdgeInsets.zero,
        children: [
          TabHeader(title: t('Together'), art: heroArt(92)),
          _FriendCard(onFriend: onFriend),
          _Label(t('Groups')),
          if (groups.isEmpty)
            _Empty(
              t('Read a plan with your church or friends, a day at a time.'),
            )
          else
            for (final (i, plan) in groups.indexed)
              GalleryRow(
                line: i > 0,
                leading: const Icon(Icons.groups_outlined),
                title: plan.title,
                under: fill(t('{n} days'), {'n': plan.days}),
                trailing: _Readers(plan.key.substring(groupKey('').length)),
                onTap: () => _open(context, _plans),
              ),
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 8, 20, 0),
            child: Align(
              alignment: Alignment.centerLeft,
              child: TextButton.icon(
                onPressed: () => _open(context, _plans),
                icon: const Icon(Icons.add),
                label: Text(t('Start a group plan')),
              ),
            ),
          ),
          _Label(t('Shared with you')),
          if (followed.isEmpty)
            _Empty(t('Studies friends share with you show here.'))
          else
            for (final (i, study) in followed.indexed)
              GalleryRow(
                line: i > 0,
                leading: const Icon(Icons.school_outlined),
                title: study.title,
                under: fill(t('{n} steps'), {'n': study.steps.length}),
                onTap: () => _open(
                  context,
                  (_) => StudyReadScreen(
                    repository: repository,
                    settings: settings,
                    id: study.id,
                  ),
                ),
              ),
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 8, 20, 32),
            child: Align(
              alignment: Alignment.centerLeft,
              child: TextButton.icon(
                onPressed: () => _open(context, _studies),
                icon: const Icon(Icons.school_outlined),
                label: Text(t('Your studies')),
              ),
            ),
          ),
        ],
      );
    },
  );
}

/// Reading with a friend: who is in the room, or a way to start one.
class _FriendCard extends StatelessWidget {
  const _FriendCard({required this.onFriend});

  final VoidCallback onFriend;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final inRoom = together.inRoom;
    final friends = together.friends.length;
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 8),
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: scheme.surfaceContainerLow,
          borderRadius: BorderRadius.circular(20),
          border: Border.all(color: scheme.outlineVariant),
        ),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 18, 20, 18),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Icon(Icons.people_alt_outlined, color: scheme.primary),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      t('Read with a friend'),
                      style: TextStyle(
                        fontFamily: headingFont(context),
                        fontSize: 22,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              Text(
                inRoom
                    ? friends == 0
                          ? t('Waiting for your friend to join.')
                          : fill(t('{n} reading with you'), {'n': friends})
                    : t(
                        'Open the same chapter on two phones and see where each other is reading.',
                      ),
                style: TextStyle(color: scheme.onSurfaceVariant, height: 1.4),
              ),
              const SizedBox(height: 14),
              FilledButton.icon(
                onPressed: onFriend,
                icon: Icon(inRoom ? Icons.menu_book : Icons.person_add_alt),
                label: Text(inRoom ? t('Back to reading') : t('Start or join')),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// How many follow a group plan, once the count arrives.
class _Readers extends StatefulWidget {
  const _Readers(this.id);

  final String id;

  @override
  State<_Readers> createState() => _ReadersState();
}

class _ReadersState extends State<_Readers> {
  late final counts = groupCounts(widget.id);

  @override
  Widget build(BuildContext context) => FutureBuilder(
    future: counts,
    builder: (context, snap) {
      final counts = snap.data;
      return Text(
        counts == null ? '' : fill(t('{n} reading'), {'n': counts.readers}),
        style: TextStyle(
          fontSize: 13,
          color: Theme.of(context).colorScheme.onSurfaceVariant,
        ),
      );
    },
  );
}

class _Label extends StatelessWidget {
  const _Label(this.text);

  final String text;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.fromLTRB(20, 24, 20, 6),
    child: Semantics(
      header: true,
      child: Text(
        text.toUpperCase(),
        style: TextStyle(
          fontSize: 12,
          letterSpacing: 1.6,
          fontWeight: FontWeight.w600,
          color: Theme.of(context).colorScheme.primary,
        ),
      ),
    ),
  );
}

class _Empty extends StatelessWidget {
  const _Empty(this.text);

  final String text;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(horizontal: 20),
    child: Text(
      text,
      style: TextStyle(
        color: Theme.of(context).colorScheme.onSurfaceVariant,
        height: 1.4,
      ),
    ),
  );
}
