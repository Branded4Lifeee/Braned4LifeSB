/// A reading group's chat, full screen: talk about the day's reading, ask the
/// group to pray, and see who is praying. New messages are fetched every few
/// seconds while it is open.
library;

import 'dart:async';
import 'dart:io';

import 'package:flutter/material.dart';

import '../i18n/i18n.dart';
import '../settings.dart';
import 'group_chat.dart';
import 'group_plans.dart' show setGroupName;

class GroupChatScreen extends StatefulWidget {
  const GroupChatScreen({
    super.key,
    required this.settings,
    required this.group,
    required this.title,
    this.day,
    this.api,
    this.every = const Duration(seconds: 4),
    this.saveName,
  });

  final Settings settings;
  final String group;
  final String title;

  /// The group's day today, counted from 0, when it has one.
  final int? day;
  final ChatApi? api;
  final Duration every;

  /// Saves the first name shown to the group; setGroupName when left out.
  final Future<void> Function(String name)? saveName;

  @override
  State<GroupChatScreen> createState() => _GroupChatScreenState();
}

class _GroupChatScreenState extends State<GroupChatScreen> {
  late final ChatApi api = widget.api ?? SiteChat(widget.settings);
  final scroll = ScrollController();
  final field = TextEditingController();
  final nameField = TextEditingController();
  List<ChatMessage> messages = [];
  bool loaded = false;
  bool sending = false;
  bool prayer = false;
  String problem = '';
  Set<int> fresh = {};
  Timer? _timer;

  String get name => widget.settings.groupName(widget.group);
  int get last => messages.isEmpty ? 0 : messages.last.n;

  @override
  void initState() {
    super.initState();
    _pull(first: true);
    _timer = Timer.periodic(widget.every, (_) => _pull());
  }

  @override
  void dispose() {
    _timer?.cancel();
    scroll.dispose();
    field.dispose();
    nameField.dispose();
    super.dispose();
  }

  void _toBottom() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!scroll.hasClients) return;
      final end = scroll.position.maxScrollExtent;
      if (MediaQuery.disableAnimationsOf(context)) {
        scroll.jumpTo(end);
      } else {
        scroll.animateTo(
          end,
          duration: const Duration(milliseconds: 320),
          curve: Curves.easeOutCubic,
        );
      }
    });
  }

  Future<void> _pull({bool first = false}) async {
    try {
      final got = await api.messages(widget.group, after: first ? 0 : last);
      if (!mounted) return;
      final near =
          !scroll.hasClients ||
          scroll.position.maxScrollExtent - scroll.offset < 160;
      setState(() {
        problem = '';
        loaded = true;
        if (first) {
          messages = got;
        } else if (got.isNotEmpty) {
          fresh = {for (final m in got) m.n};
          messages = [...messages, ...got.where((m) => m.n > last)];
        }
      });
      if (messages.isNotEmpty) widget.settings.setChatSeen(widget.group, last);
      if (got.isNotEmpty && (first || near)) _toBottom();
    } on Object catch (e) {
      if (!mounted || !first) return;
      setState(() {
        loaded = true;
        problem = e is HttpException
            ? t(e.message)
            : t(
                'Could not reach the group. Check the connection and try again.',
              );
      });
    }
  }

  Future<void> _send() async {
    final text = field.text.trim();
    if (text.isEmpty || sending) return;
    setState(() {
      sending = true;
      problem = '';
    });
    try {
      final m = await api.post(widget.group, name, text, prayer: prayer);
      if (!mounted) return;
      field.clear();
      setState(() {
        prayer = false;
        fresh = {m.n};
        messages = [...messages.where((x) => x.n != m.n), m]
          ..sort((a, b) => a.n.compareTo(b.n));
      });
      widget.settings.setChatSeen(widget.group, last);
      _toBottom();
    } on Object catch (e) {
      if (!mounted) return;
      setState(
        () => problem = e is HttpException
            ? t(e.message)
            : t(
                'Could not reach the group. Check the connection and try again.',
              ),
      );
    } finally {
      if (mounted) setState(() => sending = false);
    }
  }

  Future<void> _join() async {
    final chosen = nameField.text.trim();
    if (chosen.isEmpty) return;
    try {
      await (widget.saveName ??
          (n) => setGroupName(widget.settings, widget.group, n))(chosen);
      if (mounted) setState(() {});
    } on Object {
      if (!mounted) return;
      setState(
        () => problem = t(
          'Could not save the name. Check the connection and try again.',
        ),
      );
    }
  }

  Future<void> _takeBack(ChatMessage m) async {
    final sure = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        content: Text(
          t('Take this message back? The group will not see it any more.'),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: Text(t('Cancel')),
          ),
          TextButton(
            onPressed: () => Navigator.of(context).pop(true),
            child: Text(t('Take back')),
          ),
        ],
      ),
    );
    if (sure != true) return;
    try {
      await api.takeBack(widget.group, m.n);
      if (mounted) setState(() => messages.remove(m));
    } on Object catch (e) {
      if (!mounted) return;
      setState(
        () => problem = e is HttpException
            ? t(e.message)
            : t(
                'Could not reach the group. Check the connection and try again.',
              ),
      );
    }
  }

  Future<void> _pray(ChatMessage m) async {
    final was = (m.praying, m.iPray);
    setState(() {
      m.iPray = !m.iPray;
      m.praying += m.iPray ? 1 : -1;
    });
    try {
      final r = await api.pray(widget.group, m.n);
      if (mounted) {
        setState(() {
          m.praying = r.praying;
          m.iPray = r.iPray;
        });
      }
    } on Object {
      if (mounted) {
        setState(() {
          m.praying = was.$1;
          m.iPray = was.$2;
        });
      }
    }
  }

  String _time(DateTime at) {
    final now = DateTime.now();
    final local = MaterialLocalizations.of(context);
    return at.year == now.year && at.month == now.month && at.day == now.day
        ? local.formatTimeOfDay(TimeOfDay.fromDateTime(at))
        : local.formatShortMonthDay(at);
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final gold = theme.colorScheme.primary;
    return Scaffold(
      appBar: AppBar(
        titleSpacing: 0,
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              t('Group chat').toUpperCase(),
              style: theme.textTheme.labelSmall?.copyWith(
                color: gold,
                letterSpacing: 2.4,
              ),
            ),
            Text(
              widget.title,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: theme.textTheme.titleLarge,
            ),
          ],
        ),
        actions: [
          if (widget.day != null)
            Padding(
              padding: const EdgeInsets.only(right: 12),
              child: Chip(
                label: Text(fill(t('Day {n}'), {'n': widget.day! + 1})),
                side: BorderSide(color: gold.withValues(alpha: 0.5)),
              ),
            ),
        ],
        flexibleSpace: DecoratedBox(
          decoration: BoxDecoration(
            gradient: RadialGradient(
              center: Alignment.topCenter,
              radius: 2.2,
              colors: [gold.withValues(alpha: 0.22), Colors.transparent],
            ),
          ),
        ),
      ),
      body: Column(
        children: [
          Expanded(
            child: !loaded
                ? const Center(child: CircularProgressIndicator())
                : messages.isEmpty && problem.isEmpty
                ? _Empty(gold: gold)
                : ListView.builder(
                    controller: scroll,
                    padding: const EdgeInsets.fromLTRB(12, 12, 12, 8),
                    itemCount: messages.length,
                    itemBuilder: (context, i) {
                      final m = messages[i];
                      final above = i > 0 ? messages[i - 1] : null;
                      final tight =
                          above != null &&
                          above.name == m.name &&
                          above.mine == m.mine &&
                          m.at.difference(above.at).inMinutes < 5;
                      return _Bubble(
                        key: ValueKey(m.n),
                        message: m,
                        tight: tight,
                        fresh: fresh.contains(m.n),
                        time: _time(m.at),
                        onPray: () => _pray(m),
                        onTakeBack: () => _takeBack(m),
                      );
                    },
                  ),
          ),
          if (problem.isNotEmpty)
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 4, 16, 4),
              child: Text(
                problem,
                style: TextStyle(color: theme.colorScheme.error),
              ),
            ),
          SafeArea(
            top: false,
            child: Padding(
              padding: const EdgeInsets.fromLTRB(10, 6, 10, 10),
              child: name.isEmpty ? _nameBox(theme) : _composer(theme),
            ),
          ),
        ],
      ),
    );
  }

  Widget _composer(ThemeData theme) {
    final gold = theme.colorScheme.primary;
    return Row(
      crossAxisAlignment: CrossAxisAlignment.end,
      children: [
        IconButton.outlined(
          tooltip: t('Ask the group to pray'),
          isSelected: prayer,
          onPressed: () => setState(() => prayer = !prayer),
          icon: const Icon(Icons.volunteer_activism_outlined),
          selectedIcon: Icon(Icons.volunteer_activism, color: gold),
        ),
        const SizedBox(width: 8),
        Expanded(
          child: TextField(
            controller: field,
            minLines: 1,
            maxLines: 5,
            maxLength: 1000,
            textCapitalization: TextCapitalization.sentences,
            onChanged: (_) => setState(() {}),
            decoration: InputDecoration(
              counterText: '',
              hintText: prayer
                  ? t('What should the group pray for?')
                  : t('Write to the group'),
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(26),
              ),
              contentPadding: const EdgeInsets.symmetric(
                horizontal: 18,
                vertical: 12,
              ),
            ),
          ),
        ),
        const SizedBox(width: 8),
        IconButton.filled(
          tooltip: t('Send'),
          onPressed: sending || field.text.trim().isEmpty ? null : _send,
          icon: const Icon(Icons.arrow_upward),
        ),
      ],
    );
  }

  Widget _nameBox(ThemeData theme) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    mainAxisSize: MainAxisSize.min,
    children: [
      Text(
        t(
          'Your first name shows beside your messages and the days you finish.',
        ),
        style: theme.textTheme.bodySmall,
      ),
      const SizedBox(height: 8),
      Row(
        children: [
          Expanded(
            child: TextField(
              controller: nameField,
              maxLength: 30,
              textCapitalization: TextCapitalization.words,
              onChanged: (_) => setState(() {}),
              decoration: InputDecoration(
                counterText: '',
                hintText: t('First name'),
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(26),
                ),
              ),
            ),
          ),
          const SizedBox(width: 8),
          FilledButton(
            onPressed: nameField.text.trim().isEmpty ? null : _join,
            child: Text(t('Join the chat')),
          ),
        ],
      ),
    ],
  );
}

class _Empty extends StatelessWidget {
  const _Empty({required this.gold});

  final Color gold;

  @override
  Widget build(BuildContext context) => Center(
    child: Padding(
      padding: const EdgeInsets.all(32),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 18,
            height: 28,
            decoration: BoxDecoration(
              borderRadius: const BorderRadius.vertical(
                top: Radius.circular(14),
                bottom: Radius.circular(9),
              ),
              gradient: RadialGradient(
                center: const Alignment(0, 0.4),
                colors: [const Color(0xFFFFF6D8), gold, gold.withAlpha(0)],
                stops: const [0, 0.55, 1],
              ),
              boxShadow: [
                BoxShadow(color: gold.withValues(alpha: 0.35), blurRadius: 40),
              ],
            ),
          ),
          const SizedBox(height: 16),
          Text(
            t(
              'Say what struck you in today’s reading, or ask the group to pray.',
            ),
            textAlign: TextAlign.center,
          ),
        ],
      ),
    ),
  );
}

class _Bubble extends StatelessWidget {
  const _Bubble({
    super.key,
    required this.message,
    required this.tight,
    required this.fresh,
    required this.time,
    required this.onPray,
    required this.onTakeBack,
  });

  final ChatMessage message;
  final bool tight;
  final bool fresh;
  final String time;
  final VoidCallback onPray;
  final VoidCallback onTakeBack;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final gold = scheme.primary;
    final m = message;
    final mine = m.mine && !m.prayer;
    final radius = BorderRadius.only(
      topLeft: const Radius.circular(18),
      topRight: const Radius.circular(18),
      bottomLeft: Radius.circular(m.mine ? 18 : 6),
      bottomRight: Radius.circular(m.mine ? 6 : 18),
    );
    final bubble = Container(
      padding: const EdgeInsets.fromLTRB(14, 10, 14, 10),
      decoration: BoxDecoration(
        borderRadius: radius,
        color: mine ? null : scheme.surfaceContainerHigh,
        gradient: mine
            ? LinearGradient(
                colors: [Color.lerp(gold, Colors.white, 0.18)!, gold],
              )
            : m.prayer
            ? RadialGradient(
                center: Alignment.topLeft,
                radius: 1.4,
                colors: [
                  gold.withValues(alpha: 0.28),
                  scheme.surfaceContainerHigh,
                ],
              )
            : null,
        border: Border.all(
          color: m.prayer
              ? gold.withValues(alpha: 0.6)
              : mine
              ? Colors.transparent
              : scheme.outlineVariant,
        ),
        boxShadow: m.prayer
            ? [
                BoxShadow(
                  color: gold.withValues(alpha: 0.25),
                  blurRadius: 30,
                  offset: const Offset(0, 8),
                ),
              ]
            : null,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          if (m.prayer)
            Padding(
              padding: const EdgeInsets.only(bottom: 4),
              child: Text(
                t('Prayer request').toUpperCase(),
                style: theme.textTheme.labelSmall?.copyWith(
                  color: gold,
                  letterSpacing: 2,
                ),
              ),
            ),
          Text(
            m.text,
            style: theme.textTheme.bodyLarge?.copyWith(
              color: mine ? scheme.onPrimary : null,
              height: 1.4,
            ),
          ),
          if (m.prayer)
            Padding(
              padding: const EdgeInsets.only(top: 10),
              child: m.iPray
                  ? FilledButton.icon(
                      onPressed: onPray,
                      icon: const Icon(Icons.local_fire_department, size: 18),
                      label: Text(
                        '${t('Praying')}${m.praying > 0 ? ' · ${m.praying}' : ''}',
                      ),
                    )
                  : OutlinedButton.icon(
                      onPressed: onPray,
                      icon: const Icon(
                        Icons.local_fire_department_outlined,
                        size: 18,
                      ),
                      label: Text(
                        '${t('I’m praying')}${m.praying > 0 ? ' · ${m.praying}' : ''}',
                      ),
                    ),
            ),
        ],
      ),
    );
    final column = Column(
      crossAxisAlignment: m.mine
          ? CrossAxisAlignment.end
          : CrossAxisAlignment.start,
      children: [
        if (!tight)
          Padding(
            padding: const EdgeInsets.fromLTRB(6, 10, 6, 4),
            child: Text.rich(
              TextSpan(
                text: m.mine ? t('You') : m.name,
                style: theme.textTheme.labelMedium?.copyWith(
                  color: gold,
                  fontWeight: FontWeight.w700,
                ),
                children: [
                  TextSpan(
                    text: '  $time',
                    style: TextStyle(
                      color: scheme.onSurfaceVariant,
                      fontWeight: FontWeight.w400,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ConstrainedBox(
          constraints: BoxConstraints(
            maxWidth: MediaQuery.sizeOf(context).width * 0.82,
          ),
          child: bubble,
        ),
        if (m.mine)
          TextButton(
            onPressed: onTakeBack,
            style: TextButton.styleFrom(
              visualDensity: VisualDensity.compact,
              foregroundColor: scheme.onSurfaceVariant,
            ),
            child: Text(t('Take back')),
          ),
      ],
    );
    final row = Padding(
      padding: EdgeInsets.only(top: tight ? 2 : 0),
      child: Align(
        alignment: m.mine ? Alignment.centerRight : Alignment.centerLeft,
        child: column,
      ),
    );
    if (!fresh || MediaQuery.disableAnimationsOf(context)) return row;
    return TweenAnimationBuilder<double>(
      tween: Tween(begin: 0, end: 1),
      duration: const Duration(milliseconds: 380),
      curve: Curves.easeOutQuart,
      builder: (context, v, child) => Opacity(
        opacity: v,
        child: Transform.translate(
          offset: Offset(0, 12 * (1 - v)),
          child: child,
        ),
      ),
      child: row,
    );
  }
}
