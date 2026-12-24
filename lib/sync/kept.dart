/// The rest of what a person keeps, so it follows their account to every
/// device: orders of service, the days they read (streaks), the edit keys of
/// links they shared and which of those are in the public gallery, and the
/// reading groups they belong to with the first name each group sees. The
/// same as the website's `Kept` (web/src/lib/user/backup.ts): maps are written
/// as sorted pairs, so both write the same text.
library;

import 'dart:convert';

import '../settings.dart';

typedef Pair = (String, String);

class Kept {
  const Kept({
    this.services = const [],
    this.days = const [],
    this.links = const [],
    this.listed = const [],
    this.groups = const [],
    this.names = const [],
    this.walls,
  });

  /// {id, title, date, items: [{id, kind, title, text}], share?, at}.
  final List<Map<String, Object?>> services;
  final List<String> days;

  /// Share link id and its edit key.
  final List<Pair> links;

  /// Share link ids listed in the public gallery.
  final List<String> listed;

  /// Plan key and the reading group it was shared with.
  final List<Pair> groups;

  /// Group id and the first name this person shows it.
  final List<Pair> names;

  /// Study walls, {id, title, data, at}; null from a version without them,
  /// which must not count as deleting any.
  final List<Map<String, Object?>>? walls;

  static const none = Kept();

  /// The kept section of a backup, or null when it has none (an older
  /// version wrote it), which must not count as deleting anything.
  static Kept? read(Object? raw) {
    if (raw is! Map) return null;
    List<Pair> pairs(Object? v) => [
      if (v is List)
        for (final x in v)
          if (x case [final String a, final String b]) (a, b),
    ];
    List<String> strings(Object? v) => [
      if (v is List)
        for (final x in v)
          if (x is String) x,
    ];
    return Kept(
      services: [
        if (raw['services'] case final List<Object?> all)
          for (final s in all)
            if (s case {
              'id': final String id,
              'at': final int at,
              'items': final List<Object?> items,
            })
              _service(
                id: id,
                title: s['title'] is String ? s['title'] as String : '',
                date: s['date'] is String ? s['date'] as String : '',
                items: [
                  for (final i in items)
                    if (i case {
                      'kind': final String kind,
                      'title': final String title,
                    })
                      {
                        'id': i['id'] is String ? i['id'] : '',
                        'kind': kind,
                        'title': title,
                        'text': i['text'] is String ? i['text'] : '',
                      },
                ],
                share: s['share'] is String ? s['share'] as String : '',
                at: at,
              ),
      ],
      days: strings(raw['days']),
      links: pairs(raw['links']),
      listed: strings(raw['listed']),
      groups: pairs(raw['groups']),
      names: pairs(raw['names']),
      walls: _walls(raw['walls']),
    );
  }

  /// The written, sorted shape.
  Map<String, Object?> toJson() {
    int byId(Map<String, Object?> a, Map<String, Object?> b) =>
        (a['id'] as String).compareTo(b['id'] as String);
    List<List<String>> sorted(List<Pair> p) => [
      for (final (a, b) in [...p]..sort((x, y) => x.$1.compareTo(y.$1))) [a, b],
    ];
    final days = {...this.days}.toList()..sort();
    return {
      'services': [
        for (final s in [...services]..sort(byId))
          _service(
            id: s['id'] as String,
            title: s['title'] as String? ?? '',
            date: s['date'] as String? ?? '',
            items: [
              for (final i in (s['items'] as List?) ?? const [])
                {
                  'id': (i as Map)['id'] ?? '',
                  'kind': i['kind'],
                  'title': i['title'],
                  'text': i['text'] ?? '',
                },
            ],
            share: s['share'] as String? ?? '',
            at: s['at'] as int,
          ),
      ],
      'days': days.length > 800 ? days.sublist(days.length - 800) : days,
      'links': sorted(links),
      'listed': {...listed}.toList()..sort(),
      'groups': sorted(groups),
      'names': sorted(names),
      if (walls case final walls?) 'walls': [...walls]..sort(byId),
    };
  }

  /// What this phone keeps, from [settings].
  static Kept of(Settings settings) {
    List<Map<String, Object?>> services;
    try {
      final all = jsonDecode(settings.services);
      services = [
        if (all is List)
          for (final s in all)
            if (s is Map<String, Object?>) s,
      ];
    } on FormatException {
      services = const [];
    }
    final ids = settings.shareKeyIds();
    return Kept(
      services: services,
      days: settings.readingDays,
      links: [
        for (final id in ids)
          if (settings.shareKey(id) case final key?) (id, key),
      ],
      listed: [
        for (final id in settings.listedIds())
          if (settings.publicListed(id)) id,
      ],
      groups: [
        for (final plan in settings.groupPlanKeys())
          if (settings.groupOf(plan) case final id?) (plan, id),
      ],
      names: [
        for (final id in settings.groupNameIds())
          if (settings.groupName(id) case final name when name.isNotEmpty)
            (id, name),
      ],
      walls: wallsIn(settings),
    );
  }

  /// Makes [settings] hold exactly this.
  void applyTo(Settings settings) {
    settings.services = jsonEncode(toJson()['services']);
    settings.readingDays = toJson()['days'] as List<String>;
    if (walls != null) settings.walls = jsonEncode(toJson()['walls']);
    final keys = {for (final (id, key) in links) id: key};
    for (final id in settings.shareKeyIds()) {
      if (!keys.containsKey(id)) settings.setShareKey(id, null);
    }
    keys.forEach(settings.setShareKey);
    final on = {...listed};
    for (final id in settings.listedIds()) {
      if (!on.contains(id)) settings.setPublicListed(id, false);
    }
    for (final id in on) {
      settings.setPublicListed(id, true);
    }
    final plans = {for (final (plan, id) in groups) plan: id};
    for (final plan in settings.groupPlanKeys()) {
      if (!plans.containsKey(plan)) settings.forgetGroupOf(plan);
    }
    plans.forEach(settings.setGroupOf);
    final given = {for (final (id, name) in names) id: name};
    for (final id in settings.groupNameIds()) {
      if (!given.containsKey(id)) settings.setGroupName(id, '');
    }
    given.forEach(settings.setGroupName);
  }

  /// Adds [other] to this (a backup file read in): nothing here is lost.
  Kept plus(Kept other) {
    final services = {for (final s in this.services) s['id'] as String: s};
    for (final s in other.services) {
      final had = services[s['id'] as String];
      if (had == null || (s['at'] as int) > (had['at'] as int)) {
        services[s['id'] as String] = s;
      }
    }
    List<Pair> both(List<Pair> mine, List<Pair> theirs) => [
      ...{
        for (final (a, b) in theirs) a: b,
        for (final (a, b) in mine) a: b,
      }.entries.map((e) => (e.key, e.value)),
    ];
    final walls = {
      for (final w in this.walls ?? const <Map<String, Object?>>[]) w['id']: w,
    };
    for (final w in other.walls ?? const <Map<String, Object?>>[]) {
      final had = walls[w['id']];
      if (had == null || (w['at'] as int) > (had['at'] as int)) {
        walls[w['id']] = w;
      }
    }
    return Kept(
      services: services.values.toList(),
      walls: this.walls == null && other.walls == null
          ? null
          : walls.values.toList(),
      days: [...days, ...other.days],
      links: both(links, other.links),
      listed: [...listed, ...other.listed],
      groups: both(groups, other.groups),
      names: both(names, other.names),
    );
  }
}

List<Map<String, Object?>>? _walls(Object? raw) => raw is! List
    ? null
    : [
        for (final w in raw)
          if (w case {
            'id': final String id,
            'title': final String title,
            'data': final String data,
            'at': final int at,
          })
            {'id': id, 'title': title, 'data': data, 'at': at},
      ];

/// The study walls on this phone (web/src/rooms/wall.ts).
List<Map<String, Object?>> wallsIn(Settings settings) {
  try {
    return _walls(jsonDecode(settings.walls)) ?? const [];
  } on FormatException {
    return const [];
  }
}

Map<String, Object?> _service({
  required String id,
  required String title,
  required String date,
  required List<Map<String, Object?>> items,
  required String share,
  required int at,
}) => {
  'id': id,
  'title': title,
  'date': date,
  'items': items,
  if (share.isNotEmpty) 'share': share,
  'at': at,
};
