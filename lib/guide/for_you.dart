import 'package:flutter/material.dart';

import '../data/user_data.dart' show dayNumber;
import '../i18n/i18n.dart';
import '../settings.dart';
import '../ui/cards.dart';
import '../ui/gallery.dart' show galleryTitle;
import 'guide.dart';

/// On Today: what changed in the last update, the first seven days, and the
/// pages for what brought someone here (web/src/lib/guide/ForYou.svelte).
class ForYou extends StatelessWidget {
  const ForYou({super.key, required this.settings, required this.now});

  final Settings settings;
  final DateTime now;

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: Guide.changes,
    builder: (context, _) {
      final guide = Guide.now.value;
      if (guide == null) return const SizedBox.shrink();
      final today = dayNumber(now);
      final news = guide.news;
      if (settings.firstDay == null) {
        // Someone who has been here a while is told what is new; a newcomer
        // gets the first week.
        final old = settings.tourSeen && settings.why.isEmpty;
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (settings.firstDay != null) return;
          if (!old) settings.newsRead = news.version;
          settings.firstDay = old ? 0 : today;
        });
        return const SizedBox.shrink();
      }
      final day = today - settings.firstDay!;
      final small =
          day >= 0 && day < 7 && !settings.weekDone.contains('$day')
          ? guide.week[day]
          : null;
      final mine = guide.leaves(guide.pathOf(settings.why)?.pages ?? const []);
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (settings.newsRead != news.version)
            _card(
              context,
              '${t('What’s new')}: ${g(news.title)}',
              g(news.body),
              t('Show me'),
              t('Got it'),
              () => settings.newsRead = news.version,
              news.open,
            )
          else if (small != null)
            _card(
              context,
              '${fill(t('Day {n} of 7'), {'n': day + 1})}: ${g(small.title)}',
              g(small.body),
              t('Do it now'),
              t('Not today'),
              () => settings.didDay(day),
              small.open,
            ),
          if (mine.isNotEmpty)
            CardStrip(
              children: [
                for (final page in mine)
                  CardTile(
                    icon: page.icon,
                    title: page.title,
                    under: page.under,
                    onTap: () => Guide.open?.call(context, page.view),
                  ),
              ],
            ),
        ],
      );
    },
  );

  Widget _card(
    BuildContext context,
    String title,
    String body,
    String yes,
    String no,
    VoidCallback done,
    String open,
  ) => Padding(
    padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
    child: SoftCard(
      lit: true,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(title, style: galleryTitle(context, 21)),
          const SizedBox(height: 6),
          Text(body, style: const TextStyle(height: 1.45)),
          const SizedBox(height: 10),
          Wrap(
            spacing: 8,
            children: [
              FilledButton(
                onPressed: () {
                  done();
                  Guide.open?.call(context, open);
                },
                child: Text(yes),
              ),
              TextButton(onPressed: done, child: Text(no)),
            ],
          ),
        ],
      ),
    ),
  );
}
