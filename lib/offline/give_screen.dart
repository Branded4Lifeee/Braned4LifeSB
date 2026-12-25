import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:path_provider/path_provider.dart';

import '../device/device.dart';
import '../i18n/i18n.dart';
import '../ui/gallery.dart';
import 'hand_over.dart';
import 'offline_screen.dart' show sizeWords;

/// Gives the app and what it has downloaded to someone nearby, through the
/// phone's own sharing, with no internet on either phone.
class GiveScreen extends StatefulWidget {
  const GiveScreen({
    super.key,
    required this.handOver,
    this.device = const Device(),
    this.onTaken,
    this.shareFolder,
  });

  final HandOver handOver;
  final Device device;

  /// New things are on the phone: whoever keeps count looks again.
  final Future<void> Function()? onTaken;

  /// Where the phone's sharing may read; only a test changes it.
  final Future<Directory> Function()? shareFolder;

  @override
  State<GiveScreen> createState() => _GiveScreenState();
}

class _GiveScreenState extends State<GiveScreen> {
  List<Pack>? packs;
  final chosen = <String>{};

  /// What is being done, and how far along; null when nothing is.
  String? doing;
  double? share;
  String? told;

  @override
  void initState() {
    super.initState();
    _look();
  }

  Future<void> _look() async {
    try {
      final got = await widget.handOver.here();
      if (mounted) setState(() => packs = got);
    } catch (error) {
      debugPrint('Packs: $error');
      if (mounted) setState(() => packs = const []);
    }
  }

  Future<File> _file(String name) async {
    final folder =
        await (widget.shareFolder ??
            () async =>
                Directory('${(await getTemporaryDirectory()).path}/share'))();
    return File('${folder.path}/$name');
  }

  Future<void> _do(String what, Future<String?> Function() work) async {
    if (doing != null) return;
    setState(() {
      doing = what;
      share = null;
      told = null;
    });
    String? after;
    try {
      after = await work();
    } on PackProblem catch (problem) {
      after = t(problem.message);
    } on FileSystemException catch (error) {
      debugPrint('Pack: $error');
      after = t('There is not enough room on this phone.');
    } on PlatformException catch (error) {
      debugPrint('Pack: $error');
      after = t('That did not work. Try again.');
    }
    if (mounted) {
      setState(() {
        doing = null;
        told = after;
      });
    }
  }

  void _along(double at) {
    if (mounted) setState(() => share = at);
  }

  Future<void> _giveApp() => _do(t('Getting the app ready…'), () async {
    final kinds = await widget.device.copyApp();
    await widget.device.shareFile(
      'branded-4-life.apk',
      'application/vnd.android.package-archive',
    );
    return kinds.contains('armeabi-v7a')
        ? null
        : t(
            'This copy is for 64-bit phones, which is nearly every phone since 2017. If the other phone says it can’t be installed, it needs the one from branded4life.net.',
          );
  });

  Future<void> _givePacks() => _do(t('Making the pack…'), () async {
    const name = 'branded-4-life.${HandOver.extension}';
    await widget.handOver.write(await _file(name), [
      for (final pack in packs!)
        if (chosen.contains(pack.id)) pack,
    ], onProgress: _along);
    await widget.device.shareFile(name, 'application/octet-stream');
    return null;
  });

  Future<void> _take() async {
    await _do(t('Checking the pack…'), () async {
      final path = await widget.device.openPack();
      if (path == null) return null;
      final file = File(path);
      try {
        final fresh = await widget.handOver.take(file, onProgress: _along);
        await widget.onTaken?.call();
        return fresh == 0
            ? t('You already have everything in this pack.')
            : t(
                'Every part was checked and is the real thing. It is ready to use.',
              );
      } finally {
        if (await file.exists()) await file.delete();
      }
    });
    await _look();
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final quiet = TextStyle(color: theme.colorScheme.onSurfaceVariant);
    final packs = this.packs;
    final size = (packs ?? const <Pack>[])
        .where((pack) => chosen.contains(pack.id))
        .fold(0, (sum, pack) => sum + pack.bytes);
    final busy = doing != null;
    Widget heading(String text) => Padding(
      padding: const EdgeInsets.fromLTRB(20, 28, 20, 8),
      child: Text(text, style: theme.textTheme.titleLarge),
    );
    Widget words(String text) => Padding(
      padding: const EdgeInsets.symmetric(horizontal: 20),
      child: Text(text, style: quiet),
    );
    return GalleryScaffold(
      title: t('Pass it on'),
      art: heroArt(91),
      bottom: !busy && told == null
          ? null
          : SafeArea(
              top: false,
              child: Padding(
                padding: const EdgeInsets.fromLTRB(20, 12, 20, 12),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Semantics(liveRegion: true, child: Text(doing ?? told!)),
                    if (busy) ...[
                      const SizedBox(height: 10),
                      LinearProgressIndicator(value: share),
                    ],
                  ],
                ),
              ),
            ),
      body: ListView(
        padding: EdgeInsets.only(
          bottom: MediaQuery.paddingOf(context).bottom + 24,
        ),
        children: [
          words(
            t(
              'Give the whole Bible to someone beside you. Neither phone needs the internet.',
            ),
          ),
          heading(t('1. Give them the app')),
          words(
            t(
              'Choose Quick Share or Bluetooth in the list that opens. On their phone, they tap the file and allow it to install.',
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 14, 20, 0),
            child: Align(
              alignment: Alignment.centerLeft,
              child: FilledButton.icon(
                onPressed: busy ? null : _giveApp,
                icon: const Icon(Icons.ios_share),
                label: Text(t('Give this app to someone')),
              ),
            ),
          ),
          heading(t('2. Add voices, pictures and books')),
          if (packs == null)
            const Padding(
              padding: EdgeInsets.all(20),
              child: LinearProgressIndicator(),
            )
          else if (packs.isEmpty)
            words(
              t(
                'Nothing extra is downloaded on this phone yet. What you download can be passed on from here. Recordings of people can’t be, because there is no way to check them.',
              ),
            )
          else ...[
            for (final pack in packs)
              CheckboxListTile(
                contentPadding: const EdgeInsets.symmetric(horizontal: 20),
                title: Text(pack.title),
                subtitle: Text(sizeWords(pack.bytes)),
                value: chosen.contains(pack.id),
                onChanged: busy
                    ? null
                    : (on) => setState(
                        () => on ?? false
                            ? chosen.add(pack.id)
                            : chosen.remove(pack.id),
                      ),
              ),
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 14, 20, 0),
              child: Align(
                alignment: Alignment.centerLeft,
                child: FilledButton.icon(
                  onPressed: busy || chosen.isEmpty ? null : _givePacks,
                  icon: const Icon(Icons.inventory_2_outlined),
                  label: Text(
                    chosen.isEmpty
                        ? t('Choose what to give')
                        : fill(t('Give these ({size})'), {
                            'size': sizeWords(size),
                          }),
                  ),
                ),
              ),
            ),
          ],
          heading(t('Were you given a pack?')),
          words(
            t(
              'Open it here. Every part is checked before it is kept, so nobody can slip you a changed Bible.',
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 14, 20, 0),
            child: Align(
              alignment: Alignment.centerLeft,
              child: OutlinedButton.icon(
                onPressed: busy ? null : _take,
                icon: const Icon(Icons.file_open_outlined),
                label: Text(t('Open a pack')),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
