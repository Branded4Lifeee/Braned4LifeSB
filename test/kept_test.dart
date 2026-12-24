import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:b4l_study_bible/settings.dart';
import 'package:b4l_study_bible/sync/kept.dart';
import 'package:b4l_study_bible/sync/sync_merge.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// What the website writes for the same kept section (web tests: kept.test.ts).
const website =
    '{"services":[{"id":"s0","title":"Old","date":"","items":[],"share":"abcdefghij","at":2},{"id":"s1","title":"Advent","date":"2026-12-20","items":[{"id":"a","kind":"song","title":"O Come","text":"x"}],"at":5}],"days":["2026-12-01","2026-12-16"],"links":[["aa","k1"],["zz","k2"]],"listed":["a","b"],"groups":[["own.1","g1"]],"names":[["g1","Ann"]],"walls":[{"id":"w1","title":"Blood","data":"{}","at":3}]}';

Kept sample() => const Kept(
  services: [
    {
      'id': 's1',
      'title': 'Advent',
      'date': '2026-12-20',
      'items': [
        {'id': 'a', 'kind': 'song', 'title': 'O Come', 'text': 'x'},
      ],
      'share': null,
      'at': 5,
    },
    {
      'id': 's0',
      'title': 'Old',
      'date': '',
      'items': [],
      'share': 'abcdefghij',
      'at': 2,
    },
  ],
  days: ['2026-12-16', '2026-12-01'],
  links: [('zz', 'k2'), ('aa', 'k1')],
  listed: ['b', 'a'],
  groups: [('own.1', 'g1')],
  names: [('g1', 'Ann')],
  walls: [
    {'id': 'w1', 'title': 'Blood', 'data': '{}', 'at': 3},
  ],
);

BackupData withKept(Kept k) => BackupData(studies: const [], kept: k);

void main() {
  Future<Settings> fresh() async {
    SharedPreferences.setMockInitialValues({});
    return Settings(await SharedPreferences.getInstance());
  }

  test('writes what the website writes, and reads it back', () {
    expect(jsonEncode(sample().toJson()), website);
    final back = readBackup(writeBackup(withKept(sample())));
    expect(jsonEncode(back.kept!.toJson()), website);
  });

  test('a copy without it changes nothing', () {
    final base = withKept(const Kept(links: [('aa', 'k1')]));
    final local = withKept(const Kept(links: [('aa', 'k1'), ('bb', 'k2')]));
    final remote = readBackup(
      jsonEncode({...jsonDecode(writeBackup(BackupData())), 'kept': null}),
    );
    expect(remote.kept, isNull);
    expect(mergeSync(base, local, remote).data.kept!.links, [
      ('aa', 'k1'),
      ('bb', 'k2'),
    ]);
  });

  test('joins both sides', () {
    Map<String, Object?> service(String id, String title, int at) => {
      'id': id,
      'title': title,
      'date': '',
      'items': const [],
      'at': at,
    };
    final base = withKept(
      Kept(
        days: const ['2026-12-01'],
        links: const [('aa', 'k1')],
        listed: const ['aa'],
        groups: const [('own.1', 'g1')],
        names: const [('g1', 'Ann')],
        services: [service('s1', 'Advent', 1)],
      ),
    );
    final local = withKept(
      Kept(
        days: const ['2026-12-01', '2026-12-02'],
        links: const [('aa', 'k1'), ('bb', 'k2')],
        groups: const [('own.1', 'g1')],
        names: const [('g1', 'Annie')],
        services: [service('s1', 'Advent I', 5)],
      ),
    );
    final remote = withKept(
      Kept(
        days: const ['2026-12-03'],
        links: const [('aa', 'k1')],
        listed: const ['aa'],
        groups: const [('own.1', 'g1'), ('own.2', 'g2')],
        names: const [('g1', 'Ann')],
        services: [service('s1', 'Advent', 1), service('s2', 'Christmas', 3)],
      ),
    );
    final k = readBackup(
      writeBackup(mergeSync(base, local, remote).data),
    ).kept!;
    expect(k.days, ['2026-12-01', '2026-12-02', '2026-12-03']);
    expect(k.links, [('aa', 'k1'), ('bb', 'k2')]);
    expect(k.listed, isEmpty);
    expect(k.groups, [('own.1', 'g1'), ('own.2', 'g2')]);
    expect(k.names, [('g1', 'Annie')]);
    expect([for (final s in k.services) s['title']], ['Advent I', 'Christmas']);
  });

  test('walls are joined, and an older version deletes none', () {
    Map<String, Object?> wall(String id, String title, int at) => {
      'id': id,
      'title': title,
      'data': '{}',
      'at': at,
    };
    final base = withKept(Kept(walls: [wall('a', 'One', 1), wall('b', 'Two', 1)]));
    final local = withKept(Kept(walls: [wall('a', 'One!', 5)]));
    final remote = withKept(
      Kept(walls: [...base.kept!.walls!, wall('c', 'Three', 2)]),
    );
    expect(
      {for (final w in mergeSync(base, local, remote).data.kept!.walls!) w['title']},
      {'One!', 'Three'},
    );
    expect(
      mergeSync(base, base, withKept(const Kept())).data.kept!.walls,
      hasLength(2),
    );
  });

  test('is read from the phone and put back', () async {
    final settings = await fresh();
    sample().applyTo(settings);
    expect(settings.shareKey('aa'), 'k1');
    expect(settings.publicListed('b'), isTrue);
    expect(settings.groupOf('own.1'), 'g1');
    expect(settings.groupName('g1'), 'Ann');
    expect(settings.readingDays, ['2026-12-01', '2026-12-16']);
    expect(jsonEncode(Kept.of(settings).toJson()), website);

    const Kept(links: [('aa', 'k9')], groups: [], names: []).applyTo(settings);
    expect(settings.shareKey('aa'), 'k9');
    expect(settings.shareKey('zz'), isNull);
    expect(settings.publicListed('b'), isFalse);
    expect(settings.groupOf('own.1'), isNull);
    expect(settings.groupName('g1'), '');
    expect(settings.services, '[]');
  });
}
