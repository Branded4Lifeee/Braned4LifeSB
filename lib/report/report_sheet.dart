/// The "Something's wrong" sheet: everything that will be sent is on it.
library;

import 'dart:async';
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';

import '../i18n/i18n.dart';
import '../messages/messages_screen.dart' show errorText;
import 'problems.dart';

/// Opens the sheet. A page that failed asks for [shot], a picture of itself.
Future<void> openReport(
  BuildContext context, {
  String? page,
  bool shot = false,
}) async {
  final picture = shot ? await Problems.shot() : null;
  if (!context.mounted) return;
  await showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    showDragHandle: true,
    useSafeArea: true,
    builder: (_) => ReportSheet(page: page ?? Problems.page, shot: picture),
  );
}

/// The button on a page that did not load.
class SomethingWrong extends StatelessWidget {
  const SomethingWrong({super.key, this.page});

  final String? page;

  @override
  Widget build(BuildContext context) => OutlinedButton(
    onPressed: () => unawaited(openReport(context, page: page, shot: true)),
    child: Text(t('Something’s wrong')),
  );
}

class ReportSheet extends StatefulWidget {
  const ReportSheet({super.key, required this.page, this.shot});

  final String page;
  final Uint8List? shot;

  @override
  State<ReportSheet> createState() => _ReportSheetState();
}

class _ReportSheetState extends State<ReportSheet> {
  final words = TextEditingController();
  late Uint8List? shot = widget.shot;
  final errors = Problems.last();
  bool withErrors = true;
  bool busy = false;
  bool sent = false;
  String problem = '';

  @override
  void dispose() {
    words.dispose();
    super.dispose();
  }

  Future<void> _pick() async {
    try {
      final file = await ImagePicker().pickImage(
        source: ImageSource.gallery,
        maxWidth: 1600,
        maxHeight: 1600,
        imageQuality: 80,
      );
      final bytes = await file?.readAsBytes();
      if (bytes != null && mounted) setState(() => shot = bytes);
    } on Object {
      if (mounted) {
        setState(() => problem = t('That picture could not be opened.'));
      }
    }
  }

  Future<void> _send() async {
    setState(() {
      busy = true;
      problem = '';
    });
    try {
      await Problems.send(
        page: widget.page,
        phone: Problems.phone(MediaQuery.sizeOf(context)),
        words: words.text.trim(),
        errors: withErrors ? errors : const [],
        shot: shot,
      );
      if (mounted) setState(() => sent = true);
    } on Object catch (e) {
      if (mounted) setState(() => problem = errorText(e));
    }
    if (mounted) setState(() => busy = false);
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final title = theme.textTheme.headlineMedium?.copyWith(
      fontFamily: 'Spectral',
    );
    final soft = TextStyle(color: theme.colorScheme.onSurfaceVariant);
    Widget line(String name, String value) => Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(width: 110, child: Text(name, style: soft)),
          Expanded(child: Text(value)),
        ],
      ),
    );
    return SingleChildScrollView(
      padding: EdgeInsets.fromLTRB(
        20,
        0,
        20,
        24 + MediaQuery.viewInsetsOf(context).bottom,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: sent
            ? [
                Text(t('Thank you'), style: title),
                const SizedBox(height: 8),
                Text(t('Your report arrived. We read every one.')),
                const SizedBox(height: 20),
                FilledButton(
                  onPressed: () => Navigator.of(context).pop(),
                  child: Text(t('Close')),
                ),
              ]
            : [
                Text(t('Something’s wrong'), style: title),
                const SizedBox(height: 14),
                TextField(
                  controller: words,
                  minLines: 3,
                  maxLines: 6,
                  maxLength: 1000,
                  textCapitalization: TextCapitalization.sentences,
                  decoration: InputDecoration(
                    labelText: t('What happened?'),
                    hintText: t('I tapped Listen and nothing played'),
                    alignLabelWithHint: true,
                    counterText: '',
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(18),
                    ),
                  ),
                ),
                const SizedBox(height: 12),
                if (shot case final bytes?) ...[
                  Center(
                    child: ClipRRect(
                      borderRadius: BorderRadius.circular(14),
                      child: Image.memory(
                        bytes,
                        height: 240,
                        semanticLabel: t('The picture you chose'),
                      ),
                    ),
                  ),
                  TextButton(
                    onPressed: () => setState(() => shot = null),
                    child: Text(t('Remove the picture')),
                  ),
                ] else
                  OutlinedButton.icon(
                    onPressed: _pick,
                    icon: const Icon(Icons.add_photo_alternate_outlined),
                    label: Text(t('Add a screenshot (if you like)')),
                  ),
                const SizedBox(height: 18),
                Text(
                  t('This is all that is sent'),
                  style: theme.textTheme.titleMedium,
                ),
                const SizedBox(height: 8),
                Container(
                  padding: const EdgeInsets.fromLTRB(14, 12, 14, 4),
                  decoration: BoxDecoration(
                    color: theme.colorScheme.surfaceContainerHighest,
                    borderRadius: BorderRadius.circular(16),
                  ),
                  child: Column(
                    children: [
                      line(t('Page'), widget.page),
                      line(t('Version'), Problems.version),
                      line(
                        t('Your device'),
                        Problems.phone(MediaQuery.sizeOf(context)),
                      ),
                      if (withErrors && errors.isNotEmpty)
                        line(
                          t('Last errors'),
                          errors.map((e) => e.split('\n').first).join('\n'),
                        ),
                    ],
                  ),
                ),
                if (errors.isNotEmpty)
                  SwitchListTile(
                    contentPadding: EdgeInsets.zero,
                    title: Text(t('Send the last errors too')),
                    value: withErrors,
                    onChanged: (on) => setState(() => withErrors = on),
                  ),
                const SizedBox(height: 8),
                Text(
                  t(
                    'No name, notes, prayers or messages go with it, unless they are in your words or your picture.',
                  ),
                  style: soft,
                ),
                if (problem.isNotEmpty) ...[
                  const SizedBox(height: 8),
                  Text(
                    problem,
                    style: TextStyle(color: theme.colorScheme.error),
                  ),
                ],
                const SizedBox(height: 14),
                ListenableBuilder(
                  listenable: words,
                  builder: (context, _) => FilledButton(
                    onPressed:
                        busy ||
                            (words.text.trim().isEmpty &&
                                shot == null &&
                                (!withErrors || errors.isEmpty))
                        ? null
                        : _send,
                    child: Text(t('Send')),
                  ),
                ),
              ],
      ),
    );
  }
}
