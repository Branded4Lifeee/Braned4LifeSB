/// Emergency verses: one button each for fear, anger, temptation and grief.
library;

import 'dart:math';

import 'package:flutter/material.dart';

import '../data/bible_repository.dart';
import '../home_widgets/home_widgets.dart';
import '../i18n/i18n.dart';
import '../ui/cards.dart';
import '../ui/gallery.dart';
import 'moments.dart';
import 'stage.dart';

final _names = {
  'fear': (msg('Fear'), const Color(0xFF3C6EA8)),
  'anger': (msg('Anger'), const Color(0xFFC0391F)),
  'temptation': (msg('Temptation'), const Color(0xFFB98A2C)),
  'grief': (msg('Grief'), const Color(0xFF6A55A5)),
};

class SosPage extends StatelessWidget {
  const SosPage({super.key, required this.repository, required this.moments});

  final BibleRepository repository;
  final Moments moments;

  Future<void> _pin(BuildContext context) async {
    final messenger = ScaffoldMessenger.of(context);
    if (await pinSosWidget()) return;
    messenger.showSnackBar(
      SnackBar(
        content: Text(
          t(
            'Press and hold an empty place on your home screen, then choose Widgets and Branded 4 Life.',
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return GalleryScaffold(
      title: t('Emergency verses'),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 0, 16, 32),
        children: [
          const HelpFirst(),
          const SizedBox(height: 16),
          CardGrid(
            padding: EdgeInsets.zero,
            children: [
              for (final each in moments.sos)
                Semantics(
                  button: true,
                  child: Container(
                    height: 150,
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(20),
                      border: Border.all(
                        color: scheme.primary.withValues(alpha: 0.3),
                      ),
                      gradient: RadialGradient(
                        center: const Alignment(0, 1.4),
                        radius: 1.3,
                        colors: [
                          _names[each.id]!.$2.withValues(alpha: 0.6),
                          scheme.surfaceContainerLow,
                        ],
                      ),
                    ),
                    child: Material(
                      type: MaterialType.transparency,
                      child: InkWell(
                        borderRadius: BorderRadius.circular(20),
                        onTap: () => openOver(
                          context,
                          SosVerse(repository: repository, sos: each),
                        ),
                        child: Center(
                          child: FittedBox(
                            fit: BoxFit.scaleDown,
                            child: Text(
                              t(_names[each.id]!.$1),
                              style: galleryTitle(
                                context,
                                25,
                              ).copyWith(fontWeight: FontWeight.w400),
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
            ],
          ),
          const SizedBox(height: 16),
          CardTile(
            icon: Icons.add_to_home_screen,
            title: t('Put these on your home screen'),
            under: t('Four buttons, one tap each'),
            onTap: () => _pin(context),
          ),
        ],
      ),
    );
  }
}

/// One of the four, on the whole screen.
class SosVerse extends StatefulWidget {
  const SosVerse({super.key, required this.repository, required this.sos});

  final BibleRepository repository;
  final Sos sos;

  @override
  State<SosVerse> createState() => _SosVerseState();
}

class _SosVerseState extends State<SosVerse> {
  late var _n = Random().nextInt(widget.sos.refs.length);

  @override
  Widget build(BuildContext context) {
    final refs = widget.sos.refs;
    final ref = refs[_n % refs.length];
    return Stage(
      label: t(_names[widget.sos.id]!.$1),
      foot: [
        Pill(
          t('Another verse'),
          main: true,
          onTap: () => setState(() => _n++),
        ),
      ],
      child: Builder(
        builder: (context) => Middle(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const HelpFirst(),
              const SizedBox(height: 32),
              Text(
                widget.sos.line,
                textAlign: TextAlign.center,
                style: const TextStyle(
                  fontSize: 17,
                  height: 1.4,
                  color: stageGold,
                ),
              ),
              const SizedBox(height: 24),
              Arrive(
                key: ValueKey(ref),
                child: VerseWords(
                  ref,
                  repository: widget.repository,
                  big: true,
                ),
              ),
              const SizedBox(height: 20),
              Text(
                widget.sos.prayer,
                textAlign: TextAlign.center,
                style: proseOf(context).copyWith(
                  fontStyle: FontStyle.italic,
                  color: Theme.of(context).colorScheme.onSurfaceVariant,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
