/// Make it and keep it: what the study wall, the printed Bible and the tap
/// cards (web/src/rooms/pages) ask of the app, and the ways in from a verse.
/// See notes/KEEP.md.
library;

import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../art/art_content.dart' as art;
import '../data/bible_repository.dart';
import '../data/user_data.dart';
import '../device/device.dart';
import '../device/note_lock.dart';
import '../rooms/daily.dart';
import '../rooms/rooms_page.dart';
import '../rooms/rooms_store.dart';
import '../settings.dart';
import '../settings_scope.dart';
import '../sync/kept.dart' show wallsIn;

/// The questions [keepFound] answers.
const keepAsks = {
  'marks',
  'asset',
  'engravings',
  'links',
  'original',
  'names',
  'walls',
  'saveWall',
  'dropWall',
  'tag',
};

/// What a page may ask for. Posters, shirts, stickers and the like draw with the
/// large engravings (art/hero), lists with the small ones.
final _asset = RegExp(
  r'^(fonts/[\w-]+\.ttf|sounds/[a-z-]+\.mp3|art/(thumb|hero)/\d{3}\.webp)$',
);

/// The room's question [what], answered; null when there is no answer.
Future<Object?> keepFound(
  String what,
  Object? value, {
  required BibleRepository repository,
  required Settings settings,
  UserData? userData,
  Device? device,
}) async {
  switch ((what, value)) {
    case ('marks', final int book):
      if (NoteLock.hides(settings, device) && !await NoteLock.ask(device!)) {
        return null;
      }
      return [
        for (final (at, mark) in userData?.all() ?? const <(Passage, Mark)>[])
          if (at.book == book && at.verse != null)
            {
              'chapter': at.chapter,
              'verse': at.verse,
              'highlight': mark.highlight,
              'note': mark.note,
            },
      ];
    case ('asset', final String name):
      if (!_asset.hasMatch(name)) return null;
      final data = await rootBundle.load('assets/$name');
      return writeRoomFile((
        type: switch (name.split('.').last) {
          'ttf' => 'font/ttf',
          'mp3' => 'audio/mpeg',
          _ => 'image/webp',
        },
        bytes: data.buffer.asUint8List(data.offsetInBytes, data.lengthInBytes),
      ));
    case ('engravings', _):
      return [
        for (final each in art.engravings)
          {'n': each.number, 'title': each.title},
      ];
    case ('links', {'book': final int book, 'chapter': final int chapter}):
      final verse = (value as Map)['verse'];
      final at = Passage(book, chapter, verse is int ? verse : 1);
      return [
        for (final link in repository.crossReferences(at))
          for (final each in _verses(link))
            '${repository.book(link.target.book).code} '
                '${link.target.chapter}:$each',
      ];
    case ('original', {'book': final int book, 'chapter': final int chapter}):
      final verse = (value as Map)['verse'];
      return [
        for (final word in repository.wordsAt(
          Passage(book, chapter, verse is int ? verse : 1),
        ))
          {'t': word.text, 'say': word.translit, 'gloss': word.gloss},
      ];
    case ('names', final String like):
      return [
        for (final (name, _) in repository.namesLike(like, limit: 8))
          {'name': name.name, 'about': name.summary},
      ];
    case ('walls', _):
      return wallsIn(settings);
    case (
      'saveWall',
      {
        'id': final String id,
        'title': final String title,
        'data': final String data,
        'at': final num at,
      },
    ):
      settings.walls = jsonEncode([
        {'id': id, 'title': title, 'data': data, 'at': at.toInt()},
        for (final wall in wallsIn(settings))
          if (wall['id'] != id) wall,
      ]);
      return true;
    case ('dropWall', final String id):
      settings.walls = jsonEncode([
        for (final wall in wallsIn(settings))
          if (wall['id'] != id) wall,
      ]);
      return true;
    case ('tag', final String url):
      return await device?.writeTag(url) ?? 'none';
  }
  return null;
}

/// Each verse of a link that may name several, as "Romans 5:8–10".
Iterable<int> _verses(CrossReference link) {
  final from = link.target.verse ?? 1;
  final end = RegExp(r':\d+–(\d+)').firstMatch(link.label)?[1];
  final to = end == null ? from : int.parse(end).clamp(from, from + 20);
  return [for (var v = from; v <= to; v++) v];
}

/// The verse a tap card opens, from branded4life.net/t/JHN.3.16
/// (web/worker/tap.ts).
Passage? tapPlaceIn(String text, List<Book> books) {
  final found = RegExp(
    r'branded4life\.net/t/([1-3]?[A-Za-z]{2,3})\.(\d{1,3})(?:\.(\d{1,3}))?',
  ).firstMatch(text);
  if (found == null) return null;
  final code = found[1]!.toUpperCase();
  final book = books.where((each) => each.code == code).firstOrNull;
  final chapter = int.parse(found[2]!);
  if (book == null || chapter < 1 || chapter > book.chapters) return null;
  final verse = int.tryParse(found[3] ?? '');
  return Passage(book.id, chapter, verse == 0 ? null : verse);
}

/// Opens [room] with what was [given]; what the reader chose to read there
/// goes to [onGo].
Future<void> openKeep(
  BuildContext context,
  String room, {
  required BibleRepository repository,
  required Settings settings,
  required RoomGiven given,
  required ValueChanged<Passage> onGo,
  UserData? userData,
}) async {
  final to = await Navigator.of(context).push<Passage>(
    MaterialPageRoute(
      builder: (_) => RoomsPage(
        room,
        repository: repository,
        settings: settings,
        userData: userData,
        given: given,
      ),
    ),
  );
  if (to != null) onGo(to);
}

/// What a verse's bar offers of all this: `wall`, `tap` or `voices`. Null
/// where the app's settings are out of reach.
ValueChanged<String>? keepVerse(
  BuildContext context, {
  required BibleRepository repository,
  required UserData userData,
  required Passage passage,
  required String words,
  required ValueChanged<Passage> onGo,
}) {
  final settings = SettingsScope.maybeOf(context);
  if (settings == null || settings.kidsMode) return null;
  final book = repository.book(passage.book);
  final at = '${passage.chapter}:${passage.verse}';
  return (room) => room == 'voices'
      ? VoiceHooks.open?.call(
          'live/voices-${book.code}_${passage.chapter}_${passage.verse}',
        )
      : openKeep(
          context,
          room,
          repository: repository,
          settings: settings,
          userData: userData,
          onGo: onGo,
          given: room == 'tap'
              ? RoomGiven(place: passage)
              : RoomGiven(
                  pin: {
                    'k': 'verse',
                    't': '${book.name} $at',
                    's': words.replaceAll(RegExp(r'\s+'), ' ').trim(),
                    'ref': '${book.code} $at',
                  },
                ),
        );
}

/// Opens a live page; set by the shell, as LiveHooks is.
abstract final class VoiceHooks {
  static ValueChanged<String>? open;
}
