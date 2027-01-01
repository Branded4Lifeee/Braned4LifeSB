/// What every Share button opens: the words already set in finished pictures
/// to swipe through, with a video, the studio and the plain words beside them.
library;

import 'dart:async';
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:path_provider/path_provider.dart';

import '../art/art_content.dart';
import '../art/art_image.dart';
import '../art/art_places.dart';
import '../data/bible_repository.dart';
import '../device/device.dart';
import '../i18n/i18n.dart';
import '../stories/picture_store.dart';
import '../study/art_studio.dart';
import 'creation.dart';

/// The looks offered, in order; the same as LOOKS in
/// web/src/lib/share/looks.ts. The first is set over an engraving.
const shareLooks = [
  (ArtBackdrop.photo, ArtLayout.lower, ArtFace.serif),
  (ArtBackdrop.ember, ArtLayout.centre, ArtFace.serif),
  (ArtBackdrop.parchment, ArtLayout.centre, ArtFace.slab),
  (ArtBackdrop.dawn, ArtLayout.editorial, ArtFace.serif),
  (ArtBackdrop.stars, ArtLayout.centre, ArtFace.serif),
  (ArtBackdrop.deep, ArtLayout.lower, ArtFace.clear),
  (ArtBackdrop.olive, ArtLayout.editorial, ArtFace.slab),
];

String _name(ArtBackdrop look) => switch (look) {
  ArtBackdrop.photo => t('Engraving'),
  ArtBackdrop.ember => t('Embers'),
  ArtBackdrop.dawn => t('Dawn'),
  ArtBackdrop.deep => t('Deep water'),
  ArtBackdrop.olive => t('Olive grove'),
  ArtBackdrop.stars => t('Starfield'),
  ArtBackdrop.parchment => t('Parchment'),
};

/// Shares [text]: on a picture where it suits one, else as it is.
Future<void> shareText(BuildContext context, String text) async {
  final device = DeviceScope.of(context);
  if (device == null) return Clipboard.setData(ClipboardData(text: text));
  final creation = creationOf(text);
  if (creation == null) return device.share(text);
  await showShareSheet(context, device: device, creation: creation);
}

/// Opens the sheet. [at] chooses the engraving; [onClip] makes a video of the
/// verse and [onStudio] opens the studio in place of the plain one.
Future<void> showShareSheet(
  BuildContext context, {
  required Device device,
  required Creation creation,
  BibleRepository? repository,
  Passage? at,
  VoidCallback? onClip,
  VoidCallback? onStudio,
}) => showModalBottomSheet<void>(
  context: context,
  isScrollControlled: true,
  useSafeArea: true,
  useRootNavigator: true,
  backgroundColor: const Color(0xFF0B0807),
  builder: (_) => ShareSheet(
    device: device,
    creation: creation,
    art: _artFor(repository, at, creation.words, Pictures.of(context)),
    onClip: onClip,
    onStudio:
        onStudio ??
        () => Navigator.of(context, rootNavigator: true).push(
          MaterialPageRoute<void>(
            fullscreenDialog: true,
            builder: (_) => ArtStudioScreen(
              verse: creation.words,
              reference: creation.reference,
              caption: creation.link,
              device: device,
            ),
          ),
        ),
  ),
);

/// A large engraving for the words: one of the verse or near it in its book if
/// it is on the phone large, else one of those that always are.
ImageProvider _artFor(
  BibleRepository? repository,
  Passage? at,
  String words,
  PictureStore? store,
) {
  ImageProvider? large(Engraving art) {
    final file = store?.peek(PictureSet.art, art.key)?.firstOrNull;
    if (file != null) return FileImage(file);
    final hero = art.hero;
    return hero == null ? null : AssetImage(hero);
  }

  if (repository != null && at != null) {
    for (final placed in [
      ...artAt(repository, at),
      ?nearestArt(repository, at.book, at.chapter),
    ]) {
      if (large(placed.art) case final found?) return found;
    }
  }
  final turn = words.codeUnits.fold(0, (sum, unit) => sum + unit);
  return AssetImage(
    engraving(heroNumbers.elementAt(turn % heroNumbers.length)).hero!,
  );
}

class ShareSheet extends StatefulWidget {
  const ShareSheet({
    super.key,
    required this.device,
    required this.creation,
    required this.art,
    required this.onStudio,
    this.onClip,
    this.folder = getTemporaryDirectory,
  });

  final Device device;
  final Creation creation;
  final ImageProvider art;
  final VoidCallback onStudio;
  final VoidCallback? onClip;
  final Future<Directory> Function() folder;

  @override
  State<ShareSheet> createState() => _ShareSheetState();
}

class _ShareSheetState extends State<ShareSheet> {
  final _pages = PageController(viewportFraction: 0.74);
  late final ImageStream _stream;
  late final _listener = ImageStreamListener(
    (image, _) {
      if (!mounted) return image.dispose();
      setState(() {
        _photo?.dispose();
        _photo = image.image.clone();
      });
      image.dispose();
    },
    // Without its engraving the first look falls back to the embers' ground.
    onError: (_, _) {},
  );
  ui.Image? _photo;
  var _at = 0;
  var _busy = false;

  @override
  void initState() {
    super.initState();
    _stream = widget.art.resolve(ImageConfiguration.empty)
      ..addListener(_listener);
  }

  @override
  void dispose() {
    _stream.removeListener(_listener);
    _photo?.dispose();
    _pages.dispose();
    super.dispose();
  }

  ArtDesign _design(int i) {
    final (backdrop, layout, face) = shareLooks[i];
    return ArtDesign(
      verse: widget.creation.words,
      reference: widget.creation.reference,
      backdrop: backdrop,
      layout: layout,
      face: face,
    );
  }

  Future<void> _send() async {
    final navigator = Navigator.of(context);
    final messenger = ScaffoldMessenger.maybeOf(context);
    setState(() => _busy = true);
    try {
      final bytes = await artPicture(_design(_at), photo: _photo);
      final folder = Directory('${(await widget.folder()).path}/share');
      await folder.create(recursive: true);
      await File('${folder.path}/verse.png').writeAsBytes(bytes);
      await widget.device.sharePicture('verse.png', widget.creation.link);
      if (mounted) navigator.pop();
      return;
    } on PlatformException {
      messenger?.showSnackBar(
        SnackBar(content: Text(t('The phone could not send the picture.'))),
      );
    } on FileSystemException {
      messenger?.showSnackBar(
        SnackBar(content: Text(t('The picture could not be saved.'))),
      );
    }
    if (mounted) setState(() => _busy = false);
  }

  /// Closes the sheet, then does [next].
  void _leave(VoidCallback next) {
    Navigator.of(context).pop();
    next();
  }

  @override
  Widget build(BuildContext context) {
    const gold = Color(0xFFDCB36A);
    const ivory = Color(0xFFF2EBDF);
    final high = MediaQuery.sizeOf(context).height;
    return Theme(
      data: ThemeData(
        brightness: Brightness.dark,
        colorScheme: ColorScheme.fromSeed(
          seedColor: gold,
          brightness: Brightness.dark,
          primary: gold,
        ),
        fontFamily: Theme.of(context).textTheme.bodyMedium?.fontFamily,
      ),
      child: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(0, 10, 0, 20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Row(
              children: [
                const SizedBox(width: 56),
                Expanded(
                  child: Text(
                    t('Choose a picture to send'),
                    textAlign: TextAlign.center,
                    style: const TextStyle(
                      fontFamily: 'Spectral',
                      fontWeight: FontWeight.w600,
                      fontSize: 20,
                      color: ivory,
                    ),
                  ),
                ),
                IconButton(
                  tooltip: t('Close'),
                  icon: const Icon(Icons.close),
                  onPressed: () => Navigator.of(context).pop(),
                ),
                const SizedBox(width: 8),
              ],
            ),
            const SizedBox(height: 8),
            SizedBox(
              height: (high * 0.5).clamp(220.0, 520.0),
              child: PageView.builder(
                controller: _pages,
                itemCount: shareLooks.length,
                onPageChanged: (i) => setState(() => _at = i),
                itemBuilder: (context, i) => AnimatedScale(
                  scale: i == _at ? 1 : 0.9,
                  duration: MediaQuery.disableAnimationsOf(context)
                      ? Duration.zero
                      : const Duration(milliseconds: 260),
                  curve: Curves.easeOutCubic,
                  child: Center(
                    child: AspectRatio(
                      aspectRatio: 1080 / 1350,
                      child: ClipRRect(
                        borderRadius: BorderRadius.circular(16),
                        child: Semantics(
                          image: true,
                          label: _name(shareLooks[i].$1),
                          child: ArtPreview(_design(i), photo: _photo),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
            const SizedBox(height: 12),
            Text(
              '${_name(shareLooks[_at].$1)}  ·  ${_at + 1} / ${shareLooks.length}',
              style: const TextStyle(color: Color(0xFFCFC4B4), fontSize: 14),
            ),
            const SizedBox(height: 14),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 20),
              child: SizedBox(
                width: double.infinity,
                child: FilledButton.icon(
                  key: const ValueKey('share.picture'),
                  style: FilledButton.styleFrom(
                    backgroundColor: const Color(0xFFE9A55A),
                    foregroundColor: const Color(0xFF1A0E06),
                    minimumSize: const Size(64, 52),
                    textStyle: const TextStyle(
                      fontSize: 17,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  icon: const Icon(Icons.ios_share),
                  label: Text(_busy ? t('Drawing…') : t('Send this picture')),
                  onPressed: _busy ? null : _send,
                ),
              ),
            ),
            const SizedBox(height: 6),
            Wrap(
              alignment: WrapAlignment.center,
              spacing: 4,
              children: [
                if (widget.onClip case final clip?)
                  TextButton.icon(
                    key: const ValueKey('share.video'),
                    icon: const Icon(Icons.movie_creation_outlined, size: 20),
                    label: Text(t('Make a video')),
                    onPressed: () => _leave(clip),
                  ),
                TextButton.icon(
                  key: const ValueKey('share.studio'),
                  icon: const Icon(Icons.palette_outlined, size: 20),
                  label: Text(t('Make it your own')),
                  onPressed: () => _leave(widget.onStudio),
                ),
                TextButton.icon(
                  key: const ValueKey('share.words'),
                  icon: const Icon(Icons.notes, size: 20),
                  label: Text(
                    widget.creation.link == null
                        ? t('Just the words')
                        : t('Just the link'),
                  ),
                  onPressed: () => _leave(
                    () => unawaited(widget.device.share(widget.creation.text)),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
