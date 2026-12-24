import 'package:flutter/material.dart';

import '../i18n/i18n.dart';
import '../siege/siege_service.dart';
import 'looks.dart';
import 'pages.dart';
import 'picture.dart';
import 'row.dart';
import 'rows.dart';
import 'scenery.dart';

/// Search in the screening room: type what you need, or start from a door.
class RoomFind extends StatefulWidget {
  const RoomFind({
    super.key,
    required this.look,
    required this.pages,
    required this.siege,
    required this.onSearch,
  });

  final RoomLook look;
  final RoomPages pages;
  final Siege siege;

  /// Searches the Bible itself for these words.
  final ValueChanged<String> onSearch;

  @override
  State<RoomFind> createState() => _RoomFindState();
}

/// Pages that fit what was typed, the best first.
List<RoomPage> findPages(String typed, bool Function(String view) has) {
  final words = [
    for (final word in _plain(typed).split(' '))
      if (word.isNotEmpty) word,
  ];
  if (words.isEmpty) return const [];
  final found = <(int, RoomPage)>[];
  for (final row in roomRows) {
    for (final page in row.pages) {
      if (!has(page.view)) continue;
      final title = ' ${_plain(t(page.title))}';
      final also = ' ${_plain(page.also)}';
      var fit = 0;
      for (final word in words) {
        if (title.contains(' $word')) {
          fit += 10;
        } else if (word.length > 1 && also.contains(' $word')) {
          fit += 6;
        } else if (word.length > 2 && title.contains(word)) {
          fit += 4;
        }
      }
      if (fit > 0) found.add((fit, page));
    }
  }
  // Pages that fit alike keep the order of the rows.
  final order = {for (final (i, each) in found.indexed) each.$2.view: i};
  found.sort((a, b) {
    final by = b.$1 - a.$1;
    return by != 0 ? by : order[a.$2.view]! - order[b.$2.view]!;
  });
  return [for (final (_, page) in found.take(12)) page];
}

String _plain(String text) => text
    .toLowerCase()
    .replaceAll(RegExp('[’\'“”".,?!:;()¿¡]'), '')
    .replaceAll(RegExp(r'[\s-]+'), ' ')
    .trim();

class _RoomFindState extends State<RoomFind> {
  final _words = TextEditingController();
  final _scroll = ScrollController();

  /// The door that was opened.
  int? _door;

  @override
  void dispose() {
    _words.dispose();
    _scroll.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final look = widget.look;
    final colors = look.colors;
    final typed = _words.text.trim();
    return Stack(
      fit: StackFit.expand,
      children: [
        RoomWall(look: look),
        ListenableBuilder(
          listenable: widget.siege,
          builder: (context, _) {
            final door = _door == null ? null : roomDoors[_door!];
            final found = typed.isNotEmpty
                ? findPages(typed, widget.pages.has)
                : [
                    for (final view in door?.$3 ?? const <String>[])
                      if (widget.pages.has(view)) ?roomPageOf(view),
                  ];
            Widget title(String text) => Padding(
              padding: const EdgeInsets.only(top: 26, bottom: 12),
              child: Semantics(
                header: true,
                child: Text(text, style: roomTitle(look, 34)),
              ),
            );
            return ListView(
              controller: _scroll,
              padding: EdgeInsets.fromLTRB(
                18,
                MediaQuery.paddingOf(context).top + 22,
                18,
                32,
              ),
              children: [
                Semantics(
                  header: true,
                  child: Text(
                    t('What do you need?'),
                    style: roomTitle(look, 56).copyWith(height: 0.98),
                  ),
                ),
                const SizedBox(height: 18),
                TextField(
                  controller: _words,
                  textInputAction: TextInputAction.search,
                  onChanged: (_) => setState(() {}),
                  onSubmitted: (_) {
                    if (typed.isNotEmpty) widget.onSearch(typed);
                  },
                  cursorColor: colors.base,
                  style: TextStyle(fontSize: 18, color: colors.base),
                  decoration: InputDecoration(
                    filled: true,
                    fillColor: colors.text,
                    hintText: t('Sleep, kings, bread, fear'),
                    hintStyle: TextStyle(
                      color: colors.base.withValues(alpha: 0.75),
                    ),
                    prefixIcon: Icon(
                      Icons.search,
                      color: colors.base,
                      semanticLabel: t('Search everything'),
                    ),
                    contentPadding: const EdgeInsets.symmetric(vertical: 18),
                    border: const OutlineInputBorder(
                      borderRadius: BorderRadius.all(Radius.circular(99)),
                      borderSide: BorderSide.none,
                    ),
                    focusedBorder: OutlineInputBorder(
                      borderRadius: const BorderRadius.all(Radius.circular(99)),
                      borderSide: BorderSide(color: colors.accent, width: 2),
                    ),
                  ),
                ),
                if (typed.isNotEmpty) ...[
                  const SizedBox(height: 14),
                  RoomButton(
                    look: look,
                    wide: true,
                    label: fill(t('Search the Bible for “{words}”'), {
                      'words': typed,
                    }),
                    onTap: () => widget.onSearch(typed),
                  ),
                ],
                if (found.isNotEmpty) ...[
                  if (typed.isEmpty) title(t(door!.$1)),
                  if (typed.isNotEmpty) const SizedBox(height: 22),
                  _columns(100, 11, 18, [
                    for (final page in found)
                      Poster(
                        look: look,
                        height: 150,
                        item: (
                          picture: page.picture,
                          title: t(page.title),
                          onTap: () => widget.pages.open(context, page.view),
                        ),
                      ),
                  ]),
                ],
                if (typed.isEmpty) ...[
                  title(t('Start from here')),
                  _columns(150, 10, 10, [
                    for (final (i, each) in roomDoors.indexed)
                      if (i != _door)
                        _Door(
                          look: look,
                          title: t(each.$1),
                          picture: each.$2,
                          onTap: () {
                            setState(() => _door = i);
                            _scroll.jumpTo(0);
                          },
                        ),
                  ]),
                ],
              ],
            );
          },
        ),
      ],
    );
  }

  /// As many columns of at least [least] as fit.
  Widget _columns(double least, double gap, double down, List<Widget> all) =>
      LayoutBuilder(
        builder: (context, box) {
          final n = ((box.maxWidth + gap) / (least + gap)).floor().clamp(1, 9);
          final width = (box.maxWidth - gap * (n - 1)) / n - 0.01;
          return Wrap(
            spacing: gap,
            runSpacing: down,
            children: [
              for (final each in all) SizedBox(width: width, child: each),
            ],
          );
        },
      );
}

class _Door extends StatelessWidget {
  const _Door({
    required this.look,
    required this.title,
    required this.picture,
    required this.onTap,
  });

  final RoomLook look;
  final String title;
  final String picture;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final corner = BorderRadius.circular(look.cut == PosterCut.round ? 14 : 0);
    return Press(
      onTap: onTap,
      label: title,
      child: Container(
        constraints: const BoxConstraints(minHeight: 118),
        decoration: BoxDecoration(
          borderRadius: corner,
          image: DecorationImage(
            image: roomPicture(picture, large: true),
            fit: BoxFit.cover,
            alignment: const Alignment(0, -0.44),
            colorFilter: picture[0] == 'p' ? null : look.bwFilter,
          ),
        ),
        child: Container(
          constraints: const BoxConstraints(minHeight: 118),
          padding: const EdgeInsets.fromLTRB(14, 30, 14, 10),
          alignment: AlignmentDirectional.bottomStart,
          decoration: BoxDecoration(
            borderRadius: corner,
            gradient: const LinearGradient(
              begin: Alignment.topCenter,
              end: Alignment.bottomCenter,
              colors: [Color(0x00000000), Color(0xD9000000)],
              stops: [0.1, 0.78],
            ),
          ),
          child: Text(
            title,
            style: roomTitle(look, look.scenic ? 26 : 30, color: Colors.white),
          ),
        ),
      ),
    );
  }
}
