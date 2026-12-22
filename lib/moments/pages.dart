/// The quick wins, for Explore's two rooms, Today and the home screen widget.
/// The website has the same list in lib/moments/pages.ts, with one more for
/// putting the site on an iPhone.
library;

import 'package:flutter/material.dart';

import '../data/bible_repository.dart';
import '../i18n/i18n.dart';
import '../settings.dart';
import 'acrostics_page.dart';
import 'breathe.dart';
import 'burn.dart';
import 'city_page.dart';
import 'coloring_page.dart';
import 'cost_page.dart';
import 'history_page.dart';
import 'lost_page.dart';
import 'names_page.dart';
import 'night.dart';
import 'rest.dart';
import 'sos.dart';
import 'stage.dart';
import 'stickers_page.dart';
import 'talk.dart';
import 'thanks.dart';
import 'word_page.dart';

typedef MomentCard = ({String key, String title, String under, IconData icon});

MomentCard _card(String key, String title, String under, IconData icon) =>
    (key: key, title: title, under: under, icon: icon);

/// Each room's cards, under the headings they have there.
final momentRooms = <String, List<(String?, List<MomentCard>)>>{
  'now': [
    (
      null,
      [
        _card(
          'night',
          msg('3 a.m.'),
          msg('Awake in the dark: one psalm, one prayer'),
          Icons.dark_mode_outlined,
        ),
        _card(
          'sos',
          msg('Emergency verses'),
          msg('Fear, anger, temptation, grief'),
          Icons.warning_amber_rounded,
        ),
        _card(
          'breathe',
          msg('Breathe a verse'),
          msg('Slow breaths with the words'),
          Icons.air,
        ),
        _card(
          'burn',
          msg('Burn it'),
          msg('Write it down and watch it go'),
          Icons.local_fire_department_outlined,
        ),
        _card(
          'talk',
          msg('Before the hard talk'),
          msg('Two minutes to get ready'),
          Icons.forum_outlined,
        ),
        _card(
          'thanks',
          msg('Thank you jar'),
          msg('Add one good thing a day'),
          Icons.volunteer_activism_outlined,
        ),
        _card(
          'rest',
          msg('Hospital mode'),
          msg('Large words, one hand'),
          Icons.bed_outlined,
        ),
      ],
    ),
  ],
  'discover': [
    (
      msg('New every day'),
      [
        _card(
          'word',
          msg('Word of the day'),
          msg('One Hebrew or Greek word'),
          Icons.translate,
        ),
        _card(
          'history',
          msg('Today in Bible history'),
          msg('What happened on this day'),
          Icons.event_outlined,
        ),
      ],
    ),
    (
      msg('Look closer'),
      [
        _card(
          'names',
          msg('Name decoder'),
          msg('What Bible names mean'),
          Icons.badge_outlined,
        ),
        _card(
          'lost',
          msg('Why isn’t this in my Bible?'),
          msg('One honest page for each extra book'),
          Icons.menu_book_outlined,
        ),
        _card(
          'acrostics',
          msg('Hidden alphabets'),
          msg('Poems built on the Hebrew letters'),
          Icons.sort_by_alpha,
        ),
        _card(
          'cost',
          msg('What did it cost?'),
          msg('Bible prices in days of work'),
          Icons.paid_outlined,
        ),
        _card(
          'city',
          msg('The Bible over my city'),
          msg('How far they walked, from your door'),
          Icons.place_outlined,
        ),
      ],
    ),
    (
      msg('Make and share'),
      [
        _card(
          'coloring',
          msg('Coloring pages'),
          msg('The old engravings, to color or print'),
          Icons.brush_outlined,
        ),
        _card(
          'stickers',
          msg('Verse stickers'),
          msg('To send in a chat'),
          Icons.sticky_note_2_outlined,
        ),
      ],
    ),
  ],
};

/// The page of that [key]. It may close with a [Passage] to read.
Widget momentPage(
  String key, {
  required BibleRepository repository,
  required Settings settings,
}) => WithMoments(
  builder: (context, moments) => switch (key) {
    'night' => NightPage(repository: repository, moments: moments),
    'breathe' => BreathePage(repository: repository, moments: moments),
    'burn' => BurnPage(repository: repository),
    'talk' => TalkPage(repository: repository, moments: moments),
    'thanks' => ThanksPage(settings: settings),
    'rest' => RestPage(repository: repository, moments: moments),
    'word' => WordPage(repository: repository, moments: moments),
    'history' => HistoryPage(repository: repository, moments: moments),
    'names' => NamesPage(repository: repository, moments: moments),
    'lost' => LostPage(repository: repository, moments: moments),
    'acrostics' => AcrosticsPage(repository: repository, moments: moments),
    'cost' => CostPage(
      repository: repository,
      moments: moments,
      settings: settings,
    ),
    'city' => CityPage(
      repository: repository,
      moments: moments,
      settings: settings,
    ),
    'coloring' => ColoringPage(repository: repository, moments: moments),
    'stickers' => StickersPage(repository: repository, moments: moments),
    _ => SosPage(repository: repository, moments: moments),
  },
);
