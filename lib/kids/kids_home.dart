import 'dart:math';

import 'package:flutter/material.dart';

import '../data/bible_repository.dart';
import '../i18n/i18n.dart';
import '../settings.dart';
import '../stories/story_data.dart';
import 'kids.dart';

const _sun = Color(0xFFFFC94D);
const _cream = Color(0xFFFFF6E3);
const _ink = Color(0xFF1A1230);

/// Today in kids mode: a big picture story for the day, a verse to remember,
/// questions to ask Siege, every story book and a little prayer. Bright,
/// simple and big enough for small fingers (web/src/lib/KidsHome.svelte).
class KidsHome extends StatefulWidget {
  const KidsHome({
    super.key,
    required this.repository,
    required this.onGo,
    required this.onStory,
    required this.onBook,
    this.onAsk,
    this.onTalk,
    this.tape,
    this.onTapes,
    this.now,
  });

  final BibleRepository repository;
  final ValueChanged<Passage> onGo;
  final void Function(Stories stories, int index) onStory;
  final void Function(Stories stories, StoryBook book) onBook;

  /// Asks Siege a question; null where Siege is not on.
  final ValueChanged<String>? onAsk;

  /// Talks with Siege out loud; null where it cannot.
  final VoidCallback? onTalk;

  /// Who recorded a story last, and which (the room "tonight"); null where
  /// nobody has.
  final (String by, String story, String room)? tape;
  final VoidCallback? onTapes;
  final DateTime? now;

  @override
  State<KidsHome> createState() => _KidsHomeState();
}

class _KidsHomeState extends State<KidsHome>
    with SingleTickerProviderStateMixin {
  late final Future<Stories> _stories = Stories.load();
  late final _enter = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1100),
  );

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (MediaQuery.disableAnimationsOf(context)) {
      _enter.value = 1;
    } else if (_enter.value == 0 && !_enter.isAnimating) {
      _enter.forward();
    }
  }

  @override
  void dispose() {
    _enter.dispose();
    super.dispose();
  }

  /// Each card pops up in turn, with a little overshoot.
  Widget _pop(int order, Widget child) => AnimatedBuilder(
    animation: _enter,
    child: child,
    builder: (context, child) {
      final start = min(order * 0.09, 0.6);
      final t = Curves.easeOutBack.transform(
        ((_enter.value - start) / 0.4).clamp(0.0, 1.0),
      );
      return Opacity(
        opacity: t.clamp(0.0, 1.0),
        child: Transform.translate(
          offset: Offset(0, 24 * (1 - t)),
          child: child,
        ),
      );
    },
  );

  Widget _card({
    required Color colour,
    required Color shadow,
    required Widget child,
    EdgeInsets padding = const EdgeInsets.fromLTRB(20, 20, 20, 22),
  }) => Container(
    margin: const EdgeInsets.only(bottom: 22),
    decoration: BoxDecoration(
      borderRadius: BorderRadius.circular(28),
      boxShadow: [BoxShadow(color: shadow, offset: const Offset(0, 10))],
    ),
    child: Material(
      color: colour,
      borderRadius: BorderRadius.circular(28),
      clipBehavior: Clip.antiAlias,
      child: Padding(padding: padding, child: child),
    ),
  );

  Widget _heading(String text, {Color colour = Colors.white}) => Padding(
    padding: const EdgeInsets.only(bottom: 12),
    child: Semantics(
      header: true,
      child: Text(
        text,
        style: TextStyle(
          fontFamily: 'ZillaSlab',
          fontSize: 25,
          fontWeight: FontWeight.w600,
          color: colour,
        ),
      ),
    ),
  );

  @override
  Widget build(BuildContext context) {
    final now = widget.now ?? DateTime.now();
    final hour = now.hour;
    final hello = hour < 12
        ? t('Good morning!')
        : hour < 18
        ? t('Good afternoon!')
        : t('Good evening!');
    final (vb, vc, vv) = verseOfDay(now);
    final verse = widget.repository
        .chapter(Passage(vb, vc))
        .where((v) => v.label == '$vv')
        .firstOrNull;
    const body = TextStyle(
      fontFamily: 'AtkinsonHyperlegible',
      fontWeight: FontWeight.w700,
      color: _cream,
    );
    return FutureBuilder<Stories>(
      future: _stories,
      builder: (context, snapshot) {
        final stories = snapshot.data;
        final today = stories == null || stories.all.isEmpty
            ? null
            : storyOfDay(stories.all.length, now);
        return ListView(
          key: const ValueKey('kids.home'),
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 120),
          children: [
            SizedBox(
              height: 132,
              child: Stack(
                clipBehavior: Clip.none,
                children: [
                  Positioned(
                    right: -16,
                    top: -10,
                    child: ExcludeSemantics(
                      child: Container(
                        width: 96,
                        height: 96,
                        decoration: const BoxDecoration(
                          shape: BoxShape.circle,
                          gradient: RadialGradient(
                            center: Alignment(-0.2, -0.2),
                            colors: [
                              Color(0xFFFFF3B0),
                              _sun,
                              Color(0xFFFF9F3D),
                            ],
                            stops: [0, 0.55, 1],
                          ),
                          boxShadow: [
                            BoxShadow(
                              color: Color(0x66FFC94D),
                              blurRadius: 60,
                              spreadRadius: 10,
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                  Padding(
                    padding: const EdgeInsets.only(top: 24, right: 80),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          hello,
                          style: body.copyWith(color: _sun, fontSize: 17),
                        ),
                        Semantics(
                          header: true,
                          child: Text(
                            t('Bible adventures'),
                            style: const TextStyle(
                              fontFamily: 'ZillaSlab',
                              fontSize: 40,
                              height: 1,
                              fontWeight: FontWeight.w600,
                              color: Colors.white,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            if (stories != null && today != null)
              _pop(
                0,
                _card(
                  colour: _sun,
                  shadow: const Color(0xFFC98A1F),
                  padding: EdgeInsets.zero,
                  child: InkWell(
                    key: const ValueKey('kids.story'),
                    onTap: () => widget.onStory(stories, today),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        AspectRatio(
                          aspectRatio: 16 / 9,
                          child: Image.asset(
                            stories.all[today].thumbnail,
                            fit: BoxFit.cover,
                            errorBuilder: (_, _, _) =>
                                const ColoredBox(color: Color(0xFFE8B23A)),
                          ),
                        ),
                        Padding(
                          padding: const EdgeInsets.fromLTRB(20, 16, 20, 20),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                t('Story of the day').toUpperCase(),
                                style: const TextStyle(
                                  fontFamily: 'AtkinsonHyperlegible',
                                  fontWeight: FontWeight.w700,
                                  letterSpacing: 1.5,
                                  fontSize: 12.5,
                                  color: _ink,
                                ),
                              ),
                              const SizedBox(height: 4),
                              Text(
                                stories.all[today].title,
                                style: const TextStyle(
                                  fontFamily: 'ZillaSlab',
                                  fontSize: 30,
                                  height: 1.05,
                                  fontWeight: FontWeight.w600,
                                  color: _ink,
                                ),
                              ),
                              const SizedBox(height: 12),
                              DecoratedBox(
                                decoration: BoxDecoration(
                                  color: _ink,
                                  borderRadius: BorderRadius.circular(999),
                                ),
                                child: Padding(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 18,
                                    vertical: 10,
                                  ),
                                  child: Text(
                                    '${t('Read the story')} →',
                                    style: body.copyWith(color: _sun),
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            if (widget.tape case (final by, final story, _)?)
              _pop(
                1,
                _card(
                  colour: const Color(0xFFFF8F5A),
                  shadow: const Color(0xFFA9481F),
                  padding: EdgeInsets.zero,
                  child: InkWell(
                    key: const ValueKey('kids.tapes'),
                    onTap: widget.onTapes,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        AspectRatio(
                          aspectRatio: 16 / 9,
                          child: Image.asset(
                            'assets/stories/story-$story.webp',
                            fit: BoxFit.cover,
                            errorBuilder: (_, _, _) =>
                                const ColoredBox(color: Color(0xFFE07A48)),
                          ),
                        ),
                        Padding(
                          padding: const EdgeInsets.fromLTRB(20, 16, 20, 20),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                t('A voice you know'),
                                style: body.copyWith(
                                  color: _ink,
                                  fontSize: 14,
                                ),
                              ),
                              _heading(
                                fill(t('{name} reads'), {'name': by}),
                                colour: _ink,
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            if (verse != null)
              _pop(
                1,
                _card(
                  colour: const Color(0xFF2E3DB8),
                  shadow: const Color(0xFF111A4D),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      _heading(t('Verse to remember')),
                      Text(
                        verse.english,
                        style: body.copyWith(fontSize: 22, height: 1.4),
                      ),
                      const SizedBox(height: 14),
                      FilledButton(
                        style: FilledButton.styleFrom(
                          backgroundColor: _cream,
                          foregroundColor: const Color(0xFF1B2A6B),
                          minimumSize: const Size(64, 46),
                          textStyle: body.copyWith(fontSize: 16),
                        ),
                        onPressed: () => widget.onGo(Passage(vb, vc, vv)),
                        child: Text(
                          '${widget.repository.book(vb).name} $vc:$vv',
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            if (widget.onAsk case final ask?)
              _pop(
                2,
                _card(
                  colour: const Color(0xFF14917A),
                  shadow: const Color(0xFF094438),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      _heading(t('Ask Siege a question')),
                      Wrap(
                        spacing: 10,
                        runSpacing: 10,
                        children: [
                          for (final q in kidQuestions)
                            Material(
                              color: _cream,
                              shape: const RoundedRectangleBorder(
                                borderRadius: BorderRadius.only(
                                  topLeft: Radius.circular(22),
                                  topRight: Radius.circular(22),
                                  bottomRight: Radius.circular(22),
                                  bottomLeft: Radius.circular(6),
                                ),
                              ),
                              child: InkWell(
                                onTap: () => ask(t(q)),
                                customBorder: const StadiumBorder(),
                                child: ConstrainedBox(
                                  constraints: const BoxConstraints(
                                    minHeight: 48,
                                  ),
                                  child: Padding(
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 18,
                                      vertical: 12,
                                    ),
                                    child: Text(
                                      t(q),
                                      style: body.copyWith(
                                        color: const Color(0xFF0F4D41),
                                        fontSize: 16,
                                      ),
                                    ),
                                  ),
                                ),
                              ),
                            ),
                        ],
                      ),
                      if (widget.onTalk case final talk?)
                        Padding(
                          padding: const EdgeInsets.only(top: 14),
                          child: FilledButton.icon(
                            style: FilledButton.styleFrom(
                              backgroundColor: const Color(0xFFFFC83D),
                              foregroundColor: const Color(0xFF3A2400),
                              minimumSize: const Size.fromHeight(60),
                              textStyle: body.copyWith(fontSize: 20),
                            ),
                            icon: const Icon(Icons.mic, size: 28),
                            label: Text(t('Say it out loud')),
                            onPressed: talk,
                          ),
                        ),
                    ],
                  ),
                ),
              ),
            if (stories != null)
              _pop(
                3,
                _card(
                  colour: const Color(0xFF2A1D4F),
                  shadow: const Color(0xFF160F2C),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      _heading(t('All the story books')),
                      GridView.count(
                        crossAxisCount: 3,
                        shrinkWrap: true,
                        physics: const NeverScrollableScrollPhysics(),
                        mainAxisSpacing: 12,
                        crossAxisSpacing: 12,
                        childAspectRatio: 0.58,
                        children: [
                          for (final book in storyBooks)
                            InkWell(
                              key: ValueKey('kids.book.${book.number}'),
                              borderRadius: BorderRadius.circular(14),
                              onTap: () => widget.onBook(stories, book),
                              child: Column(
                                children: [
                                  AspectRatio(
                                    aspectRatio: 3 / 4,
                                    child: ClipRRect(
                                      borderRadius: BorderRadius.circular(14),
                                      child: Image.asset(
                                        book.cover,
                                        fit: BoxFit.cover,
                                        errorBuilder: (_, _, _) =>
                                            const ColoredBox(
                                              color: Color(0xFF3A2B66),
                                            ),
                                      ),
                                    ),
                                  ),
                                  const SizedBox(height: 6),
                                  Text(
                                    book.title,
                                    maxLines: 2,
                                    overflow: TextOverflow.ellipsis,
                                    textAlign: TextAlign.center,
                                    style: body.copyWith(fontSize: 13),
                                  ),
                                ],
                              ),
                            ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
            _pop(
              4,
              _card(
                colour: const Color(0xFFE85E62),
                shadow: const Color(0xFF8F2A40),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    _heading(t('A little prayer')),
                    Text(
                      t(
                        'Dear God, thank you for today. Help me to be kind, to tell the truth and to love others like Jesus. Amen.',
                      ),
                      style: body.copyWith(fontSize: 19, height: 1.5),
                    ),
                  ],
                ),
              ),
            ),
          ],
        );
      },
    );
  }
}

/// The kids mode switch for Settings. Turning it on is one tap; turning it
/// off asks a sum only a grown-up is likely to know.
class KidsModeTile extends StatelessWidget {
  const KidsModeTile({super.key, required this.settings, this.random});

  final Settings settings;
  final Random? random;

  Future<void> _flip(BuildContext context) async {
    if (!settings.kidsMode) {
      settings.kidsMode = true;
      return;
    }
    final grownUp = await showDialog<bool>(
      context: context,
      builder: (_) => _GrownUpCheck(random: random),
    );
    if (grownUp == true) settings.kidsMode = false;
  }

  @override
  Widget build(BuildContext context) => SwitchListTile(
    key: const ValueKey('kids.mode'),
    secondary: const Icon(Icons.child_care),
    title: Text(t('Kids mode')),
    subtitle: Text(
      settings.kidsMode
          ? t('On. Today is the kids’ home.')
          : t(
              'A bright home of picture stories, a verse to remember and simple prayers, and Siege answers for children. A grown-up is asked a sum before it turns off.',
            ),
    ),
    value: settings.kidsMode,
    onChanged: (_) => _flip(context),
  );
}

class _GrownUpCheck extends StatefulWidget {
  const _GrownUpCheck({this.random});
  final Random? random;

  @override
  State<_GrownUpCheck> createState() => _GrownUpCheckState();
}

class _GrownUpCheckState extends State<_GrownUpCheck> {
  late var sum = grownUpSum(widget.random);
  final typed = TextEditingController();
  bool wrong = false;

  @override
  void dispose() {
    typed.dispose();
    super.dispose();
  }

  void _check() {
    if (int.tryParse(typed.text.trim()) == sum.a * sum.b) {
      Navigator.of(context).pop(true);
      return;
    }
    setState(() {
      wrong = true;
      sum = grownUpSum(widget.random);
      typed.clear();
    });
  }

  @override
  Widget build(BuildContext context) => AlertDialog(
    title: Text(t('Kids mode')),
    content: Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          fill(t('For grown-ups: what is {a} × {b}?'), {
            'a': sum.a,
            'b': sum.b,
          }),
        ),
        const SizedBox(height: 12),
        TextField(
          key: const ValueKey('kids.sum'),
          controller: typed,
          autofocus: true,
          keyboardType: TextInputType.number,
          onSubmitted: (_) => _check(),
        ),
        if (wrong) ...[
          const SizedBox(height: 8),
          Text(
            t('Not quite. Here is another one.'),
            style: TextStyle(color: Theme.of(context).colorScheme.error),
          ),
        ],
      ],
    ),
    actions: [
      TextButton(
        onPressed: () => Navigator.of(context).pop(false),
        child: Text(t('Cancel')),
      ),
      FilledButton(
        key: const ValueKey('kids.off'),
        onPressed: _check,
        child: Text(t('Turn off')),
      ),
    ],
  );
}
