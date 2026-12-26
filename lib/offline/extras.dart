import 'dart:convert';
import 'dart:io';

import 'package:crypto/crypto.dart';
import 'package:flutter/foundation.dart';

import '../i18n/i18n.dart';
import '../update/updates.dart';
import '../voice/voice_store.dart';

/// Something to tell the reader, said plainly.
class ExtraProblem implements Exception {
  const ExtraProblem(this.message);

  final String message;

  @override
  String toString() => message;
}

/// The parts of study that are fetched when they are first wanted.
enum StudyExtra {
  notes(3),
  commentary(6),
  old(4),
  meaning(8);

  const StudyExtra(this.megabytes);

  /// In the language being shown.
  String get title => switch (this) {
    notes => t('Study notes, introductions and articles'),
    commentary => t('The fuller commentary and Smith’s dictionary'),
    old => t('The oldest English Bibles'),
    meaning => t('Search by meaning'),
  };

  /// About how much there is to download.
  final int megabytes;

  /// Its name in the pack.
  String get file => 'study/$name';
}

typedef _Item = ({int at, int length, String sha256});

/// What the app leaves out to stay small and fetches when it is first wanted:
/// the longer sounds, the translations beside the King James and the parts of
/// study in [StudyExtra]. They are published as one pack
/// (tool/build_extras.py), "sound/<name>", "bible/<code>" and "study/<name>",
/// and stay on the phone once fetched.
class Extras extends ChangeNotifier {
  Extras({required this.folder, Fetch? fetch})
    : _fetch = fetch ?? VoiceStore.download;

  final Future<Directory> Function() folder;
  final Fetch _fetch;

  static const release = 'extras-2';

  /// The sounds that are in the app: short ones, wanted on the instant, and
  /// the birds that the verse alarm wakes to. The same as in pubspec.yaml.
  static const soundsInApp = {
    'bells',
    'birds',
    'cymbals',
    'flute',
    'harp',
    'lyre',
    'rush',
    'shofar',
    'splash',
    'stone',
    'tambourine',
    'thunder',
    'trumpet',
  };

  /// The sounds in the pack.
  static const sounds = {
    'beat-110',
    'beat-140',
    'beat-165',
    'drone',
    'fire',
    'heaven',
    'hymn-adeste',
    'hymn-antioch',
    'hymn-bethany',
    'hymn-china',
    'hymn-converse',
    'hymn-ein-feste-burg',
    'hymn-eventide',
    'hymn-greensleeves',
    'hymn-mendelssohn',
    'hymn-new-britain',
    'hymn-nicaea',
    'hymn-nun-danket',
    'hymn-ode-to-joy',
    'hymn-old-hundredth',
    'hymn-passion-chorale',
    'hymn-stille-nacht',
    'hymn-veni-emmanuel',
    'lapping',
    'march',
    'murmur',
    'night',
    'place-bethany',
    'place-carmel',
    'place-galilee',
    'place-jerusalem',
    'place-jordan',
    'place-patmos',
    'rain',
    'river',
    'rumble',
    'shout',
    'storm',
    'waves',
    'wind',
  };

  final _have = <String, File>{};
  final _fetching = <String, Future<File>>{};
  Map<String, _Item>? _list;

  static Uri _address(String file) =>
      Uri.parse('$releasesAddress/download/$release/$file');

  /// Sounds.kt reads the same place.
  Future<File> _fileFor(String name) async {
    final to = '${(await folder()).path}/extras/$name';
    // The Spanish Bible was set right in extras-2, under a name of its own.
    if (name == 'bible/spanish') return File('$to-2.db');
    return File(name.startsWith('sound/') ? '$to.mp3' : '$to.db');
  }

  /// Looks over what is on the phone.
  Future<void> scan() async {
    final base = '${(await folder()).path}/extras';
    for (final kind in const ['sound', 'bible', 'study']) {
      final directory = Directory('$base/$kind');
      if (!await directory.exists()) continue;
      await for (final file in directory.list()) {
        if (file is! File) continue;
        final name = file.uri.pathSegments.last;
        if (name.endsWith('.part')) continue;
        if (name == 'spanish.db') {
          await file.delete();
          continue;
        }
        final key = name.split('.').first.replaceFirst(RegExp(r'-2$'), '');
        _have['$kind/$key'] = file;
      }
    }
    notifyListeners();
  }

  /// The file, if it is on the phone.
  File? here(String name) => _have[name];

  /// Whether a sound can be played now.
  bool hasSound(String name) =>
      soundsInApp.contains(name) || _have.containsKey('sound/$name');

  /// Has these sounds on the phone.
  Future<void> getSounds(Iterable<String> names) async {
    for (final name in names) {
      if (!hasSound(name)) await get('sound/$name');
    }
  }

  /// The file, fetched if it is not on the phone yet.
  Future<File> get(String name) async =>
      _have[name] ??
      await (_fetching[name] ??= _get(name).whenComplete(() {
        _fetching.remove(name);
      }));

  Future<Map<String, _Item>> _index() async {
    if (_list case final list?) return list;
    final bytes = await _fetch(_address('extras.json'));
    if (bytes == null) {
      throw const ExtraProblem("This isn't ready to download yet.");
    }
    final data = jsonDecode(utf8.decode(bytes)) as Map;
    if (data['v'] != 1) throw const FormatException('Unknown list');
    return _list = {
      for (final MapEntry(:key, :value) in (data['items'] as Map).entries)
        key as String: (
          at: (value as Map)['at'] as int,
          length: value['length'] as int,
          sha256: value['sha256'] as String,
        ),
    };
  }

  Future<File> _get(String name) async {
    try {
      final item = (await _index())[name];
      if (item == null) {
        throw const ExtraProblem("This isn't ready to download yet.");
      }
      final bytes = await _fetch(
        _address('extras.pack'),
        from: item.at,
        length: item.length,
      );
      if (bytes == null || sha256.convert(bytes).toString() != item.sha256) {
        // The list may be older than the pack.
        _list = null;
        throw const ExtraProblem('The download was damaged. Try again.');
      }
      final file = await _fileFor(name);
      await file.parent.create(recursive: true);
      final part = File('${file.path}.part');
      await part.writeAsBytes(
        name.startsWith('sound/') ? bytes : gzip.decode(bytes),
        flush: true,
      );
      final kept = _have[name] = await part.rename(file.path);
      notifyListeners();
      return kept;
    } on ExtraProblem {
      rethrow;
    } catch (error) {
      debugPrint('Download of $name failed: $error');
      throw const ExtraProblem("Couldn't download. Check your connection.");
    }
  }

  /// How many of [names] are on the phone, and their size in bytes.
  Future<({int items, int bytes})> onPhone(Iterable<String> names) async {
    var items = 0, bytes = 0;
    for (final name in names) {
      final file = _have[name];
      if (file == null) continue;
      items++;
      bytes += await file.length();
    }
    return (items: items, bytes: bytes);
  }

  Future<void> remove(Iterable<String> names) async {
    final gone = [for (final name in names) ?_have.remove(name)];
    // Whoever has one open lets go of it first.
    notifyListeners();
    for (final file in gone) {
      if (await file.exists()) await file.delete();
    }
  }
}
