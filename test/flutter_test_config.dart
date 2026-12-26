import 'dart:async';

import 'package:b4l_study_bible/guide/guide.dart';
import 'package:flutter_test/flutter_test.dart';

/// Every test has the guide (assets/guide) read before it starts, as the app
/// has by the time someone taps.
Future<void> testExecutable(FutureOr<void> Function() testMain) async {
  setUpAll(() async {
    TestWidgetsFlutterBinding.ensureInitialized();
    await Guide.load();
  });
  await testMain();
}
