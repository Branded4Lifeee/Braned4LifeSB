/// Messages, as on the website: the list of groups and private conversations,
/// and the ways to start one (a new group, an invite link, someone's message
/// link, your own message link). Needs an account.
library;

import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../account/account_screen.dart';
import '../account/account_service.dart';
import '../device/device.dart';
import '../i18n/i18n.dart';
import 'conversation_screen.dart';
import 'messages_api.dart';

/// The colours of the circle behind an account's initial, as the website's.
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

Color colourOf(int i) => accountColours[i.clamp(0, accountColours.length - 1)];

String initialOf(String name) {
  final s = name.trim();
  return s.isEmpty ? '?' : String.fromCharCode(s.runes.first).toUpperCase();
}

String whenText(BuildContext context, DateTime at) {
  final now = DateTime.now();
  final local = MaterialLocalizations.of(context);
  return at.year == now.year && at.month == now.month && at.day == now.day
      ? local.formatTimeOfDay(TimeOfDay.fromDateTime(at))
      : local.formatShortMonthDay(at);
}

String errorText(Object e) =>
    e is MessagesException ? t(e.message) : t('That did not work. Try again.');

/// Shares [link] with the phone's share sheet, or copies it.
Future<void> shareLink(BuildContext context, String link) async {
  final device = DeviceScope.of(context);
  final messenger = ScaffoldMessenger.of(context);
  if (device != null) {
    try {
      await device.share(link);
      return;
    } on Object {
      // Copied below instead.
    }
  }
  await Clipboard.setData(ClipboardData(text: link));
  messenger.showSnackBar(SnackBar(content: Text(t('Copied'))));
}

class Avatar extends StatelessWidget {
  const Avatar({
    super.key,
    required this.name,
    this.colour = 0,
    this.group = false,
    this.size = 48,
  });

  final String name;
  final int colour;
  final bool group;
  final double size;

  @override
  Widget build(BuildContext context) {
    final gold = Theme.of(context).colorScheme.primary;
    return Container(
      width: size,
      height: size,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        shape: group ? BoxShape.rectangle : BoxShape.circle,
        borderRadius: group ? BorderRadius.circular(size / 3) : null,
        color: group ? null : colourOf(colour),
        gradient: group
            ? LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [Color.lerp(gold, Colors.white, 0.3)!, gold],
              )
            : null,
      ),
      child: Text(
        initialOf(name),
        style: TextStyle(
          color: const Color(0xFF1A1408),
          fontWeight: FontWeight.w800,
          fontSize: size * 0.4,
        ),
      ),
    );
  }
}

class MessagesScreen extends StatefulWidget {
  const MessagesScreen({
    super.key,
    required this.account,
    this.api,
    this.unread,
    this.link,
    this.every = const Duration(seconds: 20),
  });

  final Account account;
  final MessagesApi? api;

  /// The count on Together, brought up to date as conversations are read.
  final Unread? unread;

  /// A messages link this screen was opened with: ('join', code), ('u', code)
  /// or ('c', id).
  final (String, String)? link;
  final Duration every;

  @override
  State<MessagesScreen> createState() => _MessagesScreenState();
}

class _MessagesScreenState extends State<MessagesScreen> {
  late final MessagesApi api =
      widget.api ?? SiteMessages(widget.account.settings);
  List<Summary> convos = [];
  bool loaded = false;
  String problem = '';
  Timer? _timer;
  (String, String)? _link;

  @override
  void initState() {
    super.initState();
    _link = widget.link;
    widget.account.addListener(_accountChanged);
    _start();
  }

  @override
  void dispose() {
    _timer?.cancel();
    widget.account.removeListener(_accountChanged);
    super.dispose();
  }

  void _accountChanged() {
    if (!mounted) return;
    setState(() {});
    if (widget.account.signedIn && _timer == null) _start();
  }

  void _start() {
    if (!widget.account.signedIn) return;
    _pull();
    _timer = Timer.periodic(widget.every, (_) => _pull());
    if (_link case final link?) {
      _link = null;
      WidgetsBinding.instance.addPostFrameCallback((_) => _openLink(link));
    }
  }

  Future<void> _pull() async {
    try {
      final got = await api.inbox();
      if (!mounted) return;
      setState(() {
        convos = got.convos;
        loaded = true;
        problem = '';
      });
      widget.unread?.refresh();
    } on Object catch (e) {
      if (!mounted) return;
      setState(() {
        if (!loaded) problem = errorText(e);
        loaded = true;
      });
    }
  }

  Future<void> _open(String id, {bool? call}) async {
    await Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => ConversationScreen(
          api: api,
          id: id,
          callOnOpen: call,
          onOpenOther: (other) => _replace(other),
        ),
      ),
    );
    _pull();
  }

  /// From a conversation to another (a member's private conversation).
  void _replace(String id) {
    Navigator.of(context).pushReplacement(
      MaterialPageRoute<void>(
        builder: (_) => ConversationScreen(
          api: api,
          id: id,
          onOpenOther: (other) => _replace(other),
        ),
      ),
    );
  }

  Future<void> _openLink((String, String) link) async {
    final (kind, code) = link;
    if (kind == 'c' || kind == 'call' || kind == 'video') {
      await _open(code, call: kind == 'c' ? null : kind == 'video');
      return;
    }
    if (kind == 'u') {
      try {
        final id = await api.directByCode(code);
        if (mounted) await _open(id);
      } on Object catch (e) {
        _say(errorText(e));
      }
      return;
    }
    try {
      final group = await api.peek(code);
      if (!mounted) return;
      if (group.member) {
        await _open(group.id);
        return;
      }
      final yes = await showDialog<bool>(
        context: context,
        builder: (context) => AlertDialog(
          title: Text(group.title),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                t('You are invited').toUpperCase(),
                style: TextStyle(
                  color: Theme.of(context).colorScheme.primary,
                  letterSpacing: 2,
                  fontSize: 12,
                ),
              ),
              if (group.about.isNotEmpty) ...[
                const SizedBox(height: 12),
                Text(group.about),
              ],
              const SizedBox(height: 12),
              Text(fill(t('{n} members'), {'n': group.members})),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(context).pop(false),
              child: Text(t('Not now')),
            ),
            FilledButton(
              onPressed: () => Navigator.of(context).pop(true),
              child: Text(t('Join the group')),
            ),
          ],
        ),
      );
      if (yes != true) return;
      final id = await api.join(code);
      if (mounted) await _open(id);
    } on Object catch (e) {
      _say(errorText(e));
    }
  }

  void _say(String text) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(text)));
  }

  Future<String?> _ask({
    required String title,
    required String label,
    String hint = '',
    String? note,
    String? second,
    String go = 'Open',
  }) async {
    final first = TextEditingController();
    final other = TextEditingController();
    final result = await showModalBottomSheet<String>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (context) => Padding(
        padding: EdgeInsets.fromLTRB(
          20,
          0,
          20,
          20 + MediaQuery.viewInsetsOf(context).bottom,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(title, style: Theme.of(context).textTheme.headlineSmall),
            const SizedBox(height: 16),
            TextField(
              controller: first,
              autofocus: true,
              maxLength: second == null ? null : 60,
              textCapitalization: second == null
                  ? TextCapitalization.none
                  : TextCapitalization.sentences,
              decoration: InputDecoration(
                labelText: label,
                hintText: hint,
                border: const OutlineInputBorder(),
              ),
            ),
            if (second != null) ...[
              const SizedBox(height: 8),
              TextField(
                controller: other,
                minLines: 2,
                maxLines: 4,
                maxLength: 300,
                textCapitalization: TextCapitalization.sentences,
                decoration: InputDecoration(
                  labelText: second,
                  border: const OutlineInputBorder(),
                ),
              ),
            ],
            if (note != null) ...[
              const SizedBox(height: 8),
              Text(note, style: Theme.of(context).textTheme.bodySmall),
            ],
            const SizedBox(height: 16),
            FilledButton(
              onPressed: () {
                if (first.text.trim().isEmpty) return;
                Navigator.of(context).pop(
                  second == null
                      ? first.text.trim()
                      : '${first.text.trim()}\n${other.text.trim()}',
                );
              },
              child: Text(t(go)),
            ),
          ],
        ),
      ),
    );
    // After the sheet has finished closing, which still shows the fields.
    Future.delayed(const Duration(seconds: 1), () {
      first.dispose();
      other.dispose();
    });
    return result;
  }

  Future<void> _newGroup() async {
    final got = await _ask(
      title: t('New group'),
      label: t('Name'),
      hint: t('Tuesday Bible study'),
      second: t('About the group (if you like)'),
      note: t(
        'You get an invite link to share. Anyone with it can join, and you can make a new one at any time.',
      ),
      go: msg('Make the group'),
    );
    if (got == null) return;
    final at = got.indexOf('\n');
    try {
      final made = await api.makeGroup(
        got.substring(0, at),
        got.substring(at + 1),
      );
      await _pull();
      if (mounted) await _open(made.id);
    } on Object catch (e) {
      _say(errorText(e));
    }
  }

  Future<void> _paste({required bool group}) async {
    final got = await _ask(
      title: group ? t('Join a group') : t('Message someone'),
      label: group ? t('Invite link') : t('Their message link'),
      hint: group
          ? 'branded4life.net/StudyBible/messages/join/…'
          : 'branded4life.net/StudyBible/messages/u/…',
      note: group
          ? null
          : t(
              'Ask them for the link under Your message link. People in your groups can be messaged from the group’s member list.',
            ),
    );
    if (got == null) return;
    final code = codeFrom(got);
    if (code == null) {
      _say(t('Paste the whole link, or the code at its end.'));
      return;
    }
    await _openLink((group ? 'join' : 'u', code));
  }

  Future<void> _myLink() async {
    String code;
    try {
      code = await api.myLink();
    } on Object catch (e) {
      _say(errorText(e));
      return;
    }
    if (!mounted) return;
    await showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      builder: (context) => StatefulBuilder(
        builder: (context, setSheet) => Padding(
          padding: const EdgeInsets.fromLTRB(20, 0, 20, 24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                t('Your message link'),
                style: Theme.of(context).textTheme.headlineSmall,
              ),
              const SizedBox(height: 8),
              Text(
                t(
                  'Anyone with this link can send you a private message. So can people in your groups. No one else can find you.',
                ),
              ),
              const SizedBox(height: 16),
              Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: Theme.of(
                    context,
                  ).colorScheme.primary.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(14),
                ),
                child: SelectableText(
                  messageLink(code),
                  style: const TextStyle(fontFamily: 'monospace'),
                ),
              ),
              const SizedBox(height: 16),
              Row(
                children: [
                  Expanded(
                    child: FilledButton.icon(
                      onPressed: () => shareLink(context, messageLink(code)),
                      icon: const Icon(Icons.share_outlined),
                      label: Text(t('Share the link')),
                    ),
                  ),
                  const SizedBox(width: 8),
                  OutlinedButton(
                    onPressed: () async {
                      final sure = await _confirm(
                        context,
                        t('Make a new link? The old one stops working.'),
                        t('New link'),
                      );
                      if (!sure) return;
                      try {
                        final fresh = await api.myLink(fresh: true);
                        setSheet(() => code = fresh);
                      } on Object catch (e) {
                        _say(errorText(e));
                      }
                    },
                    child: Text(t('New link')),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _blocked() async {
    List<Person> people;
    try {
      people = await api.blocked();
    } on Object catch (e) {
      _say(errorText(e));
      return;
    }
    if (!mounted) return;
    await showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      builder: (context) => StatefulBuilder(
        builder: (context, setSheet) => Padding(
          padding: const EdgeInsets.fromLTRB(20, 0, 20, 24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                t('Blocked people'),
                style: Theme.of(context).textTheme.headlineSmall,
              ),
              const SizedBox(height: 8),
              if (people.isEmpty)
                Text(t('You have not blocked anyone.'))
              else
                for (final p in people)
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    leading: Avatar(name: p.name, colour: p.colour, size: 36),
                    title: Text(p.name),
                    trailing: OutlinedButton(
                      onPressed: () async {
                        try {
                          await api.block(p.id, on: false);
                          setSheet(() => people.remove(p));
                        } on Object catch (e) {
                          _say(errorText(e));
                        }
                      },
                      child: Text(t('Unblock')),
                    ),
                  ),
            ],
          ),
        ),
      ),
    );
    _pull();
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final gold = theme.colorScheme.primary;
    final signedIn = widget.account.signedIn;
    return Scaffold(
      appBar: AppBar(
        title: Text(t('Messages')),
        flexibleSpace: DecoratedBox(
          decoration: BoxDecoration(
            gradient: RadialGradient(
              center: Alignment.topLeft,
              radius: 2.4,
              colors: [gold.withValues(alpha: 0.22), Colors.transparent],
            ),
          ),
        ),
      ),
      body: !signedIn
          ? _Gate(
              onSignIn: () => Navigator.of(context).push(
                MaterialPageRoute<void>(
                  builder: (_) => AccountScreen(account: widget.account),
                ),
              ),
            )
          : RefreshIndicator(
              onRefresh: _pull,
              child: ListView(
                padding: const EdgeInsets.fromLTRB(16, 8, 16, 32),
                children: [
                  Text(
                    t(
                      'Talk with your groups, and privately with friends. Pray for each other as you go.',
                    ),
                    style: theme.textTheme.bodyLarge?.copyWith(
                      color: theme.colorScheme.onSurfaceVariant,
                    ),
                  ),
                  const SizedBox(height: 16),
                  GridView.count(
                    crossAxisCount: 2,
                    shrinkWrap: true,
                    physics: const NeverScrollableScrollPhysics(),
                    mainAxisSpacing: 10,
                    crossAxisSpacing: 10,
                    childAspectRatio: 1.45,
                    children: [
                      _Action(
                        icon: Icons.group_add_outlined,
                        title: t('New group'),
                        under: t('Make one and invite people by link'),
                        onTap: _newGroup,
                      ),
                      _Action(
                        icon: Icons.login,
                        title: t('Join a group'),
                        under: t('Paste an invite link'),
                        onTap: () => _paste(group: true),
                      ),
                      _Action(
                        icon: Icons.mail_outline,
                        title: t('Message someone'),
                        under: t('Paste their message link'),
                        onTap: () => _paste(group: false),
                      ),
                      _Action(
                        icon: Icons.link,
                        title: t('Your message link'),
                        under: t('Give it to friends so they can write to you'),
                        onTap: _myLink,
                      ),
                    ],
                  ),
                  const SizedBox(height: 16),
                  if (problem.isNotEmpty)
                    Text(
                      problem,
                      style: TextStyle(color: theme.colorScheme.error),
                    )
                  else if (!loaded)
                    const Padding(
                      padding: EdgeInsets.all(24),
                      child: Center(child: CircularProgressIndicator()),
                    )
                  else if (convos.isEmpty)
                    Padding(
                      padding: const EdgeInsets.all(16),
                      child: Text(
                        t(
                          'No conversations yet. Start a group for your church or small group, or send a friend your message link.',
                        ),
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          color: theme.colorScheme.onSurfaceVariant,
                        ),
                      ),
                    )
                  else
                    for (final c in convos)
                      _ConvoRow(convo: c, onTap: () => _open(c.id)),
                  Align(
                    alignment: Alignment.centerLeft,
                    child: TextButton(
                      onPressed: _blocked,
                      child: Text(t('Blocked people')),
                    ),
                  ),
                ],
              ),
            ),
    );
  }
}

Future<bool> _confirm(BuildContext context, String text, String yes) async =>
    await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        content: Text(text),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: Text(t('Cancel')),
          ),
          TextButton(
            onPressed: () => Navigator.of(context).pop(true),
            child: Text(yes),
          ),
        ],
      ),
    ) ==
    true;

/// Asks before something that cannot be taken back.
Future<bool> confirmAction(BuildContext context, String text, String yes) =>
    _confirm(context, text, yes);

class _Gate extends StatelessWidget {
  const _Gate({required this.onSignIn});

  final VoidCallback onSignIn;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return ListView(
      padding: const EdgeInsets.all(24),
      children: [
        const SizedBox(height: 24),
        Icon(Icons.forum_outlined, size: 56, color: theme.colorScheme.primary),
        const SizedBox(height: 16),
        Text(
          t('Messages need an account'),
          style: theme.textTheme.headlineSmall,
        ),
        const SizedBox(height: 8),
        Text(
          t(
            'So a message reaches a person, not a device. Your notes stay yours: an account only shows your name to people you talk with.',
          ),
        ),
        const SizedBox(height: 20),
        FilledButton(
          onPressed: onSignIn,
          child: Text(t('Sign in or make an account')),
        ),
      ],
    );
  }
}

class _Action extends StatelessWidget {
  const _Action({
    required this.icon,
    required this.title,
    required this.under,
    required this.onTap,
  });

  final IconData icon;
  final String title;
  final String under;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final gold = theme.colorScheme.primary;
    return Material(
      color: theme.colorScheme.surfaceContainer,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(18),
        side: BorderSide(color: theme.colorScheme.outlineVariant),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: 34,
                height: 34,
                decoration: BoxDecoration(
                  color: gold.withValues(alpha: 0.2),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Icon(icon, size: 20, color: gold),
              ),
              const Spacer(),
              Text(
                title,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: theme.textTheme.titleSmall?.copyWith(
                  fontWeight: FontWeight.w700,
                ),
              ),
              Text(
                under,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: theme.textTheme.bodySmall?.copyWith(
                  color: theme.colorScheme.onSurfaceVariant,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _ConvoRow extends StatelessWidget {
  const _ConvoRow({required this.convo, required this.onTap});

  final Summary convo;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final gold = theme.colorScheme.primary;
    final c = convo;
    final lit = c.unread > 0 && !c.muted;
    final who = c.lastMine
        ? '${t('You')}: '
        : c.group
        ? '${c.lastFrom}: '
        : '';
    final preview = c.blocked
        ? t('Blocked')
        : c.lastText != null
        ? '$who${c.lastPrayer ? '🙏 ' : ''}${c.lastText}'
        : c.group
        ? fill(t('{n} members'), {'n': c.members})
        : t('Say hello');
    return Padding(
      padding: const EdgeInsets.only(bottom: 6),
      child: Material(
        color: lit
            ? Color.alphaBlend(
                gold.withValues(alpha: 0.1),
                theme.colorScheme.surfaceContainer,
              )
            : theme.colorScheme.surfaceContainerLow,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(18),
          side: BorderSide(
            color: lit ? gold.withValues(alpha: 0.45) : Colors.transparent,
          ),
        ),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Row(
              children: [
                Avatar(
                  name: c.title,
                  colour: c.other?.colour ?? 0,
                  group: c.group,
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        c.muted ? '${c.title} · ${t('Muted')}' : c.title,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: theme.textTheme.titleMedium?.copyWith(
                          color: lit ? gold : null,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      Text(
                        preview,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          color: theme.colorScheme.onSurfaceVariant,
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 8),
                Column(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    if (c.lastAt case final at?)
                      Text(
                        whenText(context, at),
                        style: theme.textTheme.labelSmall?.copyWith(
                          color: theme.colorScheme.onSurfaceVariant,
                        ),
                      ),
                    if (c.unread > 0)
                      Padding(
                        padding: const EdgeInsets.only(top: 4),
                        child: Badge(
                          label: Text(c.unread > 99 ? '99+' : '${c.unread}'),
                          backgroundColor: c.muted
                              ? theme.colorScheme.outline
                              : gold,
                          textColor: theme.colorScheme.onPrimary,
                        ),
                      ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// Someone is calling: shown over the app. Pops true to answer, false to
/// decline.
class IncomingCall extends StatelessWidget {
  const IncomingCall({super.key, required this.call});

  final Ringing call;

  @override
  Widget build(BuildContext context) {
    final gold = Theme.of(context).colorScheme.primary;
    final what = call.pray
        ? t('Asks you to pray with them now')
        : call.video
        ? t('Incoming video call')
        : t('Incoming voice call');
    return SafeArea(
      child: Align(
        alignment: Alignment.topCenter,
        child: Padding(
          padding: const EdgeInsets.all(10),
          child: Material(
            color: Colors.transparent,
            child: Semantics(
              liveRegion: true,
              label: what,
              child: Container(
                constraints: const BoxConstraints(maxWidth: 520),
                padding: const EdgeInsets.fromLTRB(14, 12, 12, 12),
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(24),
                  gradient: LinearGradient(
                    colors: [
                      Color.lerp(gold, const Color(0xFF0B0A12), 0.55)!,
                      const Color(0xFF0B0A12),
                    ],
                  ),
                  border: Border.all(color: gold.withValues(alpha: 0.5)),
                  boxShadow: const [
                    BoxShadow(
                      color: Colors.black54,
                      blurRadius: 40,
                      offset: Offset(0, 18),
                    ),
                  ],
                ),
                child: Row(
                  children: [
                    Avatar(name: call.from.name, colour: call.from.colour),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text(
                            what.toUpperCase(),
                            style: const TextStyle(
                              color: Colors.white70,
                              fontSize: 11,
                              letterSpacing: 1.6,
                            ),
                          ),
                          Text(
                            call.group
                                ? '${call.from.name} · ${call.title}'
                                : call.from.name,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              color: Colors.white,
                              fontWeight: FontWeight.w700,
                              fontSize: 16,
                            ),
                          ),
                        ],
                      ),
                    ),
                    IconButton.filled(
                      tooltip: t('Decline'),
                      style: IconButton.styleFrom(
                        backgroundColor: const Color(0xFFE5484D),
                        foregroundColor: Colors.white,
                      ),
                      onPressed: () => Navigator.of(context).pop(false),
                      icon: const Icon(Icons.call_end),
                    ),
                    const SizedBox(width: 8),
                    IconButton.filled(
                      tooltip: t('Answer'),
                      style: IconButton.styleFrom(
                        backgroundColor: const Color(0xFF30A46C),
                        foregroundColor: Colors.white,
                      ),
                      onPressed: () => Navigator.of(context).pop(true),
                      icon: Icon(call.video ? Icons.videocam : Icons.call),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
