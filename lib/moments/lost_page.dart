/// Why isn't this in my Bible: one honest page for every book outside the 66.
library;

import 'package:flutter/material.dart';

import '../data/bible_repository.dart';
import '../i18n/i18n.dart';
import '../reader/book_picker.dart' show acceptance;
import '../ui/cards.dart';
import '../ui/gallery.dart';
import 'moments.dart';
import 'stage.dart';

String _why(Moments moments, Book book) =>
    moments.lost[book.section] ?? moments.lost['other']!;

class LostPage extends StatelessWidget {
  const LostPage({super.key, required this.repository, required this.moments});

  final BibleRepository repository;
  final Moments moments;

  @override
  Widget build(BuildContext context) {
    final shelves = <String, List<Book>>{};
    for (final book in repository.books) {
      if (book.section == 'Old Testament' || book.section == 'New Testament') {
        continue;
      }
      shelves.putIfAbsent(book.section, () => []).add(book);
    }
    final list = shelves.entries.toList();
    return GalleryScaffold(
      title: t('Why isn’t this in my Bible?'),
      body: ListView.builder(
        padding: const EdgeInsets.fromLTRB(16, 0, 16, 32),
        itemCount: list.length + 1,
        itemBuilder: (context, i) {
          if (i == 0) {
            return Text(
              t('Who kept each book, who did not, and why.'),
              style: quietOf(context).copyWith(fontSize: 16),
            );
          }
          final books = list[i - 1].value;
          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const SizedBox(height: 28),
              Text(
                books.first.section,
                style: galleryTitle(
                  context,
                  23,
                ).copyWith(fontWeight: FontWeight.w400),
              ),
              const SizedBox(height: 8),
              Text(_why(moments, books.first), style: proseOf(context)),
              const SizedBox(height: 12),
              CardGrid(
                padding: EdgeInsets.zero,
                children: [
                  for (final book in books)
                    CardTile(
                      title: book.name,
                      onTap: () => openOver(
                        context,
                        LostBookPage(book: book, why: _why(moments, book)),
                      ),
                    ),
                ],
              ),
            ],
          );
        },
      ),
    );
  }
}

/// One of the books, and where it stands.
class LostBookPage extends StatelessWidget {
  const LostBookPage({super.key, required this.book, required this.why});

  final Book book;
  final String why;

  @override
  Widget build(BuildContext context) => GalleryScaffold(
    title: book.name,
    body: ListView(
      padding: const EdgeInsets.fromLTRB(16, 0, 16, 32),
      children: [
        Text(
          acceptance(book),
          style: TextStyle(
            fontSize: 16,
            height: 1.45,
            color: Theme.of(context).colorScheme.primary,
          ),
        ),
        if (book.date.isNotEmpty) ...[
          const SizedBox(height: 8),
          Text(book.date, style: quietOf(context)),
        ],
        const SizedBox(height: 16),
        Text(why, style: proseOf(context)),
        if (book.intro.isNotEmpty) ...[
          const SizedBox(height: 14),
          Text(book.intro, style: proseOf(context)),
        ],
        const SizedBox(height: 24),
        FilledButton(
          onPressed: () => Navigator.of(context).pop(Passage(book.id, 1)),
          child: Text(t('Read it for yourself')),
        ),
      ],
    ),
  );
}
