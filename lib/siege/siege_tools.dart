/// Four ready-made questions for Siege: each asks for the one thing it needs,
/// then sends it as an ordinary question. The wording is in
/// assets/moments.json, shared with the website.
library;

import 'package:flutter/material.dart';

import '../i18n/i18n.dart';
import '../moments/moments.dart';
import '../ui/cards.dart';
import '../ui/gallery.dart';

typedef SiegeTool = ({
  String id,
  String title,
  String under,
  String ask,
  IconData icon,
});

final List<SiegeTool> siegeTools = [
  (
    id: 'four',
    title: msg('Explain it four ways'),
    under: msg('For a child, a new believer, a skeptic and a pastor'),
    ask: msg('A verse or passage, such as Romans 8:28'),
    icon: Icons.groups_outlined,
  ),
  (
    id: 'inbible',
    title: msg('Is that in the Bible?'),
    under: msg('Check a saying, and find the real verse'),
    ask: msg('The saying, as you heard it'),
    icon: Icons.fact_check_outlined,
  ),
  (
    id: 'differ',
    title: msg('Where Christians differ'),
    under: msg('The main views, side by side and fair'),
    ask: msg('A topic'),
    icon: Icons.balance_outlined,
  ),
  (
    id: 'stress',
    title: msg('Sermon stress test'),
    under: msg('Find the weak spots before Sunday'),
    ask: msg('Paste your sermon notes'),
    icon: Icons.construction_outlined,
  ),
];

/// The question to send for what was typed.
String siegeQuestion(Moments moments, SiegeTool tool, String words) => moments
    .siegeAsk(tool.id)
    .replaceFirstMapped(RegExp(r'\{\w+\}'), (_) => words.trim());

/// Closes with the question to ask.
class SiegeToolPage extends StatefulWidget {
  const SiegeToolPage({
    super.key,
    required this.tool,
    required this.moments,
    this.about = '',
  });

  final SiegeTool tool;
  final Moments moments;

  /// The passage Siege was opened from.
  final String about;

  @override
  State<SiegeToolPage> createState() => _SiegeToolPageState();
}

class _SiegeToolPageState extends State<SiegeToolPage> {
  late final _words = TextEditingController(
    text: widget.tool.id == 'four' ? widget.about : '',
  );

  @override
  void dispose() {
    _words.dispose();
    super.dispose();
  }

  void _go() {
    if (_words.text.trim().isEmpty) return;
    Navigator.of(
      context,
    ).pop(siegeQuestion(widget.moments, widget.tool, _words.text));
  }

  @override
  Widget build(BuildContext context) {
    final tool = widget.tool;
    final long = tool.id == 'stress';
    return GalleryScaffold(
      title: t(tool.title),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 0, 16, 32),
        children: [
          Text(
            t(tool.under),
            style: TextStyle(
              fontSize: 16,
              color: Theme.of(context).colorScheme.onSurfaceVariant,
            ),
          ),
          const SizedBox(height: 16),
          TextField(
            controller: _words,
            minLines: long ? 8 : 1,
            maxLines: long ? 14 : 3,
            maxLength: long ? 3400 : 300,
            onSubmitted: long ? null : (_) => _go(),
            decoration: InputDecoration(
              counterText: '',
              hintText: t(tool.ask),
              border: const OutlineInputBorder(),
            ),
          ),
          if (tool.id == 'differ') ...[
            const SizedBox(height: 12),
            Wrap(
              spacing: 8,
              children: [
                for (final topic in widget.moments.siegeTopics)
                  ActionChip(
                    label: Text(topic),
                    onPressed: () => _words.text = topic,
                  ),
              ],
            ),
          ],
          const SizedBox(height: 16),
          ListenableBuilder(
            listenable: _words,
            builder: (context, _) => FilledButton(
              onPressed: _words.text.trim().isEmpty ? null : _go,
              child: Text(t('Ask Siege')),
            ),
          ),
        ],
      ),
    );
  }
}

/// The four as cards, for Siege's welcome.
class SiegeToolCards extends StatelessWidget {
  const SiegeToolCards({super.key, required this.onQuestion, this.about = ''});

  final ValueChanged<String> onQuestion;
  final String about;

  @override
  Widget build(BuildContext context) => CardGrid(
    padding: EdgeInsets.zero,
    children: [
      for (final tool in siegeTools)
        CardTile(
          icon: tool.icon,
          title: t(tool.title),
          under: t(tool.under),
          onTap: () async {
            final moments = await Moments.load();
            if (!context.mounted) return;
            final question = await Navigator.of(context).push<String>(
              MaterialPageRoute(
                builder: (_) =>
                    SiegeToolPage(tool: tool, moments: moments, about: about),
              ),
            );
            if (question != null) onQuestion(question);
          },
        ),
    ],
  );
}
