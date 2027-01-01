import 'dart:io';

import 'package:flutter/material.dart';

import '../data/bible_repository.dart';
import '../device/device.dart';
import '../i18n/i18n.dart';
import '../settings.dart';
import '../share/share_links.dart';
import '../study/sermon_presenter.dart';
import '../study/sermons_screen.dart';
import 'service.dart';
import '../share/share_sheet.dart';

const _icons = {
  PartKind.song: Icons.music_note,
  PartKind.reading: Icons.menu_book,
  PartKind.prayer: Icons.volunteer_activism_outlined,
  PartKind.sermon: Icons.record_voice_over_outlined,
  PartKind.notice: Icons.campaign_outlined,
};

String _when(BuildContext context, String date) {
  final d = DateTime.tryParse(date);
  if (d == null) return '';
  return MaterialLocalizations.of(context).formatFullDate(d);
}

/// Church mode: the services planned on this phone, and a way to plan one.
class ChurchScreen extends StatefulWidget {
  const ChurchScreen({
    super.key,
    required this.repository,
    required this.settings,
    this.now,
  });

  final BibleRepository repository;
  final Settings settings;
  final DateTime? now;

  @override
  State<ChurchScreen> createState() => _ChurchScreenState();
}

class _ChurchScreenState extends State<ChurchScreen> {
  Future<void> _open(Service service) async {
    await Navigator.of(context).push<void>(
      MaterialPageRoute(
        builder: (_) => ServiceScreen(
          repository: widget.repository,
          settings: widget.settings,
          service: service,
        ),
      ),
    );
    if (mounted) setState(() {});
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final list = loadServices(widget.settings);
    return Scaffold(
      appBar: AppBar(title: Text(t('Church mode'))),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 32),
        children: [
          Container(
            padding: const EdgeInsets.fromLTRB(22, 28, 22, 24),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(28),
              border: Border.all(color: scheme.primary.withValues(alpha: 0.35)),
              gradient: RadialGradient(
                center: const Alignment(0.9, -1),
                radius: 1.3,
                colors: [
                  scheme.primary.withValues(alpha: 0.35),
                  scheme.surfaceContainerLow,
                ],
              ),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  t('Church mode').toUpperCase(),
                  style: TextStyle(
                    color: scheme.primary,
                    letterSpacing: 2,
                    fontSize: 11.5,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                const SizedBox(height: 6),
                Text(
                  t('Lead the service'),
                  style: Theme.of(context).textTheme.displaySmall,
                ),
                const SizedBox(height: 10),
                Text(
                  t(
                    'Plan the songs, readings, prayers and sermon. Put each part on the projector a screen at a time, and send the church a link to follow along.',
                  ),
                  style: TextStyle(color: scheme.onSurfaceVariant, height: 1.5),
                ),
                const SizedBox(height: 18),
                FilledButton(
                  key: const ValueKey('church.new'),
                  style: FilledButton.styleFrom(
                    minimumSize: const Size(64, 48),
                  ),
                  onPressed: () =>
                      _open(Service.planned(widget.now ?? DateTime.now())),
                  child: Text(t('Plan a service')),
                ),
              ],
            ),
          ),
          if (list.isNotEmpty) ...[
            Padding(
              padding: const EdgeInsets.fromLTRB(4, 24, 4, 10),
              child: Text(
                t('Your services').toUpperCase(),
                style: TextStyle(
                  color: scheme.primary,
                  letterSpacing: 2,
                  fontSize: 11.5,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
            for (final s in list)
              Card(
                child: ListTile(
                  contentPadding: const EdgeInsets.symmetric(
                    horizontal: 18,
                    vertical: 6,
                  ),
                  title: Text(
                    s.title.trim().isEmpty ? t('Order of service') : s.title,
                  ),
                  subtitle: Text(_when(context, s.date)),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => _open(s),
                ),
              ),
          ],
        ],
      ),
    );
  }
}

/// One order of service: its parts in order, to change, present and share.
class ServiceScreen extends StatefulWidget {
  const ServiceScreen({
    super.key,
    required this.repository,
    required this.settings,
    required this.service,
  });

  final BibleRepository repository;
  final Settings settings;
  final Service service;

  @override
  State<ServiceScreen> createState() => _ServiceScreenState();
}

class _ServiceScreenState extends State<ServiceScreen> {
  Service get s => widget.service;
  late final _title = TextEditingController(text: s.title);
  late final _fields =
      <String, (TextEditingController, TextEditingController)>{};
  bool _linking = false;

  (TextEditingController, TextEditingController) _of(Part p) =>
      _fields.putIfAbsent(
        p.id,
        () => (
          TextEditingController(text: p.title),
          TextEditingController(text: p.text),
        ),
      );

  void _save() {
    s.title = _title.text;
    for (final p in s.parts) {
      final (title, text) = _of(p);
      p.title = title.text;
      p.text = text.text;
    }
    if (s.title.trim().isEmpty && s.parts.every((p) => p.isEmpty)) return;
    saveService(widget.settings, s);
  }

  @override
  void dispose() {
    _save();
    _title.dispose();
    for (final (a, b) in _fields.values) {
      a.dispose();
      b.dispose();
    }
    super.dispose();
  }

  void _present() {
    _save();
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) =>
            SermonPresenterScreen(slides: serviceSlides(widget.repository, s)),
      ),
    );
  }

  Future<void> _share() async {
    _save();
    final messenger = ScaffoldMessenger.of(context);
    final device = DeviceScope.of(context);
    final body = s.toShare();
    if ((body['items'] as List).isEmpty) {
      messenger.showSnackBar(
        SnackBar(content: Text(t('Add at least one part first.'))),
      );
      return;
    }
    setState(() => _linking = true);
    try {
      final title = s.title.trim().isEmpty
          ? t('Order of service')
          : s.title.trim();
      final had = s.share;
      String id;
      if (had != null && widget.settings.shareKey(had) != null) {
        await updateShare(widget.settings, had, 'service', title, body);
        id = had;
      } else {
        id = await makeShare(widget.settings, 'service', title, body);
        s.share = id;
        saveService(widget.settings, s);
      }
      if (mounted) await shareText(context, '$title\n${shareLink(id)}');
    } on Object catch (e) {
      messenger.showSnackBar(
        SnackBar(
          content: Text(
            e is HttpException
                ? e.message
                : t(
                    'Could not make the link. Check the connection and try again.',
                  ),
          ),
        ),
      );
    } finally {
      if (mounted) setState(() => _linking = false);
    }
  }

  Future<void> _pickDate() async {
    final now = DateTime.now();
    final picked = await showDatePicker(
      context: context,
      initialDate: DateTime.tryParse(s.date) ?? now,
      firstDate: DateTime(now.year - 5),
      lastDate: DateTime(now.year + 5),
    );
    if (picked == null) return;
    setState(
      () => s.date =
          '${picked.year}-${'${picked.month}'.padLeft(2, '0')}-${'${picked.day}'.padLeft(2, '0')}',
    );
  }

  void _move(int i, int by) {
    final j = i + by;
    if (j < 0 || j >= s.parts.length) return;
    setState(() {
      final p = s.parts.removeAt(i);
      s.parts.insert(j, p);
    });
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Scaffold(
      appBar: AppBar(
        title: Text(t('Order of service')),
        actions: [
          IconButton(
            tooltip: t('Share with the church'),
            icon: _linking
                ? const SizedBox.square(
                    dimension: 20,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : const Icon(Icons.share),
            onPressed: _linking ? null : _share,
          ),
          Padding(
            padding: const EdgeInsets.only(right: 8),
            child: FilledButton.icon(
              key: const ValueKey('church.present'),
              icon: const Icon(Icons.play_arrow),
              label: Text(t('Present')),
              onPressed: _present,
            ),
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 40),
        children: [
          TextField(
            key: const ValueKey('church.title'),
            controller: _title,
            style: Theme.of(context).textTheme.headlineMedium,
            decoration: InputDecoration(
              hintText: t('Order of service'),
              border: InputBorder.none,
            ),
          ),
          ActionChip(
            avatar: const Icon(Icons.event, size: 18),
            label: Text(_when(context, s.date)),
            onPressed: _pickDate,
          ),
          const SizedBox(height: 16),
          for (var i = 0; i < s.parts.length; i++)
            _PartRow(
              key: ValueKey(s.parts[i].id),
              part: s.parts[i],
              fields: _of(s.parts[i]),
              first: i == 0,
              last: i == s.parts.length - 1,
              onUp: () => _move(i, -1),
              onDown: () => _move(i, 1),
              onRemove: () => setState(() => s.parts.removeAt(i)),
            ),
          Padding(
            padding: const EdgeInsets.only(left: 48, top: 4),
            child: Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                for (final kind in PartKind.values)
                  OutlinedButton(
                    key: ValueKey('church.add.${kind.name}'),
                    onPressed: () => setState(() => s.parts.add(Part(kind))),
                    child: Text('+ ${t(partNames[kind]!)}'),
                  ),
              ],
            ),
          ),
          const SizedBox(height: 28),
          Text(
            t(
              'Anyone with the link sees the order and can open each reading. Changes you make here update the same link.',
            ),
            style: TextStyle(color: scheme.onSurfaceVariant),
          ),
          const SizedBox(height: 20),
          Align(
            alignment: Alignment.centerLeft,
            child: TextButton.icon(
              style: TextButton.styleFrom(foregroundColor: scheme.error),
              icon: const Icon(Icons.delete_outline),
              label: Text(t('Delete this service')),
              onPressed: () {
                deleteService(widget.settings, s.id);
                for (final p in s.parts) {
                  p.title = '';
                  p.text = '';
                }
                _title.clear();
                for (final (a, b) in _fields.values) {
                  a.clear();
                  b.clear();
                }
                Navigator.of(context).pop();
              },
            ),
          ),
        ],
      ),
    );
  }
}

class _PartRow extends StatelessWidget {
  const _PartRow({
    super.key,
    required this.part,
    required this.fields,
    required this.first,
    required this.last,
    required this.onUp,
    required this.onDown,
    required this.onRemove,
  });

  final Part part;
  final (TextEditingController, TextEditingController) fields;
  final bool first;
  final bool last;
  final VoidCallback onUp;
  final VoidCallback onDown;
  final VoidCallback onRemove;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final (title, text) = fields;
    final name = t(partNames[part.kind]!);
    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          SizedBox(
            width: 40,
            child: Stack(
              alignment: Alignment.topCenter,
              children: [
                Positioned(
                  top: first ? 20 : 0,
                  bottom: last ? null : 0,
                  height: last ? 20 : null,
                  child: Container(width: 2, color: scheme.outlineVariant),
                ),
                Container(
                  width: 36,
                  height: 36,
                  margin: const EdgeInsets.only(top: 4),
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: scheme.surfaceContainerHigh,
                    border: Border.all(
                      color: scheme.primary.withValues(alpha: 0.5),
                    ),
                  ),
                  child: Icon(
                    _icons[part.kind],
                    size: 18,
                    color: scheme.primary,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Padding(
              padding: const EdgeInsets.only(bottom: 18),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          name.toUpperCase(),
                          style: TextStyle(
                            fontSize: 11.5,
                            letterSpacing: 1.6,
                            color: scheme.onSurfaceVariant,
                          ),
                        ),
                      ),
                      IconButton(
                        tooltip: t('Move up'),
                        onPressed: first ? null : onUp,
                        icon: const Icon(Icons.arrow_upward, size: 18),
                      ),
                      IconButton(
                        tooltip: t('Move down'),
                        onPressed: last ? null : onDown,
                        icon: const Icon(Icons.arrow_downward, size: 18),
                      ),
                      IconButton(
                        tooltip: t('Remove'),
                        onPressed: onRemove,
                        icon: const Icon(Icons.close, size: 18),
                      ),
                    ],
                  ),
                  TextField(
                    controller: title,
                    style: const TextStyle(fontWeight: FontWeight.w600),
                    decoration: InputDecoration(
                      isDense: true,
                      border: const OutlineInputBorder(),
                      hintText: switch (part.kind) {
                        PartKind.reading => t(
                          'Passage, such as Psalm 23 or John 3:16-21',
                        ),
                        PartKind.song => t('Song title'),
                        PartKind.sermon => t('Sermon title'),
                        _ => t('Title'),
                      },
                    ),
                  ),
                  if (part.kind != PartKind.reading) ...[
                    const SizedBox(height: 8),
                    TextField(
                      controller: text,
                      minLines: 2,
                      maxLines: 8,
                      decoration: InputDecoration(
                        isDense: true,
                        border: const OutlineInputBorder(),
                        hintText: part.kind == PartKind.song
                            ? t('The words, a blank line between verses')
                            : t('Words to show (optional)'),
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// An order of service someone shared: follow along, open each reading, or
/// put it on a screen.
class SharedServiceView extends StatelessWidget {
  const SharedServiceView({
    super.key,
    required this.repository,
    required this.service,
    this.onGo,
  });

  final BibleRepository repository;
  final Service service;
  final ValueChanged<Passage>? onGo;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 40),
      children: [
        Text(
          '${t('Order of service')}${service.date.isEmpty ? '' : ' · ${_when(context, service.date)}'}'
              .toUpperCase(),
          style: TextStyle(
            color: scheme.primary,
            letterSpacing: 1.6,
            fontSize: 11.5,
          ),
        ),
        const SizedBox(height: 6),
        Text(service.title, style: Theme.of(context).textTheme.headlineMedium),
        const SizedBox(height: 12),
        for (final part in service.parts)
          ListTile(
            contentPadding: EdgeInsets.zero,
            leading: Icon(_icons[part.kind], color: scheme.primary),
            title: Text(
              part.title.isEmpty ? t(partNames[part.kind]!) : part.title,
            ),
            subtitle: part.text.trim().isEmpty ? null : Text(part.text.trim()),
            trailing:
                part.kind == PartKind.reading &&
                    onGo != null &&
                    findRefs(repository, part.title).isNotEmpty
                ? const Icon(Icons.chevron_right)
                : null,
            onTap: part.kind == PartKind.reading && onGo != null
                ? () {
                    final refs = findRefs(repository, part.title);
                    if (refs.isNotEmpty) onGo!(refs.first.passage);
                  }
                : null,
          ),
        const SizedBox(height: 16),
        Align(
          alignment: Alignment.centerLeft,
          child: FilledButton.icon(
            icon: const Icon(Icons.play_arrow),
            label: Text(t('Present on this screen')),
            onPressed: () => Navigator.of(context).push(
              MaterialPageRoute<void>(
                builder: (_) => SermonPresenterScreen(
                  slides: serviceSlides(repository, service),
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }
}
