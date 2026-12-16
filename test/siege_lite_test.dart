import 'package:b4l_study_bible/siege/offline_siege.dart';
import 'package:b4l_study_bible/siege/siege_lite.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('tokens are written as Siege writes them', () {
    expect(liteToken('ROM', 8, 28), 'ROM.8.28');
    expect(liteToken('ROM', 8, 28, 30), 'ROM.8.28-30');
    expect(liteToken('PSA', 23, null), 'PSA.23');
  });

  test('the person a question is about, as a whole name', () {
    const people = [
      (title: 'Aaron', isPerson: true),
      (title: 'Adam and Eve', isPerson: true),
      (title: 'Grace', isPerson: false),
    ];
    expect(personIn('Who was Aaron?', people), 'Aaron');
    expect(personIn('tell me about adam and eve', people), 'Adam and Eve');
    expect(personIn('What is grace?', people), isNull);
    expect(personIn('Aaronic priesthood', people), isNull);
  });

  test('offline Siege is told what was found and how to name verses', () {
    final prompt = offlinePrompt('[[JHN.3.16]] "For God so loved the world"');
    expect(prompt, contains('[[JHN.3.16]] "For God so loved'));
    expect(prompt, contains('an AI trained on the Bible'));
    expect(offlineSiegeUrl, endsWith('.gguf'));
  });
}
