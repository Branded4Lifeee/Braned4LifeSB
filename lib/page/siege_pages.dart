/// The three pages where Siege can take over: interview the witness, the verse
/// detective and the thread puller. Each works on its own without Siege.
library;

import 'dart:math';

import 'package:flutter/material.dart';

import '../data/bible_repository.dart';
import '../data/refs.dart';
import '../i18n/i18n.dart';
import '../moments/say.dart';
import '../moments/stage.dart';
import '../ui/cards.dart';
import '../ui/film.dart';
import '../ui/gallery.dart';
import 'aside_sheet.dart';
import 'page.dart';
import 'pages.dart';

const _side = EdgeInsets.fromLTRB(16, 0, 16, 32);

/// The words worth looking for in what was typed, without endings that change.
List<String> _terms(String text, int least) => [
  for (final match in RegExp("[a-z’']+").allMatches(text.toLowerCase()))
    if (match[0]!.length > least)
      match[0]!.length > 4 && match[0]!.endsWith('s')
          ? match[0]!.substring(0, match[0]!.length - 1)
          : match[0]!,
];

String _refOf(BibleRepository repository, Passage at) =>
    '${repository.book(at.book).code} ${at.chapter}:${at.verse}';

/// Siege answers as Peter or Ruth, with only what the Bible records from or
/// about them. Under it, everything they really say.
class WitnessPage extends StatelessWidget {
  const WitnessPage({
    super.key,
    required this.repository,
    required this.reading,
  });

  final BibleRepository repository;
  final Reading reading;

  @override
  Widget build(BuildContext context) => GalleryScaffold(
    title: t('Interview the witness'),
    body: SingleChildScrollView(
      padding: _side,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          PageIntro(
            t(
              'Choose someone who was there. Siege, an AI, answers for them with only what the Bible records, and gives the verse each time.',
            ),
          ),
          CardGrid(
            padding: EdgeInsets.zero,
            children: [
              for (final witness in reading.witnesses)
                CardTile(
                  title: witness.name,
                  under: fill(t('Speaks in {n} verses'), {'n': witness.verses}),
                  onTap: () => openOver(
                    context,
                    _Interview(repository, reading, witness),
                  ),
                ),
            ],
          ),
        ],
      ),
    ),
  );
}

class _Interview extends StatefulWidget {
  const _Interview(this.repository, this.reading, this.witness);

  final BibleRepository repository;
  final Reading reading;
  final Witness witness;

  @override
  State<_Interview> createState() => _InterviewState();
}

class _InterviewState extends State<_Interview> {
  final _question = TextEditingController();
  late final _said = [
    for (final at in widget.repository.page.saidBy(widget.witness.voice))
      (at, widget.repository.verseText(at)),
  ];

  @override
  void dispose() {
    _question.dispose();
    super.dispose();
  }

  /// The question picks out the verses that share its words, best first.
  List<Passage> get _found {
    final terms = _terms(_question.text, 3);
    int score(String text) {
      final low = text.toLowerCase();
      return terms.where(low.contains).length;
    }

    final hits = [
      for (final (at, text) in _said)
        if (score(text) case final n when n > 0) (at, n),
    ]..sort((a, b) => b.$2 - a.$2);
    return hits.isEmpty
        ? [for (final (at, _) in _said) at]
        : [for (final (at, _) in hits) at];
  }

  void _ask(String question) {
    if (question.trim().isEmpty) return;
    FocusScope.of(context).unfocus();
    askSiegeThis(
      context,
      widget.reading
          .siege('witness')
          .replaceAll('{who}', widget.witness.name)
          .replaceFirst('{words}', question.trim()),
    );
  }

  @override
  Widget build(BuildContext context) => ValueListenableBuilder(
    valueListenable: _question,
    builder: (context, _, _) {
      final found = _found;
      return GalleryScaffold(
        title: widget.witness.name,
        body: ListView.builder(
          padding: _side,
          itemCount: found.length + 1,
          itemBuilder: (context, i) => i > 0
              ? Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: VerseWords(
                    _refOf(widget.repository, found[i - 1]),
                    repository: widget.repository,
                  ),
                )
              : Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    WithSiege(
                      builder: (context, {required busy}) => Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          AskField(
                            controller: _question,
                            hint: t('Your question'),
                            button: t('Ask'),
                            enabled: !busy,
                            onAsk: () => _ask(_question.text),
                          ),
                          const SizedBox(height: 12),
                          Wrap(
                            spacing: 8,
                            children: [
                              for (final question in [
                                t('What did you see?'),
                                t('What were you afraid of?'),
                                t('What do you wish you had done?'),
                                // Only those of the New Testament met him.
                                if (_said.firstOrNull case (
                                  final at,
                                  _,
                                ) when at.book > 54)
                                  t('What was Jesus like?'),
                              ])
                                ActionChip(
                                  label: Text(question),
                                  onPressed: busy ? null : () => _ask(question),
                                ),
                            ],
                          ),
                          const SizedBox(height: 20),
                        ],
                      ),
                    ),
                    Text(
                      t('In their own words'),
                      style: galleryTitle(context, 22),
                    ),
                    const SizedBox(height: 14),
                  ],
                ),
        ),
      );
    },
  );
}

/// Words that say nothing about the verse, and words this Bible says another
/// way. The website has the same (lib/page/pages/Detective.svelte).
const _empty = {
  'something', 'someone', 'about', 'getting', 'verse', 'bible', 'thing',
  'where', 'that', 'the', 'like', 'says', 'said', 'say', //
};
const _other = {
  'tired': 'weary',
  'scared': 'afraid',
  'worry': 'anxious',
  'worried': 'anxious',
  'happy': 'joy',
  'sad': 'sorrow',
  'kid': 'children',
  'forever': 'eternal',
};

Set<String> _clues(String text) => {
  for (final term in _terms(text, 2))
    if (!_empty.contains(term)) ...[term, ?_other[term]],
}.take(10).toSet();

typedef _Suspect = ({Passage at, String voice});

/// Say what you half remember. Verses that share your words come up at once,
/// two questions narrow them, and Siege can take over.
class DetectivePage extends StatefulWidget {
  const DetectivePage({
    super.key,
    required this.repository,
    required this.reading,
  });

  final BibleRepository repository;
  final Reading reading;

  @override
  State<DetectivePage> createState() => _DetectivePageState();
}

class _DetectivePageState extends State<DetectivePage> {
  final _words = TextEditingController();
  List<_Suspect>? _suspects;
  var _looking = false;
  String? _part;
  String? _who;

  @override
  void dispose() {
    _words.dispose();
    super.dispose();
  }

  Future<void> _look() async {
    FocusScope.of(context).unfocus();
    setState(() {
      _looking = true;
      _part = null;
      _who = null;
    });
    final repository = widget.repository;
    // Any verse with some of the words counts, and rare words count for more.
    final score = <(int, int, int), double>{};
    for (final term in _clues(_words.text)) {
      // A breath between words, so that the page keeps moving.
      await Future<void>.delayed(const Duration(milliseconds: 16));
      if (!mounted) return;
      final found = repository.find(
        term,
        limit: 40000,
        where: (b) => b.id <= 39 || (b.id >= 55 && b.id <= 81),
      );
      final weight = log(31200 / (1 + found.total));
      for (final each in found.results) {
        final at = (each.target.book, each.target.chapter, each.target.verse!);
        score[at] = (score[at] ?? 0) + weight;
      }
    }
    final best = score.entries.toList()
      ..sort((a, b) => b.value.compareTo(a.value));
    final voices = repository.page.voices;
    final suspects = [
      for (final MapEntry(key: (book, chapter, verse)) in best.take(60))
        (
          at: Passage(book, chapter, verse),
          voice:
              voices[repository.page
                      .facts(book, chapter)
                      .said
                      .where((s) => s.verse == verse)
                      .firstOrNull
                      ?.voice]
                  ?.kind ??
              '',
        ),
    ];
    setState(() {
      _suspects = suspects;
      _looking = false;
    });
  }

  bool _fits(_Suspect s) =>
      switch (_part) {
        'old' => s.at.book < 55,
        'gospels' => s.at.book > 54 && s.at.book < 59,
        'new' => s.at.book > 58,
        _ => true,
      } &&
      switch (_who) {
        null => true,
        'x' => s.voice != 'g' && s.voice != 'j',
        final kind => s.voice == kind,
      };

  Widget _choice(
    String question,
    List<(String, String)> answers,
    String? chosen,
    ValueChanged<String?> choose,
  ) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      const SizedBox(height: 12),
      Text(question, style: proseOf(context)),
      Wrap(
        spacing: 8,
        children: [
          for (final (key, name) in answers)
            ChoiceChip(
              label: Text(name),
              selected: chosen == key,
              onSelected: (on) => setState(() => choose(on ? key : null)),
            ),
        ],
      ),
    ],
  );

  @override
  Widget build(BuildContext context) {
    final left = _suspects?.where(_fits).toList();
    return GalleryScaffold(
      title: t('Verse detective'),
      body: ListView(
        padding: _side,
        children: [
          PageIntro(
            t(
              'Type whatever you remember, even if it is wrong. “Something about eagles and not getting tired.”',
            ),
          ),
          TextField(
            controller: _words,
            minLines: 3,
            maxLines: 5,
            maxLength: 400,
            style: proseOf(context),
            decoration: InputDecoration(
              hintText: t('What you remember'),
              counterText: '',
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(20),
              ),
            ),
          ),
          const SizedBox(height: 10),
          ValueListenableBuilder(
            valueListenable: _words,
            builder: (context, typed, _) => FilledButton(
              style: FilledButton.styleFrom(
                minimumSize: const Size.fromHeight(56),
              ),
              onPressed: _looking || typed.text.trim().isEmpty ? null : _look,
              child: Text(_looking ? t('Looking…') : t('Start looking')),
            ),
          ),
          if (left != null) ...[
            const SizedBox(height: 26),
            Text(
              fill(t('{n} suspects'), {'n': left.length}),
              style: galleryTitle(context, 24),
            ),
            _choice(
              t('Where do you think it was?'),
              [
                ('old', t('Old Testament')),
                ('gospels', t('The Gospels')),
                ('new', t('After the Gospels')),
              ],
              _part,
              (part) => _part = part,
            ),
            _choice(
              t('Who was speaking?'),
              [('g', t('God')), ('j', t('Jesus')), ('x', t('Someone else'))],
              _who,
              (who) => _who = who,
            ),
            const SizedBox(height: 14),
            WithSiege(
              builder: (context, {required busy}) => CardTile(
                icon: Icons.forum_outlined,
                title: t('Hand the case to Siege'),
                under: t(
                  'It asks you one question at a time until it is found',
                ),
                onTap: busy
                    ? null
                    : () => askSiegeThis(
                        context,
                        widget.reading
                            .siege('detective')
                            .replaceFirst('{words}', _words.text.trim()),
                      ),
              ),
            ),
            const SizedBox(height: 18),
            if (left.isEmpty)
              Text(
                t(
                  'Nothing fits. Take one of your answers away, or try other words.',
                ),
                style: proseOf(context),
              ),
            for (final suspect in left.take(12))
              Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: VerseWords(
                  _refOf(widget.repository, suspect.at),
                  repository: widget.repository,
                ),
              ),
          ],
        ],
      ),
    );
  }
}

/// One theme drawn through the arcs of the whole Bible, Genesis at the left
/// and Revelation at the right, step by step.
class ThreadPage extends StatefulWidget {
  const ThreadPage({
    super.key,
    required this.repository,
    required this.reading,
  });

  final BibleRepository repository;
  final Reading reading;

  @override
  State<ThreadPage> createState() => _ThreadPageState();
}

class _ThreadPageState extends State<ThreadPage> {
  final _own = TextEditingController();
  final _scroll = ScrollController();
  var _which = 0;
  var _step = 0;

  /// Where each book begins, in chapters of the 66 books, and how many there
  /// are.
  late final (Map<int, int>, int) _line = () {
    final start = <int, int>{};
    var n = 0;
    for (final b in widget.repository.books) {
      if (b.id > 39 && b.id < 55 || b.id > 81) continue;
      start[b.id] = n;
      n += b.chapters;
    }
    return (start, n);
  }();

  @override
  void dispose() {
    _own.dispose();
    _scroll.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final (_, refs) = widget.reading.threads[_which];
    final (start, all) = _line;
    final dots = [
      for (final ref in refs)
        if (resolveRef(widget.repository, ref) case final at?)
          ((start[at.book] ?? 0) + at.chapter) / all,
    ];
    return GalleryScaffold(
      title: t('The thread puller'),
      body: ListView(
        controller: _scroll,
        padding: _side,
        children: [
          PageIntro(
            t(
              'Pull one thread and see where it runs, from the first garden to the last.',
            ),
          ),
          Wrap(
            spacing: 8,
            children: [
              for (final (i, (title, _)) in widget.reading.threads.indexed)
                ChoiceChip(
                  label: Text(title),
                  selected: i == _which,
                  onSelected: (_) => setState(() {
                    _which = i;
                    _step = 0;
                  }),
                ),
            ],
          ),
          const SizedBox(height: 14),
          ExcludeSemantics(
            child: AspectRatio(
              aspectRatio: 1000 / 340,
              child: TweenAnimationBuilder<double>(
                key: ValueKey(_which),
                tween: Tween(begin: filmMotion(context) ? 0 : 1, end: 1),
                duration: const Duration(milliseconds: 1300),
                curve: Curves.easeOutCubic,
                builder: (context, pulled, _) =>
                    CustomPaint(painter: _ArcsPainter(dots, _step, pulled)),
              ),
            ),
          ),
          const SizedBox(height: 14),
          SoftCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  fill(t('{n} of {all}'), {'n': _step + 1, 'all': refs.length}),
                  style: quietOf(context),
                ),
                const SizedBox(height: 8),
                VerseWords(
                  refs[_step],
                  repository: widget.repository,
                  big: true,
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    OutlinedButton(
                      style: OutlinedButton.styleFrom(
                        minimumSize: const Size(88, 52),
                      ),
                      onPressed: _step == 0
                          ? null
                          : () => setState(() => _step--),
                      child: Text(t('Back')),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: FilledButton(
                        style: FilledButton.styleFrom(
                          minimumSize: const Size.fromHeight(52),
                        ),
                        onPressed: _step == refs.length - 1
                            ? null
                            : () => setState(() => _step++),
                        child: Text(t('Pull')),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(height: 10),
          Wrap(
            children: [
              for (final (i, ref) in refs.indexed)
                TextButton(
                  style: TextButton.styleFrom(
                    foregroundColor: i == _step
                        ? scheme.primary
                        : scheme.onSurfaceVariant,
                  ),
                  onPressed: () {
                    setState(() => _step = i);
                    _scroll.jumpTo(0);
                  },
                  child: Text(placed(widget.repository, ref)),
                ),
            ],
          ),
          WithSiege(
            builder: (context, {required busy}) => Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const SizedBox(height: 18),
                Text(t('Any theme'), style: galleryTitle(context, 22)),
                const SizedBox(height: 10),
                AskField(
                  controller: _own,
                  hint: t('Salt, dreams, left-handed people…'),
                  button: t('Trace it'),
                  enabled: !busy,
                  onAsk: () {
                    if (_own.text.trim().isEmpty) return;
                    FocusScope.of(context).unfocus();
                    askSiegeThis(
                      context,
                      widget.reading
                          .siege('thread')
                          .replaceFirst('{topic}', _own.text.trim()),
                    );
                  },
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _ArcsPainter extends CustomPainter {
  const _ArcsPainter(this.dots, this.step, this.pulled);

  /// Places along the Bible, 0 to 1.
  final List<double> dots;
  final int step;

  /// How far the thread has been drawn, 0 to 1.
  final double pulled;

  @override
  void paint(Canvas canvas, Size size) {
    final box = RRect.fromRectAndRadius(
      Offset.zero & size,
      const Radius.circular(20),
    );
    canvas
      ..clipRRect(box)
      ..drawRRect(box, Paint()..color = const Color(0xFF0B1330));
    final foot = size.height * 0.92;
    double x(double at) => 14 + at * (size.width - 28);
    final line = Paint()..style = PaintingStyle.stroke;
    Path arc(double a, double b) {
      final wide = (b - a).abs() / 2;
      final tall = min(size.height * 0.84, wide + 9);
      return Path()..addArc(
        Rect.fromCenter(
          center: Offset((a + b) / 2, foot),
          width: wide * 2,
          height: tall * 2,
        ),
        b > a ? pi : 0,
        b > a ? pi : -pi,
      );
    }

    line.color = const Color(0x2172AEFF);
    for (var i = 0; i < 40; i++) {
      canvas.drawPath(
        arc(x(i * 137 % 900 / 940), x((40 + i * 337 % 900) / 940)),
        line,
      );
    }
    const gold = Color(0xFFE6BD62);
    for (var i = 0; i + 1 < dots.length; i++) {
      final done = i < step;
      final out = (pulled * (dots.length + 2) - i).clamp(0.0, 1.0);
      if (out == 0) continue;
      for (final metric in arc(x(dots[i]), x(dots[i + 1])).computeMetrics()) {
        canvas.drawPath(
          metric.extractPath(0, metric.length * out),
          line
            ..strokeWidth = done ? 2.4 : 1.4
            ..color = gold.withValues(alpha: done ? 1 : 0.35),
        );
      }
    }
    for (final (i, dot) in dots.indexed) {
      canvas.drawCircle(
        Offset(x(dot), foot),
        i == step ? 5 : 3,
        Paint()..color = i == step ? const Color(0xFFFFFFFF) : gold,
      );
    }
  }

  @override
  bool shouldRepaint(_ArcsPainter old) =>
      old.step != step || old.pulled != pulled || old.dots != dots;
}
