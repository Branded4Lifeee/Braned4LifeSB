import 'package:flutter/material.dart';

import '../data/bible_repository.dart';
import '../data/sections.dart';
import '../i18n/i18n.dart';
import '../moments/moments.dart';

/// Which books the picker lists.
enum _Filter {
  all('All books'),
  jewish('Jewish', Canon.jewish),
  protestant('Protestant', Canon.protestant),
  catholic('Catholic', Canon.catholic),
  orthodox('Orthodox', Canon.orthodox),
  ethiopian('Ethiopian', Canon.ethiopian),
  outside('Outside these canons');

  const _Filter(this.title, [this.canon]);

  final String title;
  final Canon? canon;

  /// [title] in the language being shown.
  String get label => switch (this) {
    all => t('All books'),
    outside => t('Outside these canons'),
    _ => canonName(canon!),
  };

  bool accepts(Book book) => switch (this) {
    all => true,
    outside => book.canons.isEmpty,
    _ => book.inCanon(canon!),
  };
}

/// Lists books by section; choosing a chapter returns it as a [Passage].
class BookPicker extends StatefulWidget {
  const BookPicker({super.key, required this.books});

  final List<Book> books;

  @override
  State<BookPicker> createState() => _BookPickerState();
}

class _BookPickerState extends State<BookPicker> {
  var filter = _Filter.all;

  /// Only books that can be read in this many minutes; null for any.
  int? _time;

  @override
  void initState() {
    super.initState();
    if (Moments.now == null) {
      Moments.load().then((_) {
        if (mounted) setState(() {});
      }).ignore();
    }
  }

  static String _long(int minutes) => minutes < 60
      ? fill(t('{n} min'), {'n': minutes})
      : fill(t('{n} hr'), {
          'n': switch ((minutes / 30).round()) {
            final halves when halves.isEven => halves ~/ 2,
            final halves => halves / 2,
          },
        });

  @override
  Widget build(BuildContext context) {
    final times = Moments.now;
    final books = [
      for (final book in widget.books)
        if (filter.accepts(book) &&
            (_time == null || (times?.minutesFor(book.id) ?? 1e9) <= _time!))
          book,
    ];
    final sections = {for (final book in books) book.section};
    // A new key per filter resets the tabs to match its sections.
    return DefaultTabController(
      key: ValueKey((filter, _time)),
      length: sections.length,
      child: Scaffold(
        appBar: AppBar(
          title: Text(t('Books')),
          actions: [
            if (times != null)
              PopupMenuButton<int>(
                tooltip: t('How long do you have?'),
                icon: Icon(
                  Icons.timer_outlined,
                  color: _time == null
                      ? null
                      : Theme.of(context).colorScheme.primary,
                ),
                initialValue: _time ?? 0,
                onSelected: (value) =>
                    setState(() => _time = value == 0 ? null : value),
                itemBuilder: (_) => [
                  PopupMenuItem(value: 0, child: Text(t('Any length'))),
                  for (final value in readingTimes)
                    PopupMenuItem(value: value, child: Text(_long(value))),
                ],
              ),
            PopupMenuButton<_Filter>(
              tooltip: t('Filter by tradition'),
              icon: const Icon(Icons.filter_list),
              initialValue: filter,
              onSelected: (value) => setState(() => filter = value),
              itemBuilder: (_) => [
                for (final value in _Filter.values)
                  PopupMenuItem(value: value, child: Text(value.label)),
              ],
            ),
          ],
          bottom: TabBar(
            isScrollable: true,
            tabs: [for (final section in sections) Tab(text: section)],
          ),
        ),
        body: TabBarView(
          children: [
            for (final section in sections)
              ListView(
                children: [
                  Padding(
                    padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
                    child: Text(
                      sectionNotes[section] ?? '',
                      style: Theme.of(context).textTheme.bodySmall,
                    ),
                  ),
                  for (final book in books.where((b) => b.section == section))
                    _bookTile(context, book),
                ],
              ),
          ],
        ),
      ),
    );
  }

  Widget _bookTile(BuildContext context, Book book) {
    return ExpansionTile(
      title: Text(book.name),
      subtitle: Text(
        [
          if (Moments.now?.minutesFor(book.id) case final minutes?)
            _long(minutes),
          if (book.date.isNotEmpty) book.date,
        ].join(' · '),
        style: Theme.of(context).textTheme.bodySmall,
      ),
      childrenPadding: const EdgeInsets.all(8),
      expandedCrossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (book.intro.isNotEmpty) Text(book.intro),
        const SizedBox(height: 4),
        Text(acceptance(book), style: Theme.of(context).textTheme.bodySmall),
        Wrap(
          children: [
            for (var chapter = 1; chapter <= book.chapters; chapter++)
              TextButton(
                onPressed: () =>
                    Navigator.of(context).pop(Passage(book.id, chapter)),
                child: Text('$chapter'),
              ),
          ],
        ),
      ],
    );
  }
}

/// Which of the five canons include a book, as a sentence.
String acceptance(Book book) {
  final included = Canon.values.where(book.inCanon);
  return included.isEmpty
      ? t('Not in the Jewish, Protestant, Catholic, Orthodox or Ethiopian canon.')
      : fill(t('In the canon: {canons}.'), {
          'canons': included.map(canonName).join(', '),
        });
}

/// A canon's name in the language being shown.
String canonName(Canon canon) => switch (canon) {
  Canon.jewish => t('Jewish'),
  Canon.protestant => t('Protestant'),
  Canon.catholic => t('Catholic'),
  Canon.orthodox => t('Orthodox'),
  Canon.ethiopian => t('Ethiopian'),
};
