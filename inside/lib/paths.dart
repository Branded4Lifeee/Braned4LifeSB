import 'package:flutter/material.dart';

import 'bible.dart';
import 'journal.dart';
import 'look.dart';
import 'read.dart';

class PathsPage extends StatelessWidget {
  const PathsPage({super.key});

  @override
  Widget build(BuildContext context) {
    final inside = Inside.of(context);
    return SafeArea(
      child: ListenableBuilder(
        listenable: inside.keep,
        builder: (context, _) => ListView(
          padding: const EdgeInsets.only(top: 28, bottom: 24),
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 0, 20, 6),
              child: Text('Paths', style: title(40)),
            ),
            const Padding(
              padding: EdgeInsets.fromLTRB(20, 0, 20, 20),
              child: Text(
                'A verse, a few words and one thing to do. Go at your own pace. Miss a day and nothing is lost.',
                style: quiet,
              ),
            ),
            for (final path in inside.paths)
              Slab(
                name: path.title,
                under: path.about,
                share: switch (inside.keep.step(path.id)) {
                  null => null,
                  final at => (at + 1) / path.steps.length,
                },
                onTap: () => openPath(context, path),
              ),
          ],
        ),
      ),
    );
  }
}

Future<void> openPath(BuildContext context, Path path) => Navigator.of(
  context,
).push(MaterialPageRoute<void>(builder: (_) => StepPage(path: path)));

class StepPage extends StatefulWidget {
  const StepPage({super.key, required this.path});

  final Path path;

  @override
  State<StepPage> createState() => _StepPageState();
}

class _StepPageState extends State<StepPage> {
  int? _at;

  @override
  Widget build(BuildContext context) {
    final inside = Inside.of(context);
    final path = widget.path;
    final at = _at ??= inside.keep.step(path.id) ?? 0;
    final step = path.steps[at];
    final place = inside.bible.place(step.ref);
    final last = at == path.steps.length - 1;
    void go(int to) {
      inside.keep.setStep(path.id, to);
      setState(() => _at = to);
    }

    return Scaffold(
      appBar: AppBar(
        title: Text(path.title),
        actions: [
          PopupMenuButton<int>(
            tooltip: 'Go to another',
            icon: const Icon(Icons.format_list_numbered),
            onSelected: go,
            itemBuilder: (_) => [
              for (final (i, step) in path.steps.indexed)
                PopupMenuItem(
                  value: i,
                  child: Text(
                    '${i + 1}. ${step.title ?? inside.bible.place(step.ref)}',
                  ),
                ),
            ],
          ),
        ],
      ),
      body: ListView(
        key: ValueKey(at),
        padding: const EdgeInsets.only(bottom: 32),
        children: [
          Scene(
            art: path.art,
            height: 260,
            children: [
              Text(
                '${path.each} ${at + 1} of ${path.steps.length}',
                style: const TextStyle(
                  color: gold,
                  fontWeight: FontWeight.w700,
                ),
              ),
              if (step.title case final name?)
                Padding(
                  padding: const EdgeInsets.only(top: 6),
                  child: Text(name, style: title(36)),
                ),
            ],
          ),
          if (at == 0 && path.first.isNotEmpty)
            Container(
              margin: const EdgeInsets.fromLTRB(20, 16, 20, 0),
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: const Color(0xFF3A1D10),
                borderRadius: BorderRadius.circular(14),
              ),
              child: Text(
                path.first,
                style: const TextStyle(fontSize: 17, height: 1.5),
              ),
            ),
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 20, 20, 0),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  inside.bible.verse(place),
                  style: const TextStyle(
                    fontFamily: 'Spectral',
                    fontSize: 23,
                    height: 1.45,
                  ),
                ),
                TextButton(
                  style: TextButton.styleFrom(padding: EdgeInsets.zero),
                  onPressed: () => openPlace(context, place),
                  child: Text('$place'),
                ),
                const SizedBox(height: 12),
                Text(
                  step.text,
                  style: const TextStyle(fontSize: 18, height: 1.55),
                ),
                const SizedBox(height: 24),
                if (step.ask case final ask?)
                  Text(
                    ask,
                    style: title(22).copyWith(color: gold, height: 1.25),
                  ),
                const SizedBox(height: 14),
                Answer(id: '${path.id}/$at'),
                const SizedBox(height: 24),
                Row(
                  children: [
                    if (at > 0)
                      Expanded(
                        child: OutlinedButton(
                          style: OutlinedButton.styleFrom(
                            minimumSize: const Size(64, 52),
                          ),
                          onPressed: () => go(at - 1),
                          child: const Text('Back'),
                        ),
                      ),
                    if (at > 0) const SizedBox(width: 12),
                    Expanded(
                      child: FilledButton(
                        onPressed: () =>
                            last ? Navigator.of(context).pop() : go(at + 1),
                        child: Text(
                          last ? 'Finish' : 'Next ${path.each.toLowerCase()}',
                        ),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
