import 'package:b4l_study_bible/data/bible_repository.dart';
import 'package:b4l_study_bible/study/path_builder.dart';
import 'package:flutter_test/flutter_test.dart';

import 'test_repository.dart';

void main() {
  late BibleRepository repository;
  setUpAll(() => repository = openTestRepository());

  test('a token becomes a step', () {
    final genesis = repository.books.first;
    final s = tokenStep(repository, '${genesis.code}.1.1-5')!;
    expect([s.book, s.chapter, s.verse, s.endChapter, s.endVerse], [genesis.id, 1, 1, 1, 5]);
    final whole = tokenStep(repository, '${genesis.code}.1-2')!;
    expect([whole.verse, whole.endChapter], [0, 2]);
    expect(tokenStep(repository, 'XYZ.1.1'), isNull);
  });

  test('Siege’s answer becomes a study, with a note and a question on each step', () {
    final code = repository.books.first.code;
    final study = studyFromBuilt(repository, 'creation', {
      'title': 'In the beginning',
      'intro': 'How it starts.',
      'steps': [
        {'ref': '$code.1.1-5', 'title': 'Light', 'note': 'God speaks.', 'question': 'What does God make first?'},
        {'ref': 'XYZ.1.1', 'title': 'bad'},
        {'ref': '$code.2.1-3', 'title': 'Rest', 'note': '', 'question': ''},
      ],
    })!;
    expect(study.title, 'In the beginning');
    expect(study.steps, hasLength(2));
    expect(study.steps.first.note, 'Light\n\nGod speaks.\n\nAsk yourself: What does God make first?');
    expect(studyFromBuilt(repository, 'x', {'steps': []}), isNull);
  });
}
