/// Today's devotional, as web/src/lib/devotional.ts: written once a day by
/// Siege, an AI trained on the Bible, from the day's passage
/// (web/worker/siege/devotional.ts), and read by everyone. The last few are
/// kept on this phone.
library;

import 'dart:convert';
import 'dart:io';
import 'dart:math';

import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../data/streak.dart';
import '../i18n/i18n.dart';
import '../settings.dart';
import '../siege/siege_screen.dart';

class Devotional {
  const Devotional({
    required this.day,
    required this.lang,
    required this.passage,
    required this.title,
    required this.text,
    required this.credits,
  });

  final String day;
  final String lang;
  final String passage;
  final String title;
  final String text;
  final List<String> credits;

  static Devotional? fromJson(Object? data) {
    if (data is! Map) return null;
    final text = data['text'];
    if (text is! String || text.trim().isEmpty) return null;
    return Devotional(
      day: '${data['day'] ?? ''}',
      lang: '${data['lang'] ?? ''}',
      passage: '${data['passage'] ?? ''}',
      title: '${data['title'] ?? ''}',
      text: text,
      credits: [
        for (final c in (data['credits'] is List ? data['credits'] as List : const [])) '$c',
      ],
    );
  }

  Map<String, Object> toJson() => {
    'day': day,
    'lang': lang,
    'passage': passage,
    'title': title,
    'text': text,
    'credits': credits,
  };
}

/// Our Daily Bread's own site, a link only: their text is theirs.
const ourDailyBread = 'https://odb.org/';

List<Devotional> _kept(Settings settings) {
  try {
    final list = jsonDecode(settings.devotionals ?? '[]');
    return list is List ? list.map(Devotional.fromJson).whereType<Devotional>().toList() : const [];
  } on FormatException {
    return const [];
  }
}

/// Today's devotional in [lang], from this phone if it was read before, else
/// from the website. Null when it can't be had.
Future<Devotional?> loadDevotional(Settings settings, String lang, {DateTime? now}) async {
  final day = dayKey(now ?? DateTime.now());
  for (final d in _kept(settings)) {
    if (d.day == day && d.lang == lang) return d;
  }
  final client = HttpClient()
    ..userAgent = 'Branded4Life'
    ..connectionTimeout = const Duration(seconds: 8);
  try {
    final request = await client.getUrl(
      Uri.https('branded4life.net', '/StudyBible/api/siege/devotional', {'day': day, 'lang': lang}),
    );
    final response = await request.close().timeout(const Duration(seconds: 90));
    final body = await response.transform(utf8.decoder).join();
    if (response.statusCode != 200) return null;
    final d = Devotional.fromJson(jsonDecode(body));
    if (d == null) return null;
    final rest = _kept(settings).where((x) => !(x.day == d.day && x.lang == d.lang));
    settings.devotionals = jsonEncode([d.toJson(), ...rest.take(13).map((x) => x.toJson())]);
    return d;
  } on Object {
    return null;
  } finally {
    client.close(force: true);
  }
}

/// The first plain sentence or two, for a card.
String devotionalTeaser(String text, [int most = 150]) {
  final plain = text
      .split('\n')
      .where((l) => l.trim().isNotEmpty && !RegExp(r'^\s*(#|\[\[q:)').hasMatch(l))
      .join(' ')
      .replaceAll(RegExp(r'\[\[[^\]]*\]\]'), '')
      .replaceAll('**', '')
      .replaceAll(RegExp(r'\s+'), ' ')
      .trim();
  if (plain.length <= most) return plain;
  final cut = plain.lastIndexOf(' ', most);
  return '${plain.substring(0, max(cut, 0))}…';
}

/// Today's devotional on Today: its title and first lines, rising in.
class DevotionalCard extends StatefulWidget {
  const DevotionalCard({super.key, required this.settings});

  final Settings settings;

  @override
  State<DevotionalCard> createState() => _DevotionalCardState();
}

class _DevotionalCardState extends State<DevotionalCard> {
  Devotional? _d;

  @override
  void initState() {
    super.initState();
    if (Platform.environment.containsKey('FLUTTER_TEST')) return;
    loadDevotional(widget.settings, Menus.code).then((d) {
      if (mounted) setState(() => _d = d);
    });
  }

  @override
  Widget build(BuildContext context) {
    final d = _d;
    if (d == null) return const SizedBox.shrink();
    final theme = Theme.of(context);
    final gold = theme.colorScheme.primary;
    return TweenAnimationBuilder<double>(
      tween: Tween(begin: 0, end: 1),
      duration: const Duration(milliseconds: 700),
      curve: Curves.easeOutCubic,
      builder: (context, v, child) => Opacity(
        opacity: v,
        child: Transform.translate(offset: Offset(0, 14 * (1 - v)), child: child),
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
        child: Material(
          color: Colors.transparent,
          child: InkWell(
            borderRadius: BorderRadius.circular(24),
            onTap: () => Navigator.of(context).push(
              MaterialPageRoute<void>(builder: (_) => DevotionalScreen(devotional: d)),
            ),
            child: Ink(
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(24),
                border: Border.all(color: gold.withValues(alpha: 0.3)),
                gradient: RadialGradient(
                  center: Alignment.topLeft,
                  radius: 1.6,
                  colors: [gold.withValues(alpha: 0.2), theme.colorScheme.surface.withValues(alpha: 0.85)],
                ),
              ),
              child: Padding(
                padding: const EdgeInsets.fromLTRB(22, 20, 20, 20),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            t('Today’s devotional').toUpperCase(),
                            style: theme.textTheme.labelSmall?.copyWith(color: gold, letterSpacing: 2.4),
                          ),
                          const SizedBox(height: 6),
                          Text(
                            d.title.isEmpty ? d.passage : d.title,
                            style: const TextStyle(fontFamily: 'Spectral', fontSize: 26, height: 1.15, fontWeight: FontWeight.w600),
                          ),
                          const SizedBox(height: 6),
                          Text(
                            devotionalTeaser(d.text),
                            style: theme.textTheme.bodyMedium?.copyWith(color: theme.colorScheme.onSurfaceVariant, height: 1.5),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(width: 12),
                    Icon(Icons.arrow_forward, color: gold),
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

/// The whole devotional: the passage, a reflection, a prayer and questions.
class DevotionalScreen extends StatelessWidget {
  const DevotionalScreen({super.key, required this.devotional});

  final Devotional devotional;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final gold = theme.colorScheme.primary;
    final d = devotional;
    final repository = SiegeHooks.bible;
    final go = SiegeHooks.go;
    return Scaffold(
      appBar: AppBar(title: Text(t('Today’s devotional'))),
      body: ListView(
        padding: EdgeInsets.fromLTRB(20, 8, 20, MediaQuery.paddingOf(context).bottom + 32),
        children: [
          Text(d.passage, style: theme.textTheme.labelLarge?.copyWith(color: gold, letterSpacing: 1.6)),
          const SizedBox(height: 8),
          Text(
            d.title.isEmpty ? d.passage : d.title,
            style: const TextStyle(fontFamily: 'Spectral', fontSize: 40, height: 1.05, fontWeight: FontWeight.w600),
          ),
          const SizedBox(height: 20),
          if (repository != null && go != null)
            SiegeAnswer(
              text: d.text,
              bible: SiegeBible(repository),
              onGo: (token) {
                final p = SiegeBible(repository).passage(token);
                if (p == null) return;
                Navigator.of(context).popUntil((route) => route.isFirst);
                go(p);
              },
            )
          else
            Text(d.text.replaceAll(RegExp(r'\[\[[^\]]*\]\]'), ''), style: theme.textTheme.bodyLarge?.copyWith(height: 1.6)),
          if (d.credits.isNotEmpty) ...[
            const SizedBox(height: 16),
            Text(d.credits.join(' · '), style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant)),
          ],
          const Divider(height: 40),
          Text(
            t('Written for today by Siege, an AI trained on the Bible, from the day’s passage. Check it against the verses, and talk it over with your church.'),
            style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
          ),
          const SizedBox(height: 20),
          OutlinedButton.icon(
            icon: const Icon(Icons.open_in_new),
            label: Text(t('Also read Our Daily Bread')),
            onPressed: () => launchUrl(Uri.parse(ourDailyBread), mode: LaunchMode.externalApplication),
          ),
        ],
      ),
    );
  }
}
