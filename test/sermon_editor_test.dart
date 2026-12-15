import 'package:flutter_test/flutter_test.dart';
import 'package:b4l_study_bible/study/sermon_presenter.dart';

void main() {
  test('finds the outline', () {
    final o = sermonOutline('# Grace\nText\n## **Point** one\nmore');
    expect([for (final h in o) '${h.title}|${h.level}|${h.at}'], ['Grace|1|0', 'Point one|2|13']);
  });

  test('counts words and minutes', () {
    expect(sermonLength('# Grace\n- one two three'), (words: 4, minutes: 1));
    expect(sermonLength(''), (words: 0, minutes: 0));
  });

  test('reads headings, lists, quotes and bold', () {
    final h = noteBlock('## Big **idea** here');
    expect(h.kind, 'h');
    expect(h.parts, [('Big ', false), ('idea', true), (' here', false)]);
    expect(noteBlock('- item').kind, 'li');
    expect(noteBlock('> said').kind, 'quote');
    expect(sermonParagraphs('a\n> b'), ['a', '> b']);
  });
}
