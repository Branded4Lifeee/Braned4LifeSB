import 'package:flutter/material.dart';

import '../data/bible_repository.dart';
import '../i18n/i18n.dart';
import '../settings.dart';
import '../siege/siege_service.dart';
import 'looks.dart';
import 'looks_picker.dart';
import 'pages.dart';
import 'picture.dart';
import 'pictures.dart';
import 'row.dart';
import 'rows.dart';
import 'scenery.dart';

/// Home of the screening room: a big picture, buttons for what to show, and
/// rows of posters. Nothing is behind a menu.
class RoomHome extends StatefulWidget {
  const RoomHome({
    super.key,
    required this.look,
    required this.repository,
    required this.settings,
    required this.pages,
    required this.siege,
    required this.onListen,
    this.now,
  });

  final RoomLook look;
  final BibleRepository repository;
  final Settings settings;
  final RoomPages pages;
  final Siege siege;

  /// Reads a chapter aloud.
  final ValueChanged<Passage> onListen;

  /// Tests fix the day.
  final DateTime? now;

  @override
  State<RoomHome> createState() => _RoomHomeState();
}

class _RoomHomeState extends State<RoomHome> {
  final _scroll = ScrollController();
  final _chips = [for (final _ in roomChannels) GlobalKey()];

  /// The button that is on, kept while the app runs.
  static var _channel = 0;
  var _heroHeight = 0.0;

  RoomLook get look => widget.look;

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  void _choose(int i) {
    setState(() => _channel = i);
    // Back to the first row, without the big picture coming down again.
    if (_scroll.offset > _heroHeight) _scroll.jumpTo(_heroHeight);
    if (_chips[i].currentContext case final chip?) {
      Scrollable.ensureVisible(
        chip,
        alignment: 0.5,
        duration: MediaQuery.disableAnimationsOf(context)
            ? Duration.zero
            : const Duration(milliseconds: 260),
        curve: Curves.easeOutCubic,
      );
    }
  }

  /// "MRK 4:38" as its book and chapter, and as people say it.
  ({int book, int chapter, String name}) _placed(String ref) {
    final [code, ...rest] = ref.split(' ');
    final at = rest.firstOrNull ?? '1';
    for (final book in widget.repository.books) {
      if (book.code == code) {
        return (
          book: book.id,
          chapter: int.parse(at.split(':').first),
          name: '${book.name} $at',
        );
      }
    }
    return (book: 0, chapter: 0, name: ref);
  }

  void _open(String view) => widget.pages.open(context, view);

  @override
  Widget build(BuildContext context) {
    final media = MediaQuery.of(context);
    final part = media.size.height * (look.scenic ? 0.74 : 0.7);
    // Larger letters need more of the page.
    final most =
        (look.scenic ? 620.0 : 560.0) * (media.textScaler.scale(16) / 16);
    _heroHeight = part < most ? part : most;
    if (_heroHeight < 380) _heroHeight = 380;
    final at = widget.settings.lastPassage;
    final book = widget.repository.book(at.book);
    final here = book.chapters > 1 ? '${book.name} ${at.chapter}' : book.name;

    final heads = <Widget>[];
    if (look.scenic) {
      final paintings = [
        for (final p in roomPaintings)
          if (_placed(p.$2) case final place when place.book == book.id)
            (place.chapter, p),
      ]..sort((a, b) => _near(a.$1, at.chapter) - _near(b.$1, at.chapter));
      final photos = [
        for (final p in roomPhotos)
          if (_placed(p.$2).book == book.id) p,
      ];
      final first = paintings.firstOrNull;
      final exact = first != null && first.$1 == at.chapter;
      final cover = roomShelves
          .expand((shelf) => shelf.$2)
          .where((each) => each.$1 == book.name)
          .firstOrNull;
      heads.add(
        _hero(
          picture: exact ? 'p${first.$2.$1}' : cover?.$2 ?? 'd63',
          title: here,
          under: exact
              ? '${first.$2.$3}. ${fill(t('Painted by {by}'), {'by': first.$2.$4})}.'
              : t('Where you left off'),
          buttons: [
            RoomButton(look: look, label: t('Read'), onTap: () => _open('read')),
            RoomButton(
              look: look,
              quiet: true,
              label: t('Listen'),
              onTap: () => widget.onListen(Passage(at.book, at.chapter)),
            ),
          ],
        ),
      );
      if (paintings.isNotEmpty || photos.isNotEmpty) {
        heads.add(
          PosterRow(
            look: look,
            title: fill(t('Pictures from {book}'), {'book': book.name}),
            items: [
              for (final (_, p) in paintings)
                (
                  picture: 'p${p.$1}',
                  title: p.$3,
                  onTap: () => _open('sight/paintings'),
                ),
              for (final p in photos)
                (
                  picture: 't${p.$1}',
                  title: p.$3,
                  onTap: () => _open('sight/then'),
                ),
            ],
          ),
        );
      }
    } else {
      // A new painting each day, as on the website.
      final now = widget.now ?? DateTime.now();
      final day =
          DateTime.utc(now.year, now.month, now.day).millisecondsSinceEpoch ~/
          Duration.millisecondsPerDay;
      final start = roomPaintings.indexWhere((p) => p.$1 == '436176');
      final today = roomPaintings[(start + day - 20810) % roomPaintings.length];
      heads.add(
        _hero(
          picture: 'p${today.$1}',
          title: today.$3,
          under: fill(
            t('{ref}, painted by {by}. Walk through it, one detail at a time.'),
            {'ref': _placed(today.$2).name, 'by': today.$4},
          ),
          buttons: [
            RoomButton(
              look: look,
              icon: Icons.play_arrow,
              label: t('Walk in'),
              onTap: () => _open('sight/paintings'),
            ),
            RoomButton(
              look: look,
              quiet: true,
              label: fill(t('Keep reading {place}'), {'place': here}),
              onTap: () => _open('read'),
            ),
          ],
        ),
      );
    }

    final keep = roomChannels[_channel].$2;
    return Stack(
      fit: StackFit.expand,
      children: [
        RoomWall(look: look),
        // Ask Siege has a poster only while the server has Siege on.
        ListenableBuilder(
          listenable: widget.siege,
          builder: (context, _) {
            final rows = [
              for (final row in roomRows)
                if (keep.isEmpty || keep.contains(row.key))
                  (
                    row.title,
                    [
                      for (final page in row.pages)
                        if (widget.pages.has(page.view)) page,
                    ],
                  ),
            ];
            return ListView.builder(
              controller: _scroll,
              padding: const EdgeInsets.only(bottom: 32),
              itemCount: heads.length + 1 + rows.length,
              itemBuilder: (context, i) {
                if (i < heads.length) return heads[i];
                if (i == heads.length) return _buttons();
                final n = i - heads.length - 1;
                final (title, pages) = rows[n];
                return PosterRow(
                  look: look,
                  title: t(title),
                  wide: n % 3 == 1,
                  items: [
                    for (final page in pages)
                      (
                        picture: page.picture,
                        title: t(page.title),
                        onTap: () => _open(page.view),
                      ),
                  ],
                );
              },
            );
          },
        ),
      ],
    );
  }

  /// This chapter first, then the rest of the book in order.
  static int _near(int chapter, int here) => chapter == here ? -1 : chapter;

  Widget _hero({
    required String picture,
    required String title,
    required String under,
    required List<Widget> buttons,
  }) {
    final top = MediaQuery.paddingOf(context).top;
    return SizedBox(
      height: _heroHeight,
      child: Stack(
        fit: StackFit.expand,
        children: [
          LargePicture(id: picture, look: look),
          RoomScenery(look: look),
          Positioned(
            left: 18,
            right: 18,
            bottom: 6,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Semantics(
                  header: true,
                  child: Text(
                    title,
                    // A long name is set smaller, or it runs up over the picture.
                    style: roomTitle(
                      look,
                      title.length > 36
                          ? 38
                          : title.length > 20
                          ? 46
                          : 58,
                    ).copyWith(height: 0.95),
                  ),
                ),
                const SizedBox(height: 10),
                Padding(
                  // Room for the candles.
                  padding: EdgeInsets.only(
                    right: look.key == 'scene-candle' ? 70 : 0,
                  ),
                  child: Text(
                    under,
                    style: TextStyle(
                      fontSize: 16,
                      height: 1.35,
                      color: look.colors.text,
                      shadows: [
                        Shadow(color: look.colors.base, blurRadius: 6),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 18),
                Wrap(spacing: 10, runSpacing: 10, children: buttons),
              ],
            ),
          ),
          // Last, so a long title never covers it.
          Positioned(
            top: top + 8,
            right: 10,
            child: IconButton(
              tooltip: t('Change the theme'),
              style: IconButton.styleFrom(
                backgroundColor: const Color(0x99110000),
                foregroundColor: Colors.white,
                minimumSize: const Size(48, 48),
              ),
              icon: const Icon(Icons.palette_outlined),
              onPressed: () => pickRoomLook(context, widget.settings),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buttons() => Semantics(
    label: t('What to show'),
    container: true,
    explicitChildNodes: true,
    child: SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      padding: const EdgeInsets.fromLTRB(18, 20, 18, 0),
      child: Row(
        children: [
          for (final (i, (title, _)) in roomChannels.indexed)
            Padding(
              key: _chips[i],
              padding: const EdgeInsetsDirectional.only(end: 8),
              child: Semantics(
                button: true,
                selected: i == _channel,
                child: Material(
                  color: i == _channel ? look.colors.text : look.colors.raised,
                  shape: const StadiumBorder(),
                  clipBehavior: Clip.antiAlias,
                  child: InkWell(
                    onTap: () => _choose(i),
                    child: Container(
                      constraints: const BoxConstraints(minHeight: 48),
                      padding: const EdgeInsets.symmetric(horizontal: 17),
                      alignment: Alignment.center,
                      child: Text(
                        t(title),
                        style: TextStyle(
                          fontSize: 16,
                          fontWeight: i == _channel
                              ? FontWeight.w700
                              : FontWeight.w400,
                          color: i == _channel
                              ? look.colors.base
                              : look.colors.text,
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    ),
  );
}
