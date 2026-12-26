import '../study/studies_screen.dart';
import 'package:flutter/material.dart';

import '../app_info_screen.dart';
import '../data/backup_actions.dart';
import '../data/bible_repository.dart';
import '../data/user_data.dart';
import '../device/device.dart';
import '../device/note_lock.dart';
import '../guide/guide.dart';
import '../home_widgets/home_widgets.dart';
import '../home_widgets/looks_screen.dart';
import '../i18n/i18n.dart';
import '../kids/kids_home.dart';
import '../lists/lists_screen.dart';
import '../marks_screen.dart';
import 'reading_map_screen.dart';
import 'your_year_screen.dart';
import '../prayer/prayer_journal_screen.dart';
import '../plans_screen.dart';
import '../study/mark_bar.dart';
import '../study/sermons_screen.dart';
import '../church/church_screen.dart';
import '../account/account_screen.dart';
import 'accessibility_screen.dart';
import 'settings_list.dart';
import '../account/account_service.dart';
import '../sync/sync_service.dart';
import '../reader/display_sheet.dart';
import '../report/report_sheet.dart';
import '../room/looks.dart';
import '../room/looks_picker.dart';
import '../settings.dart';
import '../siege/support_card.dart';
import '../ui/access.dart' show Power;
import '../ui/cards.dart';
import '../ui/gallery.dart';
import '../update/updates.dart';

/// What belongs to the reader: marks, lists, plans, downloads and the app's
/// own settings.
class MineScreen extends StatelessWidget {
  const MineScreen({
    super.key,
    required this.repository,
    required this.settings,
    required this.userData,
    required this.onGo,
    this.onListen,
    this.downloads,
    this.passOn,
    this.homeWidgets,
    this.onTour,
    this.onLeaderTour,
    this.updates,
    this.sync,
    this.account,
  });

  final BibleRepository repository;
  final Settings settings;
  final UserData userData;
  final ValueChanged<Passage> onGo;

  /// Reads a list aloud.
  final void Function(List<Passage> entries)? onListen;

  /// The offline downloads page; null where nothing can be downloaded.
  final WidgetBuilder? downloads;

  /// Giving the app and its downloads to another phone; null where the phone
  /// can't.
  final WidgetBuilder? passOn;

  /// Null where there are no home screen widgets.
  final HomeWidgets? homeWidgets;

  /// Walks through the app again.
  final VoidCallback? onTour;

  /// Walks someone who leads a group through what helps them.
  final VoidCallback? onLeaderTour;

  final Updates? updates;

  /// Sync between devices; null where it is not offered.
  final Sync? sync;

  /// The optional account; null where it is not offered.
  final Account? account;

  Future<void> _open(BuildContext context, WidgetBuilder page) async {
    final picked = await Navigator.of(
      context,
    ).push<Passage>(MaterialPageRoute(builder: page));
    if (picked != null && context.mounted) onGo(picked);
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: Listenable.merge([
      settings,
      userData,
      NoteLock.open,
      ?account,
      ?sync,
    ]),
    builder: (context, _) {
      final marks = userData.recent(3);
      final hide = NoteLock.hides(settings, DeviceScope.of(context));
      return SingleChildScrollView(
        padding: const EdgeInsets.only(bottom: 16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            TabHeader(
              title: t('You'),
              view: 'mine',
              trailing: IconButton(
                  tooltip: t('Settings'),
                  iconSize: 28,
                  icon: const Icon(Icons.settings_outlined),
                  onPressed: () => Navigator.of(
                    context,
                  ).push<void>(MaterialPageRoute(builder: settingsPage)),
                ),
            ),
            if (account case final account?) _profile(context, account),
            _stats(context),
            YouTabs(
                sections: [
                  (
                    msg('Notes'),
                    [
                      GalleryRow(
                        leading: const Icon(Icons.bookmark_border),
                        title: t('Notes and highlights'),
                        under: t('What you marked and wrote'),
                        onTap: () => _open(
                          context,
                          (_) => MarksScreen(
                            repository: repository,
                            userData: userData,
                            settings: settings,
                          ),
                        ),
                      ),
                      GalleryRow(
                        leading: const Icon(Icons.playlist_play),
                        title: t('Reading lists'),
                        under: t('Your own verses and books'),
                        onTap: () => _open(
                          context,
                          (_) => ListsScreen(
                            repository: repository,
                            userData: userData,
                            settings: settings,
                            onListen: onListen,
                          ),
                        ),
                      ),
                    ],
                  ),
                  (
                    msg('Plans'),
                    [
                      GalleryRow(
                        leading: const Icon(Icons.calendar_month_outlined),
                        title: t('Reading plans'),
                        under: t('Plans, your own plan and a daily reminder'),
                        onTap: () => _open(
                          context,
                          (_) => PlansScreen(
                            repository: repository,
                            settings: settings,
                            userData: userData,
                          ),
                        ),
                      ),
                      GalleryRow(
                        leading: const Icon(Icons.grid_view_outlined),
                        title: t('Your Bible at a glance'),
                        under: t('Every chapter, lit as you read it'),
                        onTap: () => _open(
                          context,
                          (_) => ReadingMapScreen(
                            repository: repository,
                            settings: settings,
                            userData: userData,
                          ),
                        ),
                      ),
                    ],
                  ),
                  (
                    msg('Prayer'),
                    [
                      GalleryRow(
                        leading: const Icon(Icons.volunteer_activism_outlined),
                        title: t('Prayer journal'),
                        under: t(
                          'What you pray for, with verses and answered days',
                        ),
                        onTap: () => _open(
                          context,
                          (_) => PrayerJournalScreen(
                            repository: repository,
                            settings: settings,
                          ),
                        ),
                      ),
                      GalleryRow(
                        leading: const Icon(Icons.edit_note),
                        title: t('Sermon notes'),
                        under: t('Notes for a sermon or study'),
                        onTap: () => _open(
                          context,
                          (_) => SermonsScreen(
                            repository: repository,
                            settings: settings,
                          ),
                        ),
                      ),
                      GalleryRow(
                        leading: const Icon(Icons.church_outlined),
                        title: t('Church mode'),
                        under: t(
                          'Plan the order of service, put it on the projector and share it with the church',
                        ),
                        onTap: () => _open(
                          context,
                          (_) => ChurchScreen(
                            repository: repository,
                            settings: settings,
                          ),
                        ),
                      ),
                    ],
                  ),
                  (
                    msg('Studies'),
                    [
                      GalleryRow(
                        leading: const Icon(Icons.school_outlined),
                        title: t('Your studies'),
                        under: t('Your notes or a theme as a study to share'),
                        onTap: () => _open(
                          context,
                          (_) => StudiesScreen(
                            repository: repository,
                            settings: settings,
                            userData: userData,
                          ),
                        ),
                      ),
                      GalleryRow(
                        leading: const Icon(Icons.insights_outlined),
                        title: t('Your year'),
                        under: t('What you read, learned and wrote this year'),
                        onTap: () => _open(
                          context,
                          (_) => YourYearScreen(
                            repository: repository,
                            userData: userData,
                            settings: settings,
                          ),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            if (marks.isNotEmpty) ...[
              Padding(
                padding: const EdgeInsets.fromLTRB(20, 24, 20, 8),
                child: Text(
                  t('Marked lately'),
                  style: Theme.of(context).textTheme.titleLarge,
                ),
              ),
              for (final (passage, mark) in marks)
                GalleryRow(
                  leading: Icon(
                    mark.note.isNotEmpty
                        ? Icons.sticky_note_2_outlined
                        : mark.bookmarked
                        ? Icons.bookmark
                        : Icons.circle,
                    color: mark.highlight == null
                        ? null
                        : highlightColors[mark.highlight!].withAlpha(255),
                  ),
                  title:
                      '${repository.book(passage.book).name} '
                      '${passage.chapter}:${passage.verse}',
                  under: mark.note.isEmpty || hide
                      ? repository.verseText(passage)
                      : mark.note,
                  onTap: () => onGo(passage),
                ),
            ],
          ],
        ),
      );
    },
  );

  /// Every setting on one page, behind the gear, with a search over it.
  Widget settingsPage(BuildContext context) => GalleryScaffold(
    title: t('Settings'),
    plain: true,
    body: ListenableBuilder(
      listenable: Listenable.merge([
        settings,
        Guide.changes,
        ?sync,
        ?account,
      ]),
      builder: (context, _) => SettingsList(
        head: SupportCard(page: settings.supportPage),
        groups: _groups(context),
      ),
    ),
  );

  List<SettingsGroup> _groups(BuildContext context) {
    final guide = Guide.now.value;
    SettingsRow row(
      IconData icon,
      String title,
      String under,
      VoidCallback onTap, {
      String also = '',
      Key? key,
    }) => (
      words: '$title $under $also',
      row: GalleryRow(
        key: key,
        leading: Icon(icon),
        title: title,
        under: under,
        onTap: onTap,
      ),
    );
    SettingsRow flip(
      IconData icon,
      String title,
      String under,
      bool value,
      ValueChanged<bool> set,
    ) => (
      words: '$title $under',
      row: SwitchListTile(
        secondary: Icon(icon),
        title: Text(title),
        subtitle: Text(under),
        value: value,
        onChanged: set,
      ),
    );
    return [
      (
        title: t('Look and reading'),
        rows: [
          row(
            Icons.text_fields,
            t('Text and colors'),
            t('Size, letters, light or dark'),
            () => showModalBottomSheet<void>(
              context: context,
              showDragHandle: true,
              isScrollControlled: true,
              useSafeArea: true,
              builder: (_) => DisplaySheet(
                settings: settings,
                translations: repository.translations,
                repository: repository,
              ),
            ),
          ),
          row(
            Icons.accessibility_new,
            t('Accessibility'),
            settings.allAccess
                ? t('All on')
                : t('Easier reading, larger text, contrast, calm motion'),
            () => _open(context, (_) => AccessibilityScreen(settings: settings)),
            key: const ValueKey('accessibility'),
          ),
          row(
            Icons.movie_filter_outlined,
            t('The screening room'),
            switch (roomLook(settings.room)) {
              final look? => t(look.label),
              null => t('A new look, in 15 themes'),
            },
            () => _open(context, (_) => RoomSettingsScreen(settings: settings)),
            key: const ValueKey('screening-room'),
          ),
          (
            words: '${t('Language')} ${languages.map((l) => l.$2).join(' ')}',
            row: _language(context),
          ),
          (words: t('Kids mode'), row: KidsModeTile(settings: settings)),
        ],
      ),
      if (guide != null)
        (
          title: t('For you'),
          rows: [
            row(
              Icons.favorite_outline,
              g(guide.ask.title),
              switch (guide.pathOf(settings.why)) {
                final path? => g(path.title),
                null => t('Today puts these pages first.'),
              },
              () => _why(context, guide),
            ),
            row(
              Icons.visibility_outlined,
              t('Rooms you see in Explore'),
              t(
                'Turn off what you don’t need. Nothing is deleted, and Search still finds it.',
              ),
              () => _open(context, (_) => HideRoomsScreen(settings: settings)),
            ),
            if (onTour case final tour?)
              row(
                Icons.school_outlined,
                t('Take the tour again'),
                t('Five short stops, picked for what you came for.'),
                tour,
                also: t('How to use the app'),
              ),
            if (onLeaderTour case final tour?)
              row(
                Icons.groups_outlined,
                g(guide.leader.title),
                g(guide.leader.under),
                tour,
              ),
          ],
        ),
      (
        title: t('Keep it safe'),
        rows: [
          if (account case final account?)
            row(
              Icons.account_circle_outlined,
              t('Account and sync'),
              account.signedIn
                  ? '${account.info?.name ?? ''} · ${sync?.mode == SyncMode.account ? t('notes saved') : t('notes on this device')}'
                  : sync?.on == true
                  ? t('Synced with a code')
                  : t('Not signed in'),
              () => _openAccount(context, account),
            ),
          (
            words:
                '${t('Back up and restore')} ${t('Keep a copy of your notes, lists and plans')}',
            row: _backUp(context),
          ),
          (words: t('Lock my notes'), row: _lock(context)),
          for (final view in const [
            'easy/lock',
            'easy/safe',
            'easy/gone',
            'easy/bells',
          ])
            if (guide?.leaf(view) case final page?)
              row(
                page.icon,
                page.title,
                page.under,
                () => Guide.open?.call(context, view),
              ),
        ],
      ),
      (
        title: t('Data and battery'),
        rows: [
          if (downloads case final page?)
            row(
              Icons.download_for_offline_outlined,
              t('Offline downloads'),
              t('Pictures and voices, kept on your phone'),
              () => _open(context, page),
              key: const ValueKey('downloads'),
            ),
          if (guide?.leaf('easy/offline') case final page?)
            row(
              page.icon,
              page.title,
              page.under,
              () => Guide.open?.call(context, page.view),
            ),
          flip(
            Icons.data_saver_on_outlined,
            t('Low data'),
            t('No large pictures. Nothing plays or downloads until you tap it.'),
            settings.lowData,
            (on) => settings.lowData = on,
          ),
          flip(
            Icons.battery_saver_outlined,
            t('Easy on the battery'),
            t('Under 20 percent, nothing moves and dark looks turn true black.'),
            settings.saver,
            (on) {
              settings.saver = on;
              Power.look(settings, DeviceScope.of(context));
            },
          ),
        ],
      ),
      (
        title: t('The app'),
        rows: [
          if (homeWidgets case final homeWidgets?)
            row(
              Icons.widgets_outlined,
              t('Home screen widgets'),
              t('Choose a look and add one'),
              () => _open(
                context,
                (_) => WidgetLooksScreen(
                  settings: settings,
                  homeWidgets: homeWidgets,
                ),
              ),
            ),
          if (passOn case final page?)
            row(
              Icons.phonelink_ring_outlined,
              t('Give this app to someone'),
              t('Phone to phone, with no internet'),
              () => _open(context, page),
            ),
          row(
            Icons.report_problem_outlined,
            t('Something’s wrong'),
            t('Tell us what broke'),
            () => openReport(context),
          ),
          row(
            Icons.info_outline,
            t('About'),
            t('Version, updates and sources'),
            () => _open(context, (_) => AppInfoScreen(updates: updates)),
          ),
        ],
      ),
    ];
  }

  /// What brought the reader here, which puts three pages first on Today.
  Future<void> _why(BuildContext context, Guide guide) async {
    final picked = await showModalBottomSheet<String>(
      context: context,
      showDragHandle: true,
      useSafeArea: true,
      isScrollControlled: true,
      builder: (sheet) => SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            for (final (key, title) in [
              for (final path in guide.paths) (path.key, g(path.title)),
              ('', t('None of these')),
            ])
              ListTile(
                title: Text(title),
                trailing: key == settings.why ? const Icon(Icons.check) : null,
                onTap: () => Navigator.of(sheet).pop(key),
              ),
          ],
        ),
      ),
    );
    if (picked != null) settings.why = picked;
  }

  /// How far the reader has come, in a line.
  void _openAccount(BuildContext context, Account account) =>
      Navigator.of(context).push<void>(
        MaterialPageRoute(builder: (_) => AccountScreen(account: account)),
      );

  /// Who is signed in, at the top of Yours; signed out, what an account is for.
  Widget _profile(BuildContext context, Account account) {
    final theme = Theme.of(context);
    final info = account.signedIn ? account.info : null;
    final syncing = sync?.on == true || sync?.mode == SyncMode.account;
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 8),
      child: Material(
        color: theme.colorScheme.surfaceContainer,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(18),
          side: BorderSide(color: theme.colorScheme.outlineVariant),
        ),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: () => _openAccount(context, account),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 8, 12),
            child: Row(
              children: [
                AccountAvatar(info: info, radius: 23),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        info?.name ?? t('Your notes, on every device'),
                        style: theme.textTheme.titleMedium,
                      ),
                      const SizedBox(height: 2),
                      Row(
                        children: [
                          if (info != null) ...[
                            Icon(
                              Icons.circle,
                              size: 8,
                              color: syncing
                                  ? theme.colorScheme.primary
                                  : theme.colorScheme.outline,
                            ),
                            const SizedBox(width: 6),
                          ],
                          Expanded(
                            child: Text(
                              info != null
                                  ? (sync?.mode == SyncMode.account
                                        ? t('Notes saved in your account')
                                        : t('Notes on this device only'))
                                  : syncing
                                  ? t('Synced with a code')
                                  : t(
                                      'Optional account · Saved on this device',
                                    ),
                              style: theme.textTheme.bodySmall,
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
                const Icon(Icons.chevron_right),
              ],
            ),
          ),
        ),
      ),
    );
  }

  /// What has been done so far, as three boxes like the website's.
  Widget _stats(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final marks = userData.all();
    final read = userData.chaptersRead().length;
    final notes = marks.where((each) => each.$2.note.isNotEmpty).length;
    final lit = marks.where((each) => each.$2.highlight != null).length;
    Widget box(int n, String label) => Expanded(
      child: SoftCard(
        lit: true,
        padding: const EdgeInsets.fromLTRB(8, 18, 8, 16),
        child: Semantics(
          label: '$n $label',
          child: ExcludeSemantics(
            child: Column(
              children: [
                Text(
                  '$n',
                  style: TextStyle(
                    fontFamily: 'Spectral',
                    fontSize: 38,
                    height: 1,
                    color: scheme.primary,
                    fontFeatures: const [FontFeature.tabularFigures()],
                  ),
                ),
                const SizedBox(height: 8),
                Text(
                  label,
                  textAlign: TextAlign.center,
                  maxLines: 2,
                  style: TextStyle(
                    fontSize: 13,
                    color: scheme.onSurfaceVariant,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 20),
      child: IntrinsicHeight(
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            box(read, read == 1 ? t('chapter read') : t('chapters read')),
            const SizedBox(width: 10),
            box(notes, notes == 1 ? t('note') : t('notes')),
            const SizedBox(width: 10),
            box(lit, lit == 1 ? t('highlight') : t('highlights')),
          ],
        ),
      ),
    );
  }

  /// The language of the menus.
  Widget _language(BuildContext context) {
    final chosen = settings.language;
    final name = chosen.isEmpty
        ? t('Same as the phone')
        : languages.firstWhere((l) => l.$1 == chosen).$2;
    return GalleryRow(
      leading: const Icon(Icons.translate),
      title: t('Language'),
      under:
          '$name. ${t('Menus only: the Bible text keeps its own language.')}',
      onTap: () async {
        final picked = await showModalBottomSheet<String>(
          context: context,
          showDragHandle: true,
          useSafeArea: true,
          builder: (sheet) => SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                for (final (code, own) in [
                  ('', t('Same as the phone')),
                  ...languages,
                ])
                  ListTile(
                    title: Text(own),
                    trailing: code == chosen ? const Icon(Icons.check) : null,
                    onTap: () => Navigator.of(sheet).pop(code),
                  ),
              ],
            ),
          ),
        );
        if (picked == null || picked == chosen) return;
        settings.language = picked;
        await switchMenus(picked);
      },
    );
  }

  /// Lock my notes, where the phone can ask for its own lock.
  Widget _lock(BuildContext context) {
    final device = DeviceScope.of(context);
    if (device == null) return const SizedBox.shrink();
    return SwitchListTile(
      secondary: const Icon(Icons.lock_outline),
      title: Text(t('Lock my notes')),
      subtitle: Text(t('Ask for your fingerprint or screen lock first')),
      value: settings.lockNotes,
      onChanged: (value) async {
        final messenger = ScaffoldMessenger.of(context);
        if (!await device.canLock()) {
          messenger.showSnackBar(
            SnackBar(
              content: Text(t('Set a screen lock on your phone first.')),
            ),
          );
          return;
        }
        // Turning it on or off both need the owner of the phone.
        if (await NoteLock.ask(device)) settings.lockNotes = value;
      },
    );
  }

  Widget _backUp(BuildContext context) {
    final device = DeviceScope.of(context);
    return GalleryRow(
      leading: const Icon(Icons.settings_backup_restore),
      title: t('Back up and restore'),
      under: t('Keep a copy of your notes, lists and plans'),
      onTap: () async {
        final messenger = ScaffoldMessenger.of(context);
        final how = await showModalBottomSheet<BackupWay>(
          context: context,
          showDragHandle: true,
          useSafeArea: true,
          builder: (sheet) => SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                for (final how in BackupWay.values)
                  if (device != null || !how.needsDevice)
                    ListTile(
                      title: Text(how.title),
                      onTap: () => Navigator.of(sheet).pop(how),
                    ),
              ],
            ),
          ),
        );
        if (how == null) return;
        await runBackup(messenger, how, userData, settings, device);
      },
    );
  }
}

/// The four parts of You, as tabs, so the page is short: notes, plans,
/// prayer and studies. The last one picked stays picked while the app runs.
class YouTabs extends StatefulWidget {
  const YouTabs({super.key, required this.sections});

  /// Each tab's name (a message key) and its rows.
  final List<(String, List<Widget>)> sections;

  static var _last = 0;

  @override
  State<YouTabs> createState() => _YouTabsState();
}

class _YouTabsState extends State<YouTabs> {
  var _at = YouTabs._last;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final at = _at.clamp(0, widget.sections.length - 1);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 8),
          child: DecoratedBox(
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(28),
              border: Border.all(color: scheme.outlineVariant),
              color: scheme.surfaceContainerLow,
            ),
            child: Padding(
              padding: const EdgeInsets.all(4),
              child: Row(
                children: [
                  for (final (i, (name, _)) in widget.sections.indexed)
                    Expanded(
                      child: Semantics(
                        selected: i == at,
                        button: true,
                        child: InkWell(
                          borderRadius: BorderRadius.circular(24),
                          onTap: () => setState(() => _at = YouTabs._last = i),
                          child: AnimatedContainer(
                            duration: const Duration(milliseconds: 180),
                            height: 44,
                            alignment: Alignment.center,
                            decoration: BoxDecoration(
                              borderRadius: BorderRadius.circular(24),
                              color: i == at ? scheme.primary : null,
                            ),
                            child: Text(
                              t(name),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(
                                fontWeight: FontWeight.w600,
                                color: i == at
                                    ? scheme.onPrimary
                                    : scheme.onSurfaceVariant,
                              ),
                            ),
                          ),
                        ),
                      ),
                    ),
                ],
              ),
            ),
          ),
        ),
        ...widget.sections[at].$2,
      ],
    );
  }
}
