/// Sermon and teaching notes: plain text kept on the device, with verses typed
/// as references (John 3:16, Romans 8:28-30) opened out in a second view.
library;

import 'dart:convert';
import 'dart:io';
import 'dart:math';

import 'package:flutter/material.dart';

import '../device/note_lock.dart';
import '../data/bible_repository.dart';
import '../i18n/i18n.dart';
import '../prayer/prayer_journal_screen.dart';
import '../device/device.dart';
import '../settings.dart';
import '../share/share_links.dart';
import '../ui/gallery.dart';
import 'sermon_presenter.dart';
import '../share/share_sheet.dart';

/// One set of notes.
class Sermon {
  const Sermon({
    required this.id,
    required this.title,
    required this.date,
    required this.text,
    required this.at,
  });

  final String id;
  final String title;
  final String date;
  final String text;

  /// When it was last changed, in milliseconds.
  final int at;

  Map<String, Object?> toJson() => {
    'id': id,
    'title': title,
    'date': date,
    'text': text,
    'at': at,
  };

  /// Null where [json] is not a set of notes.
  static Sermon? fromJson(Object? json) {
    if (json is! Map) return null;
    final id = json['id'];
    final title = json['title'];
    final text = json['text'];
    final at = json['at'];
    if (id is! String || title is! String || text is! String || at is! int) {
      return null;
    }
    final date = json['date'];
    return Sermon(
      id: id,
      title: title,
      date: date is String ? date : '',
      text: text,
      at: at,
    );
  }
}

/// The notes kept in [settings], the latest date first.
List<Sermon> sermonsOf(Settings settings) {
  final saved = settings.sermons;
  if (saved.isEmpty) return const [];
  try {
    final list = jsonDecode(saved);
    if (list is! List) return const [];
    return [for (final entry in list) ?Sermon.fromJson(entry)]..sort((a, b) {
      final byDate = b.date.compareTo(a.date);
      return byDate != 0 ? byDate : b.at.compareTo(a.at);
    });
  } on FormatException {
    return const [];
  }
}

void saveSermons(Settings settings, List<Sermon> list) {
  settings.sermons = list.isEmpty
      ? ''
      : jsonEncode([for (final sermon in list) sermon.toJson()]);
}

/// Adds [theirs] to what is in [settings]: new notes are added, and notes with
/// the same id keep the one changed last.
void mergeSermons(Settings settings, Object? theirs) {
  if (theirs is! List) return;
  final mine = {for (final s in sermonsOf(settings)) s.id: s};
  for (final entry in theirs) {
    final sermon = Sermon.fromJson(entry);
    if (sermon == null) continue;
    final have = mine[sermon.id];
    if (have == null || sermon.at > have.at) mine[sermon.id] = sermon;
  }
  saveSermons(settings, mine.values.toList());
}

/// A reference typed in the notes, and where it points.
class FoundRef {
  const FoundRef(this.passage, this.last, this.label);

  /// Where it starts; the verse is null for a whole chapter.
  final Passage passage;

  /// The last verse of a range, or the first.
  final int last;
  final String label;
}

/// The references typed in [text]: "John 3:16", "1 Cor 13", "Rom 8:28-30".
List<FoundRef> findRefs(BibleRepository repository, String text) {
  final out = <FoundRef>[];
  final number = RegExp(
    r'(\d{1,3})(?:\s*:\s*(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?)?(?![\d:])',
  );
  final word = RegExp(r'[A-Za-z0-9]+\.?');
  for (final match in number.allMatches(text)) {
    final before = text.substring(0, match.start);
    final words = word.allMatches(before).toList();
    final tail = words.length > 4 ? words.sublist(words.length - 4) : words;
    for (var k = min(3, tail.length); k >= 1; k--) {
      final picked = tail.sublist(tail.length - k);
      if (before.substring(picked.last.end).trim().isNotEmpty) continue;
      final name = picked.map((m) => m[0]!).join(' ');
      if (!RegExp(r'[A-Za-z]').hasMatch(name)) continue;
      final verse = match[2];
      final passage = repository.reference(
        '$name ${match[1]}${verse == null ? '' : ':$verse'}',
      );
      if (passage == null) continue;
      final first = passage.verse;
      final last = match[3] == null ? first : int.parse(match[3]!);
      final book = repository.book(passage.book).name;
      out.add(
        FoundRef(
          passage,
          last == null || (first != null && last < first) ? (first ?? 0) : last,
          first == null
              ? '$book ${passage.chapter}'
              : '$book ${passage.chapter}:$first'
                    '${last != null && last > first ? '–$last' : ''}',
        ),
      );
      break;
    }
  }
  return out;
}

String newNoteId() {
  final random = Random.secure();
  return List.generate(8, (_) => random.nextInt(36).toRadixString(36)).join();
}

String todayText() {
  final now = DateTime.now();
  String two(int n) => n.toString().padLeft(2, '0');
  return '${now.year}-${two(now.month)}-${two(now.day)}';
}

/// The list of notes. Pops with a [Passage] when a verse is opened in the reader.
class SermonsScreen extends StatefulWidget {
  const SermonsScreen({
    super.key,
    required this.repository,
    required this.settings,
  });

  final BibleRepository repository;
  final Settings settings;

  @override
  State<SermonsScreen> createState() => _SermonsScreenState();
}

class _SermonsScreenState extends State<SermonsScreen> {
  Future<void> _edit(Sermon? sermon) async {
    final picked = await Navigator.of(context).push<Passage>(
      MaterialPageRoute(
        builder: (_) => SermonEditor(
          repository: widget.repository,
          settings: widget.settings,
          sermon:
              sermon ??
              Sermon(
                id: newNoteId(),
                title: '',
                date: todayText(),
                text: '',
                at: 0,
              ),
        ),
      ),
    );
    if (!mounted) return;
    if (picked != null) {
      Navigator.of(context).pop(picked);
    } else {
      setState(() {});
    }
  }

  @override
  Widget build(BuildContext context) {
    final sermons = sermonsOf(widget.settings);
    final theme = Theme.of(context);
    return NoteGate(
      child: GalleryScaffold(
        plain: true,
        title: 'Sermon notes',
        body: ListView(
          padding: EdgeInsets.only(
            bottom: MediaQuery.paddingOf(context).bottom + 32,
          ),
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 8, 20, 8),
              child: Text(
                'Notes for a sermon, a Bible study or a class. Type a verse, '
                'such as John 3:16, and it opens out under its paragraph. They '
                'stay on this device and go into your backup.',
                style: theme.textTheme.bodyMedium,
              ),
            ),
            GalleryRow(title: 'New notes', onTap: () => _edit(null)),
            for (final sermon in sermons)
              GalleryRow(
                title: sermon.title.isEmpty ? 'Untitled' : sermon.title,
                under: sermon.date,
                onTap: () => _edit(sermon),
              ),
            if (sermons.isEmpty)
              const Padding(
                padding: EdgeInsets.all(20),
                child: Text('Nothing here yet.'),
              ),
          ],
        ),
      ),
    );
  }
}

/// Writing one set of notes, and reading them with their verses.
class SermonEditor extends StatefulWidget {
  const SermonEditor({
    super.key,
    required this.repository,
    required this.settings,
    required this.sermon,
  });

  final BibleRepository repository;
  final Settings settings;
  final Sermon sermon;

  @override
  State<SermonEditor> createState() => _SermonEditorState();
}

class _SermonEditorState extends State<SermonEditor> {
  late final _title = TextEditingController(text: widget.sermon.title);
  late final _date = TextEditingController(text: widget.sermon.date);
  late final _text = TextEditingController(text: widget.sermon.text);
  bool _reading = false;
  bool _focus = false;
  final _textFocus = FocusNode();

  /// Lines turned into prayers while the page is open.
  final _prayed = <String>{};

  void _pray(String paragraph) {
    if (_prayed.contains(paragraph)) return;
    final title = _title.text.trim().isEmpty
        ? t('Untitled')
        : _title.text.trim();
    prayFor(
      widget.settings,
      paragraph,
      fill(t('From sermon notes: {title}, {date}'), {
        'title': title,
        'date': _date.text.trim(),
      }),
    );
    setState(() => _prayed.add(paragraph));
  }

  var _linking = false;

  Future<void> _shareLink() async {
    _save();
    if (_text.text.trim().isEmpty) return;
    final messenger = ScaffoldMessenger.of(context);
    final device = DeviceScope.of(context);
    setState(() => _linking = true);
    try {
      final title = _title.text.trim().isEmpty ? 'Untitled' : _title.text.trim();
      final body = {'date': _date.text.trim(), 'text': _text.text};
      final had = widget.settings.sermonShare(widget.sermon.id);
      String id;
      if (had != null && widget.settings.shareKey(had) != null) {
        await updateShare(widget.settings, had, 'sermon', title, body);
        id = had;
      } else {
        id = await makeShare(widget.settings, 'sermon', title, body);
        widget.settings.setSermonShare(widget.sermon.id, id);
      }
      if (mounted) await shareText(context, '$title\n${shareLink(id)}');
    } on Object catch (e) {
      messenger.showSnackBar(
        SnackBar(
          content: Text(
            e is HttpException ? e.message : 'Could not make the link. Check the connection and try again.',
          ),
        ),
      );
    } finally {
      if (mounted) setState(() => _linking = false);
    }
  }

  void _present() {
    _save();
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => SermonPresenterScreen(
          slides: sermonSlides(widget.repository, _title.text, _text.text),
        ),
      ),
    );
  }

  @override
  void dispose() {
    _save();
    _title.dispose();
    _date.dispose();
    _text.dispose();
    _textFocus.dispose();
    super.dispose();
  }

  /// Puts [mark] at the start of each line in the selection, or takes it off
  /// if every line has it.
  void _lineMark(String mark) {
    final text = _text.text;
    final sel = _text.selection.isValid ? _text.selection : TextSelection.collapsed(offset: text.length);
    final from = text.lastIndexOf('\n', max(0, sel.start - 1)) + 1;
    final nl = text.indexOf('\n', sel.end);
    final to = nl < 0 ? text.length : nl;
    final fromFixed = sel.start == 0 ? 0 : from;
    final lines = text.substring(fromFixed, to).split('\n');
    String strip(String l) => l.replaceFirst(RegExp(r'^(#{1,3}|-|>)\s+'), '');
    final all = lines.every((l) => l.startsWith(mark));
    final next = lines.map((l) => all ? strip(l) : '$mark${strip(l)}').join('\n');
    _text.value = TextEditingValue(
      text: text.replaceRange(fromFixed, to, next),
      selection: TextSelection(baseOffset: fromFixed, extentOffset: fromFixed + next.length),
    );
    _textFocus.requestFocus();
  }

  void _bold() {
    final text = _text.text;
    final sel = _text.selection.isValid ? _text.selection : TextSelection.collapsed(offset: text.length);
    final chosen = sel.textInside(text);
    if (chosen.length >= 4 && chosen.startsWith('**') && chosen.endsWith('**')) {
      _text.value = TextEditingValue(
        text: text.replaceRange(sel.start, sel.end, chosen.substring(2, chosen.length - 2)),
        selection: TextSelection(baseOffset: sel.start, extentOffset: sel.end - 4),
      );
    } else {
      final word = chosen.isEmpty ? 'bold' : chosen;
      _text.value = TextEditingValue(
        text: text.replaceRange(sel.start, sel.end, '**$word**'),
        selection: TextSelection(baseOffset: sel.start + 2, extentOffset: sel.start + 2 + word.length),
      );
    }
    _textFocus.requestFocus();
  }

  Future<void> _verse() async {
    final at = _text.selection.isValid ? _text.selection : TextSelection.collapsed(offset: _text.text.length);
    final ref = await showDialog<String>(
      context: context,
      builder: (_) => _VerseAsk(repository: widget.repository),
    );
    if (ref == null || ref.isEmpty) return;
    final text = _text.text;
    final before = at.start > 0 && !RegExp(r'\s$').hasMatch(text.substring(0, at.start)) ? ' ' : '';
    final put = '$before$ref ';
    _text.value = TextEditingValue(
      text: text.replaceRange(at.start, at.end, put),
      selection: TextSelection.collapsed(offset: at.start + put.length),
    );
    _textFocus.requestFocus();
  }

  Widget _toolbar(BuildContext context) {
    final theme = Theme.of(context);
    final gold = theme.colorScheme.primary;
    Widget tool(String tip, Widget icon, VoidCallback onTap) => IconButton(
      tooltip: tip,
      onPressed: onTap,
      icon: icon,
      style: IconButton.styleFrom(minimumSize: const Size(44, 44)),
    );
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 2),
      decoration: BoxDecoration(
        color: Color.alphaBlend(gold.withValues(alpha: 0.06), theme.colorScheme.surfaceContainer),
        border: Border(bottom: BorderSide(color: theme.colorScheme.outlineVariant)),
      ),
      child: Row(
        children: [
          tool('Heading', const Text('H', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 18)), () => _lineMark('## ')),
          tool('Bold', const Icon(Icons.format_bold), _bold),
          tool('List', const Icon(Icons.format_list_bulleted), () => _lineMark('- ')),
          tool('Quote', const Icon(Icons.format_quote), () => _lineMark('> ')),
          const SizedBox(width: 4),
          OutlinedButton.icon(
            style: OutlinedButton.styleFrom(
              foregroundColor: gold,
              side: BorderSide(color: gold.withValues(alpha: 0.45)),
              minimumSize: const Size(0, 40),
              shape: const StadiumBorder(),
            ),
            onPressed: _verse,
            icon: const Icon(Icons.menu_book_outlined, size: 18),
            label: const Text('Verse'),
          ),
          const Spacer(),
          tool(_focus ? 'Leave focus' : 'Focus', Icon(_focus ? Icons.fullscreen_exit : Icons.fullscreen), () => setState(() => _focus = !_focus)),
        ],
      ),
    );
  }

  Widget _meta(BuildContext context) => ListenableBuilder(
    listenable: _text,
    builder: (context, _) {
      final size = sermonLength(_text.text);
      return Padding(
        padding: const EdgeInsets.fromLTRB(4, 6, 4, 0),
        child: Text(
          '${size.words == 1 ? '1 word' : '${size.words} words'} · about ${size.minutes} min to preach',
          style: Theme.of(context).textTheme.bodySmall?.copyWith(
            color: Theme.of(context).colorScheme.onSurfaceVariant,
          ),
        ),
      );
    },
  );

  Widget _outline(BuildContext context) => ListenableBuilder(
    listenable: _text,
    builder: (context, _) {
      final heads = sermonOutline(_text.text);
      if (heads.isEmpty) return const SizedBox.shrink();
      final theme = Theme.of(context);
      return SizedBox(
        height: 44,
        child: ListView(
          scrollDirection: Axis.horizontal,
          children: [
            for (final h in heads)
              Padding(
                padding: const EdgeInsets.only(right: 6),
                child: ActionChip(
                  label: Text(
                    h.title,
                    style: TextStyle(
                      color: h.level == 1 ? theme.colorScheme.primary : null,
                      fontWeight: h.level == 1 ? FontWeight.w600 : null,
                    ),
                  ),
                  onPressed: () {
                    _textFocus.requestFocus();
                    _text.selection = TextSelection.collapsed(offset: h.at);
                  },
                ),
              ),
          ],
        ),
      );
    },
  );

  Widget _focused(BuildContext context) {
    const ink = Color(0xFF0B0806);
    const paper = Color(0xFFF3E9D8);
    return Container(
      color: ink,
      child: SafeArea(
        child: Column(
          children: [
            _toolbar(context),
            Expanded(
              child: Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 720),
                  child: TextField(
                    controller: _text,
                    focusNode: _textFocus,
                    autofocus: true,
                    expands: true,
                    maxLines: null,
                    textAlignVertical: TextAlignVertical.top,
                    textCapitalization: TextCapitalization.sentences,
                    style: const TextStyle(fontFamily: 'Spectral', fontSize: 20, height: 1.7, color: paper),
                    decoration: const InputDecoration(
                      border: InputBorder.none,
                      contentPadding: EdgeInsets.fromLTRB(24, 28, 24, 28),
                    ),
                  ),
                ),
              ),
            ),
            Padding(padding: const EdgeInsets.fromLTRB(20, 0, 20, 8), child: _meta(context)),
          ],
        ),
      ),
    );
  }

  void _save() {
    if (_title.text.trim().isEmpty && _text.text.trim().isEmpty) return;
    final all = sermonsOf(
      widget.settings,
    ).where((sermon) => sermon.id != widget.sermon.id).toList();
    all.add(
      Sermon(
        id: widget.sermon.id,
        title: _title.text.trim().isEmpty ? 'Untitled' : _title.text.trim(),
        date: _date.text.trim(),
        text: _text.text,
        at: DateTime.now().millisecondsSinceEpoch,
      ),
    );
    saveSermons(widget.settings, all);
  }

  Future<void> _delete() async {
    final sure = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Delete these notes?'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Keep'),
          ),
          TextButton(
            onPressed: () => Navigator.pop(context, true),
            child: const Text('Delete'),
          ),
        ],
      ),
    );
    if (sure != true || !mounted) return;
    saveSermons(widget.settings, [
      for (final sermon in sermonsOf(widget.settings))
        if (sermon.id != widget.sermon.id) sermon,
    ]);
    // Nothing left to save when the page closes.
    _title.clear();
    _text.clear();
    Navigator.of(context).pop();
  }

  Widget _writing(BuildContext context) => ListView(
    padding: EdgeInsets.fromLTRB(
      20,
      8,
      20,
      MediaQuery.paddingOf(context).bottom + 32,
    ),
    children: [
      TextField(
        controller: _title,
        decoration: const InputDecoration(labelText: 'Title'),
        textCapitalization: TextCapitalization.sentences,
      ),
      const SizedBox(height: 12),
      TextField(
        controller: _date,
        decoration: const InputDecoration(labelText: 'Date (year-month-day)'),
        keyboardType: TextInputType.datetime,
      ),
      const SizedBox(height: 16),
      _outline(context),
      const SizedBox(height: 4),
      Container(
        clipBehavior: Clip.antiAlias,
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: Theme.of(context).colorScheme.outlineVariant),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            _toolbar(context),
            TextField(
              controller: _text,
              focusNode: _textFocus,
              decoration: const InputDecoration(
                border: InputBorder.none,
                contentPadding: EdgeInsets.all(16),
                hintText:
                    'Type your notes. A verse such as John 3:16 opens out '
                    'in Read with verses.',
              ),
              style: const TextStyle(fontFamily: 'Spectral', fontSize: 17, height: 1.55),
              minLines: 12,
              maxLines: null,
              textCapitalization: TextCapitalization.sentences,
            ),
          ],
        ),
      ),
      _meta(context),
      const SizedBox(height: 16),
      OutlinedButton(onPressed: _delete, child: const Text('Delete')),
    ],
  );

  Widget _readingView(BuildContext context) {
    final theme = Theme.of(context);
    final paragraphs = sermonParagraphs(_text.text);
    return SelectionArea(
      child: ListView(
        padding: EdgeInsets.fromLTRB(
          20,
          8,
          20,
          MediaQuery.paddingOf(context).bottom + 32,
        ),
        children: [
          Text(
            _title.text.trim().isEmpty ? 'Untitled' : _title.text.trim(),
            style: theme.textTheme.headlineSmall,
          ),
          Text(_date.text, style: theme.textTheme.bodySmall),
          for (final paragraph in paragraphs) ...[
            _SermonBlock(paragraph: paragraph),
            Align(
              alignment: Alignment.centerLeft,
              child: TextButton(
                onPressed: _prayed.contains(paragraph)
                    ? null
                    : () => _pray(paragraph),
                child: Text(
                  _prayed.contains(paragraph)
                      ? '✓ ${t('In your prayer journal')}'
                      : t('Pray for this'),
                ),
              ),
            ),
            for (final ref in findRefs(widget.repository, paragraph))
              VerseQuote(repository: widget.repository, ref: ref),
          ],
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (_focus && !_reading) {
      return PopScope(
        canPop: false,
        onPopInvokedWithResult: (popped, _) {
          if (!popped) setState(() => _focus = false);
        },
        child: Scaffold(body: _focused(context)),
      );
    }
    return GalleryScaffold(
      plain: true,
      title: 'Sermon notes',
      actions: [
        IconButton(
          tooltip: 'Share as a link',
          icon: _linking
              ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2))
              : const Icon(Icons.ios_share),
          onPressed: _linking ? null : _shareLink,
        ),
        IconButton(
          tooltip: t('Present on a screen'),
          icon: const Icon(Icons.cast),
          onPressed: _present,
        ),
      ],
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 4, 20, 4),
            child: SegmentedButton<bool>(
              showSelectedIcon: false,
              segments: const [
                ButtonSegment(value: false, label: Text('Write')),
                ButtonSegment(value: true, label: Text('Read with verses')),
              ],
              selected: {_reading},
              onSelectionChanged: (chosen) =>
                  setState(() => _reading = chosen.first),
            ),
          ),
          Expanded(child: _reading ? _readingView(context) : _writing(context)),
        ],
      ),
    );
  }
}

/// A verse or two shown under the paragraph that names them. Pops the page
/// with the passage when it is opened in the reader.
class VerseQuote extends StatelessWidget {
  const VerseQuote({required this.repository, required this.ref});

  final BibleRepository repository;
  final FoundRef ref;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final book = ref.passage.book;
    final chapter = ref.passage.chapter;
    final first = ref.passage.verse ?? 1;
    // A chapter alone shows its first twelve verses.
    final last = ref.passage.verse == null ? 12 : ref.last;
    final verses = <String>[];
    for (var v = first; v <= last; v++) {
      final text = repository.verseText(Passage(book, chapter, v)).trim();
      if (text.isEmpty) {
        if (ref.passage.verse == null) break;
        continue;
      }
      verses.add('$v $text');
    }
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.fromLTRB(12, 8, 8, 8),
      decoration: BoxDecoration(
        border: Border(
          left: BorderSide(color: theme.colorScheme.primary, width: 2),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            ref.label,
            style: theme.textTheme.labelLarge?.copyWith(
              color: theme.colorScheme.primary,
            ),
          ),
          for (final verse in verses)
            Padding(
              padding: const EdgeInsets.only(top: 2),
              child: Text(
                verse,
                style: const TextStyle(
                  fontFamily: 'Spectral',
                  fontSize: 16,
                  height: 1.5,
                ),
              ),
            ),
          if (verses.isEmpty) const Text('The text could not be found.'),
          TextButton(
            onPressed: () => Navigator.of(context).pop(ref.passage),
            child: const Text('Open in the reader'),
          ),
        ],
      ),
    );
  }
}

/// Asks for a verse to put in the notes; pops with it once it is one the
/// Bible has.
class _VerseAsk extends StatefulWidget {
  const _VerseAsk({required this.repository});

  final BibleRepository repository;

  @override
  State<_VerseAsk> createState() => _VerseAskState();
}

class _VerseAskState extends State<_VerseAsk> {
  final _ref = TextEditingController();

  @override
  void dispose() {
    _ref.dispose();
    super.dispose();
  }

  bool get _ok => findRefs(widget.repository, _ref.text).isNotEmpty;

  @override
  Widget build(BuildContext context) => AlertDialog(
    title: const Text('Add a verse'),
    content: TextField(
      controller: _ref,
      autofocus: true,
      onChanged: (_) => setState(() {}),
      onSubmitted: (_) {
        if (_ok) Navigator.pop(context, _ref.text.trim());
      },
      decoration: const InputDecoration(
        hintText: 'Such as John 3:16 or Rom 8:28-30',
        border: OutlineInputBorder(),
      ),
    ),
    actions: [
      TextButton(onPressed: () => Navigator.pop(context), child: const Text('Cancel')),
      FilledButton(
        onPressed: _ok ? () => Navigator.pop(context, _ref.text.trim()) : null,
        child: const Text('Add'),
      ),
    ],
  );
}

/// Sermon notes someone shared by link: read with every verse written out,
/// kept as your own notes, or put on a screen.
class SharedSermonView extends StatefulWidget {
  const SharedSermonView({
    super.key,
    required this.repository,
    required this.settings,
    required this.title,
    required this.date,
    required this.text,
  });

  final BibleRepository repository;
  final Settings settings;
  final String title;
  final String date;
  final String text;

  @override
  State<SharedSermonView> createState() => _SharedSermonViewState();
}

class _SharedSermonViewState extends State<SharedSermonView> {
  String? _kept;

  void _keep() {
    final id = newNoteId();
    saveSermons(widget.settings, [
      ...sermonsOf(widget.settings),
      Sermon(
        id: id,
        title: widget.title,
        date: widget.date,
        text: widget.text,
        at: DateTime.now().millisecondsSinceEpoch,
      ),
    ]);
    setState(() => _kept = id);
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final gold = theme.colorScheme.primary;
    final size = sermonLength(widget.text);
    return ListView(
      padding: EdgeInsets.only(bottom: MediaQuery.paddingOf(context).bottom + 32),
      children: [
        Container(
          padding: const EdgeInsets.fromLTRB(20, 28, 20, 20),
          decoration: BoxDecoration(
            gradient: RadialGradient(
              center: Alignment.topLeft,
              radius: 1.4,
              colors: [const Color(0x38FF8C32), theme.scaffoldBackgroundColor.withValues(alpha: 0)],
            ),
            border: Border(bottom: BorderSide(color: gold.withValues(alpha: 0.3))),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('SERMON NOTES', style: theme.textTheme.labelMedium?.copyWith(color: gold, letterSpacing: 3)),
              const SizedBox(height: 8),
              Text(
                widget.title,
                style: const TextStyle(fontFamily: 'Spectral', fontSize: 38, height: 1.05, fontWeight: FontWeight.w600),
              ),
              const SizedBox(height: 8),
              Text(
                '${widget.date}${widget.date.isEmpty ? '' : ' · '}about ${size.minutes} min to preach',
                style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
              ),
              const SizedBox(height: 16),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  FilledButton(
                    onPressed: _kept == null ? _keep : null,
                    child: Text(_kept == null ? 'Save to my sermon notes' : '✓ Saved to your sermon notes'),
                  ),
                  OutlinedButton.icon(
                    icon: const Icon(Icons.cast),
                    label: Text(t('Present on a screen')),
                    onPressed: () => Navigator.of(context).push(
                      MaterialPageRoute<void>(
                        builder: (_) => SermonPresenterScreen(
                          slides: sermonSlides(widget.repository, widget.title, widget.text),
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 20),
          child: SelectionArea(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                for (final paragraph in sermonParagraphs(widget.text)) ...[
                  _SermonBlock(paragraph: paragraph),
                  for (final ref in findRefs(widget.repository, paragraph))
                    VerseQuote(repository: widget.repository, ref: ref),
                ],
                const SizedBox(height: 24),
                Text(
                  'Saving keeps your own copy on this phone. Nothing about you is sent to the person who shared it.',
                  style: theme.textTheme.bodySmall,
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

/// One paragraph of sermon notes: a heading, a point, a quote or plain, with
/// **bold** runs.
class _SermonBlock extends StatelessWidget {
  const _SermonBlock({required this.paragraph});

  final String paragraph;

  @override
  Widget build(BuildContext context) {
    final gold = Theme.of(context).colorScheme.primary;
    final b = noteBlock(paragraph);
    final base = switch (b.kind) {
      'h' => TextStyle(fontFamily: 'Spectral', fontSize: 24, height: 1.3, color: gold, fontWeight: FontWeight.w600),
      'quote' => const TextStyle(fontFamily: 'Spectral', fontSize: 17, height: 1.55, fontStyle: FontStyle.italic),
      _ => const TextStyle(fontFamily: 'Spectral', fontSize: 17, height: 1.55),
    };
    final words = Text.rich(
      TextSpan(
        children: [
          for (final (s, bold) in b.parts)
            TextSpan(text: s, style: bold ? const TextStyle(fontWeight: FontWeight.w700) : null),
        ],
      ),
      style: base,
    );
    return Padding(
      padding: EdgeInsets.only(top: b.kind == 'h' ? 24 : 16, bottom: 6),
      child: switch (b.kind) {
        'li' => Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              width: 6,
              height: 6,
              margin: const EdgeInsets.only(top: 11, right: 12, left: 4),
              decoration: BoxDecoration(shape: BoxShape.circle, color: gold),
            ),
            Expanded(child: words),
          ],
        ),
        'quote' => Container(
          padding: const EdgeInsets.only(left: 12),
          decoration: BoxDecoration(border: Border(left: BorderSide(color: gold.withValues(alpha: 0.6), width: 3))),
          child: words,
        ),
        _ => words,
      },
    );
  }
}
