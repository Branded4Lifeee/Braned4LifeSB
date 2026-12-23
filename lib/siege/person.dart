/// Ask a real person: a Siege answer sent to someone in Messages, and what
/// they said, pinned beside the answer (notes/BESIDE.md). The website's is
/// web/src/lib/siege/person.svelte.ts and SendTo.svelte.
library;

import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';

import '../i18n/i18n.dart';
import '../messages/messages_api.dart';
import '../messages/messages_screen.dart' show errorText, whenText;
import '../settings.dart';
import 'siege_service.dart';

/// Marks one answer: its conversation and when it was given, the same on
/// every device of the account.
String askKey(String conversation, int at) => '$conversation:$at';

/// The answers sent to people, and what came back, by [askKey].
class Asks extends ChangeNotifier {
  Asks(this.settings, {MessagesApi? api})
    : api = api ?? SiteMessages(settings) {
    try {
      final kept = jsonDecode(settings.siegeAsks);
      if (kept is List) _take([for (final a in kept) ?Asked.fromJson(a)]);
    } on FormatException {
      // Nothing kept yet.
    }
  }

  final Settings settings;
  final MessagesApi api;
  Map<String, List<Asked>> _byKey = {};
  DateTime? _last;

  List<Asked> of(String key) => _byKey[key] ?? const [];
  bool replied(Conversation c) => c.said.any(
    (s) => of(askKey(c.id, s.at)).any((a) => a.replies.isNotEmpty),
  );

  void _take(List<Asked> got) {
    // Replies stay beside the answer even after the server's newest forty.
    final next = {..._byKey};
    for (final key in {for (final a in got) a.key}) {
      next[key] = [
        for (final a in got)
          if (a.key == key) a,
      ];
    }
    _byKey = next;
  }

  Future<void> load({bool fresh = false}) async {
    if (settings.accountToken.isEmpty) return;
    final now = DateTime.now();
    if (!fresh &&
        _last != null &&
        now.difference(_last!) < const Duration(seconds: 20)) {
      return;
    }
    _last = now;
    try {
      _take(await api.asks());
    } on Object {
      return;
    }
    settings.siegeAsks = jsonEncode([
      for (final list in _byKey.values)
        for (final a in list) a.toJson(),
    ]);
    if (hasListeners) notifyListeners();
  }
}

/// What people said about one answer.
class Pinned extends StatelessWidget {
  const Pinned({super.key, required this.asks, required this.of});

  final Asks asks;
  final String of;

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: asks,
    builder: (context, _) {
      final theme = Theme.of(context);
      final gold = theme.colorScheme.primary;
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          for (final a in asks.of(of))
            if (a.replies.isEmpty)
              Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: Text(
                  t('Sent. What they say will be pinned here.'),
                  style: theme.textTheme.bodySmall,
                ),
              )
            else
              for (final r in a.replies)
                Container(
                  margin: const EdgeInsets.only(bottom: 8),
                  padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
                  decoration: BoxDecoration(
                    color: gold.withValues(alpha: 0.12),
                    borderRadius: BorderRadius.circular(18),
                    border: Border.all(color: gold.withValues(alpha: 0.45)),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text.rich(
                        TextSpan(
                          children: [
                            if (r.kind case final kind?)
                              TextSpan(
                                text: '${t(kind.label)} ',
                                style: TextStyle(
                                  color: gold,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            if (r.kind != ReKind.agree) TextSpan(text: r.text),
                          ],
                        ),
                        style: theme.textTheme.bodyLarge,
                      ),
                      const SizedBox(height: 4),
                      Text(
                        '${r.from} · ${whenText(context, r.at)}',
                        style: theme.textTheme.bodySmall,
                      ),
                    ],
                  ),
                ),
        ],
      );
    },
  );
}

/// Sends one of Siege's answers to a pastor or friend: "Is this right?"
Future<void> askAPerson(
  BuildContext context, {
  required Asks asks,
  required String key,
  required String question,
  required Said said,
  required String plain,
}) => showModalBottomSheet<void>(
  context: context,
  isScrollControlled: true,
  showDragHandle: true,
  useSafeArea: true,
  builder: (_) => _SendTo(asks, key, question, said, plain),
);

class _SendTo extends StatefulWidget {
  const _SendTo(this.asks, this.askKey, this.question, this.said, this.plain);

  final Asks asks;
  final String askKey;
  final String question;
  final Said said;
  final String plain;

  @override
  State<_SendTo> createState() => _SendToState();
}

String _cut(String s, int most) =>
    s.length > most ? '${s.substring(0, most - 1)}…' : s;

class _SendToState extends State<_SendTo> {
  final note = TextEditingController(text: t('Is this right?'));
  List<Summary>? convos;
  bool busy = false;
  String problem = '';

  bool get signedIn => widget.asks.settings.accountToken.isNotEmpty;

  @override
  void initState() {
    super.initState();
    if (signedIn) unawaited(_load());
  }

  @override
  void dispose() {
    note.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    try {
      final all = (await widget.asks.api.inbox()).convos;
      if (!mounted) return;
      setState(
        () => convos = [
          for (final group in [false, true])
            for (final c in all)
              if (c.group == group && !c.blocked) c,
        ],
      );
    } on Object catch (e) {
      if (mounted) setState(() => problem = errorText(e));
    }
  }

  Future<void> _to(Summary c) async {
    setState(() {
      busy = true;
      problem = '';
    });
    final words = note.text.trim();
    try {
      // The words are for an app that cannot show the card yet.
      await widget.asks.api.send(
        c.id,
        '${words.isEmpty ? t('Is this right?') : words}\n\n“${_cut(widget.question, 200)}”\n\n${_cut(widget.plain, 500)}',
        ask: SiegeAsk(
          key: widget.askKey,
          question: _cut(widget.question, 1000),
          answer: _cut(widget.said.content, 8000),
          refs: widget.said.refs.take(12).toList(),
        ),
      );
      unawaited(widget.asks.load(fresh: true));
      if (mounted) Navigator.of(context).pop();
    } on Object catch (e) {
      if (mounted) {
        setState(() {
          problem = errorText(e);
          busy = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return SingleChildScrollView(
      padding: EdgeInsets.fromLTRB(
        20,
        0,
        20,
        24 + MediaQuery.viewInsetsOf(context).bottom,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            t('Ask a real person'),
            style: theme.textTheme.headlineSmall?.copyWith(
              fontFamily: 'Spectral',
            ),
          ),
          const SizedBox(height: 8),
          if (!signedIn)
            Text(t('Sign in first, so they know who is asking.'))
          else ...[
            Text(
              t(
                'They see your question, this answer and its verses. What they say stays pinned here.',
              ),
            ),
            const SizedBox(height: 14),
            TextField(
              controller: note,
              maxLength: 200,
              decoration: InputDecoration(
                labelText: t('Your words'),
                counterText: '',
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(18),
                ),
              ),
            ),
            const SizedBox(height: 8),
            if (convos case final all?)
              if (all.isEmpty)
                Text(
                  t(
                    'You are not writing with anyone yet. Start a conversation in Messages first.',
                  ),
                )
              else
                for (final c in all)
                  ListTile(
                    enabled: !busy,
                    contentPadding: EdgeInsets.zero,
                    leading: Icon(
                      c.group ? Icons.groups_outlined : Icons.person_outline,
                    ),
                    title: Text(c.title),
                    trailing: const Icon(Icons.send_outlined),
                    onTap: () => _to(c),
                  )
            else if (problem.isEmpty)
              const Center(child: CircularProgressIndicator()),
          ],
          if (problem.isNotEmpty)
            Text(problem, style: TextStyle(color: theme.colorScheme.error)),
        ],
      ),
    );
  }
}
