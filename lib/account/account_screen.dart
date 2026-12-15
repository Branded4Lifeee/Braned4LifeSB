import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../i18n/i18n.dart';
import '../ui/gallery.dart';
import 'account_service.dart';

/// The optional account, the same as on the website: sign in with a passkey,
/// sync that follows the reader, the name others see, passkeys and signed-in
/// devices, download and delete.
class AccountScreen extends StatefulWidget {
  const AccountScreen({super.key, required this.account});

  final Account account;

  @override
  State<AccountScreen> createState() => _AccountScreenState();
}

const _colours = [
  Color(0xFFC8A24A),
  Color(0xFF7FA7C9),
  Color(0xFF9CC08A),
  Color(0xFFD48A7B),
  Color(0xFFB49BD1),
  Color(0xFFE0B872),
  Color(0xFF7CC4B8),
  Color(0xFFC98FAE),
];

class _AccountScreenState extends State<AccountScreen> {
  final _name = TextEditingController();
  final _code = TextEditingController();
  bool _making = false;
  bool _adult = false;
  String? _error;
  String? _note;

  Account get account => widget.account;

  @override
  void initState() {
    super.initState();
    if (account.status == AccountStatus.unknown || account.signedIn) {
      account.load();
    }
  }

  @override
  void dispose() {
    _name.dispose();
    _code.dispose();
    super.dispose();
  }

  Future<void> _run(Future<void> Function() fn, [String? done]) async {
    setState(() {
      _error = null;
      _note = null;
    });
    try {
      await fn();
      if (mounted && done != null) setState(() => _note = done);
    } on AccountException catch (e) {
      if (mounted) setState(() => _error = t(e.message));
    } on Exception catch (e) {
      if (mounted) setState(() => _error = e.toString());
    }
  }

  Future<void> _rename(AccountInfo info) async {
    _name.text = info.name;
    final name = await showDialog<String>(
      context: context,
      builder: (dialog) => AlertDialog(
        title: Text(t('Your name')),
        content: TextField(
          controller: _name,
          autofocus: true,
          maxLength: 40,
          textCapitalization: TextCapitalization.words,
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialog).pop(),
            child: Text(t('Cancel')),
          ),
          TextButton(
            onPressed: () => Navigator.of(dialog).pop(_name.text),
            child: Text(t('Save')),
          ),
        ],
      ),
    );
    if (name != null && name.trim().length >= 2) {
      await _run(() => account.rename(name));
    }
  }

  Future<void> _delete() async {
    final sure = await showDialog<bool>(
      context: context,
      builder: (dialog) => AlertDialog(
        title: Text(t('Delete my account')),
        content: Text(
          t(
            'Deleting your account removes your name, passkeys and signed-in devices from the server straight away. Your notes are not part of the account and stay on your devices.',
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialog).pop(false),
            child: Text(t('Cancel')),
          ),
          TextButton(
            onPressed: () => Navigator.of(dialog).pop(true),
            child: Text(t('Delete my account')),
          ),
        ],
      ),
    );
    if (sure == true) {
      await _run(account.deleteAccount, t('Your account was deleted.'));
    }
  }

  Future<void> _download() => _run(() async {
    final text = await account.download();
    await Clipboard.setData(ClipboardData(text: text));
  }, t('Everything your account holds was copied, ready to paste and keep.'));

  String _date(int ms) {
    final d = DateTime.fromMillisecondsSinceEpoch(ms);
    return '${d.day}/${d.month}/${d.year}';
  }

  List<Widget> _signedOut(ThemeData theme) => [
    Text(
      t(
        'Optional. Everything in the app works without one. An account keeps your notes in sync on every device where you sign in, locked so only your devices can read them, and gives you a name to use with other readers.',
      ),
      style: theme.textTheme.bodyMedium,
    ),
    const SizedBox(height: 20),
    if (account.status == AccountStatus.unavailable)
      Text(t('Accounts are not ready yet.'))
    else if (_making) ...[
      TextField(
        controller: _name,
        maxLength: 40,
        textCapitalization: TextCapitalization.words,
        decoration: InputDecoration(
          labelText: t('Your name'),
          helperText: t(
            'Shown to people in the same groups. It can be a first name or a nickname.',
          ),
          helperMaxLines: 3,
        ),
      ),
      CheckboxListTile(
        contentPadding: EdgeInsets.zero,
        value: _adult,
        onChanged: (v) => setState(() => _adult = v ?? false),
        title: Text(t('I am 13 or older')),
        controlAffinity: ListTileControlAffinity.leading,
      ),
      Wrap(
        spacing: 8,
        children: [
          FilledButton(
            onPressed: account.busy || !_adult
                ? null
                : () => _run(() async {
                    await account.signUp(_name.text);
                    if (mounted) setState(() => _making = false);
                  }),
            child: Text(t('Make the account')),
          ),
          TextButton(
            onPressed: () => setState(() => _making = false),
            child: Text(t('Cancel')),
          ),
        ],
      ),
      const SizedBox(height: 8),
      Text(
        t(
          'Your phone will ask for its screen lock (fingerprint, face or PIN) to make a passkey. There is no password.',
        ),
        style: theme.textTheme.bodySmall,
      ),
    ] else ...[
      FilledButton.icon(
        icon: const Icon(Icons.key),
        label: Text(t('Sign in with a passkey')),
        onPressed: account.busy ? null : () => _run(account.signIn),
      ),
      const SizedBox(height: 8),
      OutlinedButton(
        onPressed: account.busy ? null : () => setState(() => _making = true),
        child: Text(t('Make an account')),
      ),
    ],
    const SizedBox(height: 12),
    Text(t('Signing in needs a connection.'), style: theme.textTheme.bodySmall),
  ];

  List<Widget> _sync(ThemeData theme) => switch (account.syncState) {
    AccountSync.linked => [
      GalleryRow(
        leading: const Icon(Icons.cloud_done_outlined),
        title: t('Sync'),
        under: t(
          'Your notes sync by themselves on every device where you sign in. They are locked so only your devices can read them.',
        ),
        line: false,
      ),
    ],
    AccountSync.off => [
      Text(
        t(
          'Sync your notes with this account, and they follow you to every device where you sign in. They are locked so only your devices can read them.',
        ),
      ),
      const SizedBox(height: 8),
      FilledButton(
        onPressed: account.busy
            ? null
            : () => _run(account.linkSync, t('Sync is on for this account.')),
        child: Text(t('Sync my notes with this account')),
      ),
    ],
    AccountSync.needCode => [
      Text(
        t(
          'This account already syncs from another device. Open it here with your passkey, or type the sync code from that device once.',
        ),
      ),
      const SizedBox(height: 8),
      FilledButton(
        onPressed: account.busy ? null : () => _run(account.unlockWithPasskey),
        child: Text(t('Open with my passkey')),
      ),
      const SizedBox(height: 8),
      TextField(
        controller: _code,
        textCapitalization: TextCapitalization.characters,
        autocorrect: false,
        decoration: InputDecoration(
          labelText: t('Sync code'),
          hintText: 'XXXXX-XXXXX-XXXXX-XXXXX-XXXXX',
        ),
      ),
      const SizedBox(height: 8),
      OutlinedButton(
        onPressed: account.busy
            ? null
            : () => _run(() async {
                await account.joinAccountSync(_code.text.trim());
                _code.clear();
              }, t('Joined. Everything from both devices is now on each.')),
        child: Text(t('Join')),
      ),
    ],
    AccountSync.unknown => [Text(t('Checking sync…'))],
  };

  List<Widget> _signedIn(ThemeData theme, AccountInfo info) => [
    Row(
      children: [
        CircleAvatar(
          radius: 24,
          backgroundColor: _colours[info.colour % _colours.length],
          child: Text(
            info.name.isEmpty ? '?' : info.name.characters.first.toUpperCase(),
            style: const TextStyle(
              color: Color(0xFF1B1712),
              fontWeight: FontWeight.w700,
              fontSize: 20,
            ),
          ),
        ),
        const SizedBox(width: 14),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(info.name, style: theme.textTheme.titleLarge),
              Text(
                t('Shown to people in the same groups.'),
                style: theme.textTheme.bodySmall,
              ),
            ],
          ),
        ),
      ],
    ),
    const SizedBox(height: 12),
    Wrap(
      spacing: 8,
      children: [
        for (var i = 0; i < _colours.length; i++)
          Semantics(
            label: fill(t('Colour {n}'), {'n': i + 1}),
            selected: info.colour == i,
            button: true,
            child: InkWell(
              customBorder: const CircleBorder(),
              onTap: account.busy
                  ? null
                  : () => _run(() => account.setColour(i)),
              child: Container(
                width: 36,
                height: 36,
                margin: const EdgeInsets.all(4),
                decoration: BoxDecoration(
                  color: _colours[i],
                  shape: BoxShape.circle,
                  border: info.colour == i
                      ? Border.all(color: theme.colorScheme.onSurface, width: 2)
                      : null,
                ),
              ),
            ),
          ),
      ],
    ),
    GalleryRow(
      leading: const Icon(Icons.edit_outlined),
      title: t('Change name or colour'),
      onTap: () => _rename(info),
    ),
    const SizedBox(height: 16),
    ..._sync(theme),
    const SizedBox(height: 24),
    Text(t('Passkeys'), style: theme.textTheme.titleSmall),
    for (final k in info.passkeys)
      GalleryRow(
        leading: const Icon(Icons.key),
        title: k.label,
        under: fill(t('Last used {when}'), {'when': _date(k.used)}),
        trailing: info.passkeys.length > 1
            ? IconButton(
                tooltip: t('Remove'),
                icon: const Icon(Icons.close),
                onPressed: account.busy
                    ? null
                    : () => _run(() => account.removePasskey(k.id)),
              )
            : const SizedBox.shrink(),
      ),
    GalleryRow(
      leading: const Icon(Icons.add),
      title: t('Add a passkey'),
      under: t(
        'Add one on each phone or computer you use, so losing one does not lock you out.',
      ),
      onTap: account.busy
          ? null
          : () => _run(account.addPasskey, t('Passkey added.')),
    ),
    const SizedBox(height: 24),
    Text(t('Signed-in devices'), style: theme.textTheme.titleSmall),
    for (final s in info.sessions)
      GalleryRow(
        leading: Icon(
          s.current ? Icons.smartphone : Icons.devices_other_outlined,
        ),
        title: s.current ? '${s.label} (${t('this device')})' : s.label,
        under: fill(t('Last used {when}'), {'when': _date(s.seen)}),
        trailing: TextButton(
          onPressed: account.busy
              ? null
              : () => _run(() => account.signOutDevice(s.id)),
          child: Text(t('Sign out')),
        ),
      ),
    const SizedBox(height: 24),
    GalleryRow(
      leading: const Icon(Icons.logout),
      title: t('Sign out'),
      onTap: account.busy ? null : () => _run(account.signOut),
    ),
    GalleryRow(
      leading: const Icon(Icons.download_outlined),
      title: t('Download my account'),
      onTap: account.busy ? null : _download,
    ),
    GalleryRow(
      leading: const Icon(Icons.delete_outline),
      title: t('Delete my account'),
      onTap: account.busy ? null : _delete,
    ),
  ];

  @override
  Widget build(BuildContext context) => GalleryScaffold(
    title: t('Account'),
    plain: true,
    body: ListenableBuilder(
      listenable: account,
      builder: (context, _) {
        final theme = Theme.of(context);
        final info = account.info;
        return ListView(
          padding: const EdgeInsets.fromLTRB(20, 12, 20, 32),
          children: [
            if (account.signedIn && info != null)
              ..._signedIn(theme, info)
            else
              ..._signedOut(theme),
            if (account.busy) ...[
              const SizedBox(height: 16),
              const LinearProgressIndicator(),
            ],
            if (_error case final error?) ...[
              const SizedBox(height: 16),
              Text(error, style: TextStyle(color: theme.colorScheme.error)),
            ],
            if (_note case final note?) ...[
              const SizedBox(height: 16),
              Text(note),
            ],
          ],
        );
      },
    ),
  );
}
