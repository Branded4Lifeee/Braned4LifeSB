import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../i18n/i18n.dart';
import '../sync/sync_screen.dart';
import '../ui/gallery.dart';
import 'account_service.dart';

/// The Account page, the same as the website's: the optional account and sync
/// in one place. Signed out it offers to create an account or sign in, and
/// sync with a code for those who want no account. Signed in it shows the
/// name, one Sync switch, how you sign in, the devices signed in, and sign
/// out, download and delete.
class AccountScreen extends StatefulWidget {
  const AccountScreen({super.key, required this.account});

  final Account account;

  @override
  State<AccountScreen> createState() => _AccountScreenState();
}

/// The colours of the circle behind an account's initial, as on the website.
const accountColours = [
  Color(0xFFC8A24A),
  Color(0xFF7FA7C9),
  Color(0xFF9CC08A),
  Color(0xFFD48A7B),
  Color(0xFFB49BD1),
  Color(0xFFE0B872),
  Color(0xFF7CC4B8),
  Color(0xFFC98FAE),
];

/// The account's initial in its colour, or an empty person when signed out.
class AccountAvatar extends StatelessWidget {
  const AccountAvatar({super.key, required this.info, this.radius = 24});

  final AccountInfo? info;
  final double radius;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final info = this.info;
    if (info == null) {
      return CircleAvatar(
        radius: radius,
        backgroundColor: theme.colorScheme.surfaceContainerHighest,
        child: Icon(
          Icons.person_outline,
          color: theme.colorScheme.onSurfaceVariant,
        ),
      );
    }
    return CircleAvatar(
      radius: radius,
      backgroundColor: accountColours[info.colour % accountColours.length],
      child: Text(
        info.name.isEmpty ? '?' : info.name.characters.first.toUpperCase(),
        style: TextStyle(
          color: const Color(0xFF1B1712),
          fontWeight: FontWeight.w700,
          fontSize: radius * 0.85,
        ),
      ),
    );
  }
}

class _AccountScreenState extends State<AccountScreen> {
  final _name = TextEditingController();
  final _code = TextEditingController();
  final _email = TextEditingController();
  final _emailCode = TextEditingController();

  /// Signing in or adding an address with an email code: the address, then
  /// the code, then (for a new account) a name.
  _EmailStep _emailStep = _EmailStep.none;
  String _codeId = '';
  bool _creating = false;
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
    account.loadEmailReady();
  }

  @override
  void dispose() {
    _name.dispose();
    _code.dispose();
    _email.dispose();
    _emailCode.dispose();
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

  void _openSync() => Navigator.of(context).push<void>(
    MaterialPageRoute(builder: (_) => SyncScreen(sync: account.sync)),
  );

  Future<void> _edit(AccountInfo info) async {
    _name.text = info.name;
    var colour = info.colour;
    final save = await showDialog<bool>(
      context: context,
      builder: (dialog) => StatefulBuilder(
        builder: (dialog, setInner) => AlertDialog(
          title: Text(t('Your name')),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: _name,
                autofocus: true,
                maxLength: 40,
                textCapitalization: TextCapitalization.words,
              ),
              Wrap(
                spacing: 4,
                runSpacing: 4,
                children: [
                  for (var i = 0; i < accountColours.length; i++)
                    Semantics(
                      label: fill(t('Colour {n}'), {'n': i + 1}),
                      selected: colour == i,
                      button: true,
                      child: InkWell(
                        customBorder: const CircleBorder(),
                        onTap: () => setInner(() => colour = i),
                        child: Container(
                          width: 40,
                          height: 40,
                          decoration: BoxDecoration(
                            color: accountColours[i],
                            shape: BoxShape.circle,
                            border: colour == i
                                ? Border.all(
                                    color: Theme.of(
                                      dialog,
                                    ).colorScheme.onSurface,
                                    width: 2,
                                  )
                                : null,
                          ),
                        ),
                      ),
                    ),
                ],
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(dialog).pop(false),
              child: Text(t('Cancel')),
            ),
            TextButton(
              onPressed: () => Navigator.of(dialog).pop(true),
              child: Text(t('Save')),
            ),
          ],
        ),
      ),
    );
    if (save != true) return;
    await _run(() async {
      if (_name.text.trim() != info.name && _name.text.trim().length >= 2) {
        await account.rename(_name.text);
      }
      if (colour != info.colour) await account.setColour(colour);
    });
  }

  Future<void> _delete() async {
    final sure = await showDialog<bool>(
      context: context,
      builder: (dialog) => AlertDialog(
        title: Text(t('Delete my account')),
        content: Text(
          t(
            'Deleting your account removes your name, how you sign in and your signed-in devices from the server straight away. Your notes are not part of the account and stay on your devices.',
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

  void _closeEmail() => setState(() {
    _emailStep = _EmailStep.none;
    _emailCode.clear();
    _codeId = '';
  });

  Future<void> _sendCode() => _run(
    () async {
      _codeId = await account.sendEmailCode(_email.text.trim());
      _emailCode.clear();
      if (mounted) setState(() => _emailStep = _EmailStep.code);
    },
    fill(
      t(
        'A code is on its way to {email}. Check your spam folder if it does not come.',
      ),
      {'email': _email.text.trim()},
    ),
  );

  Future<void> _useCode() => _run(() async {
    if (account.signedIn) {
      await account.addEmail(_codeId, _emailCode.text);
      _closeEmail();
      return;
    }
    if (await account.signInWithCode(_codeId, _emailCode.text)) {
      _closeEmail();
    } else if (mounted) {
      setState(() => _emailStep = _EmailStep.name);
    }
  });

  Future<void> _makeWithCode() => _run(() async {
    await account.signInWithCode(
      _codeId,
      _emailCode.text,
      name: _name.text,
      adult: _adult,
    );
    _closeEmail();
  });

  List<Widget> _nameFields() => [
    TextField(
      controller: _name,
      maxLength: 40,
      textCapitalization: TextCapitalization.words,
      decoration: InputDecoration(
        labelText: t('Your name'),
        helperText: t(
          'Shown in groups and when reading with a friend. It can be a first name or a nickname.',
        ),
        helperMaxLines: 3,
      ),
      onChanged: (_) => setState(() {}),
    ),
    CheckboxListTile(
      contentPadding: EdgeInsets.zero,
      value: _adult,
      onChanged: (v) => setState(() => _adult = v ?? false),
      title: Text(t('I am 13 or older')),
      controlAffinity: ListTileControlAffinity.leading,
    ),
  ];

  List<Widget> _emailForm({required bool signingIn}) => switch (_emailStep) {
    _EmailStep.address => [
      TextField(
        controller: _email,
        keyboardType: TextInputType.emailAddress,
        autofillHints: const [AutofillHints.email],
        autocorrect: false,
        maxLength: 254,
        decoration: InputDecoration(labelText: t('Email')),
        onChanged: (_) => setState(() {}),
      ),
      Wrap(
        spacing: 8,
        children: [
          FilledButton(
            onPressed: account.busy || !_email.text.contains('@')
                ? null
                : _sendCode,
            child: Text(t('Send me a code')),
          ),
          TextButton(onPressed: _closeEmail, child: Text(t('Cancel'))),
        ],
      ),
    ],
    _EmailStep.code => [
      TextField(
        controller: _emailCode,
        keyboardType: TextInputType.number,
        autofillHints: const [AutofillHints.oneTimeCode],
        maxLength: 7,
        decoration: InputDecoration(
          labelText: t('The 6-digit code from the email'),
        ),
        onChanged: (_) => setState(() {}),
      ),
      Wrap(
        spacing: 8,
        children: [
          FilledButton(
            onPressed:
                account.busy ||
                    _emailCode.text.replaceAll(RegExp(r'\D'), '').length != 6
                ? null
                : _useCode,
            child: Text(signingIn ? t('Sign in') : t('Add this email')),
          ),
          OutlinedButton(
            onPressed: account.busy ? null : _sendCode,
            child: Text(t('Send a new code')),
          ),
          TextButton(onPressed: _closeEmail, child: Text(t('Cancel'))),
        ],
      ),
    ],
    _EmailStep.name => [
      Text(t('No account uses this email yet. Choose a name to make one.')),
      const SizedBox(height: 8),
      ..._nameFields(),
      Wrap(
        spacing: 8,
        children: [
          FilledButton(
            onPressed: account.busy || !_adult || _name.text.trim().length < 2
                ? null
                : _makeWithCode,
            child: Text(t('Create the account')),
          ),
          TextButton(onPressed: _closeEmail, child: Text(t('Cancel'))),
        ],
      ),
    ],
    _EmailStep.none => const [],
  };

  Widget _heading(ThemeData theme, String text) => Padding(
    padding: const EdgeInsets.only(top: 28, bottom: 4),
    child: Text(
      text.toUpperCase(),
      style: theme.textTheme.labelMedium?.copyWith(
        color: theme.colorScheme.primary,
        letterSpacing: 2,
        fontWeight: FontWeight.w600,
      ),
    ),
  );

  List<Widget> _signedOut(ThemeData theme) => [
    Text(
      t(
        'Keep your notes on every device, and use one name in groups. Everything works without an account.',
      ),
      style: theme.textTheme.bodyLarge,
    ),
    const SizedBox(height: 20),
    if (account.status == AccountStatus.unavailable)
      Text(t('Accounts are not ready yet.'))
    else if (_emailStep != _EmailStep.none)
      ..._emailForm(signingIn: true)
    else if (_creating) ...[
      ..._nameFields(),
      Wrap(
        spacing: 8,
        children: [
          FilledButton(
            onPressed: account.busy || !_adult || _name.text.trim().length < 2
                ? null
                : () => _run(() async {
                    await account.signUp(_name.text);
                    if (mounted) setState(() => _creating = false);
                  }),
            child: Text(t('Create the account')),
          ),
          TextButton(
            onPressed: () => setState(() => _creating = false),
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
      FilledButton(
        onPressed: account.busy ? null : () => setState(() => _creating = true),
        child: Text(t('Create an account')),
      ),
      const SizedBox(height: 8),
      OutlinedButton(
        onPressed: account.busy ? null : () => _run(account.signIn),
        child: Text(t('Sign in')),
      ),
      const SizedBox(height: 8),
      Text(
        t(
          'Uses your phone or computer’s screen lock (a passkey). No password.',
        ),
        style: theme.textTheme.bodySmall,
      ),
      if (account.emailReady)
        Align(
          alignment: AlignmentDirectional.centerStart,
          child: TextButton(
            style: TextButton.styleFrom(padding: EdgeInsets.zero),
            onPressed: account.busy
                ? null
                : () => setState(() => _emailStep = _EmailStep.address),
            child: Text(t('Use an email code instead')),
          ),
        ),
    ],
    _heading(theme, t('Without an account')),
    GalleryRow(
      leading: const Icon(Icons.sync),
      title: t('Sync with a code'),
      under: account.sync.on
          ? t('Synced with a code')
          : t('Link your devices by typing a code'),
      onTap: _openSync,
    ),
  ];

  Widget _syncCard(ThemeData theme, AccountInfo info) {
    final on = account.sync.on;
    final children = <Widget>[];
    if (account.syncState == AccountSync.off && info.passkeys.isEmpty && !on) {
      children.addAll([
        Text(t('Sync'), style: theme.textTheme.titleMedium),
        const SizedBox(height: 4),
        Text(
          t(
            'Add a passkey to this account and your notes follow you to every device where you sign in, locked so only your devices can read them.',
          ),
        ),
        const SizedBox(height: 8),
        FilledButton(
          onPressed: account.busy
              ? null
              : () => _run(account.addPasskey, t('Passkey added.')),
          child: Text(t('Add a passkey')),
        ),
        TextButton(
          onPressed: _openSync,
          child: Text(t('Sync with a code instead')),
        ),
      ]);
    } else {
      final needCode = !on && account.syncState == AccountSync.needCode;
      children.add(
        SwitchListTile(
          contentPadding: EdgeInsets.zero,
          title: Text(t('Sync')),
          subtitle: Text(
            on
                ? t(
                    'Notes, highlights, plans and prayers follow you to every device where you sign in. Locked so only your devices can read them.',
                  )
                : t(
                    'Off on this device. Turn it on and your notes follow you to every device where you sign in.',
                  ),
          ),
          value: on,
          onChanged: account.busy || needCode
              ? null
              : (v) => v
                    ? _run(account.linkSync, t('Sync is on for this account.'))
                    : _run(
                        () async => account.sync.turnOffHere(),
                        t(
                          'Sync is off on this device. Your other devices keep syncing.',
                        ),
                      ),
        ),
      );
      if (needCode) {
        children.addAll([
          Text(
            t(
              'This account already syncs from another device. Open it here with your passkey, or type the sync code from that device once.',
            ),
          ),
          if (info.passkeys.isNotEmpty) ...[
            const SizedBox(height: 8),
            FilledButton(
              onPressed: account.busy
                  ? null
                  : () => _run(account.unlockWithPasskey),
              child: Text(t('Open with my passkey')),
            ),
          ],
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
        ]);
      }
      if (on) {
        children.add(
          Align(
            alignment: AlignmentDirectional.centerStart,
            child: TextButton(
              style: TextButton.styleFrom(padding: EdgeInsets.zero),
              onPressed: _openSync,
              child: Text(t('Sync code and options')),
            ),
          ),
        );
      }
    }
    return Card.outlined(
      margin: const EdgeInsets.only(top: 16),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: children,
        ),
      ),
    );
  }

  List<Widget> _signedIn(ThemeData theme, AccountInfo info) => [
    Row(
      children: [
        AccountAvatar(info: info),
        const SizedBox(width: 14),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(info.name, style: theme.textTheme.titleLarge),
              Text(
                t('Shown in groups and when reading with a friend.'),
                style: theme.textTheme.bodySmall,
              ),
            ],
          ),
        ),
        TextButton(
          onPressed: account.busy ? null : () => _edit(info),
          child: Text(t('Edit')),
        ),
      ],
    ),
    _syncCard(theme, info),
    _heading(theme, t('How you sign in')),
    for (final k in info.passkeys)
      GalleryRow(
        leading: const Icon(Icons.key),
        title: '${t('Passkey')} · ${k.label}',
        under: fill(t('Last used {when}'), {'when': _date(k.used)}),
        trailing: info.passkeys.length > 1 || info.email != null
            ? TextButton(
                onPressed: account.busy
                    ? null
                    : () => _run(() => account.removePasskey(k.id)),
                child: Text(t('Remove')),
              )
            : const SizedBox.shrink(),
      ),
    if (info.email case final email?)
      GalleryRow(
        leading: const Icon(Icons.mail_outline),
        title: email,
        under: t('Email code, for when your passkey is not with you'),
        trailing: info.passkeys.isNotEmpty
            ? TextButton(
                onPressed: account.busy
                    ? null
                    : () => _run(account.removeEmail),
                child: Text(t('Remove')),
              )
            : const SizedBox.shrink(),
      ),
    const SizedBox(height: 8),
    if (_emailStep != _EmailStep.none)
      ..._emailForm(signingIn: false)
    else ...[
      Wrap(
        spacing: 8,
        children: [
          OutlinedButton(
            onPressed: account.busy
                ? null
                : () => _run(account.addPasskey, t('Passkey added.')),
            child: Text(t('Add a passkey')),
          ),
          if (info.email == null && account.emailReady)
            OutlinedButton(
              onPressed: account.busy
                  ? null
                  : () => setState(() => _emailStep = _EmailStep.address),
              child: Text(t('Add an email')),
            ),
        ],
      ),
      Text(
        t(
          'Add a passkey on each phone or computer you use, or an email, so losing one does not lock you out.',
        ),
        style: theme.textTheme.bodySmall,
      ),
    ],
    _heading(theme, t('Signed in on')),
    for (final s in info.sessions)
      GalleryRow(
        leading: Icon(
          s.current ? Icons.smartphone : Icons.devices_other_outlined,
        ),
        title: s.current ? '${s.label} (${t('this device')})' : s.label,
        under: fill(t('Last used {when}'), {'when': _date(s.seen)}),
        trailing: s.current
            ? const SizedBox.shrink()
            : TextButton(
                onPressed: account.busy
                    ? null
                    : () => _run(() => account.signOutDevice(s.id)),
                child: Text(t('Sign out')),
              ),
      ),
    const SizedBox(height: 24),
    Wrap(
      spacing: 8,
      runSpacing: 8,
      children: [
        OutlinedButton(
          onPressed: account.busy ? null : () => _run(account.signOut),
          child: Text(t('Sign out')),
        ),
        OutlinedButton(
          onPressed: account.busy ? null : _download,
          child: Text(t('Download my data')),
        ),
        OutlinedButton(
          style: OutlinedButton.styleFrom(
            foregroundColor: theme.colorScheme.error,
          ),
          onPressed: account.busy ? null : _delete,
          child: Text(t('Delete account')),
        ),
      ],
    ),
  ];

  @override
  Widget build(BuildContext context) => GalleryScaffold(
    title: t('Account'),
    plain: true,
    body: ListenableBuilder(
      listenable: Listenable.merge([account, account.sync]),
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
            const SizedBox(height: 16),
            Text(
              t('Signing in and sync need a connection.'),
              style: theme.textTheme.bodySmall,
            ),
          ],
        );
      },
    ),
  );
}

enum _EmailStep { none, address, code, name }
