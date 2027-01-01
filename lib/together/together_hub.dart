/// The Together tab: reading with a friend, the group plans followed, and the
/// studies others shared. The same as the website's Together page.
library;

import 'package:flutter/material.dart';

import '../data/bible_repository.dart';
import '../data/user_data.dart';
import '../guide/guide.dart';
import '../i18n/i18n.dart';
import '../messages/messages_api.dart' show Unread;
import '../plans/group_plans.dart';
import '../plans_screen.dart';
import '../live/live_page.dart' show LiveHooks;
import '../settings.dart';
import '../study/my_studies.dart';
import '../study/studies_screen.dart';
import '../theme.dart';
import '../ui/cards.dart';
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
    this.unread,
    this.onMessages,
    this.onLive,
  });

  /// Unread messages, and opening Messages.
  final Unread? unread;
  final VoidCallback? onMessages;

  /// Opens Live together: rooms, groups and the whole church.
  final VoidCallback? onLive;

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
          TabHeader(title: t('Together')),
          if (onMessages case final open?)
            _MessagesCard(unread: unread, onTap: open),
          if (onLive case final open?)
            GalleryRow(
              leading: const Icon(Icons.sensors),
              title: t('Live together'),
              under: t(
                'Watch parties, sermons on every phone, game shows, the prayer hour',
              ),
              onTap: open,
            ),
          if (LiveHooks.open case final open?) ...[
            GalleryRow(
              leading: const Icon(Icons.church_outlined),
              title: t('Church directory and map'),
              under: t(
                'Every church, by name, by place or A to Z, and the way there',
              ),
              onTap: () => Guide.open?.call(context, 'riders/findchurch'),
            ),
            GalleryRow(
              leading: const Icon(Icons.ring_volume_outlined),
              title: t('Pray with me now'),
              under: t('One button rings the people you trust'),
              onTap: () => open('live/pray'),
            ),
            GalleryRow(
              leading: const Icon(Icons.volunteer_activism_outlined),
              title: t('Prayer pairs'),
              under: t('Someone to pray for, new each week'),
              onTap: () => open('live/pairs'),
            ),
          ],
          _FriendCard(onFriend: onFriend),
          _Label(t('Your groups')),
          if (groups.isEmpty)
            _Empty(
              t(
                'Share a reading plan with a church or small group, and everyone reads the same passages each day.',
              ),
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
              child: _Link(
                t('Start a group plan'),
                () => _open(context, _plans),
              ),
            ),
          ),
          _Label(t('Shared with you')),
          if (followed.isEmpty)
            _Empty(
              t(
                'Studies, lists and notes others send you by a branded4life.net link show here once you open them.',
              ),
            )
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
              child: _Link(t('Your studies'), () => _open(context, _studies)),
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
      child: SoftCard(
        lit: true,
        padding: const EdgeInsets.fromLTRB(20, 24, 20, 20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              t('Read with a friend'),
              style: TextStyle(fontFamily: headingFont(context), fontSize: 26),
            ),
            const SizedBox(height: 10),
            Divider(color: scheme.outlineVariant),
            const SizedBox(height: 10),
            Text(
              inRoom
                  ? friends == 0
                        ? t('Waiting for your friend to join.')
                        : fill(t('{n} reading with you'), {'n': friends})
                  : t(
                      'Open the same chapter and see each other’s highlights as you make them. Locked with your code, gone when you leave.',
                    ),
              style: TextStyle(
                color: scheme.onSurface.withValues(alpha: 0.85),
                height: 1.45,
                fontSize: 15,
              ),
            ),
            const SizedBox(height: 18),
            FilledButton(
              style: FilledButton.styleFrom(
                minimumSize: const Size.fromHeight(52),
                shape: const StadiumBorder(),
              ),
              onPressed: onFriend,
              child: Text(
                inRoom ? t('Back to reading') : t('Start reading together'),
                style: const TextStyle(
                  fontWeight: FontWeight.w700,
                  fontSize: 15,
                ),
              ),
            ),
            if (!inRoom) ...[
              const SizedBox(height: 10),
              OutlinedButton(
                style: OutlinedButton.styleFrom(
                  minimumSize: const Size.fromHeight(52),
                  shape: const StadiumBorder(),
                  foregroundColor: scheme.onSurface,
                  side: BorderSide(
                    color: scheme.onSurface.withValues(alpha: 0.3),
                  ),
                ),
                onPressed: onFriend,
                child: Text(
                  t('Join with a code'),
                  style: const TextStyle(
                    fontWeight: FontWeight.w700,
                    fontSize: 15,
                  ),
                ),
              ),
            ],
          ],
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
    padding: const EdgeInsets.fromLTRB(20, 32, 20, 12),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Semantics(
          header: true,
          child: Text(
            text,
            style: TextStyle(fontFamily: headingFont(context), fontSize: 23),
          ),
        ),
        const SizedBox(height: 8),
        Divider(color: Theme.of(context).colorScheme.outlineVariant),
      ],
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

/// Messages: groups and private conversations, with the unread count.
class _MessagesCard extends StatelessWidget {
  const _MessagesCard({required this.unread, required this.onTap});

  final Unread? unread;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final gold = theme.colorScheme.primary;
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 12),
      child: ListenableBuilder(
        listenable: unread ?? const AlwaysStoppedAnimation(0),
        builder: (context, _) {
          final n = unread?.count ?? 0;
          return Material(
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(22),
              side: BorderSide(color: gold.withValues(alpha: 0.45)),
            ),
            clipBehavior: Clip.antiAlias,
            child: Ink(
              decoration: BoxDecoration(
                gradient: RadialGradient(
                  center: Alignment.topLeft,
                  radius: 2,
                  colors: [
                    gold.withValues(alpha: 0.24),
                    theme.colorScheme.surfaceContainer,
                  ],
                ),
              ),
              child: InkWell(
                onTap: onTap,
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Row(
                    children: [
                      Container(
                        width: 48,
                        height: 48,
                        decoration: BoxDecoration(
                          color: gold,
                          borderRadius: BorderRadius.circular(16),
                          boxShadow: [
                            BoxShadow(
                              color: gold.withValues(alpha: 0.4),
                              blurRadius: 24,
                              offset: const Offset(0, 8),
                            ),
                          ],
                        ),
                        child: Icon(
                          Icons.forum_outlined,
                          color: theme.colorScheme.onPrimary,
                        ),
                      ),
                      const SizedBox(width: 14),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              t('Messages'),
                              style: theme.textTheme.titleLarge?.copyWith(
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            Text(
                              n > 0
                                  ? fill(t('{n} unread messages'), {'n': n})
                                  : t('Your groups and private conversations'),
                              style: TextStyle(
                                color: theme.colorScheme.onSurfaceVariant,
                              ),
                            ),
                          ],
                        ),
                      ),
                      if (n > 0)
                        Badge(
                          label: Text(n > 99 ? '99+' : '$n'),
                          backgroundColor: gold,
                          textColor: theme.colorScheme.onPrimary,
                          largeSize: 24,
                        ),
                    ],
                  ),
                ),
              ),
            ),
          );
        },
      ),
    );
  }
}

/// A gold link under a group, as the website's.
class _Link extends StatelessWidget {
  const _Link(this.text, this.onTap);

  final String text;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => TextButton(
    style: TextButton.styleFrom(
      padding: EdgeInsets.zero,
      minimumSize: const Size(48, 44),
    ),
    onPressed: onTap,
    child: Text(
      text,
      style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15),
    ),
  );
}
