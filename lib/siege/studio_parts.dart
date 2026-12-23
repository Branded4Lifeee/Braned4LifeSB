/// The pieces the pages of Siege's studio share: the page itself, a verse
/// shown in full, a question with choices, and what is shown while Siege works.
library;

import 'package:flutter/material.dart';

import '../i18n/i18n.dart';
import '../ui/gallery.dart';
import '../ui/urgent_help.dart';
import 'siege_brain.dart';
import 'siege_screen.dart';
import 'siege_service.dart';

/// No movement for those who asked for none.
Duration calm(BuildContext context, int ms) =>
    MediaQuery.disableAnimationsOf(context)
    ? Duration.zero
    : Duration(milliseconds: ms);

TextStyle? softStyle(BuildContext context) {
  final theme = Theme.of(context);
  return theme.textTheme.bodyMedium?.copyWith(
    color: theme.colorScheme.onSurfaceVariant,
    height: 1.5,
  );
}

TextStyle? sayStyle(BuildContext context) =>
    Theme.of(context).textTheme.titleMedium?.copyWith(height: 1.55);

TextStyle? bigStyle(BuildContext context) => Theme.of(
  context,
).textTheme.headlineSmall?.copyWith(height: 1.3, fontWeight: FontWeight.w600);

final bigButton = ButtonStyle(
  minimumSize: const WidgetStatePropertyAll(Size.fromHeight(54)),
  textStyle: const WidgetStatePropertyAll(
    TextStyle(fontSize: 17, fontWeight: FontWeight.w700),
  ),
  shape: WidgetStatePropertyAll(
    RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
  ),
);

/// Why something did not come, for the person to read.
String problemText(Siege siege, Object e) => switch (e) {
  StudioError(why: SiegeError.limit) =>
    siege.signedIn
        ? t('That is all the questions for today. Siege is back tomorrow.')
        : t(
            'That is all the questions for today without an account. Sign in for more, or come back tomorrow.',
          ),
  StudioError(why: SiegeError.resting) => t(
    'Siege is resting until tomorrow; everyone has used today’s free questions. The rest of the app works as usual.',
  ),
  StudioError(why: SiegeError.empty) => t(
    'Siege could not put an answer together. Try asking another way.',
  ),
  StudioError(why: SiegeError.offline) => t('This needs a connection.'),
  _ => t('Something went wrong. Try again in a moment.'),
};

/// One page of the studio: its parts down the page with room between them.
class StudioPage extends StatelessWidget {
  const StudioPage({
    super.key,
    required this.title,
    required this.children,
    this.bottom,
    this.controller,
  });

  final String title;
  final List<Widget> children;
  final Widget? bottom;
  final ScrollController? controller;

  @override
  Widget build(BuildContext context) {
    final list = ListView(
      controller: controller,
      padding: const EdgeInsets.fromLTRB(18, 4, 18, 40),
      children: [
        for (final child in children)
          Padding(padding: const EdgeInsets.only(bottom: 18), child: child),
      ],
    );
    if (controller == null && bottom == null)
      return GalleryScaffold(title: title, body: list);
    return Scaffold(
      appBar: AppBar(title: Text(title)),
      body: Column(children: [Expanded(child: list), ?bottom]),
    );
  }
}

/// A lit panel.
class StudioCard extends StatelessWidget {
  const StudioCard({super.key, required this.children, this.colour});

  final List<Widget> children;
  final Color? colour;

  @override
  Widget build(BuildContext context) {
    final light = colour ?? Theme.of(context).colorScheme.primary;
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(24),
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [light.withValues(alpha: 0.24), light.withValues(alpha: 0.05)],
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          for (final (i, child) in children.indexed) ...[
            if (i > 0) const SizedBox(height: 12),
            child,
          ],
        ],
      ),
    );
  }
}

class StudioHeading extends StatelessWidget {
  const StudioHeading(this.text, {super.key});
  final String text;

  @override
  Widget build(BuildContext context) => Text(
    text,
    style: Theme.of(context).textTheme.titleSmall?.copyWith(
      color: Theme.of(context).colorScheme.primary,
      fontWeight: FontWeight.w700,
    ),
  );
}

/// A passage in full, from the app's own Bible.
class VerseCard extends StatelessWidget {
  const VerseCard({
    super.key,
    required this.ref,
    required this.bible,
    required this.onGo,
    this.most = 12,
  });

  final String ref;
  final SiegeBible bible;
  final ValueChanged<String> onGo;
  final int most;

  @override
  Widget build(BuildContext context) => DecoratedBox(
    decoration: BoxDecoration(
      border: Border(
        left: BorderSide(
          color: Theme.of(context).colorScheme.primary,
          width: 3,
        ),
      ),
    ),
    child: Padding(
      padding: const EdgeInsets.only(left: 14),
      child: SiegePassage(ref: ref, bible: bible, onGo: onGo, most: most),
    ),
  );
}

/// The brain at work, while something is made.
class SiegeAtWork extends StatelessWidget {
  const SiegeAtWork({super.key, required this.title, required this.doing});

  final String title;
  final String doing;

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: Text(title)),
    body: Center(
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(24),
        child: Column(
          children: [
            const SiegeBrain(stage: BrainStage.deciding, size: BrainSize.large),
            const SizedBox(height: 20),
            Semantics(
              liveRegion: true,
              child: Text(
                doing,
                textAlign: TextAlign.center,
                style: bigStyle(context),
              ),
            ),
            const SizedBox(height: 8),
            Text(t('This takes up to a minute.'), style: softStyle(context)),
          ],
        ),
      ),
    ),
  );
}

/// What went wrong, with the helplines when someone may be in danger.
class StudioProblem extends StatelessWidget {
  const StudioProblem({super.key, required this.siege, required this.error});

  final Siege siege;
  final Object error;

  @override
  Widget build(BuildContext context) {
    if (error case StudioError(crisis: true)) return const UrgentHelpCard();
    return Semantics(
      liveRegion: true,
      child: Text(
        problemText(siege, error),
        style: TextStyle(color: Theme.of(context).colorScheme.error),
      ),
    );
  }
}

/// Ideas to tap instead of typing.
class IdeaChips extends StatelessWidget {
  const IdeaChips({super.key, required this.ideas, required this.into});

  final List<String> ideas;
  final TextEditingController into;

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: into,
    builder: (context, _) => Wrap(
      spacing: 8,
      runSpacing: 4,
      children: [
        for (final idea in ideas)
          ChoiceChip(
            label: Text(t(idea)),
            selected: into.text == t(idea),
            showCheckmark: false,
            onSelected: (_) => into.text = t(idea),
          ),
      ],
    ),
  );
}

/// A question with three choices.
class Quiz {
  const Quiz({
    required this.q,
    required this.options,
    required this.right,
    required this.why,
    this.ref,
  });

  final String q;
  final List<String> options;
  final int right;
  final String why;
  final String? ref;

  static Quiz? fromJson(Object? json) {
    if (json is! Map || json['q'] is! String || json['right'] is! int)
      return null;
    final options = stringsOf(json['options']);
    final (right, ref) = (json['right'] as int, json['ref']);
    if (right < 0 || right >= options.length) return null;
    return Quiz(
      q: json['q'] as String,
      options: options,
      right: right,
      why: '${json['why'] ?? ''}',
      ref: ref is String ? ref : null,
    );
  }

  static List<Quiz> listOf(Object? json) => [
    for (final q in json is List ? json : const []) ?Quiz.fromJson(q),
  ];

  Map<String, Object?> toJson() => {
    'q': q,
    'options': options,
    'right': right,
    'why': why,
    'ref': ref,
  };
}

/// Once a choice is made, the right one lights and says why, with the verse
/// that shows it.
class QuizCard extends StatelessWidget {
  const QuizCard({
    super.key,
    required this.quiz,
    required this.picked,
    required this.onPick,
    required this.bible,
    required this.onGo,
    this.n = 0,
  });

  final Quiz quiz;
  final int? picked;
  final ValueChanged<int> onPick;
  final SiegeBible bible;
  final ValueChanged<String> onGo;
  final int n;

  static const _right = Color(0xFF2FA36B);

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final answered = picked != null;
    Widget choice(int i) {
      final right = answered && i == quiz.right;
      final wrong = answered && i == picked && !right;
      final colour = right
          ? _right
          : wrong
          ? scheme.error
          : null;
      return Padding(
        padding: const EdgeInsets.only(bottom: 8),
        child: Material(
          color:
              colour?.withValues(alpha: 0.18) ??
              scheme.onSurface.withValues(alpha: 0.05),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(16),
            side: BorderSide(color: colour ?? scheme.outlineVariant),
          ),
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: answered ? null : () => onPick(i),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
              child: Row(
                children: [
                  SizedBox(
                    width: 26,
                    child: right || wrong
                        ? Icon(
                            right ? Icons.check : Icons.close,
                            size: 20,
                            color: colour,
                            semanticLabel: right
                                ? t('Right.')
                                : t('Not quite.'),
                          )
                        : Text(
                            'ABCD'[i % 4],
                            style: TextStyle(
                              fontWeight: FontWeight.w700,
                              color: scheme.primary,
                            ),
                          ),
                  ),
                  Expanded(child: Text(quiz.options[i])),
                ],
              ),
            ),
          ),
        ),
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(n > 0 ? '$n. ${quiz.q}' : quiz.q, style: sayStyle(context)),
        const SizedBox(height: 10),
        for (var i = 0; i < quiz.options.length; i++) choice(i),
        if (answered)
          Semantics(
            liveRegion: true,
            child: Text(
              '${picked == quiz.right ? t('Right.') : t('Not quite.')} ${quiz.why}',
              style: softStyle(context),
            ),
          ),
        if (answered)
          if (quiz.ref case final ref?)
            ActionChip(
              label: Text(bible.name(ref)),
              onPressed: () => onGo(ref),
            ),
      ],
    );
  }
}
