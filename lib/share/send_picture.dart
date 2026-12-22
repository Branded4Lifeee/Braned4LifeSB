/// Hands a picture to the phone's list of apps to send it to.
library;

import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:path_provider/path_provider.dart';

import '../device/device.dart';
import '../i18n/i18n.dart';

/// Shares [image] as the PNG file [name], saying so on the page if the phone
/// can't.
Future<void> sendPicture(
  BuildContext context,
  ui.Image image,
  String name,
) async {
  final device = DeviceScope.of(context);
  final messenger = ScaffoldMessenger.of(context);
  void failed(String why) =>
      messenger.showSnackBar(SnackBar(content: Text(why)));
  if (device == null) return;
  try {
    final bytes = await image.toByteData(format: ui.ImageByteFormat.png);
    final folder = Directory('${(await getTemporaryDirectory()).path}/share');
    await folder.create(recursive: true);
    await File(
      '${folder.path}/$name',
    ).writeAsBytes(bytes!.buffer.asUint8List());
    await device.sharePicture(name);
  } on PlatformException {
    failed(t('The phone could not send the picture.'));
  } on FileSystemException {
    failed(t('The picture could not be saved.'));
  }
}
