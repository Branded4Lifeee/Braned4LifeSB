import 'package:b4l_study_bible/study/person_profile.dart';
import 'package:flutter_test/flutter_test.dart';

const body =
    'Moses’ older brother, Aaron (see <a r="2.6.20">Exod 6:20</a>; <a r="2.7.7">7:7</a>), played a crucial role. He first appears later.\n'
    '# Priest\nIn <a r="3.8.1">Lev 8:1</a> and <a r="72.5.4">Heb 5:4</a>, and <a r="2.6.2">Exod 6:2</a>.';

void main() {
  test('one passage per chapter, earliest verse, in Bible order', () {
    expect(
      [for (final m in personMoments(body)) '${m.book}.${m.chapter}.${m.verse}'],
      ['2.6.2', '2.7.7', '3.8.1', '72.5.4'],
    );
  });

  test('the first sentence, without its references', () {
    expect(personWho(body), 'Moses’ older brother, Aaron, played a crucial role.');
  });

  test('sixty-six books, split between the testaments', () {
    expect(canonBooks.length, 66);
    expect(canonBooks.where(isNewTestament).length, 27);
  });
}
