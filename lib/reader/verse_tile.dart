import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';

import '../data/bible_repository.dart';
import '../data/layout.dart';
import '../data/user_data.dart';
import '../moments/moments.dart' show Moments, Tapped;
import '../page/page.dart';
import '../reading_font.dart';
import '../sound/listening.dart';
import '../study/mark_bar.dart';
import '../i18n/i18n.dart';

/// The smarter page's marks in the words: who speaks, what kind of sentence it
/// is, and who a pronoun means.
typedef PageInk = ({
  PageFacts facts,
  PageMarks on,
  Map<int, Voice> voices,
  Map<int, Color> colors,
  ValueChanged<WhoAside> onWho,
});

class VerseTile extends StatelessWidget {
  const VerseTile({
    super.key,
    required this.verse,
    required this.textSize,
    required this.showOriginal,
    required this.highlighted,
    required this.onTap,
    this.lit = false,
    this.mark = const Mark(),
    this.panel,
    this.beside,
    this.besideName = '',
    this.setting = VerseSetting.plain,
    this.inLines = false,
    this.numberChars = 2,
    this.showNotes = true,
    this.notesOpen = false,
    this.onNotes,
    this.friendMarks = const [],
    this.onMeasure,
    this.onLongPress,
    this.ink,
    this.margin,
    this.onVoices,
  });

  final Verse verse;
  final double textSize;
  final bool showOriginal;
  final bool highlighted;
  final VoidCallback onTap;

  /// Whether the word chosen in the open study panel is used here too.
  final bool lit;
  final Mark mark;

  /// Study material unfolded under this verse, if it is open.
  final Widget? panel;

  /// The verse in another translation, if one is shown, and its short name.
  final String? beside;
  final String besideName;

  /// Lines, a gap above and footnotes, if the verse has any.
  final VerseSetting setting;

  /// Whether the chapter is poetry or a list, so verses are set in lines.
  final bool inLines;

  /// The widest verse number in the chapter, so lines of poetry line up.
  final int numberChars;

  /// Whether footnote marks show in the text.
  final bool showNotes;

  /// Whether the notes are unfolded under the verse.
  final bool notesOpen;
  final VoidCallback? onNotes;

  /// Friends reading with you who highlighted this verse: their initial and
  /// highlight colour.
  final List<(String, int)> friendMarks;

  /// Opens what a measure in the words comes to today; null leaves them as
  /// plain words.
  final ValueChanged<Tapped>? onMeasure;

  /// Held down: the verse X-ray.
  final VoidCallback? onLongPress;

  /// Marks in the words; null for plain words.
  final PageInk? ink;

  /// Notes that stand under the verse.
  final Widget? margin;

  /// Someone in the reader's group has spoken on this verse: a small light
  /// that opens what they said.
  final VoidCallback? onVoices;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isTitle = verse.label == '0';
    final original = verse.original;
    final color = mark.highlight;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (setting.gap && verse.heading == null)
          SizedBox(height: textSize * 0.55),
        if (verse.heading case final heading?)
          // Between two gold rules, in the serif's italic, as the website.
          Padding(
            padding: const EdgeInsets.fromLTRB(0, 32, 0, 12),
            child: Row(
              children: [
                Expanded(child: _rule(theme.colorScheme.primary, false)),
                Flexible(
                  flex: 4,
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 12),
                    child: Text(
                      heading,
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        fontFamily: 'Spectral',
                        fontStyle: FontStyle.italic,
                        fontSize: 19,
                        height: 1.3,
                        color: theme.colorScheme.primary,
                      ),
                    ),
                  ),
                ),
                Expanded(child: _rule(theme.colorScheme.primary, true)),
              ],
            ),
          ),
        InkWell(
          borderRadius: BorderRadius.circular(12),
          onTap: onTap,
          onLongPress: onLongPress,
          child: Container(
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(12),
              border: lit
                  ? Border.all(color: theme.colorScheme.primary, width: 1.5)
                  : friendMarks.isNotEmpty
                  ? Border(
                      bottom: BorderSide(
                        color: highlightColors[friendMarks.first.$2].withValues(
                          alpha: 1,
                        ),
                        width: 3,
                      ),
                    )
                  : null,
              color: color != null
                  ? highlightColors[color]
                  : panel != null || highlighted
                  ? theme.colorScheme.surfaceContainerHigh
                  : null,
            ),
            padding: const EdgeInsets.fromLTRB(8, 6, 8, 8),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                _Taps(
                  builder: (context, tap) =>
                      _words(context, theme, isTitle, tap),
                ),
                if (showNotes && setting.notes.isNotEmpty)
                  AnimatedSize(
                    duration: const Duration(milliseconds: 200),
                    curve: Curves.easeOutCubic,
                    alignment: Alignment.topCenter,
                    child: notesOpen
                        ? _notes(theme)
                        : const SizedBox(width: double.infinity),
                  ),
                if (beside case final other?)
                  Padding(
                    padding: const EdgeInsets.only(top: 4),
                    child: Text.rich(
                      TextSpan(
                        children: [
                          TextSpan(
                            text: '$besideName  ',
                            style: TextStyle(
                              fontSize: textSize * 0.65,
                              color: theme.colorScheme.primary,
                            ),
                          ),
                          TextSpan(text: other),
                        ],
                      ),
                      style: TextStyle(
                        fontFamily: 'Spectral',
                        fontSize: textSize * 0.85,
                        height: 1.5,
                        color: theme.colorScheme.onSurfaceVariant,
                      ),
                    ),
                  ),
                if (showOriginal && original != null)
                  Text(
                    original,
                    textDirection: verse.language?.direction,
                    style: TextStyle(
                      fontFamily: verse.language == OriginalLanguage.greek
                          ? null
                          : 'NotoSerifHebrew',
                      fontSize: textSize * 0.9,
                      height: 1.8,
                      color: theme.colorScheme.onSurfaceVariant,
                    ),
                  ),
              ],
            ),
          ),
        ),
        ?margin,
        AnimatedSize(
          duration: const Duration(milliseconds: 220),
          curve: Curves.easeOutCubic,
          alignment: Alignment.topCenter,
          child: panel ?? const SizedBox(width: double.infinity),
        ),
      ],
    );
  }

  /// The English: running text with the number in front, or lines of poetry
  /// with the number in a margin of its own.
  Widget _words(
    BuildContext context,
    ThemeData theme,
    bool isTitle,
    _MakeTap tap,
  ) {
    final family = readingFamily(context);
    final spacing = readingSpacing(context);
    final room = readingRoom(context);
    final style = TextStyle(
      fontFamily: family,
      fontSize: textSize,
      height: 1.55 * spacing,
      letterSpacing: room.letters == 0 ? null : textSize * room.letters,
      wordSpacing: room.words == 0 ? null : textSize * room.words,
      fontStyle: isTitle ? FontStyle.italic : null,
    );
    final text = verse.english;
    final icons = [
      if (mark.bookmarked) _icon(Icons.bookmark),
      if (mark.note.isNotEmpty) _icon(Icons.note),
      for (final (initial, colour) in friendMarks)
        _friend(theme, initial, colour),
      if (onVoices case final open?) _light(open),
    ];
    final lines = inLines && !isTitle
        ? setting.lines(text)
        : const <VerseLine>[];
    if (lines.isEmpty) {
      return Text.rich(
        TextSpan(
          children: [
            if (!isTitle) TextSpan(text: '${verse.label}  '),
            ..._spans(theme, 0, text.length, text.length, tap),
            ...icons,
          ],
        ),
        style: style,
      );
    }
    final margin = textSize * 0.62 * numberChars.clamp(2, 6) + 6;
    final step = textSize * 1.15;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final (i, line) in lines.indexed)
          Row(
            crossAxisAlignment: CrossAxisAlignment.baseline,
            textBaseline: TextBaseline.alphabetic,
            children: [
              SizedBox(
                width: margin,
                child: i == 0
                    ? Text(
                        verse.label,
                        style: TextStyle(
                          fontFamily: family,
                          fontSize: textSize * 0.72,
                          height: 1.55 * spacing / 0.72,
                          color: theme.colorScheme.onSurfaceVariant,
                        ),
                      )
                    : null,
              ),
              Expanded(
                child: Padding(
                  padding: EdgeInsets.only(left: line.indent * step),
                  child: Text.rich(
                    TextSpan(
                      children: [
                        ..._spans(
                          theme,
                          line.from,
                          line.to,
                          i + 1 < lines.length
                              ? setting.starts[i + 1].$1
                              : text.length,
                          tap,
                        ),
                        if (i == lines.length - 1) ...icons,
                      ],
                    ),
                    style: line.atRight || line.centered
                        ? style.copyWith(
                            fontStyle: FontStyle.italic,
                            color: theme.colorScheme.onSurfaceVariant,
                          )
                        : style,
                    textAlign: line.atRight
                        ? TextAlign.right
                        : line.centered
                        ? TextAlign.center
                        : TextAlign.start,
                  ),
                ),
              ),
            ],
          ),
      ],
    );
  }

  /// The words from [from] to [to], with a mark after each word that has a
  /// footnote. Notes up to [limit] belong to this stretch.
  List<InlineSpan> _spans(
    ThemeData theme,
    int from,
    int to,
    int limit,
    _MakeTap tap,
  ) {
    final text = verse.english;
    final spans = <InlineSpan>[];
    var at = from;
    if (showNotes) {
      for (final (n, note) in setting.notes.indexed) {
        if (note.at > limit ||
            (note.at <= from && !(note.at == 0 && from == 0))) {
          continue;
        }
        final cut = note.at.clamp(from, to);
        if (cut > at) {
          spans.addAll(_inked(theme, text.substring(at, cut), at, tap));
        }
        at = cut;
        spans.add(_mark(theme, n));
      }
    }
    if (at < to) {
      spans.addAll(_inked(theme, text.substring(at, to), at, tap));
    }
    return spans;
  }

  /// Words without footnotes, from [at] in the verse, in the colour of who
  /// speaks and the tint of what kind of sentence it is.
  List<InlineSpan> _inked(ThemeData theme, String text, int at, _MakeTap tap) {
    final ink = this.ink;
    if (ink == null || verse.label == '0') return _plain(theme, text, tap);
    final spans = <InlineSpan>[];
    for (final part in partsOf(ink.facts, verse.number, text, at, ink.on)) {
      final color = part.voice == null ? null : ink.colors[part.voice];
      final kind = kindColors[part.kind];
      if (part.opens) {
        spans.add(
          TextSpan(
            text: '${ink.voices[part.voice]?.name.toUpperCase()}  ',
            style: TextStyle(
              fontFamily: 'Roboto',
              fontSize: textSize * 0.6,
              fontWeight: FontWeight.w700,
              letterSpacing: 0.6,
              color: color,
            ),
          ),
        );
      }
      final style = TextStyle(
        color: color,
        backgroundColor: kind?.withValues(alpha: 0.2),
      );
      final who = part.who;
      if (who != null) {
        spans.add(
          TextSpan(
            text: part.text,
            recognizer: tap(
              () => ink.onWho(WhoAside(verse.number, part.text, who)),
            ),
            style: style.copyWith(
              decoration: TextDecoration.underline,
              decorationStyle: TextDecorationStyle.dotted,
              decorationThickness: 1.5,
              decorationColor: (color ?? theme.colorScheme.onSurface)
                  .withValues(alpha: 0.6),
            ),
          ),
        );
      } else if (color == null && kind == null) {
        spans.addAll(_plain(theme, part.text, tap));
      } else {
        spans.add(
          TextSpan(style: style, children: _plain(theme, part.text, tap)),
        );
      }
    }
    return spans;
  }

  /// Words without footnotes, with any measure in them underlined and open to
  /// a tap.
  List<InlineSpan> _plain(ThemeData theme, String text, _MakeTap tap) {
    final open = onMeasure;
    final moments = Moments.now;
    if (open == null || moments == null) return [TextSpan(text: text)];
    return [
      for (final piece in _tapped(moments, text))
        piece.plain
            ? TextSpan(text: piece.text)
            : TextSpan(
                text: piece.text,
                recognizer: tap(() => open(piece)),
                style: TextStyle(
                  decoration: TextDecoration.underline,
                  decorationStyle: TextDecorationStyle.dotted,
                  decorationThickness: 1.5,
                  decorationColor: theme.colorScheme.primary,
                ),
              ),
    ];
  }

  /// The measures and the instruments in [text], and the words between.
  Iterable<Tapped> _tapped(Moments moments, String text) sync* {
    for (final piece in moments.measuresIn(text)) {
      final listening = Listening.now;
      if (!piece.plain || listening == null) {
        yield piece;
        continue;
      }
      for (final (words, instrument) in listening.instrumentsIn(piece.text)) {
        yield Tapped(words, instrument: instrument);
      }
    }
  }

  /// A small raised letter that opens the notes.
  InlineSpan _mark(ThemeData theme, int n) => WidgetSpan(
    alignment: PlaceholderAlignment.middle,
    child: Semantics(
      button: true,
      label: fill(t('Footnote {letter}'), {'letter': VerseSetting.letter(n)}),
      excludeSemantics: true,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: onNotes,
        child: SizedBox(
          width: 14,
          height: 30,
          child: Align(
            alignment: const Alignment(-0.5, -0.55),
            child: Text(
              VerseSetting.letter(n),
              style: TextStyle(
                fontFamily: 'Spectral',
                fontSize: textSize * 0.62,
                fontWeight: FontWeight.w600,
                height: 1,
                color: theme.colorScheme.primary,
              ),
            ),
          ),
        ),
      ),
    ),
  );

  /// The footnotes, each under its letter.
  Widget _notes(ThemeData theme) => GestureDetector(
    behavior: HitTestBehavior.opaque,
    onTap: onNotes,
    child: Padding(
      padding: const EdgeInsets.only(top: 6, bottom: 2),
      child: Container(
        decoration: BoxDecoration(
          border: Border(
            left: BorderSide(
              color: theme.colorScheme.primary.withValues(alpha: 0.6),
              width: 2,
            ),
          ),
        ),
        padding: const EdgeInsets.only(left: 10),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            for (final (n, note) in setting.notes.indexed)
              Text.rich(
                TextSpan(
                  children: [
                    TextSpan(
                      text: '${VerseSetting.letter(n)}  ',
                      style: TextStyle(
                        color: theme.colorScheme.primary,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    TextSpan(text: note.text),
                  ],
                ),
                style: TextStyle(
                  fontFamily: 'Spectral',
                  fontSize: textSize * 0.78,
                  height: 1.45,
                  color: theme.colorScheme.onSurfaceVariant,
                ),
              ),
          ],
        ),
      ),
    ),
  );

  /// A friend's initial, in their highlight colour.
  InlineSpan _friend(ThemeData theme, String initial, int colour) => WidgetSpan(
    alignment: PlaceholderAlignment.middle,
    child: Semantics(
      label: t('A friend marked this verse'),
      excludeSemantics: true,
      child: Container(
        margin: const EdgeInsets.only(left: 6),
        width: textSize * 1.1,
        height: textSize * 1.1,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: highlightColors[colour].withValues(alpha: 1),
        ),
        child: Text(
          initial,
          style: TextStyle(
            fontSize: textSize * 0.6,
            fontWeight: FontWeight.w700,
            color: Colors.black,
            fontStyle: FontStyle.normal,
            height: 1,
          ),
        ),
      ),
    ),
  );

  InlineSpan _light(VoidCallback open) => WidgetSpan(
    alignment: PlaceholderAlignment.middle,
    child: Semantics(
      button: true,
      label: t('Hear your group on this verse'),
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: open,
        child: SizedBox(
          width: 44,
          height: textSize * 1.4,
          child: const Center(
            child: DecoratedBox(
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: Color(0xFFFFE2A6),
                boxShadow: [
                  BoxShadow(
                    color: Color(0xB3FF9D3F),
                    blurRadius: 12,
                    spreadRadius: 3,
                  ),
                ],
              ),
              child: SizedBox.square(dimension: 8),
            ),
          ),
        ),
      ),
    ),
  );

  InlineSpan _icon(IconData icon) => WidgetSpan(
    alignment: PlaceholderAlignment.middle,
    child: Padding(
      padding: const EdgeInsets.only(left: 6),
      child: Icon(icon, size: textSize),
    ),
  );
}

typedef _MakeTap = TapGestureRecognizer Function(VoidCallback onTap);

/// Gives [builder] a way to make taps for its words, and lets go of them when
/// the words are built again or go away.
class _Taps extends StatefulWidget {
  const _Taps({required this.builder});

  final Widget Function(BuildContext context, _MakeTap tap) builder;

  @override
  State<_Taps> createState() => _TapsState();
}

class _TapsState extends State<_Taps> {
  final _made = <TapGestureRecognizer>[];

  void _letGo() {
    for (final each in _made) {
      each.dispose();
    }
    _made.clear();
  }

  @override
  void dispose() {
    _letGo();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    _letGo();
    return widget.builder(context, (onTap) {
      final tap = TapGestureRecognizer()..onTap = onTap;
      _made.add(tap);
      return tap;
    });
  }
}

/// A fine gold rule that fades toward the page's edge.
Widget _rule(Color gold, bool after) => Container(
  height: 1,
  decoration: BoxDecoration(
    gradient: LinearGradient(
      colors: after
          ? [gold.withValues(alpha: 0.55), gold.withValues(alpha: 0)]
          : [gold.withValues(alpha: 0), gold.withValues(alpha: 0.55)],
    ),
  ),
);
