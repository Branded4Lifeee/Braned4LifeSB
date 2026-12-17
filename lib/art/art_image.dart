import 'package:flutter/material.dart';

import '../stories/picture_store.dart';
import 'art_content.dart';

/// Hands the downloaded pictures to whatever page shows art.
class Pictures extends InheritedWidget {
  const Pictures({super.key, required this.store, required super.child});

  /// Null where nothing can be downloaded.
  final PictureStore? store;

  static PictureStore? of(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<Pictures>()?.store;

  @override
  bool updateShouldNotify(Pictures old) => old.store != store;
}

/// An engraving at the best size on the phone: downloaded, else the large one
/// that ships for headings, else the small one.
class ArtImage extends StatelessWidget {
  const ArtImage(
    this.art, {
    super.key,
    this.store,
    this.fit = BoxFit.cover,
    this.alignment = const Alignment(0, -0.35),
    this.label = true,
    this.grade,
  });

  final Engraving art;

  /// Null where nothing can be downloaded.
  final PictureStore? store;
  final BoxFit fit;
  final Alignment alignment;

  /// Whether to name it for a screen reader.
  final bool label;

  /// A colour grade painted with the picture itself, which needs no extra
  /// layer (unlike wrapping it in ColorFiltered) and so stays cheap to move.
  final ColorFilter? grade;

  @override
  Widget build(BuildContext context) {
    final store = this.store;
    Widget image() {
      final files = store?.peek(PictureSet.art, art.key);
      final semantic = label ? 'Engraving: ${art.title}' : null;
      // Decoded no larger than the screen needs.
      final media = MediaQuery.maybeOf(context);
      final width = media == null
          ? null
          : (media.size.width * media.devicePixelRatio * 1.2).round();
      if (grade case final grade?) {
        final ImageProvider source = files != null
            ? FileImage(files.first)
            : AssetImage(art.hero ?? art.thumbnail);
        return Semantics(
          label: semantic,
          image: semantic != null,
          excludeSemantics: true,
          child: DecoratedBox(
            decoration: BoxDecoration(
              image: DecorationImage(
                image: width == null || width <= 0
                    ? source
                    : ResizeImage(
                        source,
                        width: width,
                        policy: ResizeImagePolicy.fit,
                      ),
                fit: fit,
                alignment: alignment,
                colorFilter: grade,
                filterQuality: FilterQuality.medium,
              ),
            ),
          ),
        );
      }
      return files != null
          ? Image.file(
              files.first,
              cacheWidth: width,
              fit: fit,
              alignment: alignment,
              gaplessPlayback: true,
              semanticLabel: semantic,
              excludeFromSemantics: !label,
            )
          : Image.asset(
              art.hero ?? art.thumbnail,
              fit: fit,
              alignment: alignment,
              gaplessPlayback: true,
              semanticLabel: semantic,
              excludeFromSemantics: !label,
            );
    }

    if (store == null) return image();
    return ListenableBuilder(listenable: store, builder: (_, _) => image());
  }
}

/// Whether a picture of [art] is large enough to fill the width of a phone.
bool artIsLarge(Engraving art, PictureStore? store) =>
    art.hero != null || store?.peek(PictureSet.art, art.key) != null;
