import 'dart:convert';
import 'dart:math';

import '../data/bible_repository.dart';
import '../i18n/i18n.dart';
import '../settings.dart';
import '../study/sermon_presenter.dart';
import '../study/sermons_screen.dart';

/// Church mode (web/src/lib/church.ts on the website): an order of service a
/// leader builds, puts on the projector a screen at a time, and shares as a
/// link the congregation can follow.

enum PartKind { song, reading, prayer, sermon, notice }

/// The name of each kind of part, passed to t().
final partNames = {
  PartKind.song: msg('Song'),
  PartKind.reading: msg('Reading'),
  PartKind.prayer: msg('Prayer'),
  PartKind.sermon: msg('Sermon'),
  PartKind.notice: msg('Notice'),
};

String _newId() {
  final r = Random();
  return List.generate(8, (_) => r.nextInt(36).toRadixString(36)).join();
}

class Part {
  Part(this.kind, {String? id, this.title = '', this.text = ''})
    : id = id ?? _newId();

  final String id;
  PartKind kind;

  /// The song's name, the passage ("Psalm 23"), the sermon's title…
  String title;

  /// Words to show under it: a song's lines, a notice, a prayer.
  String text;

  bool get isEmpty => title.trim().isEmpty && text.trim().isEmpty;

  Map<String, Object?> toShare() => {
    'kind': kind.name,
    'title': title,
    'text': text,
  };

  Map<String, Object?> toJson() => {'id': id, ...toShare()};

  static Part? fromJson(Object? raw) {
    if (raw is! Map) return null;
    final kind = PartKind.values
        .where((k) => k.name == raw['kind'])
        .firstOrNull;
    final title = raw['title'];
    if (kind == null || title is! String) return null;
    final text = raw['text'];
    return Part(
      kind,
      id: raw['id'] is String ? raw['id'] as String : null,
      title: title.length > 200 ? title.substring(0, 200) : title,
      text: text is String
          ? (text.length > 4000 ? text.substring(0, 4000) : text)
          : '',
    );
  }
}

class Service {
  Service({
    String? id,
    this.title = '',
    required this.date,
    required this.parts,
    this.share,
    int? at,
  }) : id = id ?? _newId(),
       at = at ?? DateTime.now().millisecondsSinceEpoch;

  final String id;
  String title;

  /// yyyy-mm-dd
  String date;
  final List<Part> parts;

  /// The share link's id, once shared.
  String? share;
  final int at;

  /// A new service for the coming Sunday, with the usual parts.
  factory Service.planned(DateTime now) => Service(
    date: nextSunday(now),
    parts: [
      Part(PartKind.song),
      Part(PartKind.reading),
      Part(PartKind.prayer),
      Part(PartKind.sermon),
      Part(PartKind.song),
    ],
  );

  /// The body of a share link: only the order, no ids.
  Map<String, Object?> toShare() => {
    'date': date,
    'items': [
      for (final p in parts)
        if (!p.isEmpty) p.toShare(),
    ],
  };

  Map<String, Object?> toJson() => {
    'id': id,
    'title': title,
    'date': date,
    'items': [for (final p in parts) p.toJson()],
    'share': share,
    'at': at,
  };

  static Service? fromJson(Object? raw) {
    if (raw is! Map || raw['id'] is! String) return null;
    return Service(
      id: raw['id'] as String,
      title: raw['title'] is String ? raw['title'] as String : '',
      date: raw['date'] is String ? raw['date'] as String : '',
      parts: [
        for (final p in raw['items'] is List ? raw['items'] as List : const [])
          ?Part.fromJson(p),
      ],
      share: raw['share'] is String ? raw['share'] as String : null,
      at: raw['at'] is int ? raw['at'] as int : null,
    );
  }

  /// An order of service someone shared, or null if it is not one.
  static Service? shared(String title, Object? body) {
    if (body is! Map || body['items'] is! List) return null;
    return Service(
      title: title,
      date: body['date'] is String ? body['date'] as String : '',
      parts: [
        for (final p in (body['items'] as List).take(60)) ?Part.fromJson(p),
      ],
    );
  }
}

/// Next Sunday, or today when it is Sunday, as yyyy-mm-dd.
String nextSunday(DateTime now) {
  final d = DateTime(now.year, now.month, now.day + (7 - now.weekday) % 7);
  return '${d.year}-${'${d.month}'.padLeft(2, '0')}-${'${d.day}'.padLeft(2, '0')}';
}

/// The services kept on this phone, newest date first.
List<Service> loadServices(Settings settings) {
  try {
    final list = jsonDecode(settings.services);
    if (list is! List) return [];
    return [for (final s in list) ?Service.fromJson(s)]..sort((a, b) {
      final byDate = b.date.compareTo(a.date);
      return byDate != 0 ? byDate : b.at.compareTo(a.at);
    });
  } on FormatException {
    return [];
  }
}

void saveService(Settings settings, Service service) {
  final all = loadServices(settings).where((s) => s.id != service.id);
  settings.services = jsonEncode([
    service.toJson(),
    for (final s in all) s.toJson(),
  ]);
}

void deleteService(Settings settings, String id) {
  settings.services = jsonEncode([
    for (final s in loadServices(settings))
      if (s.id != id) s.toJson(),
  ]);
}

/// The service as screens for the projector, as the website makes them: its
/// title, then a screen naming each part, each verse of a reading, and a
/// song's or notice's words a verse (a paragraph) at a time.
List<SermonSlide> serviceSlides(BibleRepository repository, Service service) {
  final out = <SermonSlide>[
    if (service.title.trim().isNotEmpty)
      SermonSlide(SlideKind.title, service.title.trim()),
  ];
  for (final part in service.parts) {
    if (part.isEmpty) continue;
    final name = t(partNames[part.kind]!);
    final title = part.title.trim();
    out.add(
      SermonSlide(SlideKind.title, title.isEmpty ? name : '$name: $title'),
    );
    if (part.kind == PartKind.reading) {
      for (final ref in findRefs(repository, title)) {
        final p = ref.passage;
        final book = repository.book(p.book).name;
        final first = p.verse ?? 1;
        final last = p.verse == null ? 12 : ref.last;
        for (var v = first; v <= last; v++) {
          final words = repository
              .verseText(Passage(p.book, p.chapter, v))
              .replaceAll(RegExp(r'\s+'), ' ')
              .trim();
          if (words.isEmpty) {
            if (p.verse == null) break;
            continue;
          }
          out.add(SermonSlide(SlideKind.verse, words, '$book ${p.chapter}:$v'));
        }
      }
    }
    for (final para in part.text.split(RegExp(r'\n\s*\n'))) {
      if (para.trim().isNotEmpty) {
        out.add(SermonSlide(SlideKind.note, para.trim()));
      }
    }
  }
  return out;
}
