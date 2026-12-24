import 'package:flutter/material.dart';

import '../data/bible_repository.dart';
import '../i18n/i18n.dart';
import '../reader/book_picker.dart';
import '../settings.dart';
import 'looks.dart';
import 'picture.dart';
import 'row.dart';
import 'rows.dart';

/// Asks for a chapter: the books as posters in the screening room, and the
/// list of books in the classic look.
Future<Passage?> pickChapter(
  BuildContext context,
  BibleRepository repository,
  Settings settings,
) async {
  final look = roomOf(settings);
  var list = look == null;
  if (look != null) {
    final picked = await showModalBottomSheet<Object>(
      context: context,
      showDragHandle: true,
      useSafeArea: true,
      isScrollControlled: true,
      builder: (_) => SizedBox(
        height: MediaQuery.sizeOf(context).height * 0.88,
        child: RoomBooks(
          look: look,
          books: repository.books,
          current: settings.lastPassage,
        ),
      ),
    );
    if (picked is Passage) return picked;
    list = picked == RoomBooks.all;
  }
  if (!list || !context.mounted) return null;
  return Navigator.of(context).push<Passage>(
    MaterialPageRoute(builder: (_) => BookPicker(books: repository.books)),
  );
}

/// The books as posters, then the chapters of the one picked. Closes with a
/// [Passage], or with [all] for the whole list.
class RoomBooks extends StatefulWidget {
  const RoomBooks({
    super.key,
    required this.look,
    required this.books,
    required this.current,
  });

  static const all = 'all';

  final RoomLook look;
  final List<Book> books;
  final Passage current;

  @override
  State<RoomBooks> createState() => _RoomBooksState();
}

class _RoomBooksState extends State<RoomBooks> {
  Book? _picked;

  void _open(Book book) => book.chapters == 1
      ? Navigator.of(context).pop(Passage(book.id, 1))
      : setState(() => _picked = book);

  @override
  Widget build(BuildContext context) {
    final picked = _picked;
    return PopScope(
      canPop: picked == null,
      onPopInvokedWithResult: (did, _) {
        if (!did) setState(() => _picked = null);
      },
      child: picked == null ? _shelves() : _chapters(picked),
    );
  }

  Widget _title(String text) => Padding(
    padding: const EdgeInsets.fromLTRB(18, 0, 18, 12),
    child: Text(text, style: roomTitle(widget.look, 34)),
  );

  Widget _shelves() {
    final byName = {for (final book in widget.books) book.name: book};
    return ListView(
      padding: const EdgeInsets.only(bottom: 24),
      children: [
        _title(t('Choose a book')),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 18),
          child: Align(
            alignment: AlignmentDirectional.centerStart,
            child: RoomButton(
              look: widget.look,
              quiet: true,
              label: fill(t('All {n} books'), {'n': widget.books.length}),
              onTap: () => Navigator.of(context).pop(RoomBooks.all),
            ),
          ),
        ),
        for (final (title, books) in roomShelves) ...[
          RowTitle(look: widget.look, title: t(title)),
          SizedBox(
            height: 174,
            child: ListView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.fromLTRB(18, 4, 18, 4),
              children: [
                for (final (name, picture) in books)
                  if (byName[name] case final book?)
                    Padding(
                      padding: const EdgeInsetsDirectional.only(end: 10),
                      child: _BookPoster(
                        look: widget.look,
                        name: name,
                        picture: picture,
                        onTap: () => _open(book),
                      ),
                    ),
              ],
            ),
          ),
        ],
      ],
    );
  }

  Widget _chapters(Book book) {
    final colors = widget.look.colors;
    return ListView(
      padding: const EdgeInsets.only(bottom: 24),
      children: [
        _title(book.name),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 18),
          child: GridView.extent(
            maxCrossAxisExtent: 64,
            mainAxisSpacing: 8,
            crossAxisSpacing: 8,
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            children: [
              for (var n = 1; n <= book.chapters; n++)
                () {
                  final here =
                      widget.current.book == book.id &&
                      widget.current.chapter == n;
                  return Material(
                    color: here ? colors.accent : colors.base,
                    borderRadius: BorderRadius.circular(10),
                    child: InkWell(
                      borderRadius: BorderRadius.circular(10),
                      onTap: () =>
                          Navigator.of(context).pop(Passage(book.id, n)),
                      child: Center(
                        child: Text(
                          '$n',
                          style: TextStyle(
                            fontSize: 17,
                            fontWeight: here ? FontWeight.w700 : null,
                            color: here ? colors.base : colors.text,
                          ),
                        ),
                      ),
                    ),
                  );
                }(),
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(18, 22, 18, 0),
          child: RoomButton(
            look: widget.look,
            quiet: true,
            wide: true,
            label: t('Back to the books'),
            onTap: () => setState(() => _picked = null),
          ),
        ),
      ],
    );
  }
}

class _BookPoster extends StatelessWidget {
  const _BookPoster({
    required this.look,
    required this.name,
    required this.picture,
    required this.onTap,
  });

  final RoomLook look;
  final String name;
  final String picture;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final shape = look.cut == PosterCut.round
        ? RoundedRectangleBorder(borderRadius: look.book)
        : look.shape;
    return Press(
      onTap: onTap,
      label: name,
      child: SizedBox(
        width: 116,
        height: 166,
        child: DecoratedBox(
          decoration: ShapeDecoration(
            shape: shape,
            image: DecorationImage(
              image: roomPicture(picture),
              fit: BoxFit.cover,
              colorFilter: picture[0] == 'p' ? null : look.bwFilter,
            ),
          ),
          child: DecoratedBox(
            decoration: ShapeDecoration(
              shape: shape is RoundedRectangleBorder
                  ? RoundedRectangleBorder(
                      borderRadius: look.book,
                      side: look.bookLine,
                    )
                  : shape,
              gradient: const LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                colors: [Color(0x00000000), Color(0xD9000000), Color(0xFF000000)],
                stops: [0.25, 0.72, 1],
              ),
            ),
            child: Padding(
              padding: const EdgeInsets.all(10),
              child: Align(
                alignment: AlignmentDirectional.bottomStart,
                child: MediaQuery.withClampedTextScaling(
                  maxScaleFactor: 1.3,
                  child: Text(
                    name,
                    style: roomTitle(
                      look,
                      look.scenic ? 18 : 24,
                      color: Colors.white,
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
