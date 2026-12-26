import 'package:flutter/material.dart';

import '../device/device.dart';
import '../settings.dart';

/// How much larger text is set when the bigger text help is on.
const biggerTextBy = 1.3;

/// Whether the battery is so low that the app should do less
/// ([Settings.saver]); asked each time the app comes to the front.
abstract final class Power {
  static final low = ValueNotifier(false);

  static Future<void> look(Settings settings, Device? device) async {
    if (device == null) return;
    try {
      final level = settings.saver ? await device.battery() : null;
      low.value = level != null && level < 20;
    } on Object {
      low.value = false;
    }
  }
}

/// Applies the accessibility helps the person turned on to everything below:
/// larger text, still motion and stronger contrast, on top of what the phone
/// itself asks for. The clear typeface comes through the theme.
class Access extends StatelessWidget {
  const Access({super.key, required this.settings, required this.child});

  final Settings settings;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final big = settings.biggerText;
    final calm = settings.calmMotion || Power.low.value;
    final contrast = settings.strongContrast;
    if (!big && !calm && !contrast) return child;
    final media = MediaQuery.of(context);
    return MediaQuery(
      data: media.copyWith(
        textScaler: big ? _Bigger(media.textScaler) : media.textScaler,
        disableAnimations: calm || media.disableAnimations,
        highContrast: contrast || media.highContrast,
      ),
      child: child,
    );
  }
}

/// The phone's own text size, a third larger, held short of three times.
class _Bigger extends TextScaler {
  const _Bigger(this.phone);

  final TextScaler phone;

  @override
  double scale(double fontSize) =>
      (phone.scale(fontSize) * biggerTextBy).clamp(0, fontSize * 3);

  @override
  double get textScaleFactor => scale(14) / 14;

  @override
  bool operator ==(Object other) => other is _Bigger && other.phone == phone;

  @override
  int get hashCode => phone.hashCode * 31;
}
