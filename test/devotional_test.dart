import 'package:b4l_study_bible/today/devotional.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('a devotional reads from the website, and bad data is refused', () {
    final d = Devotional.fromJson({
      'day': '2026-12-16',
      'lang': 'en',
      'passage': 'Psalm 23',
      'title': 'The Lord is my shepherd',
      'text': 'Some text',
      'credits': ['ESV'],
    })!;
    expect(d.title, 'The Lord is my shepherd');
    expect(Devotional.fromJson(d.toJson())!.credits, ['ESV']);
    expect(Devotional.fromJson({'text': '  '}), isNull);
    expect(Devotional.fromJson('nope'), isNull);
  });

  test('the teaser skips headings and verse tokens', () {
    const text = '## Rest\n[[q:PSA.23.1]]\nHe leads me **beside** still waters [[PSA.23.2]].';
    expect(devotionalTeaser(text), 'He leads me beside still waters .');
    expect(devotionalTeaser('one two three four', 9), 'one two…');
  });
}
