/// One conversation, full screen: a group's or a private one. New messages are
/// fetched every few seconds while it is open. Tapping a message offers what
/// can be done with it; the title opens the group's details.
library;

import 'dart:async';
import 'dart:io';
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';

import '../live/live_page.dart' show LiveHooks;
import '../live/push.dart';
import '../siege/siege_screen.dart';
import '../i18n/i18n.dart';
import 'call_screen.dart';
import 'media_widgets.dart';
import 'messages_api.dart';
import 'messages_screen.dart';

class ConversationScreen extends StatefulWidget {
  const ConversationScreen({
    super.key,
    required this.api,
    required this.id,
    this.onOpenOther,
    this.every = const Duration(seconds: 4),
    this.callOnOpen,
  });

  final MessagesApi api;
  final String id;

  /// Joins the call when it opens: true for video, false for voice.
  final bool? callOnOpen;

  /// Opens another conversation in this one's place.
  final ValueChanged<String>? onOpenOther;
  final Duration every;

  @override
  State<ConversationScreen> createState() => _ConversationScreenState();
}

class _ConversationScreenState extends State<ConversationScreen> {
  MessagesApi get api => widget.api;
  final scroll = ScrollController();
  final field = TextEditingController();
  final writing = FocusNode();

  /// The Siege answer being replied to.
  ({int n, ReKind kind})? replying;
  List<Message> messages = [];
  List<Member> members = [];
  Convo? convo;
  bool loaded = false;
  bool sending = false;
  bool prayer = false;
  String problem = '';
  Set<int> fresh = {};
  Timer? _timer;

  /// How far a photo or video has gone, while it is sent.
  double? uploading;

  int get last => messages.isEmpty ? 0 : messages.last.n;

  @override
  void initState() {
    super.initState();
    Push.showing(widget.id);
    _pull(first: true);
    _timer = Timer.periodic(widget.every, (_) => _pull());
  }

  @override
  void dispose() {
    Push.showing(null);
    _timer?.cancel();
    scroll.dispose();
    field.dispose();
    writing.dispose();
    super.dispose();
  }

  void _toBottom() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!scroll.hasClients) return;
      final end = scroll.position.maxScrollExtent;
      if (MediaQuery.disableAnimationsOf(context)) {
        scroll.jumpTo(end);
      } else {
        scroll.animateTo(
          end,
          duration: const Duration(milliseconds: 320),
          curve: Curves.easeOutCubic,
        );
      }
    });
  }

  Future<void> _pull({bool first = false}) async {
    try {
      final got = await api.open(widget.id, after: first ? 0 : last);
      if (!mounted) return;
      final near =
          !scroll.hasClients ||
          scroll.position.maxScrollExtent - scroll.offset < 160;
      setState(() {
        problem = '';
        loaded = true;
        if (got.convo != null) convo = got.convo;
        if (got.members != null) members = got.members!;
        if (first) {
          messages = got.messages;
        } else if (got.messages.isNotEmpty) {
          fresh = {for (final m in got.messages) m.n};
          messages = [...messages, ...got.messages.where((m) => m.n > last)];
        }
      });
      if (got.messages.isNotEmpty && (first || near)) _toBottom();
      if (first && convo != null) {
        if (widget.callOnOpen case final video?) {
          _call(video);
        } else if (convo!.circle != null) {
          _leaveCircle();
        }
      }
    } on Object catch (e) {
      if (!mounted || !first) return;
      setState(() {
        loaded = true;
        problem = errorText(e);
      });
    }
  }

  void _say(String text) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(text)));
  }

  Future<void> _send() async {
    final text = field.text.trim();
    if (text.isEmpty || sending) return;
    setState(() {
      sending = true;
      problem = '';
    });
    try {
      final m = await api.send(
        widget.id,
        text,
        prayer: prayer,
        re: replying?.n,
        kind: replying?.kind,
      );
      if (!mounted) return;
      field.clear();
      replying = null;
      _add(m);
    } on Object catch (e) {
      if (mounted) setState(() => problem = errorText(e));
    } finally {
      if (mounted) setState(() => sending = false);
    }
  }

  void _add(Message m) {
    setState(() {
      prayer = false;
      fresh = {m.n};
      messages = [...messages.where((x) => x.n != m.n), m]
        ..sort((a, b) => a.n.compareTo(b.n));
    });
    _toBottom();
  }

  /// Sends a photo, GIF or video, with the words in the box as its caption.
  Future<void> _sendFile(List<int> bytes, String type) async {
    if (uploading != null) return;
    final video = type.startsWith('video/');
    if (bytes.length > (video ? 60000000 : 12000000)) {
      setState(
        () => problem = video
            ? t('That video is too big. Send one under 60 MB.')
            : t('That picture is too big. Send one under 12 MB.'),
      );
      return;
    }
    int? width;
    int? height;
    if (!video) {
      try {
        final codec = await ui.instantiateImageCodec(
          bytes is Uint8List ? bytes : Uint8List.fromList(bytes),
        );
        final frame = await codec.getNextFrame();
        width = frame.image.width;
        height = frame.image.height;
        frame.image.dispose();
        codec.dispose();
      } on Object {
        // Sent without its size.
      }
    }
    setState(() {
      uploading = 0;
      problem = '';
    });
    try {
      final m = await api.sendMedia(
        widget.id,
        bytes,
        type,
        width: width,
        height: height,
        text: field.text.trim(),
        prayer: prayer,
        progress: (done) {
          if (mounted) setState(() => uploading = done);
        },
      );
      if (!mounted) return;
      field.clear();
      _add(m);
    } on Object catch (e) {
      if (mounted) setState(() => problem = errorText(e));
    } finally {
      if (mounted) setState(() => uploading = null);
    }
  }

  Future<void> _attach() async {
    final how = await showModalBottomSheet<String>(
      context: context,
      showDragHandle: true,
      builder: (context) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ListTile(
              leading: const Icon(Icons.photo_library_outlined),
              title: Text(t('Photo or video from the phone')),
              onTap: () => Navigator.of(context).pop('pick'),
            ),
            ListTile(
              leading: const Icon(Icons.photo_camera_outlined),
              title: Text(t('Take a photo')),
              onTap: () => Navigator.of(context).pop('photo'),
            ),
            ListTile(
              leading: const Icon(Icons.videocam_outlined),
              title: Text(t('Record a video')),
              onTap: () => Navigator.of(context).pop('video'),
            ),
            ListTile(
              leading: const Icon(Icons.gif_box_outlined),
              title: Text(t('GIFs: use the GIF button on your keyboard')),
              onTap: () => Navigator.of(context).pop(),
            ),
          ],
        ),
      ),
    );
    if (how == null) return;
    final picker = ImagePicker();
    XFile? file;
    try {
      file = switch (how) {
        'photo' => await picker.pickImage(
          source: ImageSource.camera,
          maxWidth: 2048,
          maxHeight: 2048,
          imageQuality: 85,
        ),
        'video' => await picker.pickVideo(
          source: ImageSource.camera,
          maxDuration: const Duration(minutes: 3),
        ),
        _ => await picker.pickMedia(
          maxWidth: 2048,
          maxHeight: 2048,
          imageQuality: 85,
        ),
      };
    } on Object {
      if (mounted) {
        setState(
          () => problem = t(
            'The camera is not allowed. Allow it in the phone’s settings and try again.',
          ),
        );
      }
      return;
    }
    if (file == null) return;
    final type = file.mimeType ?? mediaType(file.path) ?? mediaType(file.name);
    if (type == null) {
      setState(
        () => problem = t(
          'That kind of file cannot be sent. Send a photo, a GIF or a video.',
        ),
      );
      return;
    }
    await _sendFile(await File(file.path).readAsBytes(), type);
  }

  Future<void> _sendVoice(List<int> bytes, int seconds) async {
    setState(() {
      sending = true;
      problem = '';
    });
    try {
      final m = await api.sendVoice(widget.id, bytes, seconds, prayer: prayer);
      if (mounted) _add(m);
    } on Object catch (e) {
      if (mounted) setState(() => problem = errorText(e));
    } finally {
      if (mounted) setState(() => sending = false);
    }
  }

  Future<void> _call(bool video) async {
    final c = convo;
    if (c == null || c.blocked) return;
    await Navigator.of(context).push(
      MaterialPageRoute<void>(
        fullscreenDialog: true,
        builder: (_) =>
            CallScreen(api: api, convo: c.id, title: c.title, video: video),
      ),
    );
    if (!mounted) return;
    c.circle == null ? _pull() : _leaveCircle();
  }

  /// A prayer circle has only its call; after it, its friend and owner go on
  /// in their private conversation.
  void _leaveCircle() {
    final to = convo?.circle ?? '';
    if (to.isNotEmpty && widget.onOpenOther != null) {
      widget.onOpenOther!(to);
    } else {
      Navigator.of(context).maybePop();
    }
  }

  /// Agree goes at once; the other two open the writing box first.
  Future<void> _quick(Message m, ReKind kind) async {
    if (kind != ReKind.agree) {
      setState(() => replying = (n: m.n, kind: kind));
      writing.requestFocus();
      return;
    }
    setState(() => problem = '');
    try {
      final sent = await api.send(
        widget.id,
        t(kind.label),
        re: m.n,
        kind: kind,
      );
      if (mounted) _add(sent);
    } on Object catch (e) {
      if (mounted) setState(() => problem = errorText(e));
    }
  }

  Future<void> _pray(Message m) async {
    final was = (m.praying, m.iPray);
    setState(() {
      m.iPray = !m.iPray;
      m.praying += m.iPray ? 1 : -1;
    });
    try {
      final r = await api.pray(widget.id, m.n);
      if (mounted) {
        setState(() {
          m.praying = r.praying;
          m.iPray = r.iPray;
        });
      }
    } on Object {
      if (mounted) {
        setState(() {
          m.praying = was.$1;
          m.iPray = was.$2;
        });
      }
    }
  }

  Future<void> _remove(Message m) async {
    final sure = await confirmAction(
      context,
      m.mine
          ? t('Take this message back? No one will see it any more.')
          : t('Remove this message for everyone?'),
      m.mine ? t('Take back') : t('Remove'),
    );
    if (!sure) return;
    try {
      await api.takeBack(widget.id, m.n);
      if (mounted) setState(() => messages.remove(m));
    } on Object catch (e) {
      _say(errorText(e));
    }
  }

  Future<void> _report(Message m) async {
    final reason = TextEditingController();
    final send = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(t('Report this message')),
        content: TextField(
          controller: reason,
          autofocus: true,
          maxLength: 300,
          decoration: InputDecoration(hintText: t('What is wrong with it?')),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: Text(t('Cancel')),
          ),
          TextButton(
            onPressed: () => Navigator.of(context).pop(true),
            child: Text(t('Report')),
          ),
        ],
      ),
    );
    final why = reason.text.trim();
    // After the dialog has finished closing, which still shows the field.
    Future.delayed(const Duration(seconds: 1), reason.dispose);
    if (send != true) return;
    try {
      await api.report(widget.id, m.n, why);
      _say(t('Thank you. The report was sent.'));
    } on Object catch (e) {
      _say(errorText(e));
    }
  }

  Future<void> _block(Person p, bool on) async {
    if (on &&
        !await confirmAction(
          context,
          fill(
            t(
              'Block {name}? They cannot message you, and you will not see their messages in groups.',
            ),
            {'name': p.name},
          ),
          fill(t('Block {name}'), {'name': p.name}),
        )) {
      return;
    }
    try {
      await api.block(p.id, on: on);
      await _pull(first: true);
    } on Object catch (e) {
      _say(errorText(e));
    }
  }

  Future<void> _messagePerson(Person p) async {
    try {
      final id = await api.directTo(p.id);
      if (!mounted) return;
      widget.onOpenOther?.call(id);
    } on Object catch (e) {
      _say(errorText(e));
    }
  }

  Future<void> _picked(Message m) async {
    final group = convo?.group ?? false;
    final lead = convo?.lead ?? false;
    final action = await showModalBottomSheet<String>(
      context: context,
      showDragHandle: true,
      builder: (context) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 0, 20, 12),
              child: Text(
                m.text,
                maxLines: 6,
                overflow: TextOverflow.ellipsis,
                style: Theme.of(context).textTheme.bodyLarge,
              ),
            ),
            if (m.mine)
              ListTile(
                leading: const Icon(Icons.undo),
                title: Text(t('Take back')),
                onTap: () => Navigator.of(context).pop('remove'),
              )
            else ...[
              if (group)
                ListTile(
                  leading: const Icon(Icons.mail_outline),
                  title: Text(fill(t('Message {name}'), {'name': m.from.name})),
                  onTap: () => Navigator.of(context).pop('message'),
                ),
              if (group && lead)
                ListTile(
                  leading: const Icon(Icons.delete_outline),
                  title: Text(t('Remove for everyone')),
                  onTap: () => Navigator.of(context).pop('remove'),
                ),
              ListTile(
                leading: const Icon(Icons.flag_outlined),
                title: Text(t('Report this message')),
                onTap: () => Navigator.of(context).pop('report'),
              ),
              ListTile(
                leading: Icon(
                  Icons.block,
                  color: Theme.of(context).colorScheme.error,
                ),
                title: Text(
                  fill(t('Block {name}'), {'name': m.from.name}),
                  style: TextStyle(color: Theme.of(context).colorScheme.error),
                ),
                onTap: () => Navigator.of(context).pop('block'),
              ),
            ],
          ],
        ),
      ),
    );
    switch (action) {
      case 'remove':
        await _remove(m);
      case 'message':
        await _messagePerson(m.from);
      case 'report':
        await _report(m);
      case 'block':
        await _block(m.from, true);
    }
  }

  Future<void> _details() async {
    final c = convo;
    if (c == null) return;
    final left = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (_) => _Details(
        api: api,
        convo: c,
        members: members,
        onMessage: (p) {
          Navigator.of(context).pop();
          _messagePerson(p);
        },
        onBlock: (p, on) async {
          Navigator.of(context).pop();
          await _block(p, on);
        },
      ),
    );
    if (!mounted) return;
    if (left == true) {
      Navigator.of(context).pop();
      return;
    }
    setState(() {});
    _pull(first: true);
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final gold = theme.colorScheme.primary;
    final c = convo;
    return Scaffold(
      appBar: AppBar(
        titleSpacing: 0,
        title: InkWell(
          onTap: _details,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                (c == null
                        ? ''
                        : c.group
                        ? fill(t('{n} members'), {'n': members.length})
                        : t('Private'))
                    .toUpperCase(),
                style: theme.textTheme.labelSmall?.copyWith(
                  color: gold,
                  letterSpacing: 2.4,
                ),
              ),
              Text(
                c?.title ?? '',
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: theme.textTheme.titleLarge,
              ),
            ],
          ),
        ),
        actions: [
          if (c != null && !c.blocked) ...[
            IconButton(
              tooltip: t('Voice call'),
              onPressed: () => _call(false),
              icon: const Icon(Icons.call_outlined),
            ),
            IconButton(
              tooltip: t('Video call'),
              onPressed: () => _call(true),
              icon: const Icon(Icons.videocam_outlined),
            ),
          ],
          IconButton(
            tooltip: t('About this conversation'),
            onPressed: _details,
            icon: const Icon(Icons.more_horiz),
          ),
        ],
        flexibleSpace: DecoratedBox(
          decoration: BoxDecoration(
            gradient: RadialGradient(
              center: Alignment.topCenter,
              radius: 2.2,
              colors: [gold.withValues(alpha: 0.22), Colors.transparent],
            ),
          ),
        ),
      ),
      body: Column(
        children: [
          Expanded(
            child: !loaded
                ? const Center(child: CircularProgressIndicator())
                : messages.isEmpty && problem.isEmpty
                ? _Empty(
                    gold: gold,
                    text: c?.group ?? true
                        ? t(
                            'Say hello to the group, share what struck you in your reading, or ask them to pray.',
                          )
                        : t('Say hello. Only the two of you see this.'),
                  )
                : ListView.builder(
                    controller: scroll,
                    padding: const EdgeInsets.fromLTRB(12, 12, 12, 8),
                    itemCount: messages.length,
                    itemBuilder: (context, i) {
                      final m = messages[i];
                      final above = i > 0 ? messages[i - 1] : null;
                      final tight =
                          above != null &&
                          above.from.id == m.from.id &&
                          m.at.difference(above.at).inMinutes < 5;
                      return _Bubble(
                        key: ValueKey(m.n),
                        api: api,
                        convo: widget.id,
                        onCallBack: c == null || c.blocked
                            ? null
                            : () => _call(m.call?.video ?? false),
                        message: m,
                        tight: tight,
                        fresh: fresh.contains(m.n),
                        time: whenText(context, m.at),
                        onPray: () => _pray(m),
                        onTap: () => _picked(m),
                        onQuick: (kind) => _quick(m, kind),
                      );
                    },
                  ),
          ),
          if (uploading != null)
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 4, 16, 0),
              child: Row(
                children: [
                  Expanded(
                    child: LinearProgressIndicator(
                      value: uploading,
                      borderRadius: BorderRadius.circular(2),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Text(
                    fill(t('Sending… {n}%'), {
                      'n': ((uploading ?? 0) * 100).round(),
                    }),
                  ),
                ],
              ),
            ),
          if (problem.isNotEmpty)
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 4, 16, 4),
              child: Text(
                problem,
                style: TextStyle(color: theme.colorScheme.error),
              ),
            ),
          if (replying case final re?)
            Padding(
              padding: const EdgeInsets.fromLTRB(18, 4, 8, 0),
              child: Row(
                children: [
                  Expanded(child: _About(re.kind)),
                  TextButton(
                    onPressed: () => setState(() => replying = null),
                    child: Text(t('Cancel')),
                  ),
                ],
              ),
            ),
          SafeArea(
            top: false,
            child: Padding(
              padding: const EdgeInsets.fromLTRB(10, 6, 10, 10),
              child: c == null
                  ? const SizedBox.shrink()
                  : c.blocked
                  ? Row(
                      children: [
                        Expanded(
                          child: Text(
                            fill(t('You blocked {name}.'), {'name': c.title}),
                          ),
                        ),
                        TextButton(
                          onPressed: c.other == null
                              ? null
                              : () => _block(c.other!, false),
                          child: Text(t('Unblock')),
                        ),
                      ],
                    )
                  : _composer(theme),
            ),
          ),
        ],
      ),
    );
  }

  Widget _composer(ThemeData theme) {
    final gold = theme.colorScheme.primary;
    return Row(
      crossAxisAlignment: CrossAxisAlignment.end,
      children: [
        IconButton.outlined(
          tooltip: t('Ask for prayer'),
          isSelected: prayer,
          onPressed: () => setState(() => prayer = !prayer),
          icon: const Icon(Icons.volunteer_activism_outlined),
          selectedIcon: Icon(Icons.volunteer_activism, color: gold),
        ),
        const SizedBox(width: 4),
        IconButton(
          tooltip: t('Send a photo, GIF or video'),
          onPressed: uploading == null ? _attach : null,
          icon: const Icon(Icons.add_photo_alternate_outlined),
        ),
        Expanded(
          child: TextField(
            controller: field,
            focusNode: writing,
            // GIFs and stickers from the keyboard (Gboard and others).
            contentInsertionConfiguration: ContentInsertionConfiguration(
              allowedMimeTypes: const [
                'image/gif',
                'image/png',
                'image/jpeg',
                'image/webp',
              ],
              onContentInserted: (content) {
                final data = content.data;
                if (data == null || data.isEmpty) return;
                _sendFile(data, content.mimeType);
              },
            ),
            minLines: 1,
            maxLines: 5,
            maxLength: 1000,
            textCapitalization: TextCapitalization.sentences,
            onChanged: (_) => setState(() {}),
            decoration: InputDecoration(
              counterText: '',
              hintText: prayer
                  ? t('What should they pray for?')
                  : t('Write a message'),
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(26),
              ),
              contentPadding: const EdgeInsets.symmetric(
                horizontal: 18,
                vertical: 12,
              ),
            ),
          ),
        ),
        const SizedBox(width: 8),
        if (field.text.trim().isEmpty && !sending)
          VoiceRecorder(
            onDone: _sendVoice,
            onFail: (why) => setState(() => problem = why),
          )
        else
          IconButton.filled(
            tooltip: t('Send'),
            onPressed: sending || field.text.trim().isEmpty ? null : _send,
            icon: const Icon(Icons.arrow_upward),
          ),
      ],
    );
  }
}

/// A group's name, invite link and members, or a private conversation's
/// block; and mute and leave for both. Pops true when they left.
class _Details extends StatefulWidget {
  const _Details({
    required this.api,
    required this.convo,
    required this.members,
    required this.onMessage,
    required this.onBlock,
  });

  final MessagesApi api;
  final Convo convo;
  final List<Member> members;
  final ValueChanged<Person> onMessage;
  final void Function(Person, bool) onBlock;

  @override
  State<_Details> createState() => _DetailsState();
}

class _DetailsState extends State<_Details> {
  late List<Member> members = widget.members;
  Convo get c => widget.convo;
  String problem = '';
  bool renaming = false;
  late final title = TextEditingController(text: c.title);
  late final about = TextEditingController(text: c.about);

  @override
  void dispose() {
    title.dispose();
    about.dispose();
    super.dispose();
  }

  Future<void> _do(Future<void> Function() step) async {
    try {
      await step();
      if (mounted) setState(() => problem = '');
    } on Object catch (e) {
      if (mounted) setState(() => problem = errorText(e));
    }
  }

  Member? get _me => members.where((m) => m.you).firstOrNull;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final gold = theme.colorScheme.primary;
    final label = theme.textTheme.labelMedium?.copyWith(
      color: gold,
      letterSpacing: 2,
      fontWeight: FontWeight.w700,
    );
    return DraggableScrollableSheet(
      expand: false,
      initialChildSize: 0.75,
      maxChildSize: 0.95,
      builder: (context, controller) => ListView(
        controller: controller,
        padding: EdgeInsets.fromLTRB(
          20,
          0,
          20,
          24 + MediaQuery.viewInsetsOf(context).bottom,
        ),
        children: [
          if (c.group) ...[
            if (renaming) ...[
              TextField(
                controller: title,
                maxLength: 60,
                decoration: InputDecoration(
                  labelText: t('Name'),
                  border: const OutlineInputBorder(),
                ),
              ),
              const SizedBox(height: 8),
              TextField(
                controller: about,
                minLines: 2,
                maxLines: 4,
                maxLength: 300,
                decoration: InputDecoration(
                  labelText: t('About the group (if you like)'),
                  border: const OutlineInputBorder(),
                ),
              ),
              FilledButton(
                onPressed: () => _do(() async {
                  final s = await widget.api.change(
                    c.id,
                    title: title.text,
                    about: about.text,
                  );
                  if (s != null) {
                    c.title = s.title;
                    c.about = s.about;
                  }
                  renaming = false;
                }),
                child: Text(t('Save')),
              ),
            ] else ...[
              Text(c.title, style: theme.textTheme.headlineSmall),
              if (c.about.isNotEmpty) ...[
                const SizedBox(height: 6),
                Text(c.about),
              ],
              if (c.lead)
                Align(
                  alignment: Alignment.centerLeft,
                  child: TextButton(
                    onPressed: () => setState(() => renaming = true),
                    child: Text(t('Change name and about')),
                  ),
                ),
            ],
            if (c.lead) ...[
              const SizedBox(height: 12),
              Text(t('Invite link').toUpperCase(), style: label),
              const SizedBox(height: 8),
              if (c.invite case final code?) ...[
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: gold.withValues(alpha: 0.12),
                    borderRadius: BorderRadius.circular(14),
                  ),
                  child: SelectableText(
                    inviteLink(code),
                    style: const TextStyle(fontFamily: 'monospace'),
                  ),
                ),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    FilledButton.icon(
                      onPressed: () => shareLink(context, inviteLink(code)),
                      icon: const Icon(Icons.share_outlined),
                      label: Text(t('Share the link')),
                    ),
                    OutlinedButton(
                      onPressed: () => _do(
                        () async =>
                            c.invite = await widget.api.invite(c.id, on: true),
                      ),
                      child: Text(t('New link')),
                    ),
                    OutlinedButton(
                      onPressed: () async {
                        if (!await confirmAction(
                          context,
                          t(
                            'Turn the invite link off? No one new can join until you make a new one.',
                          ),
                          t('Turn off'),
                        )) {
                          return;
                        }
                        await _do(
                          () async => c.invite = await widget.api.invite(
                            c.id,
                            on: false,
                          ),
                        );
                      },
                      child: Text(t('Turn off')),
                    ),
                  ],
                ),
              ] else ...[
                Text(t('The invite link is off, so no one new can join.')),
                const SizedBox(height: 8),
                FilledButton(
                  onPressed: () => _do(
                    () async =>
                        c.invite = await widget.api.invite(c.id, on: true),
                  ),
                  child: Text(t('Make an invite link')),
                ),
              ],
            ],
            const SizedBox(height: 16),
            Text(
              fill(t('{n} members'), {'n': members.length}).toUpperCase(),
              style: label,
            ),
            for (final p in members) _memberRow(context, p),
            if (LiveHooks.open case final open?)
              ListTile(
                contentPadding: EdgeInsets.zero,
                leading: const Icon(Icons.volunteer_activism_outlined),
                title: Text(t('Prayer pairs')),
                subtitle: Text(t('Someone to pray for, new each week')),
                trailing: const Icon(Icons.chevron_right),
                onTap: () {
                  Navigator.of(context).pop();
                  open('live/pairs');
                },
              ),
          ] else ...[
            Text(c.title, style: theme.textTheme.headlineSmall),
            const SizedBox(height: 6),
            Text(t('A private conversation. Only the two of you see it.')),
            if (c.other case final other?)
              Align(
                alignment: Alignment.centerLeft,
                child: TextButton.icon(
                  onPressed: () => widget.onBlock(other, !c.blocked),
                  icon: const Icon(Icons.block),
                  style: TextButton.styleFrom(
                    foregroundColor: theme.colorScheme.error,
                  ),
                  label: Text(
                    c.blocked
                        ? t('Unblock')
                        : fill(t('Block {name}'), {'name': c.title}),
                  ),
                ),
              ),
          ],
          const SizedBox(height: 8),
          SwitchListTile(
            contentPadding: EdgeInsets.zero,
            title: Text(t('Mute (no count on Together)')),
            value: c.muted,
            onChanged: (on) => _do(() async {
              await widget.api.change(c.id, muted: on);
              c.muted = on;
            }),
          ),
          if (problem.isNotEmpty)
            Text(problem, style: TextStyle(color: theme.colorScheme.error)),
          const SizedBox(height: 8),
          OutlinedButton(
            style: OutlinedButton.styleFrom(
              foregroundColor: theme.colorScheme.error,
            ),
            onPressed: () async {
              final me = _me;
              if (me == null) return;
              final sure = await confirmAction(
                context,
                c.group
                    ? t(
                        'Leave this group? You can come back with its invite link.',
                      )
                    : t(
                        'Delete this conversation? It comes back if they write again.',
                      ),
                c.group ? t('Leave the group') : t('Delete the conversation'),
              );
              if (!sure) return;
              try {
                await widget.api.remove(c.id, me.id);
                if (context.mounted) Navigator.of(context).pop(true);
              } on Object catch (e) {
                if (mounted) setState(() => problem = errorText(e));
              }
            },
            child: Text(
              c.group ? t('Leave the group') : t('Delete the conversation'),
            ),
          ),
        ],
      ),
    );
  }

  Widget _memberRow(BuildContext context, Member p) {
    final theme = Theme.of(context);
    final role = switch (p.role) {
      Role.owner => t('Owner'),
      Role.admin => t('Admin'),
      Role.member => '',
    };
    final mayRemove =
        c.lead &&
        p.role != Role.owner &&
        !(p.role == Role.admin && c.role != Role.owner);
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Avatar(name: p.name, colour: p.colour, size: 36),
              const SizedBox(width: 12),
              Expanded(
                child: Text.rich(
                  TextSpan(
                    text: p.you ? t('You') : p.name,
                    style: const TextStyle(fontWeight: FontWeight.w700),
                    children: [
                      if (role.isNotEmpty)
                        TextSpan(
                          text: ' · $role',
                          style: TextStyle(
                            color: theme.colorScheme.primary,
                            fontWeight: FontWeight.w400,
                          ),
                        ),
                    ],
                  ),
                ),
              ),
            ],
          ),
          if (!p.you)
            Padding(
              padding: const EdgeInsets.only(left: 48, top: 4),
              child: Wrap(
                spacing: 6,
                runSpacing: 6,
                children: [
                  OutlinedButton(
                    onPressed: () => widget.onMessage(p),
                    child: Text(t('Message')),
                  ),
                  if (c.role == Role.owner && p.role == Role.member)
                    OutlinedButton(
                      onPressed: () => _do(
                        () async => members = await widget.api.setRole(
                          c.id,
                          p.id,
                          Role.admin,
                        ),
                      ),
                      child: Text(t('Make admin')),
                    ),
                  if (c.role == Role.owner && p.role == Role.admin)
                    OutlinedButton(
                      onPressed: () => _do(
                        () async => members = await widget.api.setRole(
                          c.id,
                          p.id,
                          Role.member,
                        ),
                      ),
                      child: Text(t('Not admin')),
                    ),
                  if (c.role == Role.owner)
                    OutlinedButton(
                      onPressed: () async {
                        if (!await confirmAction(
                          context,
                          fill(
                            t(
                              'Hand the group to {name}? You will be an admin.',
                            ),
                            {'name': p.name},
                          ),
                          t('Make owner'),
                        )) {
                          return;
                        }
                        await _do(() async {
                          members = await widget.api.setRole(
                            c.id,
                            p.id,
                            Role.owner,
                          );
                          c.role = Role.admin;
                        });
                      },
                      child: Text(t('Make owner')),
                    ),
                  if (mayRemove)
                    OutlinedButton(
                      style: OutlinedButton.styleFrom(
                        foregroundColor: theme.colorScheme.error,
                      ),
                      onPressed: () async {
                        if (!await confirmAction(
                          context,
                          fill(t('Remove {name} from the group?'), {
                            'name': p.name,
                          }),
                          t('Remove'),
                        )) {
                          return;
                        }
                        await _do(() async {
                          await widget.api.remove(c.id, p.id);
                          members = [
                            for (final m in members)
                              if (m.id != p.id) m,
                          ];
                        });
                      },
                      child: Text(t('Remove')),
                    ),
                ],
              ),
            ),
        ],
      ),
    );
  }
}

class _Empty extends StatelessWidget {
  const _Empty({required this.gold, required this.text});

  final Color gold;
  final String text;

  @override
  Widget build(BuildContext context) => Center(
    child: Padding(
      padding: const EdgeInsets.all(32),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 18,
            height: 28,
            decoration: BoxDecoration(
              borderRadius: const BorderRadius.vertical(
                top: Radius.circular(14),
                bottom: Radius.circular(9),
              ),
              gradient: RadialGradient(
                center: const Alignment(0, 0.4),
                colors: [const Color(0xFFFFF6D8), gold, gold.withAlpha(0)],
                stops: const [0, 0.55, 1],
              ),
              boxShadow: [
                BoxShadow(color: gold.withValues(alpha: 0.35), blurRadius: 40),
              ],
            ),
          ),
          const SizedBox(height: 16),
          Text(text, textAlign: TextAlign.center),
        ],
      ),
    ),
  );
}

class _Bubble extends StatelessWidget {
  const _Bubble({
    super.key,
    required this.api,
    required this.convo,
    this.onCallBack,
    required this.message,
    required this.tight,
    required this.fresh,
    required this.time,
    required this.onPray,
    required this.onTap,
    required this.onQuick,
  });

  final ValueChanged<ReKind> onQuick;
  final MessagesApi api;
  final String convo;
  final VoidCallback? onCallBack;
  final Message message;
  final bool tight;
  final bool fresh;
  final String time;
  final VoidCallback onPray;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final gold = scheme.primary;
    final m = message;
    final mine = m.mine && !m.prayer;
    final radius = BorderRadius.only(
      topLeft: const Radius.circular(18),
      topRight: const Radius.circular(18),
      bottomLeft: Radius.circular(m.mine ? 18 : 6),
      bottomRight: Radius.circular(m.mine ? 6 : 18),
    );
    final bubble = Material(
      color: Colors.transparent,
      child: InkWell(
        borderRadius: radius,
        onTap: onTap,
        child: Ink(
          padding: const EdgeInsets.fromLTRB(14, 10, 14, 10),
          decoration: BoxDecoration(
            borderRadius: radius,
            color: mine ? null : scheme.surfaceContainerHigh,
            gradient: mine
                ? LinearGradient(
                    colors: [Color.lerp(gold, Colors.white, 0.18)!, gold],
                  )
                : m.prayer
                ? RadialGradient(
                    center: Alignment.topLeft,
                    radius: 1.4,
                    colors: [
                      gold.withValues(alpha: 0.28),
                      scheme.surfaceContainerHigh,
                    ],
                  )
                : null,
            border: Border.all(
              color: m.prayer
                  ? gold.withValues(alpha: 0.6)
                  : mine
                  ? Colors.transparent
                  : scheme.outlineVariant,
            ),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              if (m.prayer)
                Padding(
                  padding: const EdgeInsets.only(bottom: 4),
                  child: Text(
                    t('Prayer request').toUpperCase(),
                    style: theme.textTheme.labelSmall?.copyWith(
                      color: gold,
                      letterSpacing: 2,
                    ),
                  ),
                ),
              if (m.voice != null)
                VoiceNote(api: api, convo: convo, message: m, light: mine)
              else
                LinkedText(
                  m.caption,
                  style: theme.textTheme.bodyLarge?.copyWith(
                    color: mine ? scheme.onPrimary : null,
                    height: 1.4,
                  ),
                ),
            ],
          ),
        ),
      ),
    );
    final column = Column(
      crossAxisAlignment: m.mine
          ? CrossAxisAlignment.end
          : CrossAxisAlignment.start,
      children: [
        if (!tight)
          Padding(
            padding: const EdgeInsets.fromLTRB(6, 10, 6, 4),
            child: Text.rich(
              TextSpan(
                text: m.mine ? t('You') : m.from.name,
                style: theme.textTheme.labelMedium?.copyWith(
                  color: m.mine ? gold : colourOf(m.from.colour),
                  fontWeight: FontWeight.w700,
                ),
                children: [
                  TextSpan(
                    text: '  $time',
                    style: TextStyle(
                      color: scheme.onSurfaceVariant,
                      fontWeight: FontWeight.w400,
                    ),
                  ),
                ],
              ),
            ),
          ),
        if (m.re case final re?)
          Padding(
            padding: const EdgeInsets.fromLTRB(6, 0, 6, 4),
            child: _About(re.kind),
          ),
        if (m.ask case final ask?)
          _AskCard(ask: ask, mine: m.mine, onQuick: onQuick, onMore: onTap)
        else if (m.call case final call?)
          CallNoteView(call: call, onCallBack: onCallBack)
        else ...[
          if (m.media != null)
            Padding(
              padding: const EdgeInsets.only(bottom: 4),
              child: MediaView(api: api, convo: convo, message: m),
            ),
          if (m.media == null || m.caption.isNotEmpty || m.prayer)
            ConstrainedBox(
              constraints: BoxConstraints(
                maxWidth: MediaQuery.sizeOf(context).width * 0.82,
              ),
              child: bubble,
            )
          else
            IconButton(
              tooltip: t('More'),
              visualDensity: VisualDensity.compact,
              onPressed: onTap,
              icon: const Icon(Icons.more_horiz, size: 18),
            ),
          if (m.link != null)
            Padding(
              padding: const EdgeInsets.only(top: 6),
              child: LinkCardView(api: api, convo: convo, message: m),
            ),
        ],
        if (m.prayer)
          Padding(
            padding: const EdgeInsets.only(top: 6),
            child: m.iPray
                ? FilledButton.icon(
                    onPressed: onPray,
                    icon: const Icon(Icons.local_fire_department, size: 18),
                    label: Text(
                      '${t('Praying')}${m.praying > 0 ? ' · ${m.praying}' : ''}',
                    ),
                  )
                : OutlinedButton.icon(
                    onPressed: onPray,
                    icon: const Icon(
                      Icons.local_fire_department_outlined,
                      size: 18,
                    ),
                    label: Text(
                      '${t('I’m praying')}${m.praying > 0 ? ' · ${m.praying}' : ''}',
                    ),
                  ),
          ),
      ],
    );
    final row = Padding(
      padding: EdgeInsets.only(top: tight ? 2 : 0),
      child: Align(
        alignment: m.mine ? Alignment.centerRight : Alignment.centerLeft,
        child: column,
      ),
    );
    if (!fresh || MediaQuery.disableAnimationsOf(context)) return row;
    return TweenAnimationBuilder<double>(
      tween: Tween(begin: 0, end: 1),
      duration: const Duration(milliseconds: 380),
      curve: Curves.easeOutQuart,
      builder: (context, v, child) => Opacity(
        opacity: v,
        child: Transform.translate(
          offset: Offset(0, 12 * (1 - v)),
          child: child,
        ),
      ),
      child: row,
    );
  }
}

/// What a reply is about: "About Siege's answer · I'd add".
class _About extends StatelessWidget {
  const _About(this.kind);

  final ReKind? kind;

  @override
  Widget build(BuildContext context) => Text.rich(
    TextSpan(
      text: t('About Siege’s answer'),
      children: [
        if (kind case final kind?)
          TextSpan(
            text: ' · ${t(kind.label)}',
            style: TextStyle(
              color: Theme.of(context).colorScheme.primary,
              fontWeight: FontWeight.w700,
            ),
          ),
      ],
    ),
    style: Theme.of(context).textTheme.bodySmall,
  );
}

/// A Siege answer in a conversation, for a person's word on it: the question,
/// the answer and its verses, and three quick replies.
class _AskCard extends StatefulWidget {
  const _AskCard({
    required this.ask,
    required this.mine,
    required this.onQuick,
    required this.onMore,
  });

  final SiegeAsk ask;
  final bool mine;
  final ValueChanged<ReKind> onQuick;
  final VoidCallback onMore;

  @override
  State<_AskCard> createState() => _AskCardState();
}

class _AskCardState extends State<_AskCard> {
  bool whole = false;
  late final bible = switch (SiegeHooks.bible) {
    final repository? => SiegeBible(repository),
    null => null,
  };

  void _go(String token) {
    final passage = bible?.passage(token);
    final go = SiegeHooks.go;
    if (passage == null || go == null) return;
    Navigator.of(context).popUntil((route) => route.isFirst);
    go(passage);
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final gold = theme.colorScheme.primary;
    final long = widget.ask.answer.length > 420;
    final answer = switch (bible) {
      final bible? => SiegeAnswer(
        text: widget.ask.answer,
        bible: bible,
        onGo: _go,
      ),
      null => Text(widget.ask.answer),
    };
    return Container(
      constraints: const BoxConstraints(maxWidth: 460),
      padding: const EdgeInsets.fromLTRB(18, 16, 18, 8),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(24),
        border: Border.all(color: gold.withValues(alpha: 0.45)),
        gradient: RadialGradient(
          center: Alignment.topRight,
          radius: 1.3,
          colors: [
            Color.alphaBlend(
              gold.withValues(alpha: 0.2),
              theme.colorScheme.surfaceContainerHigh,
            ),
            theme.colorScheme.surfaceContainerHigh,
          ],
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            t('Siege said this. Is it right?'),
            style: TextStyle(color: gold, fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 6),
          Text(
            widget.ask.question,
            style: theme.textTheme.titleLarge?.copyWith(fontFamily: 'Spectral'),
          ),
          const SizedBox(height: 8),
          if (long && !whole)
            SizedBox(
              height: 210,
              child: ClipRect(
                child: OverflowBox(
                  alignment: Alignment.topLeft,
                  maxHeight: double.infinity,
                  child: answer,
                ),
              ),
            )
          else
            answer,
          if (long)
            TextButton(
              onPressed: () => setState(() => whole = !whole),
              child: Text(whole ? t('Show less') : t('Read all of it')),
            ),
          Wrap(
            spacing: 8,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              if (!widget.mine)
                for (final kind in ReKind.values)
                  OutlinedButton(
                    onPressed: () => widget.onQuick(kind),
                    child: Text(t(kind.label)),
                  ),
              IconButton(
                tooltip: t('More about this message'),
                onPressed: widget.onMore,
                icon: const Icon(Icons.more_horiz),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
