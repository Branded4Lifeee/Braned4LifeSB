/// The Listen room's pages that say things a line at a time: echo reading,
/// the original first, pray it with me, bedtime theater, the daily drop,
/// one-minute answers and the hymn finder.
library;

import 'package:flutter/material.dart' hide Step;

import '../data/bible_repository.dart';
import '../data/refs.dart';
import '../i18n/i18n.dart';
import '../moments/say.dart';
import '../moments/stage.dart';
import '../settings.dart';
import '../siege/siege_service.dart';
import '../stories/story_data.dart';
import '../today/devotional.dart';
import '../ui/cards.dart';
import '../voice/original_speech.dart';
import 'listen_pages.dart';
import 'listening.dart';
import 'scenes.dart';
import 'telling.dart';

/// The locale of the menus, for what is said in their language.
String? get _locale => const {
  'es': 'es-ES',
  'de': 'de-DE',
  'fr': 'fr-FR',
  'it': 'it-IT',
  'vi': 'vi-VN',
}[Menus.code];

/// Opens the room where [steps] are said.
void tell(
  BuildContext context, {
  required String label,
  required String title,
  required List<Step> steps,
  Levels? beds,
  double speed = 1,
  double gap = 0.25,
  bool night = false,
  Widget? before,
}) => Navigator.of(context).push(
  MaterialPageRoute<void>(
    fullscreenDialog: true,
    builder: (_) => ToldPage(
      label: label,
      title: title,
      steps: steps,
      beds: beds,
      speed: speed,
      gap: gap,
      night: night,
      before: before,
    ),
  ),
);

/// Each line lit as it is said, with a bar running down while it is the
/// listener's turn.
class ToldPage extends StatefulWidget {
  const ToldPage({
    super.key,
    required this.label,
    required this.title,
    required this.steps,
    this.beds,
    this.speed = 1,
    this.gap = 0.25,
    this.night = false,
    this.before,
  });

  final String label;
  final String title;
  final List<Step> steps;
  final Levels? beds;
  final double speed;
  final double gap;
  final bool night;
  final Widget? before;

  @override
  State<ToldPage> createState() => _ToldPageState();
}

class _ToldPageState extends State<ToldPage> {
  late final _teller = Teller(
    widget.steps,
    title: widget.title,
    speech: MomentHooks.speech,
    player: MomentHooks.player,
    quiet: MomentHooks.quiet,
    speed: widget.speed,
    gap: widget.gap,
    beds: widget.beds,
  )..addListener(_moved);

  /// The steps each line on screen holds, first and last.
  late final _lines = () {
    final out = <(int, int)>[];
    for (final (i, step) in widget.steps.indexed) {
      if (out.isNotEmpty &&
          step.group != null &&
          widget.steps[out.last.$1].group == step.group) {
        out.last = (out.last.$1, i);
      } else {
        out.add((i, i));
      }
    }
    return out;
  }();
  late final _keys = [for (final _ in _lines) GlobalKey()];
  int? _lit;

  @override
  void dispose() {
    _teller
      ..removeListener(_moved)
      ..dispose();
    super.dispose();
  }

  void _moved() {
    if (!mounted) return;
    final at = _teller.at;
    final lit = _lines.indexWhere((line) => at >= line.$1 && at <= line.$2);
    if (lit >= 0 && lit != _lit) {
      if (_keys[lit].currentContext case final line?) {
        Scrollable.ensureVisible(
          line,
          alignment: 0.4,
          duration: MediaQuery.disableAnimationsOf(context)
              ? Duration.zero
              : const Duration(milliseconds: 600),
          curve: Curves.easeInOut,
        ).ignore();
      }
    }
    setState(() => _lit = lit < 0 ? null : lit);
  }

  @override
  Widget build(BuildContext context) {
    // Before Begin is tapped there is no line yet: the place is -1.
    final step = _teller.at < 0
        ? null
        : widget.steps.elementAtOrNull(_teller.at);
    return Stage(
      label: widget.label,
      night: widget.night,
      foot: [
        if (MomentHooks.speech != null) ...[
          SizedBox(
            width: double.infinity,
            height: 34,
            child: _teller.yours == 0
                ? null
                : _Turn(
                    key: ValueKey(_teller.at),
                    words: step?.yours ?? '',
                    seconds: _teller.yours,
                  ),
          ),
          Tooltip(
            message: t('Back a line'),
            child: Pill('‹', onTap: () => _teller.step(-1)),
          ),
          Pill(
            _teller.on
                ? t('Pause')
                : _teller.ended
                ? t('Again')
                : _teller.at > 0
                ? t('Go on')
                : t('Begin'),
            main: true,
            onTap: _teller.on ? _teller.pause : _teller.play,
          ),
          Tooltip(
            message: t('On a line'),
            child: Pill('›', onTap: () => _teller.step(1)),
          ),
        ],
      ],
      child: Builder(
        builder: (context) {
          final scheme = Theme.of(context).colorScheme;
          return SingleChildScrollView(
            padding: EdgeInsets.fromLTRB(
              24,
              8,
              24,
              MediaQuery.sizeOf(context).height * 0.4,
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                ?widget.before,
                const SizedBox(height: 12),
                Text(
                  widget.title,
                  style: stageTitle(context).copyWith(color: stageGold),
                ),
                const SizedBox(height: 20),
                for (final (i, line) in _lines.indexed)
                  _line(scheme, i, widget.steps[line.$1], line.$1),
              ],
            ),
          );
        },
      ),
    );
  }

  Widget _line(ColorScheme scheme, int i, Step step, int from) {
    final hebrew = step.language == 'he-IL';
    return InkWell(
      key: _keys[i],
      borderRadius: BorderRadius.circular(12),
      onTap: MomentHooks.speech == null ? null : () => _teller.play(from),
      child: AnimatedOpacity(
        opacity: !_teller.on || _lit == i ? 1 : 0.4,
        duration: const Duration(milliseconds: 500),
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 9),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (step.picture case final picture?)
                Padding(
                  padding: const EdgeInsets.only(bottom: 14),
                  child: ClipRRect(
                    borderRadius: BorderRadius.circular(16),
                    child: Image.asset(picture, fit: BoxFit.cover),
                  ),
                ),
              if (step.over case final over?)
                Text(
                  over,
                  style: TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w600,
                    color: scheme.onSurfaceVariant,
                  ),
                ),
              Text(
                step.show ?? step.say,
                textDirection: hebrew ? TextDirection.rtl : TextDirection.ltr,
                style: TextStyle(
                  fontFamily: 'Spectral',
                  fontSize: hebrew ? 25 : 22,
                  height: 1.55,
                  color: _lit == i ? const Color(0xFFF6E3BD) : scheme.onSurface,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _Turn extends StatelessWidget {
  const _Turn({super.key, required this.words, required this.seconds});

  final String words;
  final double seconds;

  @override
  Widget build(BuildContext context) => Column(
    children: [
      Semantics(
        liveRegion: true,
        child: Text(
          words,
          style: const TextStyle(
            color: stageGold,
            fontSize: 17,
            fontWeight: FontWeight.w500,
          ),
        ),
      ),
      const Spacer(),
      TweenAnimationBuilder(
        tween: Tween(begin: 1.0, end: 0.0),
        duration: Duration(milliseconds: (seconds * 1000).round()),
        builder: (_, left, _) => FractionallySizedBox(
          widthFactor: 0.6 * left,
          child: Container(
            height: 3,
            decoration: BoxDecoration(
              color: stageGold,
              borderRadius: BorderRadius.circular(3),
            ),
          ),
        ),
      ),
    ],
  );
}

/// A wide button with a smaller line under its name.
class _Choice extends StatelessWidget {
  const _Choice(this.name, {this.under, required this.onTap});

  final String name;
  final String? under;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: 12),
    child: OutlinedButton(
      style: OutlinedButton.styleFrom(
        minimumSize: const Size.fromHeight(60),
        padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 10),
      ),
      onPressed: onTap,
      child: Column(
        children: [
          Text(name, textAlign: TextAlign.center),
          if (under case final under?)
            Text(under, textAlign: TextAlign.center, style: quietOf(context)),
        ],
      ),
    ),
  );
}

/// The chapter being read, and a few others.
List<Widget> _chapters(
  BibleRepository repository,
  Settings settings,
  List<(String, int)> others,
  void Function(Part part, String name) open,
) {
  final here = settings.lastPassage;
  final book = repository.book(here.book);
  return [
    _Choice(
      '${book.name} ${here.chapter}',
      under: t('Where I am reading'),
      onTap: () => open(
        Part(Passage(here.book, here.chapter), book.code),
        '${book.name} ${here.chapter}',
      ),
    ),
    for (final (code, chapter) in others)
      if (repository.books.firstWhere((book) => book.code == code)
          case final book)
        _Choice(
          '${code == 'PSA' ? t('Psalm') : book.name} $chapter',
          onTap: () => open(
            Part(Passage(book.id, chapter), code),
            '${code == 'PSA' ? t('Psalm') : book.name} $chapter',
          ),
        ),
  ];
}

/// A phrase is read, then it waits for you to say it back.
class EchoPage extends StatelessWidget {
  const EchoPage(this.content, this.repository, this.settings, {super.key});

  final Listening content;
  final BibleRepository repository;
  final Settings settings;

  @override
  Widget build(BuildContext context) => ListenRoom(
    title: t('Echo reading'),
    children: [
      Text(
        t('Hear a phrase, then say it back. It waits for you.'),
        style: proseOf(context),
      ),
      ..._chapters(
        repository,
        settings,
        const [('PSA', 23), ('PSA', 1), ('PSA', 121), ('1CO', 13)],
        (part, name) => tell(
          context,
          label: t('Echo reading'),
          title: name,
          steps: partSteps(repository, part, echo: t('Your turn')),
          speed: 0.92,
        ),
      ),
    ],
  );
}

/// Each verse in Hebrew or Greek, then in English.
class OriginalPage extends StatefulWidget {
  const OriginalPage(this.repository, this.settings, {super.key});

  final BibleRepository repository;
  final Settings settings;

  @override
  State<OriginalPage> createState() => _OriginalPageState();
}

class _OriginalPageState extends State<OriginalPage> {
  var _none = false;

  Future<void> _open(Part part, String name) async {
    final verses = widget.repository.chapter(part.passage);
    final has = verses.any((verse) => speakableOriginal(verse) != null);
    setState(() => _none = !has);
    if (!has) return;
    final can = <String, bool>{};
    for (final language in const ['he-IL', 'el-GR']) {
      can[language] = await MomentHooks.speech?.canSpeak(language) ?? false;
    }
    if (!mounted) return;
    String? missing;
    final steps = <Step>[];
    for (final read in partSteps(widget.repository, part)) {
      final verse = verses[read.verse!.ord];
      final original = speakableOriginal(verse);
      if (original != null) {
        final language = speechLanguage(verse.language);
        if (!can[language]!) missing = language;
        steps.add(
          Step(
            can[language]! ? original : '',
            show: verse.original,
            language: language,
            over: read.over,
          ),
        );
      }
      steps.add(
        Step(
          read.say,
          verse: read.verse,
          over: original == null ? read.over : null,
        ),
      );
    }
    tell(
      context,
      label: t('The original first'),
      title: name,
      steps: steps,
      speed: 0.9,
      gap: 0.6,
      before: missing == null
          ? null
          : Text(
              missing == 'el-GR'
                  ? t(
                      'This device has no Greek voice, so only the English is heard. You can add one in its text-to-speech settings.',
                    )
                  : t(
                      'This device has no Hebrew voice, so only the English is heard. You can add one in its text-to-speech settings.',
                    ),
              style: const TextStyle(color: stageSoft, height: 1.5),
            ),
    );
  }

  @override
  Widget build(BuildContext context) => ListenRoom(
    title: t('The original first'),
    children: [
      Text(
        t(
          'Each verse in Hebrew or Greek, then in English. The accent is a modern one.',
        ),
        style: proseOf(context),
      ),
      ..._chapters(widget.repository, widget.settings, const [
        ('GEN', 1),
        ('PSA', 23),
        ('JHN', 1),
        ('MAT', 5),
      ], _open),
      if (_none) ...[
        const SizedBox(height: 16),
        Text(
          t(
            'There is no Hebrew or Greek for this chapter here. Choose another.',
          ),
          style: proseOf(context),
        ),
      ],
    ],
  );
}

/// Bible prayers with room to say them, and quiet for your own words.
class PrayPage extends StatelessWidget {
  const PrayPage(this.content, this.repository, {super.key});

  final Listening content;
  final BibleRepository repository;

  @override
  Widget build(BuildContext context) => ListenRoom(
    title: t('Pray it with me'),
    children: [
      Text(
        t('Bible prayers a phrase at a time, with quiet for your own words.'),
        style: proseOf(context),
      ),
      for (final prayer in content.prayers)
        _Choice(
          prayer.title,
          under: placed(repository, prayer.ref),
          onTap: () => tell(
            context,
            label: t('Pray it with me'),
            title: prayer.title,
            steps: [
              for (final s in prayer.steps)
                if (s.part case final part?)
                  ...partSteps(repository, part, echo: t('Pray it'))
                else
                  Step(
                    s.say,
                    wait: s.wait.toDouble(),
                    yours: t('Your own words'),
                  ),
              const Step('Amen.'),
            ],
            beds: const {'heaven': 0.14},
            speed: 0.86,
            night: true,
          ),
        ),
    ],
  );
}

/// A Bible story told by voices, in the dark, with the sounds of the place.
class TheaterPage extends StatelessWidget {
  const TheaterPage(this.content, {super.key});

  final Listening content;

  @override
  Widget build(BuildContext context) => ListenRoom(
    title: t('Bedtime theater'),
    children: [
      Text(
        t('A story told in the dark, with voices and the sounds of the place.'),
        style: proseOf(context),
      ),
      const SizedBox(height: 16),
      FutureBuilder(
        future: Stories.load(),
        builder: (context, found) => LayoutBuilder(
          builder: (context, box) => Wrap(
            spacing: 12,
            runSpacing: 12,
            children: [
              for (final story in found.data?.all ?? const <Story>[])
                SizedBox(
                  width: (box.maxWidth - 12) / 2,
                  child: SoftCard(
                    onTap: () => tell(
                      context,
                      label: t('Bedtime theater'),
                      title: story.title,
                      steps: [
                        for (final (i, frame) in story.frames.indexed)
                          ...storySteps(
                            frame,
                            i,
                            picture: i == 0 ? story.thumbnail : null,
                          ),
                      ],
                      beds: {content.theater[story.id]!: 0.2},
                      speed: 0.85,
                      gap: 0.35,
                      night: true,
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        ClipRRect(
                          borderRadius: BorderRadius.circular(12),
                          child: AspectRatio(
                            aspectRatio: 1.6,
                            child: Image.asset(
                              story.thumbnail,
                              fit: BoxFit.cover,
                              cacheWidth: 400,
                            ),
                          ),
                        ),
                        const SizedBox(height: 8),
                        Text(story.title),
                      ],
                    ),
                  ),
                ),
            ],
          ),
        ),
      ),
      const SizedBox(height: 16),
      Text(
        t(
          'Stories and pictures: Open Bible Stories by unfoldingWord and Sweet Publishing, CC BY-SA.',
        ),
        style: quietOf(context),
      ),
    ],
  );
}

/// About five minutes each morning: the day's passage, the devotional and its
/// prayer.
class DropPage extends StatefulWidget {
  const DropPage(this.repository, this.settings, {super.key});

  final BibleRepository repository;
  final Settings settings;

  @override
  State<DropPage> createState() => _DropPageState();
}

class _DropPageState extends State<DropPage> {
  Devotional? _d;
  var _looked = false;

  @override
  void initState() {
    super.initState();
    if (MomentHooks.player == null) return;
    loadDevotional(widget.settings, Menus.code).then((d) {
      if (mounted) {
        setState(() {
          _d = d;
          _looked = true;
        });
      }
    });
  }

  String get _today {
    final now = DateTime.now();
    return dayOf(now.month, now.day);
  }

  void _start(Devotional d) {
    final steps = <Step>[
      Step('${t('Your daily drop.')} $_today.', language: _locale, wait: 1.2),
    ];
    final at = RegExp(
      r'^(.+?) (\d+)(?::(\d+)(?:-(\d+))?)?$',
    ).firstMatch(d.passage);
    final place = at == null
        ? null
        : resolveRef(widget.repository, '${at[1]} ${at[2]}');
    if (at != null && place != null) {
      final passage = Passage(place.book, place.chapter);
      final from = int.tryParse(at[3] ?? '');
      final to = int.tryParse(at[4] ?? '') ?? from;
      final verses = widget.repository.chapter(passage);
      steps
        ..add(Step(d.passage, wait: 0.6))
        ..addAll(
          partSteps(
            widget.repository,
            Part(passage, widget.repository.book(place.book).code),
          ).where((step) {
            final n = verses[step.verse!.ord].number;
            return from == null || (n >= from && n <= to!);
          }),
        )
        ..add(
          Step(
            d.title.isEmpty ? d.passage : d.title,
            language: _locale,
            wait: 1.2,
          ),
        );
    }
    tell(
      context,
      label: t('Daily drop'),
      title: d.title.isEmpty ? d.passage : d.title,
      steps: [
        ...steps,
        ...answerSteps(widget.repository, d.text, language: _locale),
      ],
      beds: const {'place-bethany': 0.13},
    );
  }

  @override
  Widget build(BuildContext context) => ListenRoom(
    title: t('Daily drop'),
    children: [
      Text(
        t(
          'Five minutes for the morning: the passage, a thought and a prayer, over quiet music.',
        ),
        style: proseOf(context),
      ),
      const SizedBox(height: 16),
      if (_d case final d?) ...[
        SoftCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(_today, style: quietOf(context)),
              const SizedBox(height: 4),
              Text(
                d.title.isEmpty ? d.passage : d.title,
                style: cardName(context),
              ),
              Text(d.passage, style: quietOf(context)),
              const SizedBox(height: 14),
              FilledButton.icon(
                style: FilledButton.styleFrom(minimumSize: const Size(140, 56)),
                icon: const Icon(Icons.play_arrow),
                label: Text(t('Listen')),
                onPressed: () => _start(d),
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        Text(
          t(
            'Written for today by Siege, an AI trained on the Bible, from the day’s passage. Check it against the verses, and talk it over with your church.',
          ),
          style: quietOf(context),
        ),
      ] else if (_looked)
        Text(
          t('Today’s drop could not be fetched. Try again with a connection.'),
          style: proseOf(context),
        )
      else if (MomentHooks.player != null)
        const Center(child: CircularProgressIndicator()),
    ],
  );
}

/// Siege answers short enough to be heard in about a minute.
class MinutePage extends StatefulWidget {
  const MinutePage(this.repository, {super.key});

  final BibleRepository repository;

  @override
  State<MinutePage> createState() => _MinutePageState();
}

class _MinutePageState extends State<MinutePage> {
  static final _ideas = [
    msg('Why does God allow suffering?'),
    msg('How do I forgive someone who is not sorry?'),
    msg('What does it mean to be saved?'),
    msg('Does God hear me when I feel nothing?'),
  ];
  final _question = TextEditingController();
  final Siege? _siege = Siege.current;
  var _asked = false;

  @override
  void initState() {
    super.initState();
    _siege?.addListener(_changed);
  }

  @override
  void dispose() {
    _siege?.removeListener(_changed);
    _question.dispose();
    super.dispose();
  }

  void _changed() {
    if (mounted) setState(() {});
  }

  Future<void> _ask(String question) async {
    final siege = _siege;
    final text = question.trim();
    if (siege == null || text.isEmpty || siege.busy) return;
    FocusScope.of(context).unfocus();
    setState(() => _asked = true);
    siege.newConversation();
    await siege.ask(
      '$text\n\n(${t('Answer in about 120 words, to be read aloud in one minute. Quote one verse.')})',
    );
    final last = siege.conversation?.said.lastOrNull;
    if (!mounted || last == null || last.mine) return;
    tell(
      context,
      label: t('One-minute answer'),
      title: text,
      steps: answerSteps(widget.repository, last.content, language: _locale),
      before: last.crisis ? const HelpFirst(open: true) : null,
    );
  }

  @override
  Widget build(BuildContext context) {
    final siege = _siege;
    final busy = siege?.busy ?? false;
    return ListenRoom(
      title: t('One-minute answer'),
      children: [
        Text(
          t(
            'Ask anything. Siege, an AI trained on the Bible, answers in about a minute, out loud.',
          ),
          style: proseOf(context),
        ),
        const SizedBox(height: 16),
        if (_asked && (siege?.crisis ?? false)) ...[
          const HelpFirst(open: true),
          const SizedBox(height: 16),
        ],
        TextField(
          controller: _question,
          maxLength: 300,
          minLines: 1,
          maxLines: 4,
          textInputAction: TextInputAction.send,
          onSubmitted: _ask,
          decoration: InputDecoration(
            labelText: t('Your question'),
            counterText: '',
            suffixIcon: IconButton(
              tooltip: t('Ask'),
              icon: const Icon(Icons.arrow_upward),
              onPressed: busy ? null : () => _ask(_question.text),
            ),
          ),
        ),
        const SizedBox(height: 12),
        if (busy)
          Row(
            children: [
              const SizedBox.square(
                dimension: 20,
                child: CircularProgressIndicator(strokeWidth: 2),
              ),
              const SizedBox(width: 12),
              Expanded(child: Text(t('Siege is thinking…'))),
            ],
          )
        else if (_asked && siege?.error != null)
          Text(
            siege!.error == SiegeError.limit
                ? t('You have used today’s questions. More tomorrow.')
                : t('Siege could not answer just now. Try again in a moment.'),
          ),
        for (final idea in _ideas)
          _Choice(
            t(idea),
            onTap: () {
              _question.text = t(idea);
              _ask(t(idea));
            },
          ),
      ],
    );
  }
}

/// Old hymns for the chapter being read, with their words and tunes.
class HymnsPage extends StatelessWidget {
  const HymnsPage(this.content, this.repository, this.settings, {super.key});

  final Listening content;
  final BibleRepository repository;
  final Settings settings;

  @override
  Widget build(BuildContext context) {
    final here = settings.lastPassage;
    final book = repository.book(here.book);
    final place =
        '${book.code == 'PSA' ? t('Psalm') : book.name} ${here.chapter}';
    final found = content.hymnsFor(book.code, here.chapter);
    return ListenRoom(
      title: t('Hymn finder'),
      children: [
        Text(
          fill(found.named ? t('For {place}') : t('To sing after {place}'), {
            'place': place,
          }),
          style: cardName(context),
        ),
        for (final (i, hymn) in found.hymns.indexed)
          _HymnCard(hymn, open: i == 0),
        const SizedBox(height: 28),
        Text(t('All the hymns'), style: cardName(context)),
        for (final hymn in content.hymns)
          if (!found.hymns.contains(hymn)) _HymnCard(hymn),
        const SizedBox(height: 20),
        Text(
          t(
            'The words and tunes are old enough to belong to everyone. The tunes are played by computer.',
          ),
          style: quietOf(context),
        ),
      ],
    );
  }
}

class _HymnCard extends StatelessWidget {
  const _HymnCard(this.hymn, {this.open = false});

  final Hymn hymn;
  final bool open;

  @override
  Widget build(BuildContext context) {
    final player = MomentHooks.player;
    Widget play() {
      final mine =
          player?.music?.id == 'hymn-${hymn.tune}' &&
          player?.music?.name == hymn.title;
      final on = mine && player!.music!.playing;
      return PlayButton(
        on: on,
        label: on ? t('Pause') : fill(t('Play {name}'), {'name': hymn.title}),
        onTap: () => mine
            ? player!.toggleMusic()
            : player?.playMusic('hymn-${hymn.tune}', hymn.title),
      );
    }

    return Padding(
      padding: const EdgeInsets.only(top: 12),
      child: SoftCard(
        child: Theme(
          data: Theme.of(context).copyWith(dividerColor: Colors.transparent),
          child: ExpansionTile(
            initiallyExpanded: open,
            tilePadding: EdgeInsets.zero,
            expandedCrossAxisAlignment: CrossAxisAlignment.stretch,
            title: Text(hymn.title, style: cardName(context)),
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(
                      '${hymn.by}\n${fill(t('Tune: {name}'), {'name': hymn.tuneName})}',
                      style: quietOf(context),
                    ),
                  ),
                  player == null
                      ? play()
                      : ListenableBuilder(
                          listenable: player,
                          builder: (_, _) => play(),
                        ),
                ],
              ),
              for (final verse in hymn.words)
                Padding(
                  padding: const EdgeInsets.only(top: 16),
                  child: Text(
                    verse.join('\n'),
                    style: const TextStyle(
                      fontFamily: 'Spectral',
                      fontSize: 19,
                      height: 1.6,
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
