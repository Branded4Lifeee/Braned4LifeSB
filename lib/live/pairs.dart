/// Today: the person this reader prays for this week. The page itself is the
/// website's (web/src/lib/live/Pairs.svelte, notes/BESIDE.md).
library;

import 'dart:async';

import 'package:flutter/material.dart';

import '../i18n/i18n.dart';
import '../messages/messages_api.dart';
import '../messages/messages_screen.dart' show errorText;
import '../settings.dart';
import '../ui/cards.dart';
import 'live_page.dart';

typedef PairWith = ({String id, String name, String request});

class PrayerPair {
  PrayerPair.fromJson(Map json)
    : id = json['id'] as String? ?? '',
      request = (json['mine'] as Map?)?['request'] as String? ?? '',
      changed = (json['mine'] as Map?)?['changed'] as String? ?? '',
      prayed = (json['mine'] as Map?)?['prayed'] as int?,
      others = [
        for (final p in (json['with'] as List?) ?? const [])
          if (p is Map)
            (
              id: p['id'] as String? ?? '',
              name: p['name'] as String? ?? '',
              request: p['request'] as String? ?? '',
            ),
      ];

  final String id;
  final String request;
  final String changed;
  final int? prayed;
  final List<PairWith> others;

  bool prayedOn(DateTime day) {
    final at = prayed;
    return at != null &&
        DateUtils.isSameDay(DateTime.fromMillisecondsSinceEpoch(at), day);
  }
}

class PairCard extends StatefulWidget {
  const PairCard({super.key, required this.settings, this.call});

  final Settings settings;

  /// Tests hand in their own server.
  final Future<Map> Function(String method, String path)? call;

  @override
  State<PairCard> createState() => _PairCardState();
}

class _PairCardState extends State<PairCard> {
  List<PrayerPair> pairs = const [];
  bool closing = false;
  String problem = '';
  late final AppLifecycleListener _back;

  @override
  void initState() {
    super.initState();
    _back = AppLifecycleListener(onResume: () => unawaited(_load()));
    unawaited(_load());
  }

  @override
  void dispose() {
    _back.dispose();
    super.dispose();
  }

  Future<Map> _ask(String method, String path) =>
      widget.call?.call(method, path) ??
      siteCall(method, path, token: widget.settings.accountToken);

  void _take(Map data) {
    if (!mounted) return;
    setState(() {
      closing = data['closing'] == true;
      pairs = [
        for (final p in (data['pairs'] as List?) ?? const [])
          if (p is Map) PrayerPair.fromJson(p),
      ];
    });
  }

  Future<void> _load() async {
    if (widget.settings.accountToken.isEmpty) return;
    try {
      _take(await _ask('GET', '/pairs'));
    } on Object {
      // The card waits for a connection.
    }
  }

  Future<void> _do(Future<void> Function() step) async {
    setState(() => problem = '');
    try {
      await step();
    } on Object catch (e) {
      if (mounted) setState(() => problem = errorText(e));
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final gold = theme.colorScheme.primary;
    return Column(
      children: [
        for (final p in pairs)
          if (p.others.isNotEmpty)
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
              child: SoftCard(
                lit: true,
                onTap: () => LiveHooks.open?.call('live/pairs'),
                child: SizedBox(
                  width: double.infinity,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        t('This week you pray for'),
                        style: TextStyle(
                          color: gold,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      Text(
                        p.others.map((w) => w.name).join(' & '),
                        style: theme.textTheme.headlineMedium?.copyWith(
                          fontFamily: 'Spectral',
                        ),
                      ),
                      for (final w in p.others)
                        if (w.request.isNotEmpty)
                          Padding(
                            padding: const EdgeInsets.only(top: 4),
                            child: Text(
                              p.others.length > 1
                                  ? '${w.name}: ${w.request}'
                                  : w.request,
                              style: theme.textTheme.bodyLarge,
                            ),
                          ),
                      if (p.request.isEmpty || (closing && p.changed.isEmpty))
                        Padding(
                          padding: const EdgeInsets.only(top: 6),
                          child: Text(
                            p.request.isEmpty
                                ? t('Tell them what to pray for')
                                : t('The week is closing. What changed?'),
                            style: TextStyle(
                              color: gold,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ),
                      const SizedBox(height: 12),
                      Wrap(
                        spacing: 10,
                        runSpacing: 8,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        children: [
                          if (p.prayedOn(DateTime.now()))
                            Text(
                              t('You prayed today. They were told.'),
                              style: TextStyle(color: gold),
                            )
                          else
                            FilledButton(
                              onPressed: () => _do(
                                () async => _take(
                                  await _ask('POST', '/pairs/${p.id}/prayed'),
                                ),
                              ),
                              child: Text(t('Prayed')),
                            ),
                          OutlinedButton.icon(
                            icon: const Icon(Icons.call_outlined, size: 18),
                            onPressed: () => _do(() async {
                              final id = await SiteMessages(
                                widget.settings,
                              ).directTo(p.others.first.id);
                              LiveHooks.messages?.call(('call', id));
                            }),
                            label: Text(t('Call')),
                          ),
                        ],
                      ),
                      if (problem.isNotEmpty)
                        Text(
                          problem,
                          style: TextStyle(color: theme.colorScheme.error),
                        ),
                    ],
                  ),
                ),
              ),
            ),
      ],
    );
  }
}
