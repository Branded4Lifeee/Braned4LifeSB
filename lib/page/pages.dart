/// The pages of Explore's room "A smarter page". Each may close with a passage
/// to read. What they show is in assets/reading.json.
library;

import 'package:flutter/material.dart';

import '../data/bible_repository.dart';
import '../data/refs.dart';
import '../i18n/i18n.dart';
import '../moments/say.dart';
import '../moments/stage.dart';
import '../offline/extras.dart';
import '../offline/with_extras.dart';
import '../settings.dart';
import '../ui/cards.dart';
import '../ui/film.dart';
import '../ui/gallery.dart';
import 'chat_view.dart';
import 'look_page.dart';
import 'page.dart';
import 'shelf_page.dart';
import 'siege_pages.dart';
import 'tree_page.dart';

const pageKeys = {
  'chats',
  'gospels',
  'letters',
  'look',
  'untranslatable',
  'puns',
  'families',
  'travel',
  'josephus',
  'claims',
  'canon',
  'witness',
  'detective',
  'thread',
};

/// The page of that [key], once its content has been read.
Widget readingPage(
  String key, {
  required BibleRepository repository,
  required Settings settings,
}) => FutureBuilder(
  initialData: Reading.now,
  future: Reading.load(),
  builder: (context, found) {
    final reading = found.data;
    if (reading == null) return const SizedBox.shrink();
    return switch (key) {
      'gospels' => GospelsPage(repository: repository, reading: reading),
      'letters' => LettersPage(repository: repository, reading: reading),
      'look' => LookPage(repository: repository, settings: settings),
      'untranslatable' => _Untranslatables(repository, reading),
      'puns' => _Puns(repository, reading),
      'families' => TreePage(repository: repository, reading: reading),
      'travel' => _Travel(repository, reading),
      'josephus' => _Josephus(repository, reading),
      'claims' => _Claims(repository, reading),
      'canon' => ShelfPage(
        repository: repository,
        reading: reading,
        settings: settings,
      ),
      'witness' => WitnessPage(repository: repository, reading: reading),
      'detective' => DetectivePage(repository: repository, reading: reading),
      'thread' => ThreadPage(repository: repository, reading: reading),
      _ => _Chats(repository, reading),
    };
  },
);

/// What a page is, under its title.
class PageIntro extends StatelessWidget {
  const PageIntro(this.text, {super.key});

  final String text;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: 18),
    child: Text(text, style: quietOf(context).copyWith(fontSize: 16)),
  );
}

/// A small gold heading in a card.
class GoldLabel extends StatelessWidget {
  const GoldLabel(this.text, {super.key});

  final String text;

  @override
  Widget build(BuildContext context) => Text(
    text,
    style: TextStyle(
      fontSize: 13.5,
      fontWeight: FontWeight.w600,
      color: Theme.of(context).colorScheme.primary,
    ),
  );
}

const _side = EdgeInsets.fromLTRB(16, 0, 16, 32);

/// A page of cards, one under the other.
class _Cards extends StatelessWidget {
  const _Cards({
    required this.title,
    required this.intro,
    required this.count,
    required this.card,
  });

  final String title;
  final String intro;
  final int count;
  final Widget Function(BuildContext context, int i) card;

  @override
  Widget build(BuildContext context) => GalleryScaffold(
    title: title,
    body: ListView.builder(
      padding: _side,
      itemCount: count + 1,
      itemBuilder: (context, i) => i == 0
          ? PageIntro(intro)
          : Padding(
              padding: const EdgeInsets.only(bottom: 14),
              child: card(context, i - 1),
            ),
    ),
  );
}

class _Chats extends StatelessWidget {
  const _Chats(this.repository, this.reading);

  final BibleRepository repository;
  final Reading reading;

  @override
  Widget build(BuildContext context) => _Cards(
    title: t('Chat view'),
    intro: t(
      'Every word of the chapter, as a message thread. Any chapter can be read this way: tap “See it differently” above it.',
    ),
    count: reading.chats.length,
    card: (context, i) {
      final (title, ref, under) = reading.chats[i];
      return CardTile(
        label: placed(repository, ref),
        title: title,
        under: under,
        onTap: () => openOver(
          context,
          ChatView(
            repository: repository,
            passage: resolveRef(repository, ref)!,
          ),
        ),
      );
    },
  );
}

class _Untranslatables extends StatelessWidget {
  const _Untranslatables(this.repository, this.reading);

  final BibleRepository repository;
  final Reading reading;

  @override
  Widget build(BuildContext context) => _Cards(
    title: t('The untranslatables'),
    intro: t(
      'Every translation has to let something go. These words lose the most.',
    ),
    count: reading.untranslatable.length,
    card: (context, i) => _Word(repository, reading.untranslatable[i]),
  );
}

class _Word extends StatefulWidget {
  const _Word(this.repository, this.word);

  final BibleRepository repository;
  final Untranslatable word;

  @override
  State<_Word> createState() => _WordState();
}

class _WordState extends State<_Word> with AutomaticKeepAliveClientMixin {
  var _open = false;

  @override
  bool get wantKeepAlive => _open;

  @override
  Widget build(BuildContext context) {
    super.build(context);
    final scheme = Theme.of(context).colorScheme;
    final w = widget.word;
    final hebrew = w.strong.startsWith('H');
    return SoftCard(
      lit: true,
      onTap: () {
        setState(() => _open = !_open);
        updateKeepAlive();
      },
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            w.word,
            textAlign: TextAlign.center,
            textDirection: hebrew ? TextDirection.rtl : TextDirection.ltr,
            style: TextStyle(
              fontFamily: hebrew ? 'NotoSerifHebrew' : 'Spectral',
              fontSize: 46,
              height: 1.4,
              color: scheme.primary,
            ),
          ),
          Text(
            w.letters,
            textAlign: TextAlign.center,
            style: galleryTitle(context, 22),
          ),
          const SizedBox(height: 4),
          Text(w.say, textAlign: TextAlign.center, style: quietOf(context)),
          const SizedBox(height: 8),
          Text(
            w.english.join(', '),
            textAlign: TextAlign.center,
            style: quietOf(context).copyWith(fontSize: 15),
          ),
          if (_open) ...[
            const SizedBox(height: 14),
            Text(w.about, style: proseOf(context)),
            const SizedBox(height: 14),
            for (final ref in w.refs) VerseWords(ref, repository: repository),
          ],
        ],
      ),
    );
  }

  BibleRepository get repository => widget.repository;
}

class _Puns extends StatelessWidget {
  const _Puns(this.repository, this.reading);

  final BibleRepository repository;
  final Reading reading;

  @override
  Widget build(BuildContext context) => _Cards(
    title: t('Puns you missed'),
    intro: t(
      'The Bible is full of wordplay, and nearly all of it disappears in English. When you read these verses, a small note tells you.',
    ),
    count: reading.puns.length,
    card: (context, i) {
      final pun = reading.puns[i];
      return SoftCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              '${pun.one} · ${pun.two}',
              style: galleryTitle(context, 27).copyWith(
                fontWeight: FontWeight.w500,
                height: 1.2,
                color: Theme.of(context).colorScheme.primary,
              ),
            ),
            const SizedBox(height: 10),
            Text(pun.about, style: proseOf(context)),
            const SizedBox(height: 14),
            VerseWords(pun.ref, repository: repository),
          ],
        ),
      );
    },
  );
}

class _Josephus extends StatelessWidget {
  const _Josephus(this.repository, this.reading);

  final BibleRepository repository;
  final Reading reading;

  @override
  Widget build(BuildContext context) => _Cards(
    title: t('Josephus was there'),
    intro: t(
      'Josephus was born in Jerusalem a few years after the crucifixion, fought Rome, lost, and wrote it all down. Here he is beside the Bible.',
    ),
    count: reading.josephus.length,
    card: (context, i) {
      final story = reading.josephus[i];
      return SoftCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(story.title, style: galleryTitle(context, 22)),
            const SizedBox(height: 12),
            GoldLabel(t('The Bible')),
            const SizedBox(height: 4),
            VerseWords(story.ref, repository: repository),
            const SizedBox(height: 8),
            const GoldLabel('Josephus'),
            const SizedBox(height: 4),
            Text(story.words, style: proseOf(context)),
            TextButton(
              style: TextButton.styleFrom(padding: EdgeInsets.zero),
              onPressed: () => Navigator.of(context).pop(story.at),
              child: Text(t('Read his whole account')),
            ),
            const SizedBox(height: 4),
            Text(story.about, style: quietOf(context)),
          ],
        ),
      );
    },
  );
}

class _Claims extends StatelessWidget {
  const _Claims(this.repository, this.reading);

  final BibleRepository repository;
  final Reading reading;

  @override
  Widget build(BuildContext context) => _Cards(
    title: t('Compare the claims'),
    intro: t(
      'Other gospels were written later, and people make big claims about them. Read what they really say, beside the four.',
    ),
    count: reading.claims.length,
    card: (context, i) {
      final claim = reading.claims[i];
      final scheme = Theme.of(context).colorScheme;
      return SoftCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(claim.title, style: galleryTitle(context, 23)),
            const SizedBox(height: 14),
            DecoratedBox(
              decoration: BoxDecoration(
                color: scheme.primary.withValues(alpha: 0.08),
                borderRadius: BorderRadius.circular(14),
              ),
              child: Padding(
                padding: const EdgeInsets.fromLTRB(16, 14, 16, 4),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    GoldLabel(repository.book(claim.at.book).name),
                    const SizedBox(height: 6),
                    Text(
                      claim.words,
                      style: proseOf(
                        context,
                      ).copyWith(fontStyle: FontStyle.italic),
                    ),
                    TextButton(
                      style: TextButton.styleFrom(padding: EdgeInsets.zero),
                      onPressed: () => Navigator.of(context).pop(claim.at),
                      child: Text(t('Read it there')),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 14),
            GoldLabel(t('In the four Gospels')),
            const SizedBox(height: 6),
            for (final ref in claim.refs)
              VerseWords(ref, repository: repository),
            const SizedBox(height: 6),
            Text(claim.about, style: proseOf(context)),
          ],
        ),
      );
    },
  );
}

typedef _Stop = ({
  String year,
  String name,
  String text,
  OriginalLanguage? language,
});

/// Translation time travel: one verse from its first language through six
/// hundred years of English.
class _Travel extends StatefulWidget {
  const _Travel(this.repository, this.reading);

  final BibleRepository repository;
  final Reading reading;

  @override
  State<_Travel> createState() => _TravelState();
}

class _TravelState extends State<_Travel> {
  final _typed = TextEditingController();
  late var _ref = widget.reading.travel.first;
  var _wrong = false;

  @override
  void dispose() {
    _typed.dispose();
    super.dispose();
  }

  List<_Stop> _stops(Passage at) {
    final repository = widget.repository;
    final verse = repository
        .chapter(at)
        .where((v) => v.number == at.verse)
        .firstOrNull;
    final original = verse?.original;
    return [
      if (original != null)
        (
          year: repository.book(at.book).date,
          name: switch (verse!.language) {
            OriginalLanguage.greek => t('In Greek'),
            OriginalLanguage.aramaic => t('In Aramaic'),
            _ => t('In Hebrew'),
          },
          text: original,
          language: verse.language,
        ),
      for (final (code, name, year) in oldBibles)
        if (repository.page.oldVerse(code, at) case final text
            when text.isNotEmpty)
          (year: year, name: name, text: text, language: null),
      for (final (each, name, year) in const [
        (Translation.kjv, 'King James Version', '1611'),
        (Translation.asv, 'American Standard Version', '1901'),
      ])
        if (repository.translated(each, at)[at.verse] case final text?)
          (year: year, name: name, text: text, language: null),
      if (verse != null)
        (
          year: '2023',
          name: 'Berean Standard Bible',
          text: verse.english,
          language: null,
        ),
    ];
  }

  void _go() {
    final at = resolveRef(widget.repository, _typed.text);
    final right =
        at?.verse != null &&
        (at!.book <= 39 || (at.book >= 55 && at.book <= 81)) &&
        widget.repository.verseText(at).isNotEmpty;
    FocusScope.of(context).unfocus();
    setState(() {
      _wrong = !right;
      if (right) {
        _ref =
            '${widget.repository.book(at.book).code} ${at.chapter}:${at.verse}';
      }
    });
  }

  @override
  Widget build(BuildContext context) => WithExtras(
    repository: widget.repository,
    wants: const [StudyExtra.old],
    builder: _page,
  );

  Widget _page(BuildContext context, Widget? status) {
    final scheme = Theme.of(context).colorScheme;
    final repository = widget.repository;
    final at = resolveRef(repository, _ref)!;
    final stops = _stops(at);
    return GalleryScaffold(
      title: t('Translation time travel'),
      body: ListView(
        padding: _side,
        children: [
          PageIntro(
            t(
              'Follow one verse from the language it was written in to the English of today.',
            ),
          ),
          AskField(
            controller: _typed,
            hint: t('A verse, such as John 3:16'),
            button: t('Go'),
            onAsk: _go,
          ),
          if (_wrong)
            Padding(
              padding: const EdgeInsets.only(top: 8),
              child: Text(
                t('Type one verse from the 66 books, such as Psalm 23:1.'),
                style: TextStyle(color: scheme.error),
              ),
            ),
          const SizedBox(height: 12),
          Wrap(
            spacing: 8,
            children: [
              for (final ref in widget.reading.travel)
                ChoiceChip(
                  label: Text(placed(repository, ref)),
                  selected: ref == _ref,
                  onSelected: (_) => setState(() => _ref = ref),
                ),
            ],
          ),
          Align(
            alignment: Alignment.centerLeft,
            child: TextButton(
              style: TextButton.styleFrom(padding: EdgeInsets.zero),
              onPressed: () => Navigator.of(context).pop(at),
              child: Text(
                placed(repository, _ref),
                style: galleryTitle(
                  context,
                  24,
                ).copyWith(color: scheme.primary),
              ),
            ),
          ),
          ?status,
          for (final (i, stop) in stops.indexed)
            _Arriving(
              key: ValueKey('$_ref.$i'),
              after: i,
              child: IntrinsicHeight(
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    SizedBox(
                      width: 28,
                      child: CustomPaint(
                        painter: _RailPainter(
                          scheme.primary,
                          last: i == stops.length - 1,
                        ),
                      ),
                    ),
                    Expanded(
                      child: Padding(
                        padding: const EdgeInsets.only(bottom: 24),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            GoldLabel(stop.year),
                            Text(
                              stop.name,
                              style: const TextStyle(
                                fontSize: 16,
                                fontWeight: FontWeight.w500,
                              ),
                            ),
                            const SizedBox(height: 4),
                            Text(
                              stop.text,
                              textDirection: stop.language?.direction,
                              style: proseOf(context).copyWith(
                                fontFamily: switch (stop.language) {
                                  null || OriginalLanguage.greek => 'Spectral',
                                  _ => 'NotoSerifHebrew',
                                },
                                fontSize: stop.language == null ? 19 : 24,
                                height: stop.language == null ? 1.5 : 1.8,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          Text(
            t(
              'Tyndale finished only part of the Old Testament before he was killed for translating, and this copy has some of his books. So he is missing from many verses.',
            ),
            style: quietOf(context),
          ),
        ],
      ),
    );
  }
}

/// A line to type on, with its button.
class AskField extends StatelessWidget {
  const AskField({
    super.key,
    required this.controller,
    required this.hint,
    required this.button,
    required this.onAsk,
    this.enabled = true,
  });

  final TextEditingController controller;
  final String hint;
  final String button;
  final VoidCallback onAsk;
  final bool enabled;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      Expanded(
        child: TextField(
          controller: controller,
          maxLength: 300,
          textInputAction: TextInputAction.go,
          onSubmitted: (_) => onAsk(),
          decoration: InputDecoration(
            hintText: hint,
            counterText: '',
            border: OutlineInputBorder(borderRadius: BorderRadius.circular(20)),
          ),
        ),
      ),
      const SizedBox(width: 10),
      ValueListenableBuilder(
        valueListenable: controller,
        builder: (context, typed, _) => FilledButton(
          style: FilledButton.styleFrom(minimumSize: const Size(64, 54)),
          onPressed: enabled && typed.text.trim().isNotEmpty ? onAsk : null,
          child: Text(button),
        ),
      ),
    ],
  );
}

/// Rises into place a little after the one before it.
class _Arriving extends StatelessWidget {
  const _Arriving({super.key, required this.after, required this.child});

  final int after;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    if (!filmMotion(context)) return child;
    final wait = 130 * after;
    final all = wait + 620;
    return TweenAnimationBuilder<double>(
      tween: Tween(begin: 0, end: 1),
      duration: Duration(milliseconds: all),
      curve: Interval(wait / all, 1, curve: const Cubic(0.22, 1, 0.36, 1)),
      builder: (context, at, child) => Opacity(
        opacity: at,
        child: Transform.translate(
          offset: Offset(0, 18 * (1 - at)),
          child: child,
        ),
      ),
      child: child,
    );
  }
}

class _RailPainter extends CustomPainter {
  const _RailPainter(this.color, {required this.last});

  final Color color;
  final bool last;

  @override
  void paint(Canvas canvas, Size size) {
    final line = Paint()
      ..color = color.withValues(alpha: 0.4)
      ..strokeWidth = 2;
    if (!last) {
      canvas.drawLine(const Offset(7, 16), Offset(7, size.height + 4), line);
    }
    canvas.drawCircle(
      const Offset(7, 10),
      6,
      Paint()
        ..color = color
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2,
    );
  }

  @override
  bool shouldRepaint(_RailPainter old) =>
      old.color != color || old.last != last;
}

/// Four Gospels in four columns that keep to the same moment. The columns are
/// narrow on a phone, so a tap on a name gives that Gospel the room.
class GospelsPage extends StatefulWidget {
  const GospelsPage({
    super.key,
    required this.repository,
    required this.reading,
    this.at = 0,
  });

  final BibleRepository repository;
  final Reading reading;

  /// The moment to begin at.
  final int at;

  @override
  State<GospelsPage> createState() => _GospelsPageState();
}

class _GospelsPageState extends State<GospelsPage> {
  late var _from = widget.at;
  int? _wide;
  late final _books = [
    for (final code in gospelCodes)
      widget.repository.books.firstWhere((b) => b.code == code),
  ];

  Future<void> _choose() async {
    final moments = widget.reading.gospels;
    final chosen = await Navigator.of(context).push<int>(
      MaterialPageRoute(
        builder: (context) => GalleryScaffold(
          title: t('Choose a moment'),
          body: ListView.builder(
            padding: const EdgeInsets.fromLTRB(4, 0, 4, 32),
            itemCount: moments.length,
            itemBuilder: (context, i) => ListTile(
              title: Text(moments[i].title),
              subtitle: Text(
                [
                  for (final (g, r) in moments[i].four.indexed)
                    if (r != null) '${_books[g].name} ${r.$1}',
                ].join(' · '),
              ),
              onTap: () => Navigator.of(context).pop(i),
            ),
          ),
        ),
      ),
    );
    if (chosen != null && mounted) setState(() => _from = chosen);
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final moments = widget.reading.gospels;
    int flex(int g) => _wide == g ? 26 : 10;
    return GalleryScaffold(
      title: t('Four Gospels at once'),
      plain: true,
      actions: [
        IconButton(
          tooltip: t('Choose a moment'),
          icon: const Icon(Icons.list),
          onPressed: _choose,
        ),
      ],
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 8),
            child: Row(
              children: [
                for (final (g, book) in _books.indexed)
                  Expanded(
                    flex: flex(g),
                    child: InkWell(
                      onTap: () =>
                          setState(() => _wide = _wide == g ? null : g),
                      child: Container(
                        height: 46,
                        alignment: Alignment.center,
                        decoration: BoxDecoration(
                          border: Border(
                            bottom: BorderSide(
                              width: 2,
                              color: scheme.primary.withValues(
                                alpha: _wide == g ? 1 : 0.26,
                              ),
                            ),
                          ),
                        ),
                        child: Text(
                          book.name,
                          maxLines: 1,
                          overflow: TextOverflow.fade,
                          softWrap: false,
                          style: TextStyle(
                            fontWeight: FontWeight.w600,
                            color: _wide == g ? scheme.primary : null,
                          ),
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ),
          Expanded(
            child: ListView.builder(
              key: ValueKey(_from),
              padding: const EdgeInsets.fromLTRB(8, 12, 8, 40),
              itemCount: moments.length - _from + 1,
              itemBuilder: (context, i) {
                if (i == 0) {
                  return Column(
                    children: [
                      Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 12),
                        child: Text(
                          t(
                            'The four scroll together through the same moment. Where a Gospel is silent, its column is empty.',
                          ),
                          textAlign: TextAlign.center,
                          style: quietOf(context),
                        ),
                      ),
                      if (_from > 0)
                        TextButton(
                          onPressed: () => setState(() => _from--),
                          child: Text(t('The moment before')),
                        ),
                    ],
                  );
                }
                final moment = moments[_from + i - 1];
                return Column(
                  children: [
                    Padding(
                      padding: const EdgeInsets.fromLTRB(16, 26, 16, 12),
                      child: Text(
                        moment.title,
                        textAlign: TextAlign.center,
                        style: galleryTitle(context, 21),
                      ),
                    ),
                    IntrinsicHeight(
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          for (final (g, r) in moment.four.indexed)
                            Expanded(
                              flex: flex(g),
                              child: Padding(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 4,
                                ),
                                child: r == null
                                    ? DecoratedBox(
                                        decoration: BoxDecoration(
                                          color: scheme.outlineVariant
                                              .withValues(alpha: 0.22),
                                          borderRadius: BorderRadius.circular(
                                            12,
                                          ),
                                        ),
                                      )
                                    : _column(context, g, r, _wide == g),
                              ),
                            ),
                        ],
                      ),
                    ),
                  ],
                );
              },
            ),
          ),
        ],
      ),
    );
  }

  Widget _column(BuildContext context, int g, (int, int, int) r, bool wide) {
    final scheme = Theme.of(context).colorScheme;
    final (chapter, first, last) = r;
    final roomy = MediaQuery.sizeOf(context).width > 700;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        InkWell(
          onTap: () =>
              Navigator.of(context).pop(Passage(_books[g].id, chapter, first)),
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 12),
            child: GoldLabel('$chapter:$first'),
          ),
        ),
        Text.rich(
          TextSpan(
            children: [
              for (final v in widget.repository.chapter(
                Passage(_books[g].id, chapter),
              ))
                if (v.number >= first && v.number <= last) ...[
                  TextSpan(
                    text: '${v.label} ',
                    style: TextStyle(fontSize: 10, color: scheme.primary),
                  ),
                  TextSpan(
                    text: '${v.english.replaceAll(RegExp(r'\s+'), ' ')} ',
                  ),
                ],
            ],
          ),
          style: TextStyle(
            fontFamily: 'Spectral',
            fontSize: wide || roomy ? 17 : 13.5,
            height: 1.5,
            color: scheme.onSurface,
          ),
        ),
      ],
    );
  }
}

/// A letter from Paul's desk: the sealed sheet, who sent it, who broke the
/// seal, and what had gone wrong. Then the letter itself.
class LettersPage extends StatelessWidget {
  const LettersPage({
    super.key,
    required this.repository,
    required this.reading,
    this.code,
  });

  final BibleRepository repository;
  final Reading reading;

  /// The letter to open at once, or null for all of them.
  final String? code;

  @override
  Widget build(BuildContext context) {
    final chosen = reading.letters.where((l) => l.code == code).firstOrNull;
    if (chosen != null) return _LetterPage(repository, chosen);
    String name(Letter letter) =>
        repository.books.firstWhere((b) => b.code == letter.code).name;
    return _Cards(
      title: t('Letters from Paul’s desk'),
      intro: t(
        'These were real letters. Somebody walked them there, and somebody read them out loud.',
      ),
      count: reading.letters.length,
      card: (context, i) {
        final letter = reading.letters[i];
        return CardTile(
          title: name(letter),
          under: letter.to,
          onTap: () => openOver(context, _LetterPage(repository, letter)),
        );
      },
    );
  }
}

class _LetterPage extends StatefulWidget {
  const _LetterPage(this.repository, this.letter);

  final BibleRepository repository;
  final Letter letter;

  @override
  State<_LetterPage> createState() => _LetterPageState();
}

class _LetterPageState extends State<_LetterPage> {
  var _broken = false;

  static const _paper = Color(0xFFEAD9B4);
  static const _ink = Color(0xFF2C1C0C);
  static const _red = Color(0xFF7A2C12);

  @override
  Widget build(BuildContext context) {
    final letter = widget.letter;
    final book = widget.repository.books.firstWhere(
      (b) => b.code == letter.code,
    );
    const words = TextStyle(
      fontFamily: 'Spectral',
      fontSize: 17.5,
      height: 1.55,
      color: _ink,
    );
    Widget part(String heading, String text) => Padding(
      padding: const EdgeInsets.only(top: 18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            heading,
            style: const TextStyle(
              fontSize: 14.5,
              fontWeight: FontWeight.w600,
              color: _red,
            ),
          ),
          const SizedBox(height: 2),
          Text(text, style: words),
        ],
      ),
    );
    final head = [
      Text(
        '${letter.from}, ${letter.when}',
        style: const TextStyle(fontSize: 14.5, color: Color(0xFF6A4A22)),
      ),
      const SizedBox(height: 6),
      Text(
        book.name,
        style: const TextStyle(
          fontFamily: 'Spectral',
          fontSize: 33,
          height: 1.15,
          fontWeight: FontWeight.w500,
          color: _ink,
        ),
      ),
    ];
    final paper = Container(
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(6),
        gradient: const LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [Color(0xFFDCC59A), _paper],
          stops: [0, 0.14],
        ),
        boxShadow: const [
          BoxShadow(
            color: Color(0x66000000),
            blurRadius: 24,
            offset: Offset(0, 12),
          ),
        ],
      ),
      padding: const EdgeInsets.fromLTRB(26, 32, 26, 28),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          ...head,
          if (_broken) ...[
            part(t('Who opened it'), '${letter.to}.'),
            part(t('What had gone wrong'), letter.wrong),
            part(t('How to hear it'), letter.hear),
            const SizedBox(height: 18),
            // The verse's own words, in ink on this paper in every look.
            Theme(
              data: ThemeData(
                colorScheme: const ColorScheme.light(
                  primary: _red,
                  surface: _paper,
                  onSurface: _ink,
                ),
              ),
              child: VerseWords(letter.start, repository: widget.repository),
            ),
            const SizedBox(height: 10),
            FilledButton(
              style: FilledButton.styleFrom(
                backgroundColor: _red,
                foregroundColor: const Color(0xFFF8ECD4),
                minimumSize: const Size.fromHeight(52),
              ),
              onPressed: () => Navigator.of(context).pop(Passage(book.id, 1)),
              child: Text(t('Read it in one sitting')),
            ),
          ] else ...[
            const SizedBox(height: 34),
            Center(
              child: Semantics(
                button: true,
                child: InkWell(
                  borderRadius: BorderRadius.circular(60),
                  onTap: () => setState(() => _broken = true),
                  child: Padding(
                    padding: const EdgeInsets.all(8),
                    child: Column(
                      children: [
                        Container(
                          width: 92,
                          height: 92,
                          alignment: Alignment.center,
                          decoration: const BoxDecoration(
                            shape: BoxShape.circle,
                            gradient: RadialGradient(
                              center: Alignment(-0.3, -0.4),
                              colors: [Color(0xFFC4452B), Color(0xFF7D1D10)],
                              stops: [0, 0.85],
                            ),
                            boxShadow: [
                              BoxShadow(
                                color: Color(0x803C0A00),
                                blurRadius: 14,
                                offset: Offset(0, 6),
                              ),
                            ],
                          ),
                          child: const ExcludeSemantics(
                            child: Text(
                              'Π',
                              style: TextStyle(
                                fontFamily: 'Spectral',
                                fontSize: 42,
                                color: Color(0xFFF0C9A6),
                              ),
                            ),
                          ),
                        ),
                        const SizedBox(height: 10),
                        Text(
                          t('Break the seal'),
                          style: const TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.w600,
                            color: Color(0xFF5B2A14),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ],
        ],
      ),
    );
    return GalleryScaffold(
      title: book.name,
      plain: true,
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 40),
        children: [
          _broken && filmMotion(context)
              ? TweenAnimationBuilder<double>(
                  tween: Tween(begin: 0, end: 1),
                  duration: const Duration(milliseconds: 620),
                  curve: const Cubic(0.22, 1, 0.36, 1),
                  builder: (context, at, child) => Transform(
                    alignment: Alignment.topCenter,
                    transform: Matrix4.identity()
                      ..setEntry(3, 2, 0.0011)
                      ..rotateX(-0.38 * (1 - at)),
                    child: child,
                  ),
                  child: RepaintBoundary(child: paper),
                )
              : paper,
        ],
      ),
    );
  }
}
