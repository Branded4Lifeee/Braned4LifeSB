/// "See it differently": every way to look at the chapter that is open. Some
/// stay on the page; the others open over it.
library;

import 'package:flutter/material.dart';

import '../i18n/i18n.dart';
import '../settings.dart';
import '../ui/cards.dart';
import '../ui/gallery.dart';

enum Way { chat, scroll, bare, gospels, letter }

class LensSheet extends StatelessWidget {
  const LensSheet({
    super.key,
    required this.settings,
    required this.speakers,
    required this.plain,
    required this.moment,
    required this.letter,
  });

  final Settings settings;

  /// Who speaks in the chapter, each in their colour.
  final List<(String, Color)> speakers;

  /// Not one of the 66 books: only the ways that open over the page work.
  final bool plain;

  /// Whether the chapter has a moment of the four Gospels.
  final bool moment;

  /// Whether the book is one of the letters.
  final bool letter;

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: settings,
    builder: (context, _) {
      final scheme = Theme.of(context).colorScheme;
      final quiet = TextStyle(
        fontSize: 13.5,
        height: 1.45,
        color: scheme.onSurfaceVariant,
      );
      Widget way(Way way, IconData icon, String title, String under) =>
          CardTile(
            icon: icon,
            title: title,
            under: under,
            onTap: () => Navigator.of(context).pop(way),
          );
      Widget row(String title, String under, bool on, ValueChanged<bool> set) =>
          SwitchListTile(
            title: Text(title),
            subtitle: Text(under),
            value: on,
            onChanged: set,
          );
      return ListView(
        shrinkWrap: true,
        padding: const EdgeInsets.only(bottom: 28),
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 0, 20, 14),
            child: Text(
              t('See it differently'),
              style: galleryTitle(
                context,
                27,
              ).copyWith(fontWeight: FontWeight.w400),
            ),
          ),
          CardGrid(
            children: [
              if (speakers.length > 1)
                way(
                  Way.chat,
                  Icons.forum_outlined,
                  t('Chat view'),
                  t('The same words as a message thread'),
                ),
              way(
                Way.scroll,
                Icons.view_week_outlined,
                t('Scroll mode'),
                t('One long parchment, unrolling sideways'),
              ),
              way(
                Way.bare,
                Icons.article_outlined,
                t('The original page'),
                t('No numbers, headings or chapters'),
              ),
              if (moment)
                way(
                  Way.gospels,
                  Icons.view_column_outlined,
                  t('Four Gospels at once'),
                  t('The same moment, side by side'),
                ),
              if (letter)
                way(
                  Way.letter,
                  Icons.mail_outline,
                  t('Open it as a letter'),
                  t('Who sent it, and what had gone wrong'),
                ),
            ],
          ),
          const SizedBox(height: 10),
          if (plain)
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 8, 20, 0),
              child: Text(
                t(
                  'Colors, feelings and margin notes cover the 66 books that all the traditions share.',
                ),
                style: quiet,
              ),
            )
          else ...[
            row(
              t('Speaker colors'),
              t('Each voice in its own color, like a script'),
              settings.voices,
              (on) => settings.voices = on,
            ),
            if (settings.voices && speakers.isNotEmpty)
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 0, 16, 10),
                child: Wrap(
                  spacing: 14,
                  runSpacing: 6,
                  children: [
                    for (final (name, color) in speakers)
                      Text(
                        '● $name',
                        style: TextStyle(
                          fontSize: 14,
                          fontWeight: FontWeight.w600,
                          color: color,
                        ),
                      ),
                  ],
                ),
              ),
            row(
              t('Promise or command'),
              t('Promises, commands, questions and warnings, tinted'),
              settings.kinds,
              (on) => settings.kinds = on,
            ),
            row(
              t('Who is “he”?'),
              t('Tap he, she or they to see who it is'),
              settings.who,
              (on) => settings.who = on,
            ),
            row(
              t('Weather of the chapter'),
              t('Rain in Genesis 7, night in John 3'),
              settings.sky,
              (on) => settings.sky = on,
            ),
            row(
              t('Heartbeat'),
              t('Where the chapter runs high. Tap a peak to go there'),
              settings.heart,
              (on) => settings.heart = on,
            ),
            row(
              t('Siege in the margins'),
              t('A small light where people often have a question'),
              settings.lights,
              (on) => settings.lights = on,
            ),
            row(
              t('Notes in the margin'),
              t('Puns, echoes, Josephus and your own notes from years ago'),
              settings.margins,
              (on) => settings.margins = on,
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 10, 20, 0),
              child: Text(
                t(
                  'Who speaks, who “he” is and what kind of sentence it is come from open scholarly data and from rules, so a few will be wrong.',
                ),
                style: quiet,
              ),
            ),
          ],
        ],
      );
    },
  );
}
