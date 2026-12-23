/// What a message can carry besides words: a photo, GIF or video, a voice
/// note, a link card and a call that ended; and the recorder for voice notes.
library;

import 'dart:async';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:path_provider/path_provider.dart';
import 'package:record/record.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:video_player/video_player.dart';

import '../i18n/i18n.dart';
import 'messages_api.dart';

/// m:ss for a number of seconds.
String clockOf(int seconds) =>
    '${seconds ~/ 60}:${(seconds % 60).toString().padLeft(2, '0')}';

/// The kind of file the server takes, from its name.
String? mediaType(String path) {
  final ext = path.split('.').last.toLowerCase();
  return switch (ext) {
    'jpg' || 'jpeg' => 'image/jpeg',
    'png' => 'image/png',
    'webp' => 'image/webp',
    'heic' || 'heif' => 'image/heic',
    'gif' => 'image/gif',
    'mp4' || 'm4v' => 'video/mp4',
    'webm' => 'video/webm',
    'mov' => 'video/quicktime',
    '3gp' => 'video/3gpp',
    _ => null,
  };
}

/// A photo, GIF or video in a message. A video opens full screen to play.
class MediaView extends StatelessWidget {
  const MediaView({
    super.key,
    required this.api,
    required this.convo,
    required this.message,
  });

  final MessagesApi api;
  final String convo;
  final Message message;

  @override
  Widget build(BuildContext context) {
    final media = message.media!;
    final width = MediaQuery.sizeOf(context).width * 0.7;
    final ratio = (media.ratio ?? (media.kind == MediaKind.video ? 16 / 9 : 1))
        .clamp(0.56, 1.9);
    final uri = api.fileUri(convo, message.n, 'media');
    final Widget inside = media.kind == MediaKind.video
        ? DecoratedBox(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [
                  Theme.of(context).colorScheme.primary.withValues(alpha: 0.5),
                  Colors.black,
                ],
              ),
            ),
            child: const Center(
              child: Icon(
                Icons.play_circle_fill,
                size: 64,
                color: Colors.white,
              ),
            ),
          )
        : Image.network(
            uri.toString(),
            headers: api.fileHeaders,
            fit: BoxFit.cover,
            gaplessPlayback: true,
            cacheWidth: (width * MediaQuery.devicePixelRatioOf(context))
                .round(),
            loadingBuilder: (context, child, progress) => progress == null
                ? child
                : const ColoredBox(
                    color: Colors.black26,
                    child: Center(child: CircularProgressIndicator()),
                  ),
            errorBuilder: (context, _, _) => const ColoredBox(
              color: Colors.black26,
              child: Center(child: Icon(Icons.broken_image_outlined)),
            ),
          );
    return Semantics(
      button: true,
      label: media.kind == MediaKind.video
          ? t('Play the video')
          : t('Open the picture'),
      child: GestureDetector(
        onTap: () => Navigator.of(context).push(
          MaterialPageRoute<void>(
            fullscreenDialog: true,
            builder: (_) => _FullView(
              uri: uri,
              headers: api.fileHeaders,
              video: media.kind == MediaKind.video,
              caption: message.caption,
            ),
          ),
        ),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(18),
          child: SizedBox(
            width: width,
            height: (width / ratio).clamp(120, 380),
            child: Stack(
              fit: StackFit.expand,
              children: [
                inside,
                if (media.kind == MediaKind.gif)
                  const Positioned(
                    left: 8,
                    bottom: 8,
                    child: DecoratedBox(
                      decoration: BoxDecoration(
                        color: Colors.black54,
                        borderRadius: BorderRadius.all(Radius.circular(6)),
                      ),
                      child: Padding(
                        padding: EdgeInsets.symmetric(
                          horizontal: 8,
                          vertical: 2,
                        ),
                        child: Text(
                          'GIF',
                          style: TextStyle(
                            color: Colors.white,
                            fontWeight: FontWeight.w800,
                            fontSize: 11,
                            letterSpacing: 1.2,
                          ),
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _FullView extends StatefulWidget {
  const _FullView({
    required this.uri,
    required this.headers,
    required this.video,
    required this.caption,
  });

  final Uri uri;
  final Map<String, String> headers;
  final bool video;
  final String caption;

  @override
  State<_FullView> createState() => _FullViewState();
}

class _FullViewState extends State<_FullView> {
  VideoPlayerController? player;
  bool failed = false;

  @override
  void initState() {
    super.initState();
    if (widget.video) {
      player =
          VideoPlayerController.networkUrl(
              widget.uri,
              httpHeaders: widget.headers,
            )
            ..initialize().then(
              (_) {
                if (!mounted) return;
                setState(() {});
                player!.play();
              },
              onError: (_) {
                if (mounted) setState(() => failed = true);
              },
            );
    }
  }

  @override
  void dispose() {
    player?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final p = player;
    return Scaffold(
      backgroundColor: Colors.black,
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        foregroundColor: Colors.white,
      ),
      extendBodyBehindAppBar: true,
      body: Column(
        children: [
          Expanded(
            child: Center(
              child: !widget.video
                  ? InteractiveViewer(
                      maxScale: 5,
                      child: Image.network(
                        widget.uri.toString(),
                        headers: widget.headers,
                        fit: BoxFit.contain,
                      ),
                    )
                  : failed
                  ? Text(
                      t('This video cannot be played.'),
                      style: const TextStyle(color: Colors.white),
                    )
                  : p == null || !p.value.isInitialized
                  ? const CircularProgressIndicator()
                  : GestureDetector(
                      onTap: () => setState(
                        () => p.value.isPlaying ? p.pause() : p.play(),
                      ),
                      child: AspectRatio(
                        aspectRatio: p.value.aspectRatio,
                        child: Stack(
                          alignment: Alignment.bottomCenter,
                          children: [
                            VideoPlayer(p),
                            VideoProgressIndicator(p, allowScrubbing: true),
                          ],
                        ),
                      ),
                    ),
            ),
          ),
          if (widget.caption.isNotEmpty)
            SafeArea(
              top: false,
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Text(
                  widget.caption,
                  textAlign: TextAlign.center,
                  style: const TextStyle(color: Colors.white),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

/// A voice note: tap to play, tap to stop.
class VoiceNote extends StatefulWidget {
  const VoiceNote({
    super.key,
    required this.api,
    required this.convo,
    required this.message,
    this.light = false,
  });

  final MessagesApi api;
  final String convo;
  final Message message;
  final bool light;

  @override
  State<VoiceNote> createState() => _VoiceNoteState();
}

class _VoiceNoteState extends State<VoiceNote> {
  VideoPlayerController? player;
  bool loading = false;

  @override
  void dispose() {
    player?.dispose();
    super.dispose();
  }

  Future<void> _toggle() async {
    var p = player;
    if (p == null) {
      setState(() => loading = true);
      p = VideoPlayerController.networkUrl(
        widget.api.fileUri(widget.convo, widget.message.n, 'voice'),
        httpHeaders: widget.api.fileHeaders,
      );
      try {
        await p.initialize();
      } on Object {
        await p.dispose();
        if (mounted) setState(() => loading = false);
        return;
      }
      if (!mounted) {
        await p.dispose();
        return;
      }
      p.addListener(() {
        if (mounted) setState(() {});
      });
      player = p;
      loading = false;
    }
    if (p.value.isPlaying) {
      await p.pause();
    } else {
      if (p.value.position >= p.value.duration) await p.seekTo(Duration.zero);
      await p.play();
    }
  }

  @override
  Widget build(BuildContext context) {
    final p = player;
    final colour = widget.light
        ? Theme.of(context).colorScheme.onPrimary
        : Theme.of(context).colorScheme.primary;
    final total = widget.message.voice ?? 0;
    final played = p == null || !p.value.isInitialized
        ? 0.0
        : p.value.duration.inMilliseconds == 0
        ? 0.0
        : p.value.position.inMilliseconds / p.value.duration.inMilliseconds;
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        IconButton(
          tooltip: p?.value.isPlaying == true ? t('Pause') : t('Play'),
          onPressed: loading ? null : _toggle,
          color: colour,
          icon: loading
              ? const SizedBox.square(
                  dimension: 20,
                  child: CircularProgressIndicator(strokeWidth: 2),
                )
              : Icon(
                  p?.value.isPlaying == true
                      ? Icons.pause_circle_filled
                      : Icons.play_circle_fill,
                  size: 34,
                ),
        ),
        SizedBox(
          width: 110,
          child: LinearProgressIndicator(
            value: played.clamp(0, 1),
            color: colour,
            backgroundColor: colour.withValues(alpha: 0.25),
            minHeight: 4,
            borderRadius: BorderRadius.circular(2),
          ),
        ),
        const SizedBox(width: 10),
        Text(
          clockOf(
            p != null && p.value.isPlaying ? p.value.position.inSeconds : total,
          ),
          style: TextStyle(
            color: colour,
            fontFeatures: const [FontFeature.tabularFigures()],
          ),
        ),
        const SizedBox(width: 6),
      ],
    );
  }
}

/// The card for a link: the page's picture, its site, title and words.
class LinkCardView extends StatelessWidget {
  const LinkCardView({
    super.key,
    required this.api,
    required this.convo,
    required this.message,
  });

  final MessagesApi api;
  final String convo;
  final Message message;

  @override
  Widget build(BuildContext context) {
    final link = message.link!;
    final theme = Theme.of(context);
    return SizedBox(
      width: MediaQuery.sizeOf(context).width * 0.75,
      child: Material(
        color: theme.colorScheme.surfaceContainerHighest,
        borderRadius: BorderRadius.circular(16),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: () => launchUrl(
            Uri.parse(link.url),
            mode: LaunchMode.externalApplication,
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.center,
            children: [
              if (link.image)
                SizedBox(
                  width: 88,
                  height: 88,
                  child: Image.network(
                    api.fileUri(convo, message.n, 'link-image').toString(),
                    headers: api.fileHeaders,
                    fit: BoxFit.cover,
                    errorBuilder: (context, _, _) => const SizedBox.shrink(),
                  ),
                ),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(12, 10, 12, 10),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        link.site.toUpperCase(),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: theme.textTheme.labelSmall?.copyWith(
                          color: theme.colorScheme.primary,
                          letterSpacing: 1.6,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        link.title,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: theme.textTheme.titleSmall,
                      ),
                      if (link.about.isNotEmpty)
                        Text(
                          link.about,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: theme.textTheme.bodySmall,
                        ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Words with their web addresses made tappable.
class LinkedText extends StatelessWidget {
  const LinkedText(this.text, {super.key, this.style});

  final String text;
  final TextStyle? style;

  static final _link = RegExp(
    r'''\b((?:https?://|www\.)[^\s<>"']+[^\s<>"'.,;:!?)\]}])''',
    caseSensitive: false,
  );

  @override
  Widget build(BuildContext context) {
    final spans = <InlineSpan>[];
    var at = 0;
    for (final m in _link.allMatches(text)) {
      if (m.start > at) spans.add(TextSpan(text: text.substring(at, m.start)));
      final shown = m[1]!;
      final url = shown.toLowerCase().startsWith('http')
          ? shown
          : 'https://$shown';
      spans.add(
        WidgetSpan(
          alignment: PlaceholderAlignment.baseline,
          baseline: TextBaseline.alphabetic,
          child: GestureDetector(
            onTap: () =>
                launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication),
            child: Text(
              shown,
              style: style?.copyWith(decoration: TextDecoration.underline),
            ),
          ),
        ),
      );
      at = m.end;
    }
    if (at < text.length) spans.add(TextSpan(text: text.substring(at)));
    return Text.rich(TextSpan(children: spans, style: style));
  }
}

/// A call that ended, in the conversation, with a way to call back.
class CallNoteView extends StatelessWidget {
  const CallNoteView({super.key, required this.call, this.onCallBack});

  final CallNote call;
  final VoidCallback? onCallBack;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final what = call.missed
        ? (call.video ? t('Missed video call') : t('Missed voice call'))
        : (call.video ? t('Video call') : t('Voice call'));
    return Container(
      padding: const EdgeInsets.fromLTRB(14, 6, 6, 6),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(16),
        color: scheme.primary.withValues(alpha: 0.1),
        border: Border.all(
          color: call.missed
              ? const Color(0xFFE5484D).withValues(alpha: 0.6)
              : scheme.primary.withValues(alpha: 0.4),
        ),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(
            call.video ? Icons.videocam : Icons.call,
            size: 18,
            color: call.missed ? const Color(0xFFE5484D) : scheme.primary,
          ),
          const SizedBox(width: 8),
          Text(
            call.seconds == null ? what : '$what · ${clockOf(call.seconds!)}',
          ),
          if (onCallBack != null)
            TextButton(onPressed: onCallBack, child: Text(t('Call back'))),
        ],
      ),
    );
  }
}

/// Records a voice note: tap to speak, tap again to send, 90 seconds at most.
class VoiceRecorder extends StatefulWidget {
  const VoiceRecorder({super.key, required this.onDone, required this.onFail});

  /// The recording, as AAC in MP4, and how long it is.
  final void Function(List<int> bytes, int seconds) onDone;
  final ValueChanged<String> onFail;

  @override
  State<VoiceRecorder> createState() => _VoiceRecorderState();
}

class _VoiceRecorderState extends State<VoiceRecorder> {
  static const most = 90;
  final recorder = AudioRecorder();
  bool on = false;
  DateTime? began;
  Timer? timer;
  String? path;

  @override
  void dispose() {
    timer?.cancel();
    if (on) recorder.cancel();
    recorder.dispose();
    super.dispose();
  }

  Future<void> _start() async {
    if (!await recorder.hasPermission()) {
      widget.onFail(
        t(
          'The microphone is not allowed. Allow it in the phone’s settings and try again.',
        ),
      );
      return;
    }
    final dir = await getTemporaryDirectory();
    path = '${dir.path}/voice-${DateTime.now().millisecondsSinceEpoch}.m4a';
    await recorder.start(
      const RecordConfig(
        encoder: AudioEncoder.aacLc,
        bitRate: 48000,
        sampleRate: 24000,
        numChannels: 1,
      ),
      path: path!,
    );
    HapticFeedback.mediumImpact();
    began = DateTime.now();
    timer = Timer.periodic(const Duration(milliseconds: 250), (_) {
      if (!mounted) return;
      setState(() {});
      if (DateTime.now().difference(began!).inSeconds >= most) _stop(true);
    });
    setState(() => on = true);
  }

  Future<void> _stop(bool send) async {
    timer?.cancel();
    final seconds = began == null
        ? 1
        : DateTime.now().difference(began!).inSeconds.clamp(1, most);
    setState(() => on = false);
    if (!send) {
      await recorder.cancel();
      return;
    }
    final done = await recorder.stop();
    if (done == null) return;
    final file = File(done);
    final bytes = await file.readAsBytes();
    unawaited(file.delete().catchError((_) => file));
    widget.onDone(bytes, seconds);
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    if (!on) {
      return IconButton.filled(
        tooltip: t('Record a voice note'),
        onPressed: _start,
        icon: const Icon(Icons.mic),
      );
    }
    final s = began == null ? 0 : DateTime.now().difference(began!).inSeconds;
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        IconButton(
          tooltip: t('Cancel'),
          onPressed: () => _stop(false),
          icon: const Icon(Icons.delete_outline),
        ),
        Text(
          clockOf(s),
          style: TextStyle(
            color: scheme.error,
            fontWeight: FontWeight.w700,
            fontFeatures: const [FontFeature.tabularFigures()],
          ),
        ),
        const SizedBox(width: 6),
        IconButton.filled(
          tooltip: t('Send'),
          style: IconButton.styleFrom(backgroundColor: scheme.error),
          onPressed: () => _stop(true),
          icon: const Icon(Icons.send),
        ),
      ],
    );
  }
}
