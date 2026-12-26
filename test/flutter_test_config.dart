import 'dart:async';
import 'dart:io';

import 'package:b4l_study_bible/guide/guide.dart';
import 'package:flutter_test/flutter_test.dart';

/// Every test has the guide (assets/guide) read before it starts, as the app
/// has by the time someone taps. It is read from the disk: the widget binding
/// would turn off real connections for the tests that make them.
Future<void> testExecutable(FutureOr<void> Function() testMain) async {
  Guide.source = (path) async => File(path).readAsStringSync();
  setUpAll(Guide.load);
  await testMain();
}
