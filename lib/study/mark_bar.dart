import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../data/bible_repository.dart';
import '../data/user_data.dart';
import '../device/device.dart';
import '../lists/lists_screen.dart';
import '../share/creation.dart';
import '../share/share_sheet.dart';
import '../siege/siege_screen.dart';
import 'art_studio.dart';
import 'verse_picture.dart';
import '../i18n/i18n.dart';
import '../page/around.dart';

/// Highlight colours, translucent so text stays readable in every theme.
const highlightColors = [
  Color(0x66FFD600),
  Color(0x6666BB6A),
  Color(0x6642A5F5),
  Color(0x66EC407A),
];
String _colorHighlight(int index) => switch (index) {
  0 => t('Yellow highlight'),
  1 => t('Green highlight'),
  2 => t('Blue highlight'),
  _ => t('Pink highlight'),
};

/// Highlight, bookmark and note controls for one verse.
class MarkBar extends StatefulWidget {
  const MarkBar({
    super.key,
    required this.userData,
    required this.passage,
    required this.quote,
    this.original,
    this.language,
    this.onClip,
    this.onXray,
    this.onKeep,
    this.ref,
    this.repository,
  });

  /// Finds the engraving for the verse's picture, where it is given.
  final BibleRepository? repository;

  /// Opens the page that makes a video of the verse, where there is one.
  final VoidCallback? onClip;

  /// Opens the layers under the verse.
  final VoidCallback? onXray;

  /// Puts the verse on the study wall ('wall') or a tap card ('tap'), or
  /// opens the voices on it ('voices').
  final ValueChanged<String>? onKeep;

  final UserData userData;
  final Passage passage;

  /// The verse in Hebrew, Aramaic or Greek, drawn on its picture.
  final String? original;
  final OriginalLanguage? language;

  /// The verse with its reference, as copied or shared.
  final String quote;

  /// The verse as "JER 29:11": what stands around it can go along when it is
  /// one of the hundred quoted by themselves.
  final String? ref;

  @override
  State<MarkBar> createState() => _MarkBarState();
}

class _MarkBarState extends State<MarkBar> {
  var _withAround = false;

  UserData get userData => widget.userData;
  Passage get passage => widget.passage;
  String? get original => widget.original;
  OriginalLanguage? get language => widget.language;
  VoidCallback? get onClip => widget.onClip;
  VoidCallback? get onXray => widget.onXray;

  @override
  Widget build(BuildContext context) {
    final ref = widget.ref;
    final around = ref == null ? null : AroundIt.now.value?.of(ref);
    final quote = around != null && _withAround
        ? '${widget.quote}\n\n${aroundText(around)}'
        : widget.quote;
    final device = DeviceScope.of(context);
    return ListenableBuilder(
      listenable: userData,
      builder: (context, _) {
        final mark = userData.mark(passage);
        void save({
          int? highlight,
          bool? bookmarked,
          String? note,
          String? folder,
        }) => userData.save(
          passage,
          Mark(
            highlight: highlight == null
                ? mark.highlight
                // Choosing the current colour again removes it.
                : (highlight == mark.highlight ? null : highlight),
            bookmarked: bookmarked ?? mark.bookmarked,
            note: note ?? mark.note,
            folder: folder ?? mark.folder,
          ),
        );
        // Scales down rather than overflowing on narrow phones.
        Widget row(List<Widget> buttons) => FittedBox(
          fit: BoxFit.scaleDown,
          child: Row(mainAxisSize: MainAxisSize.min, children: buttons),
        );
        Future<void> writeNote() async {
          final written = await showDialog<(String, String)>(
            context: context,
            builder: (_) => _NoteDialog(
              note: mark.note,
              folder: mark.folder,
              folders: userData.folders(),
            ),
          );
          if (written case (final note, final folder)) {
            save(note: note.trim(), folder: folder.trim());
          }
        }

        final [verseOnly, referenceOnly] = widget.quote.split('\n— ');
        void openStudio(Device device) {
          final navigator = Navigator.of(context);
          navigator.push(
            MaterialPageRoute<void>(
              fullscreenDialog: true,
              builder: (_) => ArtStudioScreen(
                verse: verseOnly,
                reference: referenceOnly,
                device: device,
                onCard: () => navigator.push(
                  MaterialPageRoute<void>(
                    builder: (_) => VersePictureScreen(
                      verse: verseOnly,
                      reference: referenceOnly,
                      original: original,
                      language: language,
                      device: device,
                    ),
                  ),
                ),
              ),
            ),
          );
        }

        void copy() => Clipboard.setData(ClipboardData(text: quote));
        return Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            // The colours first, then the four things most often done, then
            // the rest as small icons.
            row([
              for (var index = 0; index < highlightColors.length; index++)
                IconButton(
                  tooltip: _colorHighlight(index),
                  icon: Icon(
                    mark.highlight == index ? Icons.check_circle : Icons.circle,
                    color: highlightColors[index].withAlpha(255),
                  ),
                  onPressed: () => save(highlight: index),
                ),
            ]),
            if (around != null)
              CheckboxListTile(
                dense: true,
                controlAffinity: ListTileControlAffinity.leading,
                value: _withAround,
                onChanged: (on) => setState(() => _withAround = on ?? false),
                title: Text(t('Include the context when I share it')),
              ),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
              child: Row(
                children: [
                  _Big(
                    tooltip: t('Note'),
                    label: t('Note'),
                    icon: mark.note.isEmpty
                        ? Icons.note_add_outlined
                        : Icons.note,
                    onTap: writeNote,
                  ),
                  if (device != null)
                    _Big(
                      tooltip: t('Share verse'),
                      label: t('Share'),
                      icon: Icons.share_outlined,
                      onTap: () => showShareSheet(
                        context,
                        device: device,
                        creation: Creation(
                          verseOnly,
                          reference: referenceOnly,
                          text: quote,
                        ),
                        repository: widget.repository,
                        at: passage,
                        onClip: onClip,
                        onStudio: () => openStudio(device),
                      ),
                    )
                  else
                    _Big(
                      tooltip: t('Copy verse'),
                      label: t('Copy'),
                      icon: Icons.copy,
                      onTap: copy,
                    ),
                  _Big(
                    tooltip: mark.bookmarked
                        ? t('Remove bookmark')
                        : t('Bookmark'),
                    label: t('Bookmark'),
                    icon: mark.bookmarked
                        ? Icons.bookmark
                        : Icons.bookmark_border,
                    lit: mark.bookmarked,
                    onTap: () => save(bookmarked: !mark.bookmarked),
                  ),
                  _Big(
                    tooltip: t('Add to a list'),
                    label: t('List'),
                    icon: Icons.playlist_add,
                    onTap: () => showAddToList(
                      context,
                      userData,
                      ListItem(passage.book, passage.chapter, passage.verse!),
                      quote.split('\n— ').last,
                    ),
                  ),
                ],
              ),
            ),
            row([
              IconButton(
                tooltip: userData.isLearning(passage)
                    ? t('Stop learning this verse')
                    : t('Learn by heart'),
                icon: Icon(
                  userData.isLearning(passage)
                      ? Icons.psychology
                      : Icons.psychology_outlined,
                ),
                onPressed: () => userData.isLearning(passage)
                    ? userData.forget(passage)
                    : userData.learn(passage),
              ),
              IconButton(
                tooltip: t('Reflect on this verse'),
                icon: const Icon(Icons.lightbulb_outline),
                onPressed: () async {
                  final written = await showDialog<String>(
                    context: context,
                    builder: (_) => const _ReflectDialog(),
                  );
                  if (written != null && written.isNotEmpty) {
                    final kept = mark.note.trim();
                    save(note: kept.isEmpty ? written : '$kept\n\n$written');
                  }
                },
              ),
              if (onXray != null)
                IconButton(
                  tooltip: t('Verse X-ray'),
                  icon: const Icon(Icons.layers_outlined),
                  onPressed: onXray,
                ),
              if (widget.onKeep case final keep?) ...[
                IconButton(
                  tooltip: t('Pin to wall'),
                  icon: const Icon(Icons.push_pin_outlined),
                  onPressed: () => keep('wall'),
                ),
                IconButton(
                  tooltip: t('Voices'),
                  icon: const Icon(Icons.record_voice_over_outlined),
                  onPressed: () => keep('voices'),
                ),
                IconButton(
                  tooltip: t('Tap card'),
                  icon: const Icon(Icons.nfc),
                  onPressed: () => keep('tap'),
                ),
              ],
              if (SiegeHooks.bible case final bible?)
                AskSiegeButton(
                  from: (
                    ref:
                        '${bible.book(passage.book).code}.${passage.chapter}'
                        '${passage.verse == null ? '' : '.${passage.verse}'}',
                    name: quote.split('\n— ').last,
                  ),
                ),
              if (device != null)
                IconButton(
                  tooltip: t('Copy verse'),
                  icon: const Icon(Icons.copy),
                  onPressed: copy,
                ),
              if (device != null && onClip != null)
                IconButton(
                  tooltip: t('Clip that'),
                  icon: const Icon(Icons.movie_creation_outlined),
                  onPressed: onClip,
                ),
              if (device != null)
                IconButton(
                  tooltip: t('Verse art'),
                  icon: const Icon(Icons.image_outlined),
                  onPressed: () => openStudio(device),
                ),
            ]),
          ],
        );
      },
    );
  }
}

/// One of the four large buttons: an icon over its name.
class _Big extends StatelessWidget {
  const _Big({
    required this.tooltip,
    required this.label,
    required this.icon,
    required this.onTap,
    this.lit = false,
  });

  final String tooltip;
  final String label;
  final IconData icon;
  final VoidCallback onTap;
  final bool lit;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Expanded(
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 4),
        child: Tooltip(
          message: tooltip,
          child: Material(
            color: lit ? scheme.primaryContainer : scheme.surfaceContainerHigh,
            borderRadius: BorderRadius.circular(14),
            child: InkWell(
              borderRadius: BorderRadius.circular(14),
              onTap: onTap,
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: 10),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(icon, color: scheme.primary),
                    const SizedBox(height: 4),
                    MediaQuery.withClampedTextScaling(
                      maxScaleFactor: 1.3,
                      child: Text(
                        label,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontSize: 12.5),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Three questions to think a verse through. What is written is returned as
/// text to add to the verse's note, headed by the date.
class _ReflectDialog extends StatefulWidget {
  const _ReflectDialog();

  @override
  State<_ReflectDialog> createState() => _ReflectDialogState();
}

class _ReflectDialogState extends State<_ReflectDialog> {
  static List<String> get questions => [
    t('What does this say about God?'),
    t('What does it say about people?'),
    t('What will I do about it?'),
  ];
  final answers = [for (final _ in questions) TextEditingController()];

  @override
  void dispose() {
    for (final answer in answers) {
      answer.dispose();
    }
    super.dispose();
  }

  String get _text {
    final now = DateTime.now();
    final date =
        '${now.year}-${'${now.month}'.padLeft(2, '0')}-'
        '${'${now.day}'.padLeft(2, '0')}';
    final lines = [
      for (final (index, question) in questions.indexed)
        if (answers[index].text.trim().isNotEmpty)
          '$question ${answers[index].text.trim()}',
    ];
    return lines.isEmpty
        ? ''
        : '${fill(t('Reflection, {date}'), {'date': date})}\n${lines.join('\n')}';
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: Text(t('Reflect')),
      content: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            for (final (index, question) in questions.indexed)
              Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: TextField(
                  controller: answers[index],
                  minLines: 1,
                  maxLines: 4,
                  textCapitalization: TextCapitalization.sentences,
                  decoration: InputDecoration(labelText: question),
                ),
              ),
          ],
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(context),
          child: Text(t('Cancel')),
        ),
        FilledButton(
          onPressed: () => Navigator.pop(context, _text),
          child: Text(t('Add to my note')),
        ),
      ],
    );
  }
}

class _NoteDialog extends StatefulWidget {
  const _NoteDialog({
    required this.note,
    required this.folder,
    required this.folders,
  });

  final String note;
  final String folder;

  /// The folders already in use, offered to choose from.
  final List<String> folders;

  @override
  State<_NoteDialog> createState() => _NoteDialogState();
}

class _NoteDialogState extends State<_NoteDialog> {
  late final note = TextEditingController(text: widget.note);
  late final folder = TextEditingController(text: widget.folder);

  @override
  void dispose() {
    note.dispose();
    folder.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: Text(t('Note')),
      content: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            TextField(
              controller: note,
              autofocus: true,
              minLines: 3,
              maxLines: 8,
            ),
            const SizedBox(height: 8),
            TextField(
              controller: folder,
              textCapitalization: TextCapitalization.sentences,
              decoration: InputDecoration(labelText: t('Folder (optional)')),
              onChanged: (_) => setState(() {}),
            ),
            if (widget.folders.isNotEmpty)
              Wrap(
                spacing: 6,
                children: [
                  for (final each in widget.folders)
                    ChoiceChip(
                      label: Text(each),
                      selected: folder.text == each,
                      onSelected: (chosen) =>
                          setState(() => folder.text = chosen ? each : ''),
                    ),
                ],
              ),
          ],
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: Text(t('Cancel')),
        ),
        TextButton(
          onPressed: () => Navigator.of(context).pop((note.text, folder.text)),
          child: Text(t('Save')),
        ),
      ],
    );
  }
}
