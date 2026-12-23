/// A voice or video call in a conversation, the same as the website's
/// (web/src/lib/Call.svelte, notes/MESSAGING.md). Everyone in the call
/// connects to everyone else, up to 8. The server's call room only passes the
/// connection details between them; the sound and pictures go straight between
/// people, or through a relay when a network needs one.
library;

import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_webrtc/flutter_webrtc.dart';

import '../device/device.dart';
import '../i18n/i18n.dart';
import '../siege/siege_screen.dart' show SiegeHooks;
import 'messages_api.dart';
import 'messages_screen.dart';
import 'pray_panel.dart';

class CallScreen extends StatefulWidget {
  const CallScreen({
    super.key,
    required this.api,
    required this.convo,
    required this.title,
    required this.video,
    this.psalm,
    this.giveUp,
    this.onAnswered,
  });

  /// Pray with me now: the psalm to open on both screens.
  final int? psalm;

  /// Stops ringing after this long.
  final Duration? giveUp;

  /// Someone is on the call.
  final VoidCallback? onAnswered;

  final MessagesApi api;
  final String convo;
  final String title;
  final bool video;

  @override
  State<CallScreen> createState() => _CallScreenState();
}

class _Remote {
  _Remote(this.peer, this.user, this.name, this.colour, this.pc, this.polite);

  final String peer;
  final String user;
  final String name;
  final int colour;
  final RTCPeerConnection pc;
  bool polite;

  /// The one already in the call answers first, and only then offers.
  late bool ready = !polite;
  final waiting = <RTCIceCandidate>[];
  bool making = false;
  bool ignore = false;
  bool video = false;
  bool muted = false;
  MediaStream? stream;
  final renderer = RTCVideoRenderer();
}

enum _Phase { starting, ringing, on, ended }

class _CallScreenState extends State<CallScreen> {
  final remotes = <_Remote>[];
  final self = RTCVideoRenderer();
  MediaStream? local;
  WebSocket? ws;
  List<Map<String, Object?>> ice = const [];
  String me = '';
  _Phase phase = _Phase.starting;
  bool muted = false;
  bool camera = false;
  bool speaker = true;
  bool front = true;
  String problem = '';
  DateTime? began;
  Timer? _tick;
  bool _left = false;

  /// The psalm on both screens; either of the two may turn to another.
  late int? psalm = widget.psalm;
  DateTime? _rang;

  void _turnTo(int n) {
    setState(() => psalm = n);
    for (final r in remotes) {
      _send({
        'type': 'signal',
        'to': r.peer,
        'data': {'psalm': n},
      });
    }
  }

  @override
  void initState() {
    super.initState();
    _begin();
    _tick = Timer.periodic(const Duration(seconds: 1), (_) {
      if (phase == _Phase.on && mounted) setState(() {});
      if (widget.giveUp case final most?
          when phase == _Phase.ringing &&
              _rang != null &&
              DateTime.now().difference(_rang!) >= most) {
        _hangUp();
      }
    });
  }

  @override
  void dispose() {
    unawaited(const Device().overLock(false));
    _tick?.cancel();
    _hangUp(pop: false);
    self.dispose();
    super.dispose();
  }

  void _send(Map<String, Object?> data) {
    final s = ws;
    if (s != null && s.readyState == WebSocket.open) s.add(jsonEncode(data));
  }

  Future<void> _begin() async {
    await self.initialize();
    if (Platform.isAndroid &&
        !await const Device().allowCall(video: widget.video)) {
      return _end(
        t(
          'The microphone is not allowed. Allow it in the phone’s settings and try again.',
        ),
      );
    }
    try {
      local = await navigator.mediaDevices.getUserMedia({
        'audio': {'echoCancellation': true, 'noiseSuppression': true},
        'video': widget.video
            ? {
                'facingMode': 'user',
                'width': {'ideal': 960},
                'height': {'ideal': 720},
              }
            : false,
      });
      camera = widget.video;
    } on Object {
      if (widget.video) {
        try {
          local = await navigator.mediaDevices.getUserMedia({'audio': true});
          problem = t('The camera is not allowed, so this is a voice call.');
        } on Object {
          // Below.
        }
      }
    }
    if (local == null) {
      return _end(
        t(
          'The microphone is not allowed. Allow it in the phone’s settings and try again.',
        ),
      );
    }
    self.srcObject = local;
    try {
      await Helper.setSpeakerphoneOn(speaker);
    } on Object {
      // Not on every phone.
    }
    try {
      await widget.api.startCall(widget.convo, video: widget.video);
      ice = await widget.api.iceServers();
    } on Object catch (e) {
      return _end(errorText(e));
    }
    if (_left) return;
    try {
      ws = await WebSocket.connect(
        widget.api.callUri(widget.convo, video: camera).toString(),
        headers: widget.api.fileHeaders,
      );
    } on Object {
      return _end(t('This needs a connection. Try again when you are online.'));
    }
    if (_left) {
      await ws?.close();
      return;
    }
    // One message at a time, in the order they came.
    var queue = Future<void>.value();
    ws!.listen(
      (data) => queue = queue.then((_) => _message(data)).catchError((_) {}),
      onDone: () {
        if (ws?.closeCode == 4009) problem = t('This call is full.');
        if (ws?.closeCode == 4010) {
          problem = t(
            'Someone is already praying with them. Thank you for coming.',
          );
        }
        _hangUp();
      },
      onError: (_) => _hangUp(),
    );
    if (mounted) setState(() {});
  }

  void _end(String why) {
    problem = why;
    _hangUp();
  }

  Future<_Remote> _connect(Map peer, {required bool polite}) async {
    final pc = await createPeerConnection({
      'iceServers': ice,
      'sdpSemantics': 'unified-plan',
    });
    final r =
        _Remote(
            peer['peer'] as String? ?? '',
            peer['user'] as String? ?? '',
            peer['name'] as String? ?? '',
            peer['colour'] as int? ?? 0,
            pc,
            polite,
          )
          ..video = peer['video'] == true
          ..muted = peer['muted'] == true;
    await r.renderer.initialize();
    pc.onTrack = (e) {
      if (e.streams.isEmpty) return;
      r.stream = e.streams.first;
      r.renderer.srcObject = r.stream;
      if (mounted) setState(() {});
    };
    pc.onIceCandidate = (c) {
      if (c.candidate == null) return;
      _send({
        'type': 'signal',
        'to': r.peer,
        'data': {'candidate': c.toMap()},
      });
    };
    pc.onRenegotiationNeeded = () => _offer(r);
    pc.onConnectionState = (s) {
      if (s == RTCPeerConnectionState.RTCPeerConnectionStateConnected &&
          phase != _Phase.on) {
        began ??= DateTime.now();
        if (mounted) setState(() => phase = _Phase.on);
      }
      if (s == RTCPeerConnectionState.RTCPeerConnectionStateFailed &&
          !r.polite) {
        pc.restartIce();
      }
    };
    remotes.add(r);
    // The one who arrives offers first.
    if (!polite) {
      await _addTracks(r);
      await _offer(r);
    }
    if (mounted) setState(() {});
    return r;
  }

  Future<void> _addTracks(_Remote r) async {
    for (final track in local?.getTracks() ?? <MediaStreamTrack>[]) {
      await r.pc.addTrack(track, local!);
    }
  }

  Future<void> _offer(_Remote r) async {
    if (!r.ready || r.making) return;
    final state = r.pc.signalingState;
    if (state != null && state != RTCSignalingState.RTCSignalingStateStable) {
      return;
    }
    try {
      r.making = true;
      final offer = await r.pc.createOffer();
      await r.pc.setLocalDescription(offer);
      _send({
        'type': 'signal',
        'to': r.peer,
        'data': {'description': offer.toMap()},
      });
    } on Object {
      // The next change tries again.
    } finally {
      r.making = false;
    }
  }

  // The "perfect negotiation" pattern: both sides may offer; the polite one gives way.
  Future<void> _signal(String from, Map data) async {
    if (data['psalm'] case final int n when n >= 1 && n <= 150) {
      if (mounted) setState(() => psalm = n);
      return;
    }
    final r = remotes.where((x) => x.peer == from).firstOrNull;
    if (r == null) return;
    final pc = r.pc;
    try {
      if (data['description'] case final Map d) {
        final type = d['type'] as String?;
        final stable =
            pc.signalingState == RTCSignalingState.RTCSignalingStateStable ||
            pc.signalingState == null;
        final clash = type == 'offer' && (r.making || !stable);
        r.ignore = !r.polite && clash;
        if (r.ignore) return;
        if (clash) {
          try {
            await pc.setLocalDescription(
              RTCSessionDescription(null, 'rollback'),
            );
          } on Object {
            // Not every version can step back; the offer is tried anyway.
          }
        }
        await pc.setRemoteDescription(
          RTCSessionDescription(d['sdp'] as String?, type),
        );
        for (final c in [...r.waiting]) {
          try {
            await pc.addCandidate(c);
          } on Object {
            // A stale candidate.
          }
        }
        r.waiting.clear();
        if (type == 'offer') {
          if (!r.ready) await _addTracks(r);
          final answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          _send({
            'type': 'signal',
            'to': from,
            'data': {'description': answer.toMap()},
          });
          r.ready = true;
        }
      } else if (data['candidate'] case final Map c) {
        final candidate = RTCIceCandidate(
          c['candidate'] as String?,
          c['sdpMid'] as String?,
          c['sdpMLineIndex'] as int?,
        );
        // Kept until the other side's description is in.
        if (await pc.getRemoteDescription() == null) {
          r.waiting.add(candidate);
        } else {
          try {
            await pc.addCandidate(candidate);
          } on Object {
            // A stale candidate.
          }
        }
      }
    } on Object {
      // A bad message from one person should not end the call.
    }
  }

  Future<void> _message(Object? data) async {
    Map m;
    try {
      m = jsonDecode(data as String) as Map;
    } on Object {
      return;
    }
    switch (m['type']) {
      case 'hello':
        me = m['you'] as String? ?? '';
        final peers = (m['peers'] as List?) ?? const [];
        setState(() => phase = peers.isEmpty ? _Phase.ringing : _Phase.on);
        if (peers.isNotEmpty) {
          began = DateTime.now();
          widget.onAnswered?.call();
        } else {
          _rang = DateTime.now();
        }
        // The one who arrives makes the offers.
        for (final p in peers) {
          if (p is Map) await _connect(p, polite: false);
        }
      case 'joined':
        if (m['peer'] case final Map p) {
          widget.onAnswered?.call();
          await _connect(p, polite: true);
          if (psalm case final n?) _turnTo(n);
        }
      case 'signal':
        if (m['data'] case final Map d) {
          await _signal(m['from'] as String? ?? '', d);
        }
      case 'left':
        _drop(m['peer'] as String? ?? '');
      case 'state':
        final p = m['peer'] is Map ? m['peer'] as Map : const {};
        final r = remotes.where((x) => x.peer == p['peer']).firstOrNull;
        if (r != null && mounted) {
          setState(() {
            r.muted = p['muted'] == true;
            r.video = p['video'] == true;
          });
        }
      case 'declined':
        if (remotes.isEmpty && phase == _Phase.ringing) {
          _end(t('They cannot answer now.'));
        }
    }
  }

  void _drop(String peer) {
    final r = remotes.where((x) => x.peer == peer).firstOrNull;
    if (r == null) return;
    remotes.remove(r);
    r.pc.close();
    r.renderer.dispose();
    if (mounted) setState(() {});
    if (remotes.isEmpty && phase == _Phase.on) _hangUp();
  }

  void _hangUp({bool pop = true}) {
    if (_left) return;
    _left = true;
    ws?.close();
    for (final r in remotes) {
      r.pc.close();
      r.renderer.dispose();
    }
    remotes.clear();
    for (final track in local?.getTracks() ?? <MediaStreamTrack>[]) {
      track.stop();
    }
    local?.dispose();
    local = null;
    if (!pop) return;
    if (mounted) setState(() => phase = _Phase.ended);
    Future.delayed(Duration(milliseconds: problem.isEmpty ? 300 : 2200), () {
      if (mounted) Navigator.of(context).maybePop();
    });
  }

  void _toggleMute() {
    setState(() => muted = !muted);
    for (final track in local?.getAudioTracks() ?? <MediaStreamTrack>[]) {
      track.enabled = !muted;
    }
    _send({'type': 'state', 'muted': muted, 'video': camera});
  }

  Future<void> _toggleCamera() async {
    final s = local;
    if (s == null) return;
    final had = s.getVideoTracks().firstOrNull;
    if (had != null) {
      had.enabled = !had.enabled;
      setState(() => camera = had.enabled);
    } else {
      try {
        final cam = await navigator.mediaDevices.getUserMedia({
          'video': {'facingMode': front ? 'user' : 'environment'},
        });
        final track = cam.getVideoTracks().first;
        await s.addTrack(track);
        for (final r in remotes) {
          await r.pc.addTrack(track, s);
        }
        self.srcObject = s;
        setState(() => camera = true);
      } on Object {
        setState(
          () => problem = t(
            'The camera is not allowed. Allow it in the phone’s settings and try again.',
          ),
        );
        return;
      }
    }
    _send({'type': 'state', 'muted': muted, 'video': camera});
  }

  Future<void> _flip() async {
    final track = local?.getVideoTracks().firstOrNull;
    if (track == null) return;
    try {
      await Helper.switchCamera(track);
      setState(() => front = !front);
    } on Object {
      // Only one camera.
    }
  }

  Future<void> _toggleSpeaker() async {
    setState(() => speaker = !speaker);
    try {
      await Helper.setSpeakerphoneOn(speaker);
    } on Object {
      // Not on every phone.
    }
  }

  String get _clock {
    final s = began == null ? 0 : DateTime.now().difference(began!).inSeconds;
    return '${s ~/ 60}:${(s % 60).toString().padLeft(2, '0')}';
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final gold = theme.colorScheme.primary;
    final bible = psalm == null ? null : SiegeHooks.bible;
    final status = switch (phase) {
      _Phase.starting => t('Connecting…'),
      _Phase.ringing => t('Ringing…'),
      _Phase.on => _clock,
      _Phase.ended => t('Call ended'),
    };
    return PopScope(
      onPopInvokedWithResult: (_, _) => _hangUp(pop: false),
      child: Scaffold(
        backgroundColor: const Color(0xFF05040A),
        body: DecoratedBox(
          decoration: BoxDecoration(
            gradient: RadialGradient(
              center: const Alignment(0, -0.4),
              radius: 1.1,
              colors: [
                Color.lerp(gold, Colors.black, 0.55)!,
                const Color(0xFF05040A),
              ],
            ),
          ),
          child: SafeArea(
            child: Stack(
              children: [
                Column(
                  children: [
                    SizedBox(height: bible == null ? 24 : 10),
                    Text(
                      (camera ? t('Video call') : t('Voice call'))
                          .toUpperCase(),
                      style: theme.textTheme.labelMedium?.copyWith(
                        color: Color.lerp(gold, Colors.white, 0.3),
                        letterSpacing: 3,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 24),
                      child: Text(
                        widget.title,
                        textAlign: TextAlign.center,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style:
                            (bible == null
                                    ? theme.textTheme.displaySmall
                                    : theme.textTheme.titleLarge)
                                ?.copyWith(
                                  color: Colors.white,
                                  fontWeight: FontWeight.w700,
                                ),
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      status,
                      style: const TextStyle(
                        color: Colors.white70,
                        fontFeatures: [FontFeature.tabularFigures()],
                      ),
                    ),
                    if (bible == null)
                      Expanded(child: _tiles(gold))
                    else ...[
                      _faces(),
                      Expanded(
                        child: PrayPanel(
                          bible: bible,
                          psalm: psalm!,
                          onChoose: _turnTo,
                        ),
                      ),
                    ],
                    if (problem.isNotEmpty)
                      Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 24),
                        child: Text(
                          problem,
                          textAlign: TextAlign.center,
                          style: const TextStyle(color: Color(0xFFFFD6D6)),
                        ),
                      ),
                    _bar(),
                  ],
                ),
                if (camera && local != null)
                  Positioned(
                    right: 14,
                    top: 14,
                    width: 110,
                    height: 150,
                    child: ClipRRect(
                      borderRadius: BorderRadius.circular(16),
                      child: RTCVideoView(
                        self,
                        mirror: front,
                        objectFit:
                            RTCVideoViewObjectFit.RTCVideoViewObjectFitCover,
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

  /// Who is on the call, in a row above the psalm.
  Widget _faces() => SizedBox(
    height: remotes.isEmpty ? 12 : 104,
    child: Row(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        for (final r in remotes)
          Padding(
            padding: const EdgeInsets.all(8),
            child: Column(
              children: [
                ClipOval(
                  child: SizedBox.square(
                    dimension: 62,
                    child: r.video && r.stream != null
                        ? RTCVideoView(
                            r.renderer,
                            objectFit: RTCVideoViewObjectFit
                                .RTCVideoViewObjectFitCover,
                          )
                        : Avatar(name: r.name, colour: r.colour),
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  r.muted ? '${r.name} · ${t('Muted')}' : r.name,
                  style: const TextStyle(color: Colors.white70),
                ),
              ],
            ),
          ),
      ],
    ),
  );

  Widget _tiles(Color gold) {
    if (remotes.isEmpty) {
      return Center(
        child: _Face(name: widget.title, colour: gold, big: true),
      );
    }
    final two = remotes.length > 1;
    return GridView.count(
      padding: const EdgeInsets.all(12),
      crossAxisCount: two ? 2 : 1,
      mainAxisSpacing: 10,
      crossAxisSpacing: 10,
      childAspectRatio: two ? 0.75 : 0.8,
      children: [
        for (final r in remotes)
          ClipRRect(
            borderRadius: BorderRadius.circular(22),
            child: ColoredBox(
              color: Color.lerp(colourOf(r.colour), Colors.black, 0.7)!,
              child: Stack(
                fit: StackFit.expand,
                children: [
                  if (r.video && r.stream != null)
                    RTCVideoView(
                      r.renderer,
                      objectFit:
                          RTCVideoViewObjectFit.RTCVideoViewObjectFitCover,
                    )
                  else
                    Center(
                      child: _Face(name: r.name, colour: colourOf(r.colour)),
                    ),
                  Positioned(
                    left: 12,
                    bottom: 10,
                    child: DecoratedBox(
                      decoration: BoxDecoration(
                        color: Colors.black54,
                        borderRadius: BorderRadius.circular(99),
                      ),
                      child: Padding(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 10,
                          vertical: 4,
                        ),
                        child: Text(
                          r.muted ? '${r.name} · ${t('Muted')}' : r.name,
                          style: const TextStyle(color: Colors.white),
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
      ],
    );
  }

  Widget _bar() => Padding(
    padding: const EdgeInsets.fromLTRB(12, 16, 12, 22),
    child: Wrap(
      alignment: WrapAlignment.center,
      spacing: 14,
      runSpacing: 10,
      children: [
        _Round(
          icon: muted ? Icons.mic_off : Icons.mic,
          label: muted ? t('Unmute') : t('Mute'),
          on: muted,
          onTap: local == null ? null : _toggleMute,
        ),
        _Round(
          icon: camera ? Icons.videocam : Icons.videocam_off,
          label: camera ? t('Camera off') : t('Camera on'),
          on: camera,
          onTap: local == null ? null : _toggleCamera,
        ),
        if (camera)
          _Round(icon: Icons.cameraswitch, label: t('Flip'), onTap: _flip),
        _Round(
          icon: speaker ? Icons.volume_up : Icons.phone_in_talk,
          label: speaker ? t('Speaker') : t('Earpiece'),
          on: speaker,
          onTap: _toggleSpeaker,
        ),
        _Round(
          icon: Icons.call_end,
          label: t('Hang up'),
          end: true,
          onTap: _hangUp,
        ),
      ],
    ),
  );
}

class _Face extends StatelessWidget {
  const _Face({required this.name, required this.colour, this.big = false});

  final String name;
  final Color colour;
  final bool big;

  @override
  Widget build(BuildContext context) {
    final size = big ? 140.0 : 96.0;
    final ring = MediaQuery.disableAnimationsOf(context)
        ? null
        : TweenAnimationBuilder<double>(
            tween: Tween(begin: 0, end: 1),
            duration: const Duration(milliseconds: 2200),
            builder: (context, v, _) => Container(
              width: size * (1 + 0.6 * v),
              height: size * (1 + 0.6 * v),
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                border: Border.all(
                  color: colour.withValues(alpha: 1 - v),
                  width: 2,
                ),
              ),
            ),
          );
    return SizedBox(
      width: size * 1.7,
      height: size * 1.7,
      child: Stack(
        alignment: Alignment.center,
        children: [
          ?ring,
          CircleAvatar(
            radius: size / 2,
            backgroundColor: colour,
            child: Text(
              name.trim().isEmpty
                  ? '?'
                  : name.trim().characters.first.toUpperCase(),
              style: TextStyle(
                color: Colors.black,
                fontWeight: FontWeight.w800,
                fontSize: size * 0.4,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _Round extends StatelessWidget {
  const _Round({
    required this.icon,
    required this.label,
    required this.onTap,
    this.on = false,
    this.end = false,
  });

  final IconData icon;
  final String label;
  final VoidCallback? onTap;
  final bool on;
  final bool end;

  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    label: label,
    child: InkWell(
      customBorder: const CircleBorder(),
      onTap: onTap,
      child: Opacity(
        opacity: onTap == null ? 0.4 : 1,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            AnimatedContainer(
              duration: const Duration(milliseconds: 200),
              width: 62,
              height: 62,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: end
                    ? const Color(0xFFE5484D)
                    : on
                    ? Colors.white
                    : Colors.white.withValues(alpha: 0.14),
              ),
              child: Icon(
                icon,
                color: on && !end ? Colors.black : Colors.white,
                size: 28,
              ),
            ),
            const SizedBox(height: 6),
            ExcludeSemantics(
              child: Text(
                label,
                style: const TextStyle(color: Colors.white70, fontSize: 12),
              ),
            ),
          ],
        ),
      ),
    ),
  );
}
