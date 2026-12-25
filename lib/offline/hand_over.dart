import 'dart:convert';
import 'dart:io';

import 'package:crypto/crypto.dart';
import 'package:flutter/services.dart';

import '../data/bible_repository.dart';
import '../i18n/i18n.dart';
import '../stories/picture_store.dart';
import '../voice/voices.dart';
import 'extras.dart';

/// Something to tell whoever is giving or being given a pack.
class PackProblem implements Exception {
  const PackProblem(this.message);

  final String message;

  @override
  String toString() => message;
}

/// One thing inside a pack: its name, such as voice/af_heart/GEN/1, and the
/// files it is kept as.
typedef PackItem = ({String name, List<File> files});

/// Something on this phone that can be given to another.
class Pack {
  const Pack(this.id, this.title, this.items, this.bytes);

  final String id;
  final String title;
  final List<PackItem> items;
  final int bytes;
}

/// Hands voices, pictures and study books from one phone to another without
/// the internet. A pack is one file: a line of its own, how long the list is,
/// the list, then the files end to end.
///
/// The phone that is given one believes none of it: every item has to have the
/// fingerprint the app itself carries (assets/genuine.txt.gz, tool/genuine.py)
/// before it is kept.
class HandOver {
  HandOver({required this.folder, Future<Map<String, String>> Function()? list})
    : _list = list ?? _shipped;

  /// Where the app keeps what it has downloaded.
  final Future<Directory> Function() folder;
  final Future<Map<String, String>> Function() _list;
  Map<String, String>? _genuine;

  static const _mark = 'B4L pack 1\n';
  static const extension = 'b4lpack';

  /// The computer voices. The people's recordings come from their own home and
  /// have no fingerprints, so they can't be checked and aren't handed on.
  static const _voices = [
    Voice.hannah,
    Voice.bella,
    Voice.emma,
    Voice.michael,
    Voice.cast,
  ];

  static Future<Map<String, String>> _shipped() async {
    final data = await rootBundle.load('assets/genuine.txt.gz');
    return read(gzip.decode(Uint8List.sublistView(data)));
  }

  static Map<String, String> read(List<int> text) => {
    for (final line in const LineSplitter().convert(ascii.decode(text)))
      if (line.split(' ') case [final name, final told]) name: told,
  };

  Future<Map<String, String>> get _known async => _genuine ??= await _list();

  /// Where an item's files belong, or null for a name that isn't one.
  static List<String>? _places(String name, int parts) {
    final bits = name.split('/');
    if (bits.any((bit) => !RegExp(r'^[A-Za-z0-9_-]+$').hasMatch(bit))) {
      return null;
    }
    switch (bits) {
      case ['voice', final voice, final code, final chapter] when parts == 2:
        final at = 'voices/$voice/$code/$chapter';
        return ['$at.ogg', '$at.times'];
      case ['picture', final set, final key] when parts > 0 && parts < 100:
        return [for (var i = 0; i < parts; i++) 'pictures/$set/$key/$i.webp'];
      case ['extra', final kind, final file] when parts == 1:
        return ['extras/$kind/$file.${kind == 'sound' ? 'mp3' : 'db'}'];
    }
    return null;
  }

  /// What is on this phone and may be given away.
  Future<List<Pack>> here() async {
    final base = (await folder()).path;
    final known = await _known;
    final out = <Pack>[];
    Future<void> add(String id, String title, List<PackItem> items) async {
      if (items.isEmpty) return;
      var bytes = 0;
      for (final item in items) {
        for (final file in item.files) {
          bytes += await file.length();
        }
      }
      out.add(Pack(id, title, items, bytes));
    }

    Future<List<FileSystemEntity>> inside(String path) async {
      final directory = Directory('$base/$path');
      return await directory.exists() ? directory.list().toList() : const [];
    }

    String last(FileSystemEntity entry) =>
        entry.uri.pathSegments.lastWhere((part) => part.isNotEmpty);

    for (final voice in _voices) {
      final items = <PackItem>[];
      for (final book in await inside('voices/${voice.id}')) {
        if (book is! Directory) continue;
        await for (final file in book.list()) {
          if (file is! File || !file.path.endsWith('.ogg')) continue;
          final times = File(
            '${file.path.substring(0, file.path.length - 4)}.times',
          );
          final name =
              'voice/${voice.id}/${last(book)}/${last(file).split('.').first}';
          if (known.containsKey(name) && await times.exists()) {
            items.add((name: name, files: [file, times]));
          }
        }
      }
      await add(
        'voice-${voice.id}',
        fill(t('{name}’s voice: {n} chapters'), {
          'name': voice.name,
          'n': items.length,
        }),
        items,
      );
    }
    for (final set in PictureSet.values) {
      final items = <PackItem>[];
      for (final each in await inside('pictures/${set.name}')) {
        if (each is! Directory) continue;
        final done = File('${each.path}/done');
        if (!await done.exists()) continue;
        final count = int.tryParse(await done.readAsString()) ?? 0;
        final name = 'picture/${set.name}/${last(each)}';
        if (count == 0 || !known.containsKey(name)) continue;
        items.add((
          name: name,
          files: [for (var i = 0; i < count; i++) File('${each.path}/$i.webp')],
        ));
      }
      await add('pictures-${set.name}', switch (set) {
        PictureSet.stories => t('Pictures for the story books'),
        PictureSet.art => t('Large engravings'),
      }, items);
    }
    Future<PackItem?> extra(String name) async {
      final path = _places('extra/$name', 1)!.single;
      final file = File('$base/$path');
      return await file.exists() && known.containsKey('extra/$name')
          ? (name: 'extra/$name', files: [file])
          : null;
    }

    for (final translation in Translation.values) {
      await add('bible-${translation.name}', translation.title, [
        ?await extra('bible/${translation.name}'),
      ]);
    }
    for (final part in StudyExtra.values) {
      await add('study-${part.name}', part.title, [?await extra(part.file)]);
    }
    await add('sounds', t('The longer sounds and hymns'), [
      for (final sound in Extras.sounds) ?await extra('sound/$sound'),
    ]);
    return out;
  }

  /// Writes [packs] into one file.
  Future<void> write(
    File to,
    List<Pack> packs, {
    void Function(double share)? onProgress,
  }) async {
    final items = [for (final pack in packs) ...pack.items];
    final list = <Map<String, Object>>[];
    var total = 0;
    for (final item in items) {
      final sizes = [for (final file in item.files) await file.length()];
      total += sizes.fold(0, (sum, size) => sum + size);
      list.add({'n': item.name, 's': sizes});
    }
    final head = utf8.encode(jsonEncode(list));
    await to.parent.create(recursive: true);
    final out = to.openWrite();
    try {
      out
        ..add(ascii.encode(_mark))
        ..add(ascii.encode('${head.length}\n'))
        ..add(head);
      var done = 0;
      for (final item in items) {
        for (final file in item.files) {
          await out.addStream(file.openRead());
          done += await file.length();
        }
        onProgress?.call(done / total);
      }
    } finally {
      await out.close();
    }
  }

  static final _notOurs = PackProblem(
    msg('This file is not a Branded 4 Life pack.'),
  );

  /// Checks and keeps everything in [pack]. Answers how many things were new.
  Future<int> take(File pack, {void Function(double share)? onProgress}) async {
    final base = (await folder()).path;
    final known = await _known;
    final file = await pack.open();
    try {
      final size = await file.length();
      final start = await file.read(_mark.length + 12);
      final text = latin1.decode(start);
      final end = text.startsWith(_mark)
          ? text.indexOf('\n', _mark.length)
          : -1;
      final length = end > 0
          ? int.tryParse(text.substring(_mark.length, end))
          : null;
      // The list of a whole Bible in every voice is far below this.
      if (length == null || length < 2 || length > 8 << 20) throw _notOurs;
      var at = end + 1;
      await file.setPosition(at);
      final List<({String name, List<int> sizes})> items;
      try {
        items = [
          for (final each
              in jsonDecode(utf8.decode(await file.read(length))) as List)
            (
              name: (each as Map)['n'] as String,
              sizes: (each['s'] as List).cast<int>().toList(),
            ),
        ];
      } catch (_) {
        throw _notOurs;
      }
      at += length;
      var fresh = 0, strange = 0;
      for (final (:name, :sizes) in items) {
        final places = _places(name, sizes.length);
        final whole = sizes.fold(0, (sum, size) => sum + size);
        if (sizes.any((size) => size < 0) || whole > 200 << 20) throw _notOurs;
        if (at + whole > size) {
          throw PackProblem(
            msg('Part of this pack is missing. Ask for it to be sent again.'),
          );
        }
        final told = known[name];
        if (places == null || told == null) {
          strange++;
        } else {
          final files = [for (final place in places) File('$base/$place')];
          var here = true;
          for (final each in files) {
            here = here && await each.exists();
          }
          if (!here) {
            await file.setPosition(at);
            final bytes = await file.read(whole);
            if (sha256.convert(bytes).toString().substring(0, 32) != told) {
              throw PackProblem(
                msg(
                  'This pack is not the real thing or was damaged on the way, so nothing more of it was kept.',
                ),
              );
            }
            await _keep(name, files, sizes, bytes);
            fresh++;
          }
        }
        at += whole;
        onProgress?.call(at / size);
      }
      if (fresh == 0 && strange > 0) {
        throw PackProblem(
          msg(
            'This pack was made by a different version of the app. Update both phones and try again.',
          ),
        );
      }
      return fresh;
    } finally {
      await file.close();
    }
  }

  static Future<void> _keep(
    String name,
    List<File> files,
    List<int> sizes,
    Uint8List bytes,
  ) async {
    await files.first.parent.create(recursive: true);
    var at = 0;
    // The sound goes last: with it there, the whole chapter is.
    final parts = <(File, Uint8List)>[];
    for (final (i, file) in files.indexed) {
      parts.add((file, Uint8List.sublistView(bytes, at, at + sizes[i])));
      at += sizes[i];
    }
    for (final (file, part) in parts.reversed) {
      final whole = File('${file.path}.part');
      await whole.writeAsBytes(part, flush: true);
      await whole.rename(file.path);
    }
    if (name.startsWith('picture/')) {
      await File(
        '${files.first.parent.path}/done',
      ).writeAsString('${files.length}');
    }
  }
}
