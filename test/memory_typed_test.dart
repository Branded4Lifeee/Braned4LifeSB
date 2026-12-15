import 'package:flutter_test/flutter_test.dart';
import 'package:b4l_study_bible/memory/memory_screen.dart';

const v = 'Jesus wept. For God so loved’s the world';

void main() {
  test('checks whole words, ignoring case and punctuation', () {
    final r = checkTyped(v, 'jesus wept for god SO');
    expect([r.right, r.total], [5, 8]);
    expect(r.words.map((w) => w.$2).toList(), [
      Typed.right, Typed.right, Typed.right, Typed.right, Typed.right, Typed.todo, Typed.todo, Typed.todo,
    ]);
    expect(checkTyped(v, 'Jesus cried').words[1].$2, Typed.wrong);
  });

  test('checks first letters, run together or spaced', () {
    expect(checkTyped(v, 'jwfgs', firstLetters: true).right, 5);
    expect(checkTyped(v, 'j w f g s l t w', firstLetters: true).right, 8);
  });

  test('turns a box into how well it is known', () {
    expect([mastery(0), mastery(3), mastery(9)], [0, 0.5, 1]);
  });
}
