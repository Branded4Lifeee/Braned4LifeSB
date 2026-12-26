import 'package:flutter/material.dart';

import 'art/art_image.dart';
import 'data/bible_repository.dart';
import 'data/user_data.dart';
import 'device/device.dart';
import 'home_widgets/home_widgets.dart';
import 'page/look.dart';
import 'report/problems.dart';
import 'room/looks.dart';
import 'settings.dart';
import 'settings_scope.dart';
import 'shell.dart';
import 'sound/sounds.dart';
import 'stories/picture_store.dart';
import 'theme.dart';
import 'ui/access.dart';
import 'ui/wood_grain.dart';
import 'update/updates.dart';
import 'voice/audio.dart';
import 'voice/speech.dart';
import 'voice/voice_store.dart';

class B4LStudyBibleApp extends StatelessWidget {
  const B4LStudyBibleApp({
    super.key,
    required this.repository,
    required this.settings,
    required this.userData,
    this.updates,
    this.homeWidgets,
    this.device,
    this.speech,
    this.voiceStore,
    this.audio,
    this.sounds,
    this.pictureStore,
    this.showTour = false,
  });

  final BibleRepository repository;
  final Settings settings;
  final UserData userData;

  /// Null where the app should never look for updates, as in most tests.
  final Updates? updates;

  /// Null where there are no home screen widgets to keep up to date.
  final HomeWidgets? homeWidgets;

  /// Null where sharing, files and reminders are not to be had.
  final Device? device;

  /// The phone's voice, unless a test stands in for it.
  final Speech? speech;

  /// Null where no voices can be downloaded and played, as in most tests.
  final VoiceStore? voiceStore;
  final AudioOut? audio;

  /// Null where nothing can be heard under the reading.
  final SoundOut? sounds;

  /// Null where no pictures can be downloaded.
  final PictureStore? pictureStore;

  /// Whether to walk a newcomer through the app, once.
  final bool showTour;

  /// The look made from the reader's picture, while it is worn.
  OwnLook? get _own => switch (settings.own) {
    final own? when settings.appearance == Appearance.mine => lookFrom(own),
    _ => null,
  };

  @override
  Widget build(BuildContext context) {
    return DeviceScope(
      device: device,
      child: ListenableBuilder(
        listenable: Listenable.merge([settings, Power.low]),
        builder: (context, _) {
          final room = roomOf(settings);
          return Pictured(
          child: MaterialApp(
            // Above every page, so that art anywhere finds its downloads.
            builder: (context, child) => SettingsScope(
              settings: settings,
              child: Access(
                settings: settings,
                child: Pictures(
                  store: pictureStore,
                  child: WoodGrain(
                    on: room == null &&
                        settings.appearance == Appearance.woodsy,
                    child: child!,
                  ),
                ),
              ),
            ),
            debugShowCheckedModeBanner: false,
            title: 'Branded 4 Life Study Bible',
            themeMode: room != null
                ? (room.dark ? ThemeMode.dark : ThemeMode.light)
                : switch (settings.appearance) {
              Appearance.system => ThemeMode.system,
              Appearance.dark || Appearance.woodsy => ThemeMode.dark,
              Appearance.light || Appearance.sepia => ThemeMode.light,
              Appearance.mine =>
                settings.own?.dark ?? true ? ThemeMode.dark : ThemeMode.light,
            },
            theme: appTheme(
              Brightness.light,
              paper: settings.appearance == Appearance.sepia
                  ? sepiaPaper
                  : null,
              own: room?.colors ?? _own,
              headings: room?.headings,
              easy: settings.easyReading,
              contrast: settings.strongContrast,
            ),
            darkTheme: appTheme(
              Brightness.dark,
              woodsy: room == null &&
                  settings.appearance == Appearance.woodsy,
              own: room?.colors ?? _own,
              headings: room?.headings,
              easy: settings.easyReading,
              contrast: settings.strongContrast,
              black: Power.low.value && room == null && _own == null,
            ),
            home: Shell(
              repository: repository,
              settings: settings,
              userData: userData,
              updates: updates,
              homeWidgets: homeWidgets,
              speech: speech,
              voiceStore: voiceStore,
              audio: audio,
              sounds: sounds,
              pictureStore: pictureStore,
              showTour: showTour,
            ),
          ),
        );
        },
      ),
    );
  }
}
