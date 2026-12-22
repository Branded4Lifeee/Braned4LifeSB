/// Bible in your colors: a look for the whole app from a photo. The photo is
/// read here and never leaves the phone; the look travels as a short code.
library;

import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../data/bible_repository.dart';
import '../device/device.dart';
import '../i18n/i18n.dart';
import '../moments/stage.dart';
import '../settings.dart';
import '../ui/cards.dart';
import '../ui/gallery.dart';
import 'look.dart';
import 'pages.dart';

class LookPage extends StatefulWidget {
  const LookPage({super.key, required this.repository, required this.settings});

  final BibleRepository repository;
  final Settings settings;

  @override
  State<LookPage> createState() => _LookPageState();
}

class _LookPageState extends State<LookPage> {
  final _code = TextEditingController();
  String? _wrong;

  @override
  void dispose() {
    _code.dispose();
    super.dispose();
  }

  void _wear(Recipe recipe) {
    widget.settings.wear(recipe);
    setState(() => _wrong = null);
  }

  Future<void> _photo() async {
    try {
      final photo = await DeviceScope.of(context)?.openPhoto();
      if (photo == null) return;
      final codec = await ui.instantiateImageCodec(
        photo,
        targetWidth: 64,
        targetHeight: 64,
      );
      final image = (await codec.getNextFrame()).image;
      final pixels = await image.toByteData();
      image.dispose();
      codec.dispose();
      if (mounted) _wear(recipeOf(pixels!.buffer.asUint8List()));
    } on Exception {
      if (mounted) {
        setState(
          () => _wrong = t('That picture could not be read. Try another one.'),
        );
      }
    }
  }

  void _enter() {
    FocusScope.of(context).unfocus();
    final recipe = lookOf(_code.text);
    if (recipe != null) {
      _wear(recipe);
    } else {
      setState(() => _wrong = t('That code is not right. Check each letter.'));
    }
  }

  @override
  Widget build(BuildContext context) {
    final device = DeviceScope.of(context);
    return ListenableBuilder(
      listenable: widget.settings,
      builder: (context, _) {
        final scheme = Theme.of(context).colorScheme;
        final own = widget.settings.own;
        final worn = widget.settings.appearance == Appearance.mine;
        final code = own == null ? '' : lookCode(own);
        return GalleryScaffold(
          title: t('Bible in your colors'),
          body: ListView(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 32),
            children: [
              PageIntro(
                t(
                  'Pick a photo: a sunset, a quilt, your child’s drawing. Its colors become your reading look. The photo stays on this device.',
                ),
              ),
              if (device != null)
                FilledButton(
                  style: FilledButton.styleFrom(
                    minimumSize: const Size.fromHeight(58),
                    textStyle: const TextStyle(
                      fontSize: 17,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  onPressed: _photo,
                  child: Text(t('Choose a photo')),
                ),
              if (_wrong case final wrong?)
                Padding(
                  padding: const EdgeInsets.only(top: 12),
                  child: Text(wrong, style: TextStyle(color: scheme.error)),
                ),
              if (own != null) ...[
                const SizedBox(height: 22),
                SoftCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      VerseWords('PSA 23:1', repository: widget.repository),
                      SelectableText(
                        code,
                        style: TextStyle(
                          fontSize: 27,
                          fontWeight: FontWeight.w600,
                          letterSpacing: 1.6,
                          color: scheme.primary,
                        ),
                      ),
                      const SizedBox(height: 12),
                      Wrap(
                        spacing: 8,
                        runSpacing: 4,
                        children: [
                          FilterChip(
                            label: Text(worn ? t('Wearing it') : t('Wear it')),
                            selected: worn,
                            onSelected: (on) => on
                                ? _wear(own)
                                : widget.settings.appearance = Appearance.dark,
                          ),
                          ActionChip(
                            label: Text(
                              own.dark ? t('Make it light') : t('Make it dark'),
                            ),
                            onPressed: () => _wear((
                              page: own.page,
                              light: own.light,
                              strength: own.strength,
                              dark: !own.dark,
                            )),
                          ),
                          ActionChip(
                            label: Text(t('Share the code')),
                            onPressed: () => device == null
                                ? Clipboard.setData(ClipboardData(text: code))
                                : device.share(
                                    fill(t('My Bible’s colors: {code}'), {
                                      'code': code,
                                    }),
                                  ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ],
              const SizedBox(height: 28),
              Text(
                t('Got a code from a friend?'),
                style: galleryTitle(context, 20),
              ),
              const SizedBox(height: 10),
              AskField(
                controller: _code,
                hint: 'B4L-7K2M9X',
                button: t('Try it'),
                onAsk: _enter,
              ),
            ],
          ),
        );
      },
    );
  }
}
