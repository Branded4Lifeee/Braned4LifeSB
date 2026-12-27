/// What the app shows while the Sabbath switch is on: only reading and
/// prayer (web/src/rooms/pages/Sabbath.svelte).
library;

import 'package:flutter/material.dart';

import '../data/bible_repository.dart';
import '../i18n/i18n.dart';
import '../moments/stage.dart' show stageTitle;
import '../prayer/prayer_journal_screen.dart';
import '../settings.dart';
import '../ui/gallery.dart' show heroArt;

/// Whether the app rests now.
bool resting(Settings settings, [DateTime? now]) =>
    settings.sabbath > (now ?? DateTime.now()).millisecondsSinceEpoch;

class RestScreen extends StatelessWidget {
  const RestScreen({
    super.key,
    required this.repository,
    required this.settings,
    required this.onRead,
  });

  final BibleRepository repository;
  final Settings settings;
  final VoidCallback onRead;

  @override
  Widget build(BuildContext context) {
    final words = MaterialLocalizations.of(context);
    final until = DateTime.fromMillisecondsSinceEpoch(settings.sabbath);
    final time =
        '${words.formatFullDate(until)}, '
        '${words.formatTimeOfDay(TimeOfDay.fromDateTime(until))}';
    const ink = Color(0xFFF6ECD8);
    return Stack(
      fit: StackFit.expand,
      children: [
        Image(image: heroArt(92), fit: BoxFit.cover),
        const DecoratedBox(
          decoration: BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.bottomCenter,
              end: Alignment.topCenter,
              colors: [Color(0xF50B0908), Color(0x990B0908), Color(0x330B0908)],
            ),
          ),
        ),
        SafeArea(
          child: Align(
            alignment: Alignment.bottomCenter,
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(24),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(
                    t('It is quiet now'),
                    style: stageTitle(context, 38).copyWith(color: ink),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    fill(t('Until {time}, only reading and prayer are here.'), {
                      'time': time,
                    }),
                    style: const TextStyle(
                      fontFamily: 'Spectral',
                      fontSize: 18,
                      height: 1.5,
                      color: Color(0xFFDDCFB6),
                    ),
                  ),
                  const SizedBox(height: 24),
                  FilledButton(onPressed: onRead, child: Text(t('Read'))),
                  const SizedBox(height: 8),
                  OutlinedButton(
                    style: OutlinedButton.styleFrom(foregroundColor: ink),
                    onPressed: () => Navigator.of(context).push<void>(
                      MaterialPageRoute(
                        builder: (_) => PrayerJournalScreen(
                          repository: repository,
                          settings: settings,
                        ),
                      ),
                    ),
                    child: Text(t('Open the prayer journal')),
                  ),
                  TextButton(
                    style: TextButton.styleFrom(foregroundColor: ink),
                    onPressed: () => settings.sabbath = 0,
                    child: Text(t('End the rest early')),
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

/// Whether the Bible page is "taken away" now (No Bible for a week).
bool taken(Settings settings, [DateTime? now]) =>
    settings.taken > (now ?? DateTime.now()).millisecondsSinceEpoch;

/// What stands in place of the Bible page until then. One tap gives it back.
class TakenScreen extends StatelessWidget {
  const TakenScreen({super.key, required this.settings, required this.onGroup});

  final Settings settings;
  final VoidCallback onGroup;

  @override
  Widget build(BuildContext context) {
    const ink = Color(0xFFF6ECD8);
    return ColoredBox(
      color: const Color(0xFF0B0908),
      child: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(28),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  t('Your Bible is gone this week'),
                  style: stageTitle(context, 38).copyWith(color: ink),
                ),
                const SizedBox(height: 10),
                Text(
                  t(
                    'You asked for this. What you have left is what you remember, and what your friends do.',
                  ),
                  style: const TextStyle(
                    fontFamily: 'Spectral',
                    fontSize: 19,
                    height: 1.5,
                    color: Color(0xFFDDCFB6),
                  ),
                ),
                const SizedBox(height: 28),
                FilledButton(
                  onPressed: onGroup,
                  child: Text(t('Write what we remember')),
                ),
                const SizedBox(height: 8),
                TextButton(
                  style: TextButton.styleFrom(foregroundColor: ink),
                  onPressed: () => settings.taken = 0,
                  child: Text(t('Give it back to me')),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
