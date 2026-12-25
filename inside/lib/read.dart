import 'package:flutter/material.dart';

import 'bible.dart';
import 'look.dart';

/// The books, and the words being looked for.
class BooksPage extends StatefulWidget {
  const BooksPage({super.key});

  @override
  State<BooksPage> createState() => _BooksPageState();
}

class _BooksPageState extends State<BooksPage> {
  final words = TextEditingController();
  List<({Place at, String text})>? found;

  @override
  void dispose() {
    words.dispose();
    super.dispose();
  }

  void _look() => setState(
    () => found = words.text.trim().isEmpty
        ? null
        : Inside.of(context).bible.search(words.text),
  );

  @override
  Widget build(BuildContext context) {
    final books = Inside.of(context).bible.books;
    final found = this.found;
    Widget shelf(String name, bool old) => SliverMainAxisGroup(
      slivers: [
        SliverPadding(
          padding: const EdgeInsets.fromLTRB(20, 24, 20, 10),
          sliver: SliverToBoxAdapter(child: Text(name, style: title(26))),
        ),
        SliverPadding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          sliver: SliverGrid(
            gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(
              maxCrossAxisExtent: 220,
              mainAxisExtent: 56,
              mainAxisSpacing: 8,
              crossAxisSpacing: 8,
            ),
            delegate: SliverChildListDelegate.fixed([
              for (final book in books)
                if (book.old == old)
                  Material(
                    color: raised,
                    borderRadius: BorderRadius.circular(12),
                    clipBehavior: Clip.antiAlias,
                    child: InkWell(
                      onTap: () => Navigator.of(context).push(
                        MaterialPageRoute<void>(
                          builder: (_) => ChaptersPage(book: book),
                        ),
                      ),
                      child: Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 14),
                        child: Align(
                          alignment: Alignment.centerLeft,
                          child: Text(
                            book.name,
                            maxLines: 2,
                            style: const TextStyle(fontSize: 16, height: 1.15),
                          ),
                        ),
                      ),
                    ),
                  ),
            ]),
          ),
        ),
      ],
    );
    return SafeArea(
      child: CustomScrollView(
        slivers: [
          SliverPadding(
            padding: const EdgeInsets.fromLTRB(16, 20, 16, 0),
            sliver: SliverToBoxAdapter(
              child: TextField(
                controller: words,
                textInputAction: TextInputAction.search,
                onSubmitted: (_) => _look(),
                decoration: InputDecoration(
                  hintText: 'Find words in the Bible',
                  prefixIcon: const Icon(Icons.search),
                  suffixIcon: found == null
                      ? null
                      : IconButton(
                          tooltip: 'Clear',
                          icon: const Icon(Icons.close),
                          onPressed: () {
                            words.clear();
                            _look();
                          },
                        ),
                ),
              ),
            ),
          ),
          if (found == null) ...[
            shelf('New Testament', false),
            shelf('Old Testament', true),
          ] else ...[
            SliverPadding(
              padding: const EdgeInsets.all(20),
              sliver: SliverToBoxAdapter(
                child: Text(
                  found.isEmpty
                      ? 'No verse has all of those words.'
                      : found.length == 200
                      ? 'The first 200 verses'
                      : found.length == 1
                      ? 'One verse'
                      : '${found.length} verses',
                  style: quiet,
                ),
              ),
            ),
            SliverList.builder(
              itemCount: found.length,
              itemBuilder: (context, i) => ListTile(
                title: Text(
                  '${found[i].at}',
                  style: const TextStyle(
                    color: gold,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                subtitle: Text(
                  found[i].text,
                  style: const TextStyle(color: ivory, height: 1.4),
                ),
                onTap: () => openPlace(context, found[i].at),
              ),
            ),
          ],
          const SliverPadding(padding: EdgeInsets.only(bottom: 24)),
        ],
      ),
    );
  }
}

Future<void> openPlace(BuildContext context, Place at) => Navigator.of(
  context,
).push(MaterialPageRoute<void>(builder: (_) => ReadPage(start: at)));

/// A book's chapters, under its introduction.
class ChaptersPage extends StatelessWidget {
  const ChaptersPage({super.key, required this.book});

  final Book book;

  @override
  Widget build(BuildContext context) {
    final intro = Inside.of(context).bible.intro(book);
    return Scaffold(
      appBar: AppBar(title: Text(book.name)),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              for (var chapter = 1; chapter <= book.chapters; chapter++)
                SizedBox.square(
                  dimension: 56,
                  child: Material(
                    color: raised,
                    borderRadius: BorderRadius.circular(12),
                    clipBehavior: Clip.antiAlias,
                    child: InkWell(
                      onTap: () => openPlace(context, Place(book, chapter)),
                      child: Center(child: Text('$chapter', style: title(20))),
                    ),
                  ),
                ),
            ],
          ),
          if (intro != null) ...[
            const SizedBox(height: 32),
            Text('About this book', style: title(26)),
            const SizedBox(height: 12),
            for (final part in intro.split('\n'))
              Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child: Text(
                  part,
                  style: const TextStyle(fontSize: 16, height: 1.5),
                ),
              ),
          ],
        ],
      ),
    );
  }
}

/// A chapter, its notes and the voice.
class ReadPage extends StatefulWidget {
  const ReadPage({super.key, required this.start});

  final Place start;

  @override
  State<ReadPage> createState() => _ReadPageState();
}

class _ReadPageState extends State<ReadPage> {
  late var at = widget.start;
  late Inside inside;
  final _wanted = GlobalKey();
  var _verses = const <Verse>[];
  var _notes = const <Note>[];

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    inside = Inside.of(context);
    if (_verses.isEmpty) _open(at);
  }

  void _open(Place place) {
    at = place;
    _verses = inside.bible.chapter(place);
    _notes = inside.bible.notes(place);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      inside.keep.reading = '${place.book.code} ${place.chapter}';
      final verse = _wanted.currentContext;
      if (verse != null) Scrollable.ensureVisible(verse, alignment: 0.2);
    });
  }

  void _go(Place? place) {
    if (place == null) return;
    setState(() => _open(place));
  }

  void _verse(Verse verse) {
    final notes = [
      for (final note in _notes)
        if (note.verse == verse.number) note,
    ];
    final other = inside.keep.kjv ? verse.text : verse.kjv;
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      backgroundColor: raised,
      builder: (context) => DraggableScrollableSheet(
        expand: false,
        maxChildSize: 0.9,
        builder: (context, scroll) => ListView(
          controller: scroll,
          padding: const EdgeInsets.fromLTRB(20, 0, 20, 32),
          children: [
            Text(
              '${Place(at.book, at.chapter, verse.number)}',
              style: title(26),
            ),
            if (other != null) ...[
              const SizedBox(height: 16),
              Text(
                inside.keep.kjv
                    ? 'Berean Standard Bible'
                    : 'King James Version',
                style: const TextStyle(
                  color: gold,
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: 4),
              Text(other, style: const TextStyle(fontSize: 18, height: 1.5)),
            ],
            const SizedBox(height: 20),
            Text(
              notes.isEmpty
                  ? 'No study note begins at this verse.'
                  : 'Study notes',
              style: const TextStyle(color: gold, fontWeight: FontWeight.w700),
            ),
            for (final note in notes)
              Padding(
                padding: const EdgeInsets.only(top: 8),
                child: Text(
                  note.body,
                  style: const TextStyle(fontSize: 17, height: 1.55),
                ),
              ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: Listenable.merge([inside.keep, inside.voice]),
    builder: (context, _) {
      final keep = inside.keep;
      final voice = inside.voice;
      final noted = {for (final note in _notes) note.verse};
      final reading = voice.at;
      final here =
          reading != null &&
          reading.book == at.book &&
          reading.chapter == at.chapter;
      final before = inside.bible.before(at), after = inside.bible.after(at);
      return Scaffold(
        appBar: AppBar(
          title: Text('${Place(at.book, at.chapter)}'),
          actions: [
            IconButton(
              tooltip: 'Smaller words',
              icon: const Icon(Icons.text_decrease),
              onPressed: () => keep.size -= 2,
            ),
            IconButton(
              tooltip: 'Larger words',
              icon: const Icon(Icons.text_increase),
              onPressed: () => keep.size += 2,
            ),
            TextButton(
              onPressed: () => keep.kjv = !keep.kjv,
              child: Text(
                keep.kjv ? 'KJV' : 'BSB',
                semanticsLabel: 'Change translation',
              ),
            ),
          ],
        ),
        body: SelectionArea(
          child: ListView(
            key: ValueKey('${at.book.id}.${at.chapter}'),
            // The whole chapter is laid out, so that a verse can be gone to.
            scrollCacheExtent: const ScrollCacheExtent.pixels(100000),
            padding: const EdgeInsets.fromLTRB(20, 8, 20, 32),
            children: [
              for (final verse in _verses) ...[
                if (verse.heading case final heading?)
                  Padding(
                    padding: const EdgeInsets.only(top: 20, bottom: 8),
                    child: Text(heading, style: title(keep.size + 5)),
                  ),
                InkWell(
                  key: verse.number == at.verse ? _wanted : null,
                  onTap: () => _verse(verse),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(vertical: 5),
                    child: Text.rich(
                      TextSpan(
                        children: [
                          if (verse.number > 0)
                            TextSpan(
                              text: '${verse.number} ',
                              style: TextStyle(
                                color: noted.contains(verse.number)
                                    ? gold
                                    : mist,
                                fontSize: keep.size * 0.68,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          TextSpan(
                            text: keep.kjv
                                ? verse.kjv ?? verse.text
                                : verse.text,
                            style: verse.number == 0
                                ? const TextStyle(color: mist)
                                : verse.number == at.verse
                                ? const TextStyle(color: gold)
                                : null,
                          ),
                        ],
                      ),
                      style: TextStyle(
                        fontFamily: 'Spectral',
                        fontSize: verse.number == 0 ? keep.size - 3 : keep.size,
                        height: 1.6,
                      ),
                    ),
                  ),
                ),
              ],
              const SizedBox(height: 20),
              const Text(
                'Tap a verse for its study notes. Gold numbers have them.',
                style: quiet,
              ),
              const SizedBox(height: 20),
              Row(
                children: [
                  if (before != null)
                    Expanded(
                      child: OutlinedButton(
                        onPressed: () => _go(before),
                        child: Text('$before', textAlign: TextAlign.center),
                      ),
                    ),
                  if (before != null && after != null)
                    const SizedBox(width: 12),
                  if (after != null)
                    Expanded(
                      child: FilledButton(
                        onPressed: () => _go(after),
                        child: Text('$after', textAlign: TextAlign.center),
                      ),
                    ),
                ],
              ),
            ],
          ),
        ),
        floatingActionButton: voice.has(at.book)
            ? FloatingActionButton.extended(
                backgroundColor: gold,
                foregroundColor: deep,
                onPressed: () => here ? voice.toggle() : voice.play(at),
                icon: Icon(
                  here && voice.playing ? Icons.pause : Icons.play_arrow,
                ),
                label: Text(here && voice.playing ? 'Pause' : 'Listen'),
              )
            : null,
      );
    },
  );
}
