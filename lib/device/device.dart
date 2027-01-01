import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

/// What only the phone itself can do: share, keep files and remind.
/// Talks to android/app/src/main/kotlin/net/branded4life/studybible/DeviceChannel.kt.
class Device {
  const Device();

  static const channel = MethodChannel('b4l/device');

  /// What the phone says about where it is: the country of its mobile network
  /// and SIM, its time zone and its language region. Needs no permission.
  Future<Map<String, String>> region() async =>
      await channel.invokeMapMethod<String, String>('region') ?? const {};

  /// Opens the phone's list of apps to send [text] to.
  Future<void> share(String text) =>
      channel.invokeMethod<void>('share', {'text': text});

  /// Opens the phone's list of apps to send the picture of that [name] in the
  /// app's share folder to, with [text] beside it, such as a link.
  Future<void> sharePicture(String name, [String? text]) => channel
      .invokeMethod<void>('sharePicture', {'name': name, 'text': ?text});

  /// Opens the phone's list of apps to send the file of that [name] in the
  /// app's share folder to. [type] is its kind, such as application/pdf.
  Future<void> shareFile(String name, String type) =>
      channel.invokeMethod<void>('shareFile', {'name': name, 'type': type});

  /// Leaves the app's own installer in the share folder as branded-4-life.apk
  /// and answers the kinds of phone it runs on, such as arm64-v8a.
  Future<List<String>> copyApp() async =>
      await channel.invokeListMethod<String>('copyApp') ?? const [];

  /// Asks for a pack another phone gave and copies it into the share folder.
  /// Answers its path, or null if the reader backed out.
  Future<String?> openPack() => channel.invokeMethod<String>('openPack');

  /// Films what [plan] says into the share folder. See lib/sound/clip.dart.
  Future<void> makeClip(Map<String, Object?> plan) =>
      channel.invokeMethod<void>('clip', plan);

  /// Plays the video of that [name] in the share folder.
  Future<void> watch(String name) =>
      channel.invokeMethod<void>('watch', {'name': name});

  /// Asks where to keep a new file and writes it. False if the reader backed
  /// out.
  Future<bool> saveFile(String name, String text) async =>
      await channel.invokeMethod<bool>('save', {'name': name, 'text': text}) ??
      false;

  /// Asks for a photo and returns its bytes, or null if the reader backed out.
  Future<Uint8List?> openPhoto() =>
      channel.invokeMethod<Uint8List>('openPhoto');

  /// Asks for a file and returns its text, or null if the reader backed out.
  Future<String?> openFile() => channel.invokeMethod<String>('open');

  /// Asks for a recording and returns its address on the phone, or null if the
  /// reader backed out.
  Future<String?> openSound() => channel.invokeMethod<String>('openSound');

  /// Any file, chosen by the reader, by its address.
  Future<String?> openAny() => channel.invokeMethod<String>('openSound', 'any');

  /// Writes [url] to the NFC tag held to the phone, once one is: 'done',
  /// 'none' (a phone without NFC), 'off', 'locked', 'small', 'failed' or
  /// 'stopped'.
  Future<String> writeTag(String url) async =>
      await channel.invokeMethod<String>('tag', url) ?? 'failed';

  Future<void> stopTag() => channel.invokeMethod<void>('tagStop');

  /// Asks to show notifications. False if the phone will not.
  Future<bool> allowNotifications() async =>
      await channel.invokeMethod<bool>('allowNotifications') ?? false;

  /// Asks for the microphone (and the camera for [video]) before a call.
  /// False if the microphone is not allowed.
  Future<bool> allowCall({required bool video}) async {
    try {
      return await channel.invokeMethod<bool>('allowCall', video) ?? false;
    } on Object {
      return true;
    }
  }

  /// Lets the app show over the lock screen during a call, or stops it.
  Future<void> overLock(bool on) async {
    try {
      await channel.invokeMethod<void>('overLock', on);
    } on Object {
      // Older app shell.
    }
  }

  /// Whether calls may fill the lock screen (Android 14 asks once). With
  /// [open], shows the page where it is allowed.
  Future<bool> fullScreenCalls({bool open = false}) async {
    try {
      return await channel.invokeMethod<bool>('fullScreenCalls', open) ?? true;
    } on Object {
      return true;
    }
  }

  Future<void> openNotificationSettings() =>
      channel.invokeMethod<void>('notificationSettings');

  /// Whether the phone has a screen lock that can guard the notes.
  Future<bool> canLock() async =>
      await channel.invokeMethod<bool>('canLock') ?? false;

  /// Asks for the phone's fingerprint, face or screen lock. True once given.
  Future<bool> unlock(String title, String subtitle) async =>
      await channel.invokeMethod<bool>('unlock', {
        'title': title,
        'subtitle': subtitle,
      }) ??
      false;

  /// A reminder every day, [minutes] after midnight; null turns it off.
  Future<void> setReminder(int? minutes) =>
      channel.invokeMethod<void>('reminder', {'minutes': minutes});

  /// Sets the verse alarm (lib/sound/alarm_page.dart) to a [plan] in JSON;
  /// null turns it off. False if the phone will not ring exactly on time.
  Future<bool> setAlarm(String? plan) async =>
      await channel.invokeMethod<bool>('alarm', {'plan': plan}) ?? true;

  /// Rings the alarm that was set, now.
  Future<void> ringAlarm() => channel.invokeMethod<void>('alarmNow');

  /// Whether the phone lets the alarm ring exactly on time.
  Future<bool> alarmExact() async =>
      await channel.invokeMethod<bool>('alarmExact') ?? true;

  /// How full the battery is, in percent; null where it cannot be told or it
  /// is charging.
  Future<int?> battery() => channel.invokeMethod<int>('battery');

  /// Steps counted since the phone was started; null where it cannot count,
  /// or may not. Asks the first time.
  Future<int?> steps() => channel.invokeMethod<int>('steps');

  /// Where the phone is, or null. Asks the first time.
  Future<Map<String, double>?> here() =>
      channel.invokeMapMethod<String, double>('here');

  /// The apps on this phone, by name.
  Future<List<Map<Object?, Object?>>> apps() async =>
      await channel.invokeListMethod<Map<Object?, Object?>>('apps') ?? const [];

  Future<void> launchApp(String id) =>
      channel.invokeMethod<void>('launchApp', id);

  /// One notification at [at], in milliseconds since 1970. An empty [title]
  /// or a time gone by calls off the note of that [key].
  Future<void> setNote(
    String key,
    int at,
    String title,
    String words, {
    int every = 0,
  }) =>
      channel.invokeMethod<void>('note', {
        'key': key,
        'at': at,
        'title': title,
        'words': words,
        'every': every,
      });

  /// Whom the call button on the home screen rings (PersonWidget.kt); with
  /// [add], asks the home screen to take it. False when it did not ask.
  Future<bool> callButton(String name, String phone, {bool add = false}) async =>
      await channel.invokeMethod<bool>('callButton', {
        'name': name,
        'phone': phone,
        'add': add,
      }) ??
      false;

  /// The lamp on the home screen (PorchWidget.kt): on or off, and for whom.
  Future<bool> porch(bool on, String name, {bool add = false}) async =>
      await channel.invokeMethod<bool>('porch', {
        'on': on,
        'name': name,
        'add': add,
      }) ??
      false;

  /// Places the phone itself watches for (StayAway.kt), as JSON with what to
  /// say near one. False when it may not know where it is at all times.
  Future<bool> nearby(String plan) async =>
      await channel.invokeMethod<bool>('nearby', plan) ?? false;

  /// Whether the camera may be used, without the microphone.
  Future<bool> allowCamera() async =>
      await channel.invokeMethod<bool>('allowCamera') ?? false;

  /// What was tapped on the evening's question of Do one thing, and when; read
  /// only once.
  Future<(String, DateTime)?> deedAnswer() async {
    try {
      final got = await channel.invokeMapMethod<String, Object>('deedAnswer');
      return switch (got) {
        {'answer': final String answer, 'at': final int at} => (
          answer,
          DateTime.fromMillisecondsSinceEpoch(at),
        ),
        _ => null,
      };
    } on MissingPluginException {
      return null;
    }
  }

  Future<void> openAlarmSettings() =>
      channel.invokeMethod<void>('alarmSettings');
}

/// Hands the [Device] to every screen; none where there is no phone to ask.
class DeviceScope extends InheritedWidget {
  const DeviceScope({super.key, required this.device, required super.child});

  final Device? device;

  static Device? of(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<DeviceScope>()?.device;

  @override
  bool updateShouldNotify(DeviceScope oldWidget) => device != oldWidget.device;
}
