/// The small notes beside a verse, and what opens when one is tapped: a pun,
/// an echo of an older book, Josephus, a question, a pronoun, or a note of
/// your own from years ago.
library;

import 'dart:async';

import 'package:flutter/material.dart';

import '../data/bible_repository.dart';
import '../i18n/i18n.dart';
import '../moments/stage.dart';
import '../siege/siege_screen.dart';
import '../siege/siege_service.dart';
import '../ui/film.dart';
import '../ui/gallery.dart';
import 'around.dart';
import 'page.dart';

/// Asks Siege [question] in a conversation of its own.
void askSiegeThis(BuildContext context, String question) {
  final siege = Siege.current;
  if (siege == null || siege.busy) return;
  siege.newConversation();
  if (askSiege(context)) unawaited(siege.ask(question));
}

/// Whether Siege can be asked. Rebuilds [builder] when that changes.
class WithSiege extends StatelessWidget {
  const WithSiege({super.key, required this.builder});

  final Widget Function(BuildContext context, {required bool busy}) builder;

  @override
  Widget build(BuildContext context) => switch (Siege.current) {
    null => const SizedBox.shrink(),
    final siege => ListenableBuilder(
      listenable: siege,
      builder: (context, _) => siege.on
          ? builder(context, busy: siege.busy)
          : const SizedBox.shrink(),
    ),
  };
}

/// The notes of one verse, under it.
class AsideRow extends StatelessWidget {
  const AsideRow({
    super.key,
    required this.asides,
    required this.repository,
    required this.onOpen,
  });

  final List<Aside> asides;
  final BibleRepository repository;
  final ValueChanged<Aside> onOpen;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.fromLTRB(8, 0, 8, 6),
    child: Wrap(
      spacing: 8,
      runSpacing: 4,
      crossAxisAlignment: WrapCrossAlignment.center,
      children: [for (final a in asides) _one(context, a)],
    ),
  );

  Widget _one(BuildContext context, Aside aside) {
    final scheme = Theme.of(context).colorScheme;
    if (aside is QuestionAside) {
      return Semantics(
        button: true,
        label: '${t('People often ask')}: ${aside.question}',
        excludeSemantics: true,
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: () => onOpen(aside),
          child: SizedBox.square(
            dimension: 44,
            child: DecoratedBox(
              decoration: BoxDecoration(
                gradient: RadialGradient(
                  radius: 0.36,
                  colors: [
                    scheme.primary,
                    scheme.primary,
                    scheme.primary.withValues(alpha: 0.35),
                    scheme.primary.withValues(alpha: 0),
                  ],
                  stops: const [0, 0.28, 0.34, 1],
                ),
              ),
            ),
          ),
        ),
      );
    }
    if (aside is GhostAside) {
      return _Drifting(
        child: InkWell(
          borderRadius: BorderRadius.circular(12),
          onTap: () => onOpen(aside),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 10),
            child: Text(
              aside.note,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                fontFamily: 'Spectral',
                fontStyle: FontStyle.italic,
                fontSize: 16,
                color: scheme.onSurfaceVariant.withValues(alpha: 0.8),
              ),
            ),
          ),
        ),
      );
    }
    final chip = Material(
      color: scheme.surfaceContainerLow.withValues(alpha: 0.8),
      shape: StadiumBorder(
        side: BorderSide(color: scheme.primary.withValues(alpha: 0.34)),
      ),
      child: InkWell(
        customBorder: const StadiumBorder(),
        onTap: () => onOpen(aside),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 13, vertical: 10),
          child: Text(
            switch (aside) {
              AroundAside() => t('Read around it'),
              PunAside() => t('A pun you missed'),
              JosephusAside() => t('Josephus was there'),
              EchoAside(:final from) => fill(t('Echo of {place}'), {
                'place':
                    '${repository.book(from.book).name} '
                    '${from.chapter}:${from.verse}',
              }),
              _ => '',
            },
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              fontSize: 13,
              fontWeight: FontWeight.w500,
              color: scheme.primary,
            ),
          ),
        ),
      ),
    );
    return aside is EchoAside && aside.read ? _Pulse(child: chip) : chip;
  }
}

/// A ring that goes out from a note four times and then rests.
class _Pulse extends StatelessWidget {
  const _Pulse({required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    if (!filmMotion(context)) return child;
    final gold = Theme.of(context).colorScheme.primary;
    return Stack(
      clipBehavior: Clip.none,
      children: [
        Positioned.fill(
          child: IgnorePointer(
            child: RepaintBoundary(
              child: TweenAnimationBuilder<double>(
                tween: Tween(begin: 0, end: 4),
                duration: const Duration(milliseconds: 12800),
                builder: (context, at, _) {
                  final one = at >= 4 ? 1.0 : ((at % 1) / 0.6).clamp(0.0, 1.0);
                  return CustomPaint(painter: _RingPainter(one, gold));
                },
              ),
            ),
          ),
        ),
        child,
      ],
    );
  }
}

class _RingPainter extends CustomPainter {
  const _RingPainter(this.at, this.color);

  final double at;
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    if (at <= 0 || at >= 1) return;
    final box = (Offset.zero & size).inflate(12 * at);
    canvas.drawRRect(
      RRect.fromRectAndRadius(box, Radius.circular(box.height / 2)),
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2
        ..color = color.withValues(alpha: 0.8 * (1 - at)),
    );
  }

  @override
  bool shouldRepaint(_RingPainter old) => old.at != at || old.color != color;
}

/// Floats in from the edge of the page, once.
class _Drifting extends StatelessWidget {
  const _Drifting({required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) => !filmMotion(context)
      ? child
      : TweenAnimationBuilder<double>(
          tween: Tween(begin: 0, end: 1),
          duration: const Duration(milliseconds: 2600),
          curve: Curves.easeOutCubic,
          builder: (context, at, child) => Opacity(
            opacity: at,
            child: Transform.translate(
              offset: Offset(34 * (1 - at), 0),
              child: child,
            ),
          ),
          child: child,
        );
}

/// Closes with a passage to go to; [onStudy] opens the verse's study notes.
class AsideSheet extends StatelessWidget {
  const AsideSheet({
    super.key,
    required this.aside,
    required this.repository,
    required this.at,
    required this.onStudy,
  });

  final Aside aside;
  final BibleRepository repository;

  /// The verse it stands beside.
  final Passage at;
  final VoidCallback onStudy;

  String get _title => switch (aside) {
    AroundAside() => t('Read around it'),
    PunAside() => t('A pun you missed'),
    JosephusAside() => t('Josephus was there'),
    QuestionAside() => t('People often ask'),
    EchoAside() => t('A long-distance echo'),
    GhostAside(:final years) =>
      years == 1
          ? t('About a year ago, you wrote')
          : fill(t('About {n} years ago, you wrote'), {'n': years}),
    WhoAside(:final word) => fill(t('Who is “{word}”?'), {'word': word}),
  };

  String _ref(Passage p) =>
      '${repository.book(p.book).code} ${p.chapter}:${p.verse}';

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final prose = proseOf(context);
    final quiet = quietOf(context);
    void go(Passage passage) => Navigator.of(context).pop(passage);
    Widget words(Passage p) => VerseWords(_ref(p), repository: repository);
    Widget label(String text) => Text(
      text,
      style: TextStyle(
        fontSize: 13,
        fontWeight: FontWeight.w600,
        color: scheme.primary,
      ),
    );
    Widget big(String text, [Color? color]) => Text(
      text,
      style: galleryTitle(
        context,
        27,
      ).copyWith(fontWeight: FontWeight.w500, height: 1.25, color: color),
    );
    const gap = SizedBox(height: 12);
    final here = words(at);
    return ListView(
      shrinkWrap: true,
      padding: const EdgeInsets.fromLTRB(20, 0, 20, 28),
      children: [
        Text(_title, style: quiet.copyWith(fontSize: 16)),
        const SizedBox(height: 8),
        ...switch (aside) {
          AroundAside(:final around) => [
            here,
            for (final (head, line) in aroundLines(around)) ...[
              gap,
              label(head),
              Text(line, style: prose),
            ],
          ],
          PunAside(:final pun) => [
            big('${pun.one} · ${pun.two}', scheme.primary),
            gap,
            Text(pun.about, style: prose),
            gap,
            here,
          ],
          JosephusAside(:final story) => [
            big(story.title),
            gap,
            label(t('The Bible')),
            here,
            gap,
            label('Josephus'),
            Text(story.words, style: prose),
            gap,
            Text(story.about, style: quiet),
            gap,
            FilledButton(
              onPressed: () => go(story.at),
              child: Text(t('Read his whole account')),
            ),
          ],
          QuestionAside(:final question) => [
            big(question),
            gap,
            here,
            Wrap(
              spacing: 10,
              runSpacing: 10,
              children: [
                WithSiege(
                  builder: (context, {required busy}) => FilledButton(
                    onPressed: busy
                        ? null
                        : () => askSiegeThis(
                            context,
                            Reading.now!
                                .siege('margin')
                                .replaceFirst(
                                  '{ref}',
                                  '${repository.book(at.book).name} '
                                      '${at.chapter}:${at.verse}',
                                )
                                .replaceFirst('{words}', question),
                          ),
                    child: Text(t('Ask Siege')),
                  ),
                ),
                OutlinedButton(
                  onPressed: () {
                    Navigator.of(context).pop();
                    onStudy();
                  },
                  child: Text(t('Open the study notes')),
                ),
              ],
            ),
          ],
          EchoAside(:final from, :final read) => [
            Text(
              read
                  ? t('You have already read where this comes from.')
                  : t('This verse quotes an older book.'),
              style: prose,
            ),
            gap,
            label(t('First said')),
            words(from),
            gap,
            label(t('Echoed here')),
            here,
            gap,
            FilledButton(
              onPressed: () => go(from),
              child: Text(t('Jump to the first')),
            ),
          ],
          GhostAside(:final note) => [
            Text(
              note,
              style: prose.copyWith(fontSize: 21, fontStyle: FontStyle.italic),
            ),
            gap,
            here,
          ],
          WhoAside(:final who) => [
            big(who.names.first.name),
            gap,
            if (!who.sure)
              Text(
                who.names.length > 1
                    ? fill(t('Most likely. It could also be {names}.'), {
                        'names': who.names
                            .skip(1)
                            .map((n) => n.name)
                            .join(', '),
                      })
                    : t('Most likely.'),
                style: prose,
              ),
            if (who.names.first.chapter != at.chapter ||
                who.names.first.verse != at.verse) ...[
              gap,
              Text(t('Last named here:'), style: quiet),
              words(
                Passage(
                  at.book,
                  who.names.first.chapter,
                  who.names.first.verse,
                ),
              ),
            ],
            gap,
            Text(
              t(
                'Worked out from the Hebrew and Greek, which mark who is meant more often than English does.',
              ),
              style: quiet,
            ),
          ],
        },
      ],
    );
  }
}

/// Read around it, for a verse shown somewhere else than its own page.
Future<void> showAround(
  BuildContext context,
  BibleRepository repository,
  Passage at,
  Around around,
) => showModalBottomSheet<void>(
  context: context,
  showDragHandle: true,
  useSafeArea: true,
  isScrollControlled: true,
  builder: (_) => AsideSheet(
    aside: AroundAside(at.verse!, around),
    repository: repository,
    at: at,
    onStudy: () {},
  ),
);
