import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:b4l_study_bible/siege/support_card.dart';

void main() {
  Future<void> show(WidgetTester tester, Widget card) => tester.pumpWidget(
    MaterialApp(
      home: Scaffold(body: SingleChildScrollView(child: card)),
    ),
  );

  testWidgets('nothing is shown until the Ko-fi page is set', (tester) async {
    await show(tester, const SupportCard(page: ''));
    expect(find.text('Support the Study Bible'), findsNothing);
  });

  testWidgets('the steps lead to the Ko-fi page', (tester) async {
    Uri? opened;
    await show(
      tester,
      SupportCard(
        page: 'https://ko-fi.com/example',
        open: (page) => opened = page,
      ),
    );
    expect(find.text('Support the Study Bible'), findsOneWidget);
    expect(
      find.text('Use the same email as your account here.'),
      findsOneWidget,
    );
    await tester.tap(find.byKey(const ValueKey('support.give')));
    expect(opened, Uri.parse('https://ko-fi.com/example'));
  });

  testWidgets('a supporter is thanked', (tester) async {
    await show(
      tester,
      const SupportCard(page: 'https://ko-fi.com/example', unlocked: true),
    );
    expect(find.text('Thank you for your support'), findsOneWidget);
    expect(find.text('Give again on Ko-fi'), findsOneWidget);
  });
}
