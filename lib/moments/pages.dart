/// The quick wins, for Explore's two rooms, Today and the home screen widget.
/// The website has the same list in lib/moments/pages.ts, with one more for
/// putting the site on an iPhone.
library;

import 'package:flutter/material.dart';

import '../data/bible_repository.dart';
import '../guide/guide.dart';
import '../guide/help.dart';
import '../i18n/i18n.dart';
import '../page/pages.dart';
import '../settings.dart';
import '../sound/listen_pages.dart';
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
  'page': [
    (
      msg('Read it another way'),
      [
        _card(
          'chats',
          msg('Chat view'),
          msg('Bible talks as message threads'),
          Icons.forum_outlined,
        ),
        _card(
          'gospels',
          msg('Four Gospels at once'),
          msg('The same moment, side by side'),
          Icons.view_column_outlined,
        ),
        _card(
          'letters',
          msg('Letters from Paul’s desk'),
          msg('Who sent it, and what had gone wrong'),
          Icons.mail_outline,
        ),
        _card(
          'look',
          msg('Bible in your colors'),
          msg('A look made from any photo'),
          Icons.palette_outlined,
        ),
      ],
    ),
    (
      msg('Under the English'),
      [
        _card(
          'untranslatable',
          msg('The untranslatables'),
          msg('Words no English word can carry'),
          Icons.translate,
        ),
        _card(
          'puns',
          msg('Puns you missed'),
          msg('Jokes that only work in Hebrew or Greek'),
          Icons.sentiment_very_satisfied_outlined,
        ),
        _card(
          'families',
          msg('Family of a word'),
          msg('One root, grown into a tree'),
          Icons.park_outlined,
        ),
        _card(
          'travel',
          msg('Translation time travel'),
          msg('One verse, from Greek to today'),
          Icons.history_edu,
        ),
      ],
    ),
    (
      msg('Beside the Bible'),
      [
        _card(
          'josephus',
          msg('Josephus was there'),
          msg('His account beside the Bible’s'),
          Icons.menu_book_outlined,
        ),
        _card(
          'claims',
          msg('Compare the claims'),
          msg('Later gospels beside the four'),
          Icons.balance_outlined,
        ),
        _card(
          'canon',
          msg('Switch my canon'),
          msg('Jewish, Protestant, Catholic, Orthodox, Ethiopian'),
          Icons.shelves,
        ),
      ],
    ),
    (
      msg('With Siege'),
      [
        _card(
          'witness',
          msg('Interview the witness'),
          msg('Ask Peter or Ruth, in their own words'),
          Icons.mic_none,
        ),
        _card(
          'detective',
          msg('Verse detective'),
          msg('Find a verse you half remember'),
          Icons.search,
        ),
        _card(
          'thread',
          msg('The thread puller'),
          msg('One theme from Genesis to Revelation'),
          Icons.gesture,
        ),
      ],
    ),
  ],
  'listen': [
    (
      msg('Quiet'),
      [
        _card(
          'sleep',
          msg('Sleep psalms'),
          msg('Slow psalms over rain, then silence'),
          Icons.bedtime_outlined,
        ),
        _card(
          'whisper',
          msg('Whisper mode'),
          msg('Hushed, beside someone sleeping'),
          Icons.volume_down_outlined,
        ),
        _card(
          'beats',
          msg('Bible beats'),
          msg('Music for studying, with no words'),
          Icons.music_note_outlined,
        ),
        _card(
          'theater',
          msg('Bedtime theater'),
          msg('A story in the dark, with voices'),
          Icons.theater_comedy_outlined,
        ),
      ],
    ),
    (
      msg('Say and sing'),
      [
        _card(
          'echo',
          msg('Echo reading'),
          msg('It reads a phrase, you say it back'),
          Icons.record_voice_over_outlined,
        ),
        _card(
          'pray',
          msg('Pray it with me'),
          msg('Bible prayers, a phrase at a time'),
          Icons.volunteer_activism_outlined,
        ),
        _card(
          'hymns',
          msg('Hymn finder'),
          msg('Old hymns for the chapter you are in'),
          Icons.lyrics_outlined,
        ),
        _card(
          'original',
          msg('The original first'),
          msg('Hebrew or Greek, then English'),
          Icons.translate,
        ),
      ],
    ),
    (
      msg('On the move'),
      [
        _card(
          'alarm',
          msg('Verse alarm'),
          msg('Wake to a morning verse'),
          Icons.alarm,
        ),
        _card(
          'drop',
          msg('Daily drop'),
          msg('Five minutes for this morning'),
          Icons.podcasts,
        ),
        _card(
          'minute',
          msg('One-minute answer'),
          msg('Ask, and hear it answered'),
          Icons.timer_outlined,
        ),
        _card(
          'commute',
          msg('Commute mode'),
          msg('Chapters that end as you arrive'),
          Icons.directions_car_outlined,
        ),
        _card(
          'workout',
          msg('Workout Word'),
          msg('Strong passages over a beat'),
          Icons.fitness_center,
        ),
        _card(
          'battle',
          msg('Battle cry'),
          msg('One minute, before something hard'),
          Icons.shield_outlined,
        ),
      ],
    ),
    (
      msg('Look closer'),
      [
        _card(
          'clip',
          msg('Clip that'),
          msg('Verses as a video, with moving words'),
          Icons.movie_creation_outlined,
        ),
        _card(
          'instruments',
          msg('Sound of the shofar'),
          msg('Hear the instruments of the Bible'),
          Icons.campaign_outlined,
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
}) => GuideView(
  Guide.viewOf(key) ?? key,
  child: _momentPage(key, repository: repository, settings: settings),
);

Widget _momentPage(
  String key, {
  required BibleRepository repository,
  required Settings settings,
}) => pageKeys.contains(key)
    ? readingPage(key, repository: repository, settings: settings)
    : WithMoments(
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
          'acrostics' => AcrosticsPage(
            repository: repository,
            moments: moments,
          ),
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
          'sleep' ||
          'whisper' ||
          'beats' ||
          'commute' ||
          'workout' ||
          'battle' ||
          'instruments' ||
          'clip' ||
          'echo' ||
          'original' ||
          'pray' ||
          'theater' ||
          'drop' ||
          'alarm' ||
          'minute' ||
          'hymns' => ListenPage(
            key,
            repository: repository,
            settings: settings,
          ),
          _ => SosPage(repository: repository, moments: moments),
        },
      );
