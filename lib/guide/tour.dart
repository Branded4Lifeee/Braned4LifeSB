import 'dart:async';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:path_provider/path_provider.dart';

import '../data/user_data.dart';
import '../i18n/i18n.dart';
import '../settings.dart';
import '../ui/gallery.dart' show galleryTitle;
import '../voice/audio.dart';
import 'guide.dart';

/// The tour: one question, then five stops done for real. The question fills
/// the screen; the stops are a card at the foot, over the app itself, while
/// the reader does what it says (web/src/lib/guide/Tour.svelte).
class Tour {
  Tour({
    required this.overlay,
    required this.settings,
    required this.userData,
    required this.onStop,
    required this.onEnd,
    this.audio,
    this.leader = false,
  }) {
    if (leader) _path = Guide.now.value!.leader;
    _entry = OverlayEntry(builder: (_) => _TourView(this));
    overlay.insert(_entry);
    userData.addListener(_marked);
    if (leader) _begin(0);
  }

  final OverlayState overlay;
  final Settings settings;
  final UserData userData;
  final bool leader;

  /// Brings the app to where a stop happens.
  final void Function(TourStop stop) onStop;
  final VoidCallback onEnd;

  /// Null where nothing can be heard.
  final AudioOut? audio;

  late final OverlayEntry _entry;
  TourPath? _path;
  var _at = 0;
  var _met = false;
  var _over = false;
  var _aloud = false;
  var _small = false;
  var _marks = 0;
  var _since = 0;

  TourStop? get _stop => _over ? null : _path?.stops[_at];

  /// Whether someone's voice is there for these stops.
  bool get _spoken =>
      audio != null && !leader && const {'en', 'es'}.contains(Menus.code);

  void _draw() => _entry.markNeedsBuild();

  void _pick(TourPath path) {
    _path = path;
    settings.why = path.key;
    _begin(0);
  }

  void _begin(int at) {
    _at = at;
    _met = false;
    _small = false;
    _marks = userData.all().length;
    _since = DateTime.now().millisecondsSinceEpoch;
    onStop(_stop!);
    if (_aloud) unawaited(_play());
    _draw();
  }

  /// A verse was kept, or a chapter read to its end: what the stop asked for
  /// is done.
  void _marked() {
    if (_met) return;
    final done = switch (_stop?.act) {
      'mark' => userData.all().length > _marks,
      'read' => userData.chaptersRead().values.any((at) => at >= _since),
      _ => false,
    };
    if (!done) return;
    _met = true;
    _small = false;
    _draw();
  }

  Future<void> _play() async {
    final name = '${Menus.code}-${_path!.key}-${_at + 1}.mp3';
    try {
      // The phone's player reads files, not what is packed in the app.
      final file = File('${(await getTemporaryDirectory()).path}/$name');
      final bytes = await rootBundle.load('assets/guide/voice/$name');
      await file.writeAsBytes(bytes.buffer.asUint8List(), flush: true);
      if (!_aloud || !_entry.mounted) return;
      await audio!.load(
        file.path,
        startMs: 0,
        speed: 1,
        title: g(_path!.stops[_at].title),
        subtitle: t('Tour'),
        play: true,
      );
    } on Object catch (error) {
      debugPrint('Tour: $error');
      _aloud = false;
      _draw();
    }
  }

  void _hush() {
    if (_aloud) unawaited(audio?.stop() ?? Future.value());
  }

  void _hear() {
    _hush();
    _aloud = !_aloud;
    if (_aloud) unawaited(_play());
    _draw();
  }

  void _next() {
    if (_at + 1 < _path!.stops.length) return _begin(_at + 1);
    _hush();
    _aloud = false;
    _over = true;
    _draw();
  }

  /// The phone's back button leaves the question.
  bool get asking => _path == null;

  /// The app is closing, and the card with it.
  void drop() => userData.removeListener(_marked);

  void end() {
    if (!_entry.mounted) return;
    userData.removeListener(_marked);
    _entry.remove();
    _hush();
    onEnd();
  }
}

class _TourView extends StatelessWidget {
  const _TourView(this.tour);
  final Tour tour;

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: Guide.changes,
    builder: (context, _) =>
        tour._path == null ? _ask(context) : _coach(context),
  );

  Widget _ask(BuildContext context) {
    final guide = Guide.now.value!;
    final scheme = Theme.of(context).colorScheme;
    return Material(
      key: const ValueKey('tour-ask'),
      color: scheme.surface,
      child: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 520),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Semantics(
                    header: true,
                    child: Text(
                      g(guide.ask.title),
                      style: galleryTitle(
                        context,
                        40,
                      ).copyWith(fontWeight: FontWeight.w400, height: 1.05),
                    ),
                  ),
                  const SizedBox(height: 12),
                  Text(
                    g(guide.ask.body),
                    style: TextStyle(
                      color: scheme.onSurfaceVariant,
                      height: 1.45,
                    ),
                  ),
                  const SizedBox(height: 20),
                  for (final path in guide.paths)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 12),
                      child: Material(
                        color: scheme.surfaceContainerLow,
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(18),
                          side: BorderSide(color: scheme.outlineVariant),
                        ),
                        clipBehavior: Clip.antiAlias,
                        child: InkWell(
                          onTap: () => tour._pick(path),
                          child: ConstrainedBox(
                            constraints: const BoxConstraints(minHeight: 76),
                            child: Padding(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 18,
                                vertical: 12,
                              ),
                              child: Column(
                                mainAxisAlignment: MainAxisAlignment.center,
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    g(path.title),
                                    style: galleryTitle(
                                      context,
                                      21,
                                    ).copyWith(fontWeight: FontWeight.w500),
                                  ),
                                  Text(
                                    g(path.under),
                                    style: TextStyle(
                                      color: scheme.onSurfaceVariant,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ),
                      ),
                    ),
                  TextButton(
                    onPressed: tour.end,
                    child: Text(t('Just let me look around')),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _coach(BuildContext context) {
    final stop = tour._stop;
    final path = tour._path!;
    final last = tour._at + 1 == path.stops.length;
    final title = stop == null ? t('That’s the tour') : g(stop.title);
    final body = stop == null
        ? t(
            'Look for the small ? at the top of any page when you want to know what it’s for.',
          )
        : g(stop.body);
    return Align(
      alignment: Alignment.bottomCenter,
      child: SafeArea(
        // Above the bar at the foot, which stays in reach.
        minimum: const EdgeInsets.fromLTRB(12, 60, 12, 12),
        child: Padding(
          padding: const EdgeInsets.only(bottom: 76),
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 520),
            child: TweenAnimationBuilder<double>(
              key: ValueKey(tour._at),
              tween: Tween(begin: 0, end: 1),
              duration: MediaQuery.disableAnimationsOf(context)
                  ? Duration.zero
                  : const Duration(milliseconds: 260),
              curve: const Cubic(0.22, 1, 0.36, 1),
              builder: (_, value, child) => Opacity(
                opacity: value,
                child: Transform.translate(
                  offset: Offset(0, 24 * (1 - value)),
                  child: child,
                ),
              ),
              child: _card(context, title, body, stop, last),
            ),
          ),
        ),
      ),
    );
  }

  Widget _card(
    BuildContext context,
    String title,
    String body,
    TourStop? stop,
    bool last,
  ) {
    final scheme = Theme.of(context).colorScheme;
    return Material(
      key: const ValueKey('tour-card'),
      color: scheme.surfaceContainerHigh,
      elevation: 12,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(22),
        side: BorderSide(color: scheme.primary.withValues(alpha: 0.4)),
      ),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(18, 14, 10, 12),
        child: Semantics(
          container: true,
          liveRegion: true,
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (stop != null)
                  ExcludeSemantics(
                    child: Padding(
                      padding: const EdgeInsets.only(bottom: 8, right: 8),
                      child: Row(
                        children: [
                          for (var i = 0; i < tour._path!.stops.length; i++)
                            Expanded(
                              child: Container(
                                height: 3,
                                margin: const EdgeInsets.only(right: 5),
                                decoration: BoxDecoration(
                                  borderRadius: BorderRadius.circular(3),
                                  color: i <= tour._at
                                      ? scheme.primary
                                      : scheme.outlineVariant,
                                ),
                              ),
                            ),
                        ],
                      ),
                    ),
                  ),
                Row(
                  children: [
                    Expanded(
                      child: Text(title, style: galleryTitle(context, 22)),
                    ),
                    if (stop != null)
                      // No tooltip: this card moves as pages open under it.
                      IconButton(
                        icon: Icon(
                          tour._small ? Icons.expand_less : Icons.expand_more,
                          semanticLabel: tour._small
                              ? t('Show more')
                              : t('Show less'),
                        ),
                        onPressed: () {
                          tour._small = !tour._small;
                          tour._draw();
                        },
                      ),
                  ],
                ),
                if (!tour._small || stop == null) ...[
                  Padding(
                    padding: const EdgeInsets.only(right: 8, bottom: 10),
                    child: Text(body, style: const TextStyle(height: 1.45)),
                  ),
                  Wrap(
                    alignment: WrapAlignment.end,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    spacing: 4,
                    children: [
                      if (stop != null) ...[
                        TextButton(
                          onPressed: tour.end,
                          child: Text(t('Leave')),
                        ),
                        if (tour._spoken)
                          TextButton.icon(
                            icon: Icon(
                              tour._aloud
                                  ? Icons.volume_off_outlined
                                  : Icons.volume_up_outlined,
                            ),
                            label: Text(
                              tour._aloud ? t('Quiet') : t('Hear it'),
                            ),
                            onPressed: tour._hear,
                          ),
                      ],
                      FilledButton(
                        onPressed: stop == null ? tour.end : tour._next,
                        child: Text(
                          stop == null
                              ? t('Done')
                              : tour._met
                              ? t('Done. Next')
                              : last
                              ? t('Finish')
                              : t('Next'),
                        ),
                      ),
                    ],
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}
