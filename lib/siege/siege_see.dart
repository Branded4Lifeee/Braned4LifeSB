/// Siege's eyes: a photo of a sign, a tattoo, a painting or an old page, and
/// the verse that is on it. The picture is looked at once and never kept.
library;

import 'dart:async';
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';

import '../i18n/i18n.dart';
import 'siege_screen.dart';
import 'siege_service.dart';
import 'studio_parts.dart';

/// Closes with a question to ask Siege, if one was chosen.
class SeeScreen extends StatefulWidget {
  const SeeScreen({
    super.key,
    required this.siege,
    required this.bible,
    required this.onGo,
    this.take = _take,
  });

  final Siege siege;
  final SiegeBible bible;
  final ValueChanged<String> onGo;

  /// Gets the picture, small enough to send quickly and still sharp enough to
  /// read.
  final Future<Uint8List?> Function(ImageSource from) take;

  static Future<Uint8List?> _take(ImageSource from) async =>
      (await ImagePicker().pickImage(
        source: from,
        maxWidth: 1280,
        maxHeight: 1280,
        imageQuality: 85,
        requestFullMetadata: false,
      ))?.readAsBytes();

  @override
  State<SeeScreen> createState() => _SeeScreenState();
}

class _SeeScreenState extends State<SeeScreen> {
  Uint8List? picture;
  Map<String, dynamic>? found;
  Object? problem;
  bool busy = false;

  Future<void> _look(ImageSource from) async {
    setState(() => problem = null);
    final Uint8List? bytes;
    try {
      bytes = await widget.take(from);
    } on Exception {
      setState(
        () => problem = t('This picture could not be opened. Try another one.'),
      );
      return;
    }
    if (bytes == null || !mounted) return;
    setState(() {
      picture = bytes;
      found = null;
      busy = true;
    });
    try {
      // The kind is told by the first bytes: PNG, else JPEG.
      final d = await widget.siege.show(
        'see',
        bytes,
        bytes.length > 1 && bytes[0] == 0x89 && bytes[1] == 0x50
            ? 'image/png'
            : 'image/jpeg',
      );
      found = d;
    } on StudioError catch (e) {
      problem = e.why == SiegeError.limit
          ? t('That is all the pictures for today. Siege is back tomorrow.')
          : e;
    }
    if (mounted) setState(() => busy = false);
  }

  @override
  Widget build(BuildContext context) {
    final f = found;
    final words = f?['words'] is String ? f!['words'] as String : '';
    final refs = [
      for (final x in f?['found'] is List ? f!['found'] as List : const [])
        if (x is Map && x['ref'] is String) x['ref'] as String,
    ];
    final name = refs.isEmpty ? '' : widget.bible.name(refs.first);
    return StudioPage(
      title: t('Which verse is this?'),
      children: [
        if (picture == null)
          Text(
            t(
              'Take a picture of a sign, a tattoo, a painting or an old page. Siege reads it and finds the verse.',
            ),
            style: sayStyle(context),
          ),
        if (problem case final String said)
          Text(
            said,
            style: TextStyle(color: Theme.of(context).colorScheme.error),
          )
        else if (problem case final e?)
          StudioProblem(siege: widget.siege, error: e),
        if (picture case final bytes?)
          Shot(
            bytes: bytes,
            busy: busy,
            label: '${f?['about'] ?? t('Your picture')}',
          ),
        if (busy)
          Semantics(
            liveRegion: true,
            child: Text(t('Siege is looking…'), style: sayStyle(context)),
          ),
        if (f != null) ...[
          if (words.isNotEmpty) Text('“$words”', style: sayStyle(context)),
          if (refs.isNotEmpty) ...[
            Text(
              f['sure'] == true ? name : t('It may be from here'),
              style: bigStyle(context),
            ),
            for (final ref in f['sure'] == true ? refs.take(1) : refs)
              VerseCard(ref: ref, bible: widget.bible, onGo: widget.onGo),
            FilledButton(
              style: bigButton,
              onPressed: () => Navigator.pop(
                context,
                words.isNotEmpty
                    ? fill(
                        t(
                          'I saw these words: “{words}”. They seem to be from {ref}. What do they mean there?',
                        ),
                        {
                          'words': words.length > 300
                              ? words.substring(0, 300)
                              : words,
                          'ref': name,
                        },
                      )
                    : fill(
                        t(
                          'I saw a picture of {ref}. What is happening there, and what does it mean?',
                        ),
                        {'ref': name},
                      ),
              ),
              child: Text(t('Ask Siege about it')),
            ),
          ] else ...[
            Text(t('No verse found'), style: bigStyle(context)),
            Text('${f['about'] ?? ''}'),
            Text(
              t(
                'Siege did not find words or a scene from the Bible here. A closer, straighter picture often helps.',
              ),
              style: softStyle(context),
            ),
          ],
        ],
        if (!busy) ...[
          FilledButton.icon(
            style: bigButton,
            icon: const Icon(Icons.photo_camera_outlined),
            label: Text(t('Take a picture')),
            onPressed: () => _look(ImageSource.camera),
          ),
          OutlinedButton(
            style: bigButton,
            onPressed: () => _look(ImageSource.gallery),
            child: Text(t('Choose a picture')),
          ),
          Text(
            t(
              'The picture is sent to be read and is then dropped. It is never kept. Please leave out other people’s faces.',
            ),
            style: softStyle(context),
          ),
        ],
      ],
    );
  }
}

/// The picture, with a line of light running over it while Siege looks.
class Shot extends StatefulWidget {
  const Shot({
    super.key,
    required this.bytes,
    required this.busy,
    required this.label,
  });

  final Uint8List bytes;
  final bool busy;
  final String label;

  @override
  State<Shot> createState() => _ShotState();
}

class _ShotState extends State<Shot> with SingleTickerProviderStateMixin {
  late final _light = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1500),
  );

  void _set() {
    if (widget.busy && !MediaQuery.disableAnimationsOf(context)) {
      if (!_light.isAnimating) _light.repeat(reverse: true);
    } else {
      _light.stop();
    }
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _set();
  }

  @override
  void didUpdateWidget(Shot old) {
    super.didUpdateWidget(old);
    _set();
  }

  @override
  void dispose() {
    _light.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final colour = Theme.of(context).colorScheme.primary;
    return ClipRRect(
      borderRadius: BorderRadius.circular(24),
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxHeight: 360),
        child: Stack(
          alignment: Alignment.center,
          children: [
            Image.memory(
              widget.bytes,
              fit: BoxFit.contain,
              semanticLabel: widget.label,
              errorBuilder: (_, _, _) => const SizedBox(height: 120),
            ),
            if (widget.busy)
              Positioned.fill(
                child: AnimatedBuilder(
                  animation: _light,
                  builder: (_, _) => Align(
                    alignment: Alignment(0, _light.value * 2 - 1),
                    child: Container(
                      height: 3,
                      decoration: BoxDecoration(
                        color: colour,
                        boxShadow: [
                          BoxShadow(
                            color: colour,
                            blurRadius: 26,
                            spreadRadius: 6,
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}
