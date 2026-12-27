import 'dart:io';
import 'dart:typed_data';

import 'package:b4l_study_bible/data/bible_repository.dart';
import 'package:b4l_study_bible/settings.dart';
import 'package:b4l_study_bible/sound/clip.dart';
import 'package:b4l_study_bible/sound/listening.dart';
import 'package:b4l_study_bible/sound/scenes.dart';
import 'package:b4l_study_bible/sound/sounds.dart';
import 'package:b4l_study_bible/sound/telling.dart';
import 'package:b4l_study_bible/sound/told_pages.dart';
import 'package:b4l_study_bible/voice/player.dart';
import 'package:b4l_study_bible/voice/timings.dart';
import 'package:b4l_study_bible/voice/voice_store.dart';
import 'package:flutter/material.dart' hide Step;
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'test_repository.dart';
import 'voice_test.dart' show FakeSpeech;

class FakeSounds implements SoundOut {
  Levels now = const {};
  final heard = <String>[];

  @override
  Future<void> beds(
    Levels levels,
    Scenes scenes, {
    double seconds = 2.4,
  }) async => now = levels;

  @override
  Future<void> once(String name, double level) async => heard.add(name);

  @override
  Future<void> ready(Iterable<String> names) async {}
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  testWidgets('a page told line by line opens before anything is said', (
    tester,
  ) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: ToldPage(
          label: 'Bedtime theater',
          title: 'The flood',
          steps: [Step('It rained.'), Step('The ark floated.')],
        ),
      ),
    );
    expect(tester.takeException(), isNull);
    expect(find.text('It rained.'), findsOneWidget);
    expect(find.text('The ark floated.'), findsOneWidget);
  });
  final scenes = Scenes.parse(File('assets/scenes.json').readAsStringSync());

  Future<Settings> settings(String mode) async {
    SharedPreferences.setMockInitialValues({'cinema': mode});
    return Settings(await SharedPreferences.getInstance());
  }

  test('the storm stops at "Be still", and subtle is quieter', () {
    final storm = scenes.at('MRK', 4, 36.5, 'dramatic').levels;
    expect(storm['storm'], greaterThan(0.3));
    final calm = scenes.at('MRK', 4, 38.6, 'dramatic').levels;
    expect(calm.keys, ['lapping']);
    final soft = scenes.at('MAT', 27, 45, 'subtle').levels;
    expect(soft.containsKey('drone'), isFalse);
    expect(scenes.at('GEN', 5, 3, 'subtle').levels.keys, ['wind']);
  });

  test('every sound named is in the app', () {
    for (final name in scenes.loops.keys) {
      expect(File('assets/sounds/$name.mp3').existsSync(), isTrue);
    }
  });

  test('sounds follow the reading and stop with it', () async {
    final out = FakeSounds();
    final cinema = Cinema(out, await settings('dramatic'));
    await cinema.follow('JOS', 6, 19);
    await cinema.follow('JOS', 6, 19.9);
    expect(out.heard, ['shofar', 'thunder']);
    expect(out.now, contains('shout'));
    await cinema.rest();
    expect(out.now, isEmpty);
  });

  test('nothing is heard when it is off', () async {
    final out = FakeSounds();
    await Cinema(out, await settings('off')).follow('JOS', 6, 19);
    expect(out.now, isEmpty);
    expect(out.heard, isEmpty);
  });

  group('the Listen room', () {
    late BibleRepository repository;
    late Listening listening;
    setUpAll(() {
      repository = openTestRepository();
      listening = Listening.parse(
        File('assets/listen.json').readAsStringSync(),
        repository,
      );
    });

    test('fills a drive so that it ends close to on time', () {
      final mark = repository.books.firstWhere((book) => book.code == 'MRK');
      for (final minutes in [10, 25, 47, 90]) {
        final drive = listening.fillDrive(
          minutes,
          Passage(mark.id, 1),
          repository,
        );
        expect(drive.seconds / drive.speed, closeTo(minutes * 60, minutes * 2));
      }
    });

    test('finds the instruments a verse names', () {
      expect(
        [
          for (final (_, i) in listening.instrumentsIn(
            'Praise Him with the harp and lyre.',
          ))
            ?i?.id,
        ],
        ['harp', 'lyre'],
      );
    });

    test('a session goes round over its own sound', () async {
      final speech = FakeSpeech();
      final out = FakeSounds();
      final player = ReadingPlayer(
        repository: repository,
        settings: await settings('off'),
        speech: speech,
        sounds: out,
      );
      player.playSession(
        Session(
          name: 'Battle cry',
          parts: [listening.battle[1].part],
          round: true,
          beds: const {'march': 0.3},
        ),
      );
      Future<void> settle() =>
          Future<void>.delayed(const Duration(milliseconds: 20));
      await settle();
      expect(speech.said, hasLength(1));
      expect(out.now, {'march': 0.3});
      for (var i = 0; i < 40 && speech.said.length < 30; i++) {
        speech.finish();
        await settle();
      }
      expect(speech.said.skip(1), contains(speech.said.first));
      await player.stop();
      expect(out.now, isEmpty);
      expect(player.session, isNull);
      player.dispose();
    });

    test('hymns for every chapter, each with a tune', () {
      for (final hymn in listening.hymns) {
        expect(scenes.loops['hymn-${hymn.tune}'], greaterThan(20));
      }
      expect(
        listening.hymnsFor('PSA', 46).hymns.first.title,
        'A Mighty Fortress Is Our God',
      );
      for (final book in repository.books) {
        expect(listening.hymnsFor(book.code, 1).hymns, isNotEmpty);
      }
    });

    test('a verse breaks where a reader breathes, losing nothing', () {
      const verse =
          'Even though I walk through the valley of the shadow of death, I will '
          'fear no evil, for You are with me; Your rod and Your staff, they '
          'comfort me.';
      final cut = [
        for (final (from, to) in phrases(verse)) verse.substring(from, to),
      ];
      expect(cut.join(), verse);
      expect(
        cut.first,
        'Even though I walk through the valley of the shadow of death,',
      );
    });

    test('echo reading waits, lights the line, and stops', () async {
      final speech = FakeSpeech();
      final psalm = repository.books.firstWhere((book) => book.code == 'PSA');
      final steps = partSteps(
        repository,
        Part(Passage(psalm.id, 23), 'PSA', 1, 2),
        echo: 'Your turn',
      );
      expect(steps.first.over, '23:1');
      final teller = Teller(steps, title: 'Psalm 23', speech: speech);
      teller.play();
      await Future<void>.delayed(const Duration(milliseconds: 20));
      expect(speech.said, [steps.first.say]);
      expect(teller.yours, 0);
      speech.finish();
      await Future<void>.delayed(const Duration(milliseconds: 20));
      expect(teller.yours, greaterThan(1));
      await teller.pause();
      expect(teller.on, isFalse);
      teller.dispose();
    });

    test('what Siege wrote is said with its verses from the Bible', () {
      final steps = answerSteps(
        repository,
        'He is near. See [[PSA.34.18]].\n\n[[q:JHN.3.16-17]]',
      );
      expect(steps.map((step) => step.say).take(2), [
        'He is near.',
        'See Psalm 34:18.',
      ]);
      expect(steps.skip(2).map((step) => step.verse?.ord), hasLength(2));
      expect(steps[2].over, 'John 3:16–17');
    });

    test('the people in a story have voices of their own', () {
      final steps = storySteps(
        'Then God said, “Let there be light!” And there was light.',
        1,
      );
      expect(steps.map((step) => step.pitch), [1, 0.75, 1]);
    });
  });

  test('a clip knows when each word is said and what is heard', () async {
    const english = 'Peace, be still.';
    final timing = VerseTiming(
      38,
      Int32List.fromList([for (var i = 0; i < 16; i++) 1000 + i * 100]),
      2700,
    );
    final plan = clipPlan(
      name: 'a.mp4',
      ref: 'Mark 4:39',
      code: 'MRK',
      chapter: 4,
      verses: [
        for (var i = 0; i < 39; i++)
          Verse(label: '${i + 1}', english: english, ord: i),
      ],
      from: 38,
      to: 38,
      sound: ChapterSound(File('mark.ogg'), ChapterTimings([timing])),
      scenes: Scenes.parse(File('assets/scenes.json').readAsStringSync()),
      mode: 'dramatic',
      tall: true,
    );
    expect(plan['start'], closeTo(0.85, 0.001));
    expect(plan['length'], closeTo(2.85, 0.001));
    final page = (plan['pages']! as List).single as Map;
    expect((page['words'] as List)[1], ['be', closeTo(0.85, 0.001)]);
    expect(plan['beds'], isNotEmpty);
    // What the phone is handed must be something it can be handed.
    const StandardMethodCodec().encodeMethodCall(MethodCall('clip', plan));
  });
}
