import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../i18n/i18n.dart';
import '../sync/sync_screen.dart';
import '../sync/sync_service.dart';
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

  /// How many Account pages are open, so a return from signing in with
  /// another site opens one only when none is.
  static int showing = 0;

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
  String? _given;

  Account get account => widget.account;

  @override
  void initState() {
    super.initState();
    if (account.status == AccountStatus.unknown || account.signedIn) {
      account.load();
    }
    account.loadEmailReady();
    account.loadSites();
    AccountScreen.showing++;
  }

  @override
  void dispose() {
    AccountScreen.showing--;
    _name.dispose();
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
            'Deleting your account removes your name, how you sign in, your signed-in devices and the notes saved in it from the server straight away. Notes on your devices stay there.',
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

  String _whenTime(int ms) {
    final d = DateTime.fromMillisecondsSinceEpoch(ms);
    return '${_date(ms)} ${d.hour}:${d.minute.toString().padLeft(2, '0')}';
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
        'Keep your notes on every device, write to friends and join groups. Reading and study need no account.',
      ),
      style: theme.textTheme.bodyLarge,
    ),
    const SizedBox(height: 20),
    if (account.status == AccountStatus.unavailable)
      Text(t('Accounts are not ready yet.'))
    else if (account.pendingName != null) ...[
      Text(t('Almost there. Choose the name others see.')),
      const SizedBox(height: 8),
      ..._nameFields(),
      Wrap(
        spacing: 8,
        children: [
          FilledButton(
            onPressed: account.busy || !_adult || _name.text.trim().length < 2
                ? null
                : () => _run(() => account.finishWithSite(_name.text)),
            child: Text(t('Create the account')),
          ),
          TextButton(onPressed: account.cancelFinish, child: Text(t('Cancel'))),
        ],
      ),
    ] else if (_emailStep != _EmailStep.none)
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
      for (final site in account.sites) ...[
        FilledButton.tonal(
          onPressed: account.busy
              ? null
              : () => _run(() => account.signInWith(site)),
          child: Text(
            fill(t('Continue with {site}'), {'site': siteNames[site] ?? site}),
          ),
        ),
        const SizedBox(height: 8),
      ],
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
    final sync = account.sync;
    final on = account.notesOn;
    final String under;
    if (!on) {
      under = t(
        'Off on this device. Your notes here are kept on this device only.',
      );
    } else if (sync.state == SyncState.syncing) {
      under = t('Saving…');
    } else if (sync.state == SyncState.failed ||
        sync.state == SyncState.offline) {
      under = t(sync.message);
    } else if (sync.mode == SyncMode.account && sync.last > 0) {
      under = fill(t('Saved in your account {when}.'), {
        'when': _whenTime(sync.last),
      });
    } else {
      under = t(
        'Notes, highlights, plans and prayers are saved in your account, so they are on every device where you sign in.',
      );
    }
    final children = <Widget>[
      SwitchListTile(
        contentPadding: EdgeInsets.zero,
        title: Text(t('Keep my notes in my account')),
        subtitle: Text(under),
        value: on,
        onChanged: account.busy ? null : (v) => _run(() => account.setNotes(v)),
      ),
      if (sync.joined > 0)
        Text(
          sync.joined == 1
              ? t(
                  'One note was changed on two devices before they synced. Both versions are kept, one under the other, so you can tidy them.',
                )
              : fill(
                  t(
                    '{n} notes were changed on two devices before they synced. Both versions are kept, one under the other, so you can tidy them.',
                  ),
                  {'n': '${sync.joined}'},
                ),
          style: TextStyle(color: theme.colorScheme.primary),
        ),
    ];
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
        trailing: info.waysIn > 1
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
        trailing: info.waysIn > 1
            ? TextButton(
                onPressed: account.busy
                    ? null
                    : () => _run(account.removeEmail),
                child: Text(t('Remove')),
              )
            : const SizedBox.shrink(),
      ),
    for (final o in info.sites)
      GalleryRow(
        leading: CircleAvatar(
          radius: 12,
          child: Text((siteNames[o.provider] ?? o.provider).characters.first),
        ),
        title: [siteNames[o.provider] ?? o.provider, ?o.email].join(' · '),
        under: fill(t('Last used {when}'), {'when': _date(o.used)}),
        trailing: info.waysIn > 1
            ? TextButton(
                onPressed: account.busy
                    ? null
                    : () =>
                          _run(() => account.removeSite(o.provider, o.subject)),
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
          for (final site in account.sites)
            if (!info.sites.any((o) => o.provider == site))
              OutlinedButton(
                onPressed: account.busy
                    ? null
                    : () => _run(() => account.signInWith(site, link: true)),
                child: Text(
                  fill(t('Add {site}'), {'site': siteNames[site] ?? site}),
                ),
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
        // A new account after another site: start from the name it gave.
        if (account.pendingName case final given? when given != _given) {
          _given = given;
          _name.text = given;
        }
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
            if (account.returnError case final error?) ...[
              const SizedBox(height: 16),
              Text(t(error), style: TextStyle(color: theme.colorScheme.error)),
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
