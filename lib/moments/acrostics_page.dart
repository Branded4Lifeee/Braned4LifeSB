/// The acrostic reveal: the alphabet hidden in the Hebrew of a poem, lit a
/// letter at a time.
library;

import 'package:flutter/material.dart';

import '../data/bible_repository.dart';
import '../data/refs.dart';
import '../i18n/i18n.dart';
import '../ui/cards.dart';
import '../ui/film.dart';
import '../ui/gallery.dart';
import 'moments.dart';
import 'say.dart';
import 'stage.dart';

const _alphabet = 'אבגדהוזחטיכלמנסעפצקרשת';

/// Verses under each letter, in the poem's order: letter, first, last.
List<(String, int, int)> letterGroups(Acrostic poem) {
  final out = <(String, int, int)>[];
  for (final (verse, letter) in poem.letters) {
    if (out.lastOrNull case (final last, final from, _) when last == letter) {
      out.last = (letter, from, verse);
    } else {
      out.add((letter, verse, verse));
    }
  }
  return out;
}

class AcrosticsPage extends StatefulWidget {
  const AcrosticsPage({
    super.key,
    required this.repository,
    required this.moments,
  });

  final BibleRepository repository;
  final Moments moments;

  @override
  State<AcrosticsPage> createState() => _AcrosticsPageState();
}

class _AcrosticsPageState extends State<AcrosticsPage>
    with SingleTickerProviderStateMixin {
  var _n = 1;
  late final _light = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 3200),
  );

  @override
  void dispose() {
    _light.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final poem = widget.moments.acrostics[_n];
    final place = resolveRef(widget.repository, poem.ref)!;
    final verses = {
      for (final v in versesOf(widget.repository, place)) v.number: v.english,
    };
    final groups = letterGroups(poem);
    final scheme = Theme.of(context).colorScheme;
    return GalleryScaffold(
      title: t('Hidden alphabets'),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 0, 16, 32),
        children: [
          Wrap(
            spacing: 8,
            children: [
              for (final (i, each) in widget.moments.acrostics.indexed)
                ChoiceChip(
                  label: Text(placed(widget.repository, each.ref)),
                  selected: _n == i,
                  onSelected: (_) => setState(() {
                    _n = i;
                    _light.value = 0;
                  }),
                ),
            ],
          ),
          const SizedBox(height: 14),
          Text(poem.about, style: proseOf(context)),
          const SizedBox(height: 14),
          AnimatedBuilder(
            animation: _light,
            builder: (context, child) =>
                _light.value > 0 ? const SizedBox.shrink() : child!,
            child: FilledButton(
              onPressed: () {
                filmMotion(context) ? _light.forward() : _light.value = 1;
                // Hides this button at once.
                setState(() {});
              },
              child: Text(t('Light the letters')),
            ),
          ),
          for (final (i, (letter, from, to)) in groups.indexed)
            Padding(
              padding: const EdgeInsets.only(top: 12),
              child: SoftCard(
                onTap: () => Navigator.of(
                  context,
                ).pop(Passage(place.book, place.chapter, from)),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    AnimatedBuilder(
                      animation: _light,
                      builder: (context, _) {
                        final lit =
                            ((_light.value * 25 - i.clamp(0, 21)) / 3).clamp(
                              0.0,
                              1.0,
                            );
                        return SizedBox(
                          width: 56,
                          child: ExcludeSemantics(
                            child: Text(
                              letter,
                              textAlign: TextAlign.center,
                              style: TextStyle(
                                fontFamily: 'NotoSerifHebrew',
                                fontSize: 40,
                                height: 1.2,
                                color: Color.lerp(
                                  scheme.onSurface.withValues(alpha: 0.16),
                                  scheme.primary,
                                  lit,
                                ),
                              ),
                            ),
                          ),
                        );
                      },
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            '${widget.moments.letterNames[_alphabet.indexOf(letter)]} · '
                            '$from${to > from ? '–$to' : ''}',
                            style: quietOf(context),
                          ),
                          Text(
                            oneLine(verses[from] ?? ''),
                            style: proseOf(context),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
        ],
      ),
    );
  }
}
