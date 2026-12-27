/// Siege, the Bible teacher: questions and answers, with every verse it cites
/// opening the real text from the app's own Bible.
library;

import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../data/bible_repository.dart';
import '../device/device.dart';
import '../guide/guide.dart';
import '../i18n/i18n.dart';
import '../study/sermons_screen.dart';
import '../ui/cards.dart';
import '../ui/urgent_help.dart';
import 'siege_answer.dart';
import 'siege_brain.dart';
import 'offline_siege.dart';
import 'siege_service.dart';
import 'siege_tools.dart';
import 'siege_courses.dart';
import 'siege_engine.dart';
import 'siege_library.dart';
import 'siege_map.dart';
import 'siege_see.dart';
import 'siege_sermon.dart';
import 'siege_spar.dart';
import 'siege_study.dart';
import 'siege_talk.dart';
import 'siege_weigh.dart';
import 'studio_parts.dart';
import 'support_card.dart';
import 'person.dart';

/// Opens Siege over whatever is on screen.
Future<void> openSiege(
  BuildContext context, {
  required Siege siege,
  required BibleRepository repository,
  required ValueChanged<Passage> onGo,
  ({String ref, String name})? from,
  bool talk = false,
}) {
  siege.open(from: from);
  siege.loadStatus().catchError((_) {});
  return Navigator.of(context).push(
    MaterialPageRoute<void>(
      builder: (_) =>
          SiegeScreen(
            siege: siege,
            repository: repository,
            onGo: onGo,
            talk: talk,
          ),
    ),
  );
}

/// What the app's shell hands Siege, so any page can open it.
abstract final class SiegeHooks {
  static BibleRepository? bible;
  static ValueChanged<Passage>? go;

  /// Ends whatever is playing, so Siege can be heard.
  static VoidCallback? quiet;

  /// Pins a question and its answer on the study wall.
  static void Function(String question, String answer)? pin;

  /// Takes an answer's words along, to record or to print them.
  static ValueChanged<String>? handOn;
}

/// Opens the app's one Siege, if the shell made it; false when it can't.
bool askSiege(BuildContext context, {({String ref, String name})? from}) {
  final siege = Siege.current;
  final bible = SiegeHooks.bible;
  final go = SiegeHooks.go;
  if (siege == null || bible == null || go == null) return false;
  openSiege(context, siege: siege, repository: bible, onGo: go, from: from);
  return true;
}

/// A button that opens Siege, shown only while the server has Siege on.
class AskSiegeButton extends StatelessWidget {
  const AskSiegeButton({super.key, this.from, this.small = false});

  final ({String ref, String name})? from;
  final bool small;

  @override
  Widget build(BuildContext context) {
    final siege = Siege.current;
    if (siege == null) return const SizedBox.shrink();
    return ListenableBuilder(
      listenable: siege,
      builder: (context, _) {
        if (!siege.on) return const SizedBox.shrink();
        return IconButton(
          tooltip: t('Ask Siege'),
          visualDensity: small ? VisualDensity.compact : null,
          icon: const Icon(Icons.forum_outlined),
          onPressed: () => askSiege(context, from: from),
        );
      },
    );
  }
}

/// Names and verse text for Siege's tokens, from the app's Bible.
class SiegeBible {
  SiegeBible(this.repository)
    : _byCode = {for (final b in repository.books) b.code: b};

  final BibleRepository repository;
  final Map<String, Book> _byCode;

  Book? book(String code) => _byCode[code];

  String name(String token) {
    final r = parseRef(token);
    final b = r == null ? null : _byCode[r.code];
    if (r == null || b == null) return token;
    final one = b.chapters == 1;
    String place(int c, int? v) => v == null
        ? '$c'
        : one
        ? '$v'
        : '$c:$v';
    var s =
        '${b.code == 'PSA' && r.c1 == r.c2 ? t('Psalm') : b.name} ${place(r.c1, r.v1)}';
    if (r.c2 != r.c1) {
      s += '–${place(r.c2, r.v2)}';
    } else if (r.v2 != null && r.v2 != r.v1) {
      s += '–${r.v2}';
    }
    return s;
  }

  Passage? passage(String token) {
    final r = parseRef(token);
    final b = r == null ? null : _byCode[r.code];
    return r == null || b == null ? null : Passage(b.id, r.c1, r.v1);
  }

  /// The verses of a token, at most [most], in the menus' language where the
  /// app has it.
  List<(int, String)> verses(String token, {int most = 12}) {
    final r = parseRef(token);
    final b = r == null ? null : _byCode[r.code];
    if (r == null || b == null) return const [];
    final translation = menuTranslations[Menus.code];
    final out = <(int, String)>[];
    for (var c = r.c1; c <= r.c2 && out.length < most; c++) {
      final verses = repository.chapter(Passage(b.id, c));
      Map<int, String> other = const {};
      if (translation != null) {
        try {
          other = repository.translated(translation, Passage(b.id, c));
        } on Object {
          other = const {};
        }
      }
      for (final v in verses) {
        final n = int.tryParse(v.label.split(RegExp(r'\D')).first);
        if (n == null || n == 0) continue;
        if (c == r.c1 && r.v1 != null && n < r.v1!) continue;
        final end = r.v2 ?? r.v1;
        if (c == r.c2 && end != null && n > end) continue;
        out.add((n, other[n] ?? v.english));
        if (out.length >= most) break;
      }
    }
    return out;
  }

  ({String lemma, String translit, String gloss})? word(String strong) {
    final m = RegExp(
      r'^([HG])0*(\d+)([a-z]?)$',
      caseSensitive: false,
    ).firstMatch(strong.trim());
    if (m == null) return null;
    final l = m[1]!.toUpperCase();
    for (final key in [
      '$l${m[2]!.padLeft(4, '0')}${m[3]}',
      '$l${m[2]}${m[3]}',
      '$l${m[2]!.padLeft(4, '0')}',
    ]) {
      final e = repository.study.lexicon(key);
      if (e != null)
        return (lemma: e.lemma, translit: e.translit, gloss: e.gloss);
    }
    return null;
  }
}

class SiegeScreen extends StatefulWidget {
  const SiegeScreen({
    super.key,
    required this.siege,
    required this.repository,
    required this.onGo,
    this.talk = false,
  });

  final Siege siege;
  final BibleRepository repository;
  final ValueChanged<Passage> onGo;

  /// Begins talking at once.
  final bool talk;

  @override
  State<SiegeScreen> createState() => _SiegeScreenState();
}

class _SiegeScreenState extends State<SiegeScreen> {
  final _input = TextEditingController();
  final _scroll = ScrollController();
  late final bible = SiegeBible(widget.repository);

  /// The brain glows all over for a moment when an answer is finished.
  bool _flash = false;
  Timer? _flashTimer;

  Siege get siege => widget.siege;
  final engine = SiegeEngine.shared;

  late final asks = Asks(siege.settings);

  /// The answer whose second language is open.
  int? _other;

  @override
  void initState() {
    super.initState();
    unawaited(asks.load());
    if (widget.talk) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) unawaited(talkWithSiege(context, siege));
      });
    }
  }

  /// Opens one of the studio's pages. One that closes with a question asks
  /// Siege; one that closes with a conversation opens it.
  Future<void> _open(Widget page, {bool conversation = false}) async {
    final chosen = await Navigator.of(
      context,
    ).push<Object?>(MaterialPageRoute(builder: (_) => page));
    if (chosen is! String || !mounted) return;
    if (conversation) {
      siege.choose(chosen);
    } else {
      siege.newConversation();
      unawaited(_send(chosen));
    }
  }

  Future<void> _say(Said s) async {
    if (engine.saying == s.at) return engine.hush();
    if (!await readyToSpeak(context, engine)) return;
    try {
      await engine.say(s.at, s.content);
    } on EngineLost {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(t('Siege’s voice could not start on this device.')),
        ),
      );
    }
  }

  @override
  void dispose() {
    engine.close();
    _flashTimer?.cancel();
    _input.dispose();
    _scroll.dispose();
    super.dispose();
  }

  void _go(String token) {
    final p = bible.passage(token);
    if (p == null) return;
    Navigator.of(context).popUntil((route) => route.isFirst);
    widget.onGo(p);
  }

  /// The page that answers a question about the app itself.
  ({Leaf page, String asked})? _how;

  Future<void> _send([String? text, bool deeper = false]) async {
    final question = text ?? _input.text;
    if (question.trim().isEmpty) return;
    _input.clear();
    final guide = Guide.now.value;
    final view = _how?.asked == question ? null : guide?.howTo(question);
    final page = view == null ? null : guide!.leaf(view);
    setState(
      () => _how = page == null ? null : (page: page, asked: question),
    );
    if (page != null) return _toEnd();
    final going = siege.ask(question, deeper: deeper);
    _toEnd();
    await going;
    _toEnd();
    if (mounted && siege.error == null) {
      setState(() => _flash = true);
      _flashTimer?.cancel();
      _flashTimer = Timer(const Duration(milliseconds: 1400), () {
        if (mounted) setState(() => _flash = false);
      });
    }
  }

  void _toEnd() => WidgetsBinding.instance.addPostFrameCallback((_) {
    if (_scroll.hasClients) {
      _scroll.animateTo(
        _scroll.position.maxScrollExtent,
        duration: const Duration(milliseconds: 300),
        curve: Curves.easeOut,
      );
    }
  });

  String _error(SiegeError e) => switch (e) {
    SiegeError.limit =>
      siege.signedIn
          ? t('That is all the questions for today. Siege is back tomorrow.')
          : t(
              'That is all the questions for today without an account. Sign in for more, or come back tomorrow.',
            ),
    SiegeError.resting => t(
      'Siege is resting until tomorrow; everyone has used today’s free questions. The rest of the app works as usual.',
    ),
    SiegeError.offline => t(
      'Siege needs a connection. Your saved answers still open, and the Bible works offline.',
    ),
    SiegeError.empty => t(
      'Siege could not put an answer together. Try asking another way.',
    ),
    SiegeError.locked => t(
      'Sermon plans and Go deeper are for supporters. Everyone can still ask Siege questions.',
    ),
    SiegeError.server ||
    SiegeError.signIn => t('Something went wrong. Try again in a moment.'),
  };

  void _history() => showModalBottomSheet<void>(
    context: context,
    showDragHandle: true,
    builder: (context) => ListenableBuilder(
      listenable: siege,
      builder: (context, _) => ListView(
        shrinkWrap: true,
        children: [
          ListTile(
            leading: const Icon(Icons.add_comment_outlined),
            title: Text(t('New conversation')),
            onTap: () {
              siege.newConversation();
              Navigator.pop(context);
            },
          ),
          if (siege.conversations.isNotEmpty)
            ListTile(
              leading: const Icon(Icons.bubble_chart_outlined),
              title: Text(t('Your map')),
              onTap: () {
                Navigator.pop(context);
                unawaited(_open(MapScreen(siege: siege), conversation: true));
              },
            ),
          for (final c in siege.conversations)
            ListTile(
              title: Text(
                c.title,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
              subtitle: Text(
                [
                  if (asks.replied(c)) t('Someone replied'),
                  if (c.said.isNotEmpty && c.said.first.sermon)
                    t('Plan a sermon'),
                  MaterialLocalizations.of(
                    context,
                  ).formatMediumDate(DateTime.fromMillisecondsSinceEpoch(c.at)),
                ].join(' · '),
              ),
              trailing: IconButton(
                tooltip: fill(t('Delete “{title}”'), {'title': c.title}),
                icon: const Icon(Icons.close),
                onPressed: () => siege.deleteConversation(c.id),
              ),
              onTap: () {
                siege.choose(c.id);
                Navigator.pop(context);
              },
            ),
          if (siege.conversations.isEmpty)
            ListTile(title: Text(t('No conversations yet.'))),
          if (siege.conversations.isNotEmpty)
            TextButton(
              onPressed: siege.deleteAll,
              child: Text(t('Delete all conversations')),
            ),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
            child: Text(
              siege.signedIn
                  ? t(
                      'Conversations are kept in your account, so they open on every device where you sign in.',
                    )
                  : t('Conversations are kept on this device only.'),
              style: Theme.of(context).textTheme.bodySmall,
            ),
          ),
        ],
      ),
    ),
  );

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final kids = siege.settings.kidsMode;
    // The languages Siege's voice speaks.
    final speaks = const {'en', 'es'}.contains(Menus.code);
    return ListenableBuilder(
      listenable: siege,
      builder: (context, _) {
        final c = siege.conversation;
        final from = siege.from;
        final due = siege.study
            ? dueNow(siege.conversations, DateTime.now()).length
            : 0;
        final starters = from != null
            ? [
                fill(t('Explain {ref}'), {'ref': from.name}),
                fill(t('What are the original words in {ref}?'), {
                  'ref': from.name,
                }),
                fill(t('How do different traditions read {ref}?'), {
                  'ref': from.name,
                }),
              ]
            : [
                t('What does it mean that God is love?'),
                t('Who wrote the book of Hebrews?'),
                t('How can I pray when I feel far from God?'),
              ];
        return Scaffold(
          appBar: AppBar(
            title: Text(t('Siege')),
            actions: [
              IconButton(
                tooltip: t('History'),
                icon: const Icon(Icons.history),
                onPressed: _history,
              ),
              if (!kids) IconButton(
                tooltip: t('Plan a sermon'),
                icon: const Icon(Icons.edit_note),
                onPressed: () => Navigator.of(context).push(
                  MaterialPageRoute<void>(
                    builder: (_) =>
                        SermonPlanScreen(siege: siege, bible: bible, onGo: _go),
                  ),
                ),
              ),
              IconButton(
                tooltip: t('Siege settings'),
                icon: const Icon(Icons.tune),
                onPressed: () => Navigator.of(context).push(
                  MaterialPageRoute<void>(
                    builder: (_) => SiegeSettingsScreen(siege: siege),
                  ),
                ),
              ),
            ],
          ),
          body: Column(
            children: [
              SiegeBrain(
                stage: siege.busy
                    ? brainStageOf(
                        siege.status?.text,
                        writing: siege.partial.isNotEmpty,
                      )
                    : _flash
                    ? BrainStage.done
                    : BrainStage.idle,
                fired: siege.fired,
                paths: siege.paths,
                onRest: siege.keepPaths,
                size: siege.busy && siege.partial.isEmpty
                    ? BrainSize.full
                    : c == null
                    ? BrainSize.large
                    : siege.busy
                    ? BrainSize.medium
                    : BrainSize.small,
              ),
              Expanded(
                child: ListView(
                  controller: _scroll,
                  padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
                  children: [
                    if (c == null) ...[
                      Text(
                        t(
                          'An AI trained on the Bible, made only for Branded 4 Life.',
                        ).toUpperCase(),
                        style: theme.textTheme.labelSmall?.copyWith(
                          letterSpacing: 1.6,
                          color: theme.colorScheme.primary,
                        ),
                      ),
                      const SizedBox(height: 8),
                      Text(
                        t(
                          'I’m Siege. I can open any passage with you, explain the original words, compare what different Christians believe, or help you think something through.',
                        ),
                        style: theme.textTheme.titleMedium?.copyWith(
                          height: 1.5,
                        ),
                      ),
                      if (from != null) ...[
                        const SizedBox(height: 8),
                        Text(
                          fill(t('About {ref}'), {'ref': from.name}),
                          style: theme.textTheme.bodySmall,
                        ),
                      ],
                      const SizedBox(height: 16),
                      if (speaks)
                        _Band(
                          icon: Icons.graphic_eq,
                          title: t('Talk with Siege'),
                          under: t(
                            'Ask out loud and hear Siege answer in its own voice.',
                          ),
                          onTap: () => talkWithSiege(context, siege),
                        ),
                      if (due > 0 && !kids)
                        _Band(
                          icon: Icons.lightbulb_outline,
                          title: due == 1
                              ? t('1 thing to remember today')
                              : fill(t('{n} things to remember today'), {
                                  'n': due,
                                }),
                          under: t('From what you studied with Siege'),
                          onTap: () => _open(
                            StudyScreen(siege: siege, bible: bible, onGo: _go),
                            conversation: true,
                          ),
                        ),
                      for (final s in starters)
                        Padding(
                          padding: const EdgeInsets.only(bottom: 8),
                          child: OutlinedButton(
                            style: OutlinedButton.styleFrom(
                              alignment: Alignment.centerLeft,
                              padding: const EdgeInsets.all(14),
                            ),
                            onPressed: () => _send(s),
                            child: Text(s),
                          ),
                        ),
                      if (!kids) ...[const SizedBox(height: 8),
                      Card(
                        child: ListTile(
                          leading: const Icon(Icons.edit_note),
                          title: Text(t('Plan a sermon')),
                          subtitle: Text(
                            t(
                              'Siege studies the passage and drafts a full plan you can save to your sermon notes.',
                            ),
                          ),
                          onTap: () => Navigator.of(context).push(
                            MaterialPageRoute<void>(
                              builder: (_) => SermonPlanScreen(
                                siege: siege,
                                bible: bible,
                                onGo: _go,
                              ),
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(height: 12),
                      CardGrid(
                        padding: EdgeInsets.zero,
                        children: [
                          CardTile(
                            icon: Icons.school_outlined,
                            title: t('Build me a course'),
                            under: t('A lesson a day, and a test at the end'),
                            onTap: () => _open(
                              CoursesScreen(
                                siege: siege,
                                bible: bible,
                                onGo: _go,
                              ),
                            ),
                          ),
                          CardTile(
                            icon: Icons.balance_outlined,
                            title: t('Weigh it in Scripture'),
                            under: t('Both views, with their verses'),
                            onTap: () => _open(
                              WeighScreen(
                                siege: siege,
                                bible: bible,
                                onGo: _go,
                              ),
                            ),
                          ),
                          CardTile(
                            icon: Icons.sports_martial_arts_outlined,
                            title: t('Argue with me'),
                            under: t('Practice against a skeptic'),
                            onTap: () => _open(
                              SparScreen(siege: siege, bible: bible, onGo: _go),
                            ),
                          ),
                          CardTile(
                            icon: Icons.photo_camera_outlined,
                            title: t('Which verse is this?'),
                            under: t('Show Siege a sign, a tattoo or a page'),
                            onTap: () => _open(
                              SeeScreen(siege: siege, bible: bible, onGo: _go),
                            ),
                          ),
                          CardTile(
                            icon: Icons.hearing_outlined,
                            title: t('Listen to a sermon with me'),
                            under: t('Your notes, made as it is preached'),
                            onTap: () => _open(
                              SermonListenScreen(
                                siege: siege,
                                bible: bible,
                                onGo: _go,
                              ),
                            ),
                          ),
                          CardTile(
                            icon: Icons.bubble_chart_outlined,
                            title: t('Your map'),
                            under: t(
                              'Everything you have asked, grown into a mind',
                            ),
                            onTap: () => _open(
                              MapScreen(siege: siege),
                              conversation: true,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 12),
                      SiegeToolCards(
                        about: from?.name ?? '',
                        onQuestion: (question) {
                          siege.newConversation();
                          _send(question);
                        },
                      )],
                    ] else ...[
                      for (final (i, s) in c.said.indexed)
                        if (s.mine)
                          Align(
                            alignment: Alignment.centerRight,
                            child: Container(
                              margin: const EdgeInsets.only(
                                bottom: 12,
                                left: 40,
                              ),
                              padding: const EdgeInsets.symmetric(
                                horizontal: 14,
                                vertical: 10,
                              ),
                              decoration: BoxDecoration(
                                color: theme.colorScheme.primaryContainer,
                                borderRadius: const BorderRadius.only(
                                  topLeft: Radius.circular(16),
                                  topRight: Radius.circular(16),
                                  bottomLeft: Radius.circular(16),
                                  bottomRight: Radius.circular(4),
                                ),
                              ),
                              child: Text(
                                s.sermon
                                    ? '${t('Plan a sermon')}\n${s.content}'
                                    : s.content,
                                style: TextStyle(
                                  color: theme.colorScheme.onPrimaryContainer,
                                ),
                              ),
                            ),
                          )
                        else
                          Padding(
                            padding: const EdgeInsets.only(bottom: 16),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              children: [
                                if (s.crisis) const UrgentHelpCard(),
                                if (s.lite || s.device)
                                  LiteTag(device: s.device),
                                SiegeAnswer(
                                  text: s.content,
                                  bible: bible,
                                  onGo: _go,
                                ),
                                for (final p in s.proposals)
                                  _KeepCard(siege: siege, said: s, proposal: p),
                                for (final MapEntry(key: kind, value: names)
                                    in fromOutside(
                                      s.refs,
                                      bible.book,
                                    ).entries)
                                  Padding(
                                    padding: const EdgeInsets.only(bottom: 8),
                                    child: Text.rich(
                                      TextSpan(
                                        children: [
                                          TextSpan(
                                            text: '${names.join(', ')} ',
                                            style: const TextStyle(
                                              fontWeight: FontWeight.w700,
                                            ),
                                          ),
                                          TextSpan(text: t(kind)),
                                        ],
                                      ),
                                      style: softStyle(context),
                                    ),
                                  ),
                                if (s.credits.isNotEmpty)
                                  Text(
                                    s.credits.join(' · '),
                                    style: theme.textTheme.bodySmall,
                                  ),
                                if (s.next.isNotEmpty &&
                                    i == c.said.length - 1 &&
                                    !siege.busy)
                                  NextQuestions(
                                    key: ValueKey(s.at),
                                    questions: s.next,
                                    onAsk: (q) => _send(q),
                                  ),
                                if (_other == s.at)
                                  AnotherLanguage(
                                    key: ValueKey('other${s.at}'),
                                    siege: siege,
                                    said: s,
                                    bible: bible,
                                    onGo: _go,
                                    onClose: () =>
                                        setState(() => _other = null),
                                  ),
                                Pinned(asks: asks, of: askKey(c.id, s.at)),
                                Wrap(
                                  spacing: 8,
                                  children: [
                                    if (!kids)
                                      TextButton.icon(
                                        icon: const Icon(
                                          Icons.forward_to_inbox_outlined,
                                          size: 18,
                                        ),
                                        label: Text(t('Ask a real person')),
                                        onPressed: () => askAPerson(
                                          context,
                                          asks: asks,
                                          key: askKey(c.id, s.at),
                                          question: i > 0
                                              ? c.said[i - 1].content
                                              : c.title,
                                          said: s,
                                          plain: plainTextOf(
                                            s.content,
                                            bible.name,
                                          ),
                                        ),
                                      ),
                                    if (speaks)
                                      ListenableBuilder(
                                        listenable: engine,
                                        builder: (context, _) => TextButton.icon(
                                        icon: Icon(
                                          engine.saying == s.at
                                              ? Icons.stop
                                              : Icons.volume_up_outlined,
                                          size: 18,
                                        ),
                                        label: Text(
                                          engine.saying != s.at
                                              ? t('Listen')
                                              : engine.heard
                                              ? t('Stop')
                                              : engine.voice == 'fetching'
                                              ? fill(
                                                  t('Getting the voice, {n}%'),
                                                  {
                                                    'n': (engine.voiceGot * 100)
                                                        .round(),
                                                  },
                                                )
                                              : t('Getting ready…'),
                                        ),
                                        onPressed: () => _say(s),
                                      ),
                                      ),
                                    if (!s.lite && _other != s.at)
                                      TextButton.icon(
                                        icon: const Icon(
                                          Icons.translate,
                                          size: 18,
                                        ),
                                        label: Text(t('Another language')),
                                        onPressed: () =>
                                            setState(() => _other = s.at),
                                      ),
                                    TextButton.icon(
                                      icon: const Icon(Icons.copy, size: 18),
                                      label: Text(t('Copy')),
                                      onPressed: () {
                                        Clipboard.setData(
                                          ClipboardData(
                                            text: plainTextOf(
                                              s.content,
                                              bible.name,
                                            ),
                                          ),
                                        );
                                        ScaffoldMessenger.of(
                                          context,
                                        ).showSnackBar(
                                          SnackBar(content: Text(t('Copied'))),
                                        );
                                      },
                                    ),
                                    if (SiegeHooks.pin case final pin?
                                        when !kids)
                                      TextButton.icon(
                                        icon: const Icon(
                                          Icons.push_pin_outlined,
                                          size: 18,
                                        ),
                                        label: Text(t('Pin to wall')),
                                        onPressed: () => pin(
                                          i > 0
                                              ? c.said[i - 1].content
                                              : c.title,
                                          plainTextOf(s.content, bible.name),
                                        ),
                                      ),
                                    if (SiegeHooks.handOn case final handOn?
                                        when !kids)
                                      TextButton.icon(
                                        icon: const Icon(
                                          Icons.mic_none,
                                          size: 18,
                                        ),
                                        label: Text(t('Record or print it')),
                                        onPressed: () => handOn(
                                          plainTextOf(s.content, bible.name),
                                        ),
                                      ),
                                    if (i == c.said.length - 1 &&
                                        !siege.busy &&
                                        siege.unlocked)
                                      TextButton.icon(
                                        icon: const Icon(
                                          Icons.travel_explore,
                                          size: 18,
                                        ),
                                        label: Text(t('Go deeper')),
                                        onPressed: () =>
                                            _send(t('Please go deeper.'), true),
                                      ),
                                  ],
                                ),
                              ],
                            ),
                          ),
                      if (siege.busy) ...[
                        if (siege.crisis) const UrgentHelpCard(),
                        if (siege.partial.isNotEmpty)
                          Opacity(
                            opacity: 0.85,
                            child: SiegeAnswer(
                              text: siege.partial,
                              bible: bible,
                              onGo: _go,
                            ),
                          )
                        else
                          Row(
                            children: [
                              const SizedBox(
                                width: 16,
                                height: 16,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2,
                                ),
                              ),
                              const SizedBox(width: 12),
                              Expanded(
                                child: Text(
                                  siege.status == null
                                      ? t('Thinking…')
                                      : fill(
                                          t(siege.status!.text),
                                          siege.status!.values,
                                        ),
                                  style: theme.textTheme.bodyMedium?.copyWith(
                                    fontStyle: FontStyle.italic,
                                  ),
                                ),
                              ),
                            ],
                          ),
                      ],
                      if (c.said.length <= 2)
                        Padding(
                          padding: const EdgeInsets.only(top: 8),
                          child: Text(
                            t(
                              'Siege is an AI trained on the Bible, made only for this app. It can still make mistakes, so check the verses and talk with your pastor.',
                            ),
                            style: theme.textTheme.bodySmall,
                          ),
                        ),
                    ],
                    if (_how case (:final page, :final asked)?)
                      Padding(
                        padding: const EdgeInsets.only(top: 12),
                        child: SoftCard(
                          lit: true,
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                page.title,
                                style: theme.textTheme.titleMedium,
                              ),
                              const SizedBox(height: 4),
                              Text(
                                switch (Guide.now.value?.helpFor(page.view)) {
                                  [_, final how, ...] => g(how),
                                  _ => page.under,
                                },
                              ),
                              const SizedBox(height: 10),
                              Wrap(
                                spacing: 8,
                                children: [
                                  FilledButton(
                                    onPressed: () {
                                      setState(() => _how = null);
                                      Guide.open?.call(context, page.view);
                                    },
                                    child: Text(t('Show me')),
                                  ),
                                  TextButton(
                                    onPressed: () => _send(asked),
                                    child: Text(t('Ask Siege instead')),
                                  ),
                                ],
                              ),
                            ],
                          ),
                        ),
                      ),
                    if (siege.error case final e?)
                      Card(
                        margin: const EdgeInsets.only(top: 12),
                        child: Padding(
                          padding: const EdgeInsets.all(12),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(_error(e)),
                              if (e == SiegeError.server ||
                                  e == SiegeError.empty ||
                                  e == SiegeError.offline)
                                TextButton(
                                  onPressed: siege.retry,
                                  child: Text(t('Try again')),
                                ),
                            ],
                          ),
                        ),
                      ),
                  ],
                ),
              ),
              SafeArea(
                top: false,
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(12, 4, 12, 8),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: TextField(
                              controller: _input,
                              minLines: 1,
                              maxLines: 5,
                              maxLength: 4000,
                              textInputAction: TextInputAction.send,
                              onSubmitted: (_) => _send(),
                              decoration: InputDecoration(
                                hintText: t('Ask Siege…'),
                                counterText: '',
                                border: OutlineInputBorder(
                                  borderRadius: BorderRadius.circular(24),
                                ),
                                contentPadding: const EdgeInsets.symmetric(
                                  horizontal: 16,
                                  vertical: 12,
                                ),
                              ),
                            ),
                          ),
                          const SizedBox(width: 8),
                          if (c != null && speaks)
                            IconButton(
                              tooltip: t('Talk with Siege'),
                              icon: const Icon(Icons.mic_none),
                              onPressed: siege.busy
                                  ? null
                                  : () => talkWithSiege(context, siege),
                            ),
                          IconButton.filled(
                            tooltip: t('Send'),
                            icon: const Icon(Icons.arrow_forward),
                            onPressed: siege.busy ? null : _send,
                          ),
                        ],
                      ),
                      if (siege.left case final left?)
                        Align(
                          alignment: Alignment.centerLeft,
                          child: Padding(
                            padding: const EdgeInsets.only(top: 4, left: 8),
                            child: Text(
                              left.unlimited
                                  ? t('No daily limit')
                                  : fill(t('{n} questions left today'), {
                                      'n': '${left.asks}',
                                    }),
                              style: theme.textTheme.bodySmall,
                            ),
                          ),
                        ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        );
      },
    );
  }
}

/// Something Siege can do, across the page.
class _Band extends StatelessWidget {
  const _Band({
    required this.icon,
    required this.title,
    required this.under,
    required this.onTap,
  });

  final IconData icon;
  final String title;
  final String under;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Material(
        borderRadius: BorderRadius.circular(22),
        clipBehavior: Clip.antiAlias,
        color: scheme.primary.withValues(alpha: 0.16),
        child: InkWell(
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.all(18),
            child: Row(
              children: [
                Icon(icon, size: 34, color: scheme.primary),
                const SizedBox(width: 16),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        title,
                        style: Theme.of(context).textTheme.titleLarge?.copyWith(
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(under, style: softStyle(context)),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// An answer in a second language, to read beside the first or to send to
/// someone: the verses it quotes come from a real Bible in that language.
class AnotherLanguage extends StatefulWidget {
  const AnotherLanguage({
    super.key,
    required this.siege,
    required this.said,
    required this.bible,
    required this.onGo,
    required this.onClose,
  });

  final Siege siege;
  final Said said;
  final SiegeBible bible;
  final ValueChanged<String> onGo;
  final VoidCallback onClose;

  @override
  State<AnotherLanguage> createState() => _AnotherLanguageState();
}

class _AnotherLanguageState extends State<AnotherLanguage> {
  bool busy = false;
  Object? problem;

  @override
  void initState() {
    super.initState();
    // The language used last time comes by itself.
    if (widget.siege.second case final last? when widget.said.other == null) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) unawaited(_put(last));
      });
    }
  }

  Future<void> _put(String to) async {
    widget.siege.saveSettings(second: to);
    if (busy || widget.said.other?.lang == to) return;
    setState(() {
      busy = true;
      problem = null;
    });
    try {
      await widget.siege.inAnother(widget.said, to);
    } on StudioError catch (e) {
      problem = e.why == SiegeError.limit
          ? t('That is all the translating for today. Siege is back tomorrow.')
          : e;
    }
    if (mounted) setState(() => busy = false);
  }

  /// The answer as plain words, with the quoted verses in that language.
  String _words(InAnother other) => plainTextOf(
    other.text.replaceAllMapped(
      RegExp(r'\[\[q:([^\]\n]{1,40})\]\]'),
      (m) => switch (other.verses[m[1]]) {
        final verse? => '“$verse” (${widget.bible.name(m[1]!)})',
        null => m[0]!,
      },
    ),
    widget.bible.name,
  );

  @override
  Widget build(BuildContext context) {
    final other = widget.said.other;
    return StudioCard(
      children: [
        Row(
          children: [
            Expanded(child: StudioHeading(t('In another language'))),
            IconButton(
              tooltip: t('Close'),
              icon: const Icon(Icons.close),
              onPressed: widget.onClose,
            ),
          ],
        ),
        Wrap(
          spacing: 8,
          children: [
            for (final (code, name) in languages)
              ChoiceChip(
                label: Text(name),
                showCheckmark: false,
                selected: (other?.lang ?? widget.siege.second) == code,
                onSelected: busy ? null : (_) => _put(code),
              ),
          ],
        ),
        if (busy)
          Semantics(liveRegion: true, child: Text(t('Putting it into words…')))
        else if (problem case final String said)
          Text(said)
        else if (problem case final e?)
          StudioProblem(siege: widget.siege, error: e)
        else if (other != null) ...[
          SiegeAnswer(
            text: other.text,
            bible: widget.bible,
            onGo: widget.onGo,
            verses: other.verses,
          ),
          OutlinedButton.icon(
            icon: const Icon(Icons.send_outlined, size: 18),
            label: Text(t('Send it to someone')),
            onPressed: () => const Device().share(_words(other)),
          ),
        ],
      ],
    );
  }
}

/// "Siege would like to remember: … Keep / No thanks".
class _KeepCard extends StatelessWidget {
  const _KeepCard({
    required this.siege,
    required this.said,
    required this.proposal,
  });
  final Siege siege;
  final Said said;
  final Proposal proposal;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Card(
      margin: const EdgeInsets.symmetric(vertical: 8),
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text.rich(
              TextSpan(
                children: [
                  TextSpan(text: '${t('Siege would like to remember:')} '),
                  TextSpan(
                    text: proposal.text,
                    style: const TextStyle(fontStyle: FontStyle.italic),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 8),
            switch (proposal.state) {
              'kept' => Text(
                t('Kept. You can see it in Siege settings.'),
                style: theme.textTheme.bodySmall,
              ),
              'dropped' => Text(
                t('Not kept.'),
                style: theme.textTheme.bodySmall,
              ),
              _ => Wrap(
                spacing: 8,
                children: [
                  FilledButton(
                    onPressed: () => siege.answerProposal(said, proposal, true),
                    child: Text(t('Keep')),
                  ),
                  OutlinedButton(
                    onPressed: () =>
                        siege.answerProposal(said, proposal, false),
                    child: Text(t('No thanks')),
                  ),
                ],
              ),
            },
          ],
        ),
      ),
    );
  }
}

/// One answer: paragraphs, headings and lists, with verse and word chips.
class SiegeAnswer extends StatelessWidget {
  const SiegeAnswer({
    super.key,
    required this.text,
    required this.bible,
    required this.onGo,
    this.verses = const {},
  });

  /// Quoted verses in another language, by their token.
  final Map<String, String> verses;

  final String text;
  final SiegeBible bible;
  final ValueChanged<String> onGo;

  void _showRef(BuildContext context, String ref) => showModalBottomSheet<void>(
    context: context,
    showDragHandle: true,
    isScrollControlled: true,
    builder: (context) => Padding(
      padding: const EdgeInsets.fromLTRB(20, 0, 20, 24),
      child: SingleChildScrollView(
        child: SiegePassage(ref: ref, bible: bible, onGo: onGo),
      ),
    ),
  );

  void _showWord(BuildContext context, String strong) {
    final w = bible.word(strong);
    showDialog<void>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(w == null ? strong : w.lemma),
        content: Text(
          w == null ? t('Not in this lexicon.') : '${w.translit}: ${w.gloss}',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: Text(t('Close')),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final body = theme.textTheme.bodyLarge?.copyWith(height: 1.6);
    InlineSpan chip(String label, VoidCallback onTap) => WidgetSpan(
      alignment: PlaceholderAlignment.middle,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 2),
        child: Material(
          color: theme.colorScheme.primary.withValues(alpha: 0.12),
          shape: StadiumBorder(
            side: BorderSide(
              color: theme.colorScheme.primary.withValues(alpha: 0.45),
            ),
          ),
          child: InkWell(
            customBorder: const StadiumBorder(),
            onTap: onTap,
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
              child: Text(
                label,
                style: theme.textTheme.labelMedium?.copyWith(
                  color: theme.colorScheme.primary,
                ),
              ),
            ),
          ),
        ),
      ),
    );
    List<InlineSpan> spans(List<Part> parts) => [
      for (final p in parts)
        switch (p) {
          TextPart(:final text, :final bold, :final italic) => TextSpan(
            text: text,
            style: TextStyle(
              fontWeight: bold ? FontWeight.w700 : null,
              fontStyle: italic ? FontStyle.italic : null,
            ),
          ),
          RefPart(:final ref) => chip(
            bible.name(ref),
            () => _showRef(context, ref),
          ),
          WordPart(:final strong) => chip(
            strong,
            () => _showWord(context, strong),
          ),
        },
    ];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final b in blocksOf(text))
          switch (b.kind) {
            BlockKind.quote => Card(
              margin: const EdgeInsets.only(bottom: 12),
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: SiegePassage(
                  ref: b.ref,
                  bible: bible,
                  onGo: onGo,
                  words: verses[b.ref],
                ),
              ),
            ),
            BlockKind.heading => Padding(
              padding: const EdgeInsets.only(top: 8, bottom: 4),
              child: Text.rich(
                TextSpan(children: spans(b.parts)),
                style: theme.textTheme.titleMedium,
              ),
            ),
            BlockKind.item => Padding(
              padding: const EdgeInsets.only(bottom: 6, left: 4),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    '•  ',
                    style: body?.copyWith(color: theme.colorScheme.primary),
                  ),
                  Expanded(
                    child: Text.rich(
                      TextSpan(children: spans(b.parts)),
                      style: body,
                    ),
                  ),
                ],
              ),
            ),
            BlockKind.paragraph => Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: Text.rich(TextSpan(children: spans(b.parts)), style: body),
            ),
          },
      ],
    );
  }
}

/// A passage's real text, with Open in reader.
class SiegePassage extends StatelessWidget {
  const SiegePassage({
    super.key,
    required this.ref,
    required this.bible,
    required this.onGo,
    this.most = 12,
    this.words,
  });

  /// The most verses shown.
  final int most;

  /// The passage in another language, to show instead.
  final String? words;
  final String ref;
  final SiegeBible bible;
  final ValueChanged<String> onGo;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final verses = words == null
        ? bible.verses(ref, most: most)
        : const <(int, String)>[];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: [
        Text.rich(
          TextSpan(
            children: [
              for (final (n, text) in verses) ...[
                TextSpan(
                  text: '$n ',
                  style: theme.textTheme.labelSmall?.copyWith(
                    color: theme.colorScheme.primary,
                  ),
                ),
                TextSpan(text: '$text '),
              ],
              if (words case final words?) TextSpan(text: words),
            ],
          ),
          style: theme.textTheme.bodyLarge?.copyWith(height: 1.6),
        ),
        const SizedBox(height: 8),
        Row(
          children: [
            Expanded(
              child: Text(bible.name(ref), style: theme.textTheme.bodySmall),
            ),
            TextButton(
              onPressed: () => onGo(ref),
              child: Text(t('Open in reader')),
            ),
          ],
        ),
      ],
    );
  }
}

/// Plan a sermon with Siege, and save it to sermon notes.
class SermonPlanScreen extends StatefulWidget {
  const SermonPlanScreen({
    super.key,
    required this.siege,
    required this.bible,
    required this.onGo,
  });
  final Siege siege;
  final SiegeBible bible;
  final ValueChanged<String> onGo;

  @override
  State<SermonPlanScreen> createState() => _SermonPlanScreenState();
}

class _SermonPlanScreenState extends State<SermonPlanScreen> {
  late final _topic = TextEditingController();
  late final _passage = TextEditingController(
    text: widget.siege.from?.name ?? '',
  );
  var audience = 'church';
  var minutes = 25.0;
  var richer = false;
  var group = false;
  String? savedId;

  Siege get siege => widget.siege;

  @override
  void dispose() {
    _topic.dispose();
    _passage.dispose();
    super.dispose();
  }

  String _title() {
    final m = RegExp(r'^##\s*(.+)$', multiLine: true).firstMatch(siege.plan);
    final title = m?[1]?.replaceAll('**', '').trim() ?? '';
    return title.isNotEmpty
        ? title
        : (_topic.text.trim().isNotEmpty
              ? _topic.text.trim()
              : _passage.text.trim());
  }

  void _save() {
    final settings = siege.settings;
    final id = Siege.newId();
    final now = DateTime.now();
    final text = plainTextOf(
      siege.plan,
      widget.bible.name,
    ).replaceAll(RegExp(r'^#{1,3}\s*', multiLine: true), '');
    saveSermons(settings, [
      ...sermonsOf(settings),
      Sermon(
        id: id,
        title: _title(),
        date: now.toIso8601String().substring(0, 10),
        text: text,
        at: now.millisecondsSinceEpoch,
      ),
    ]);
    setState(() => savedId = id);
    ScaffoldMessenger.of(
      context,
    ).showSnackBar(SnackBar(content: Text(t('Saved to sermon notes'))));
  }

  String _error(SiegeError e) => switch (e) {
    SiegeError.signIn => t(
      'Sermon plans need an account, so they can be shared out fairly.',
    ),
    SiegeError.locked => t(
      'Sermon plans and Go deeper are for supporters. Everyone can still ask Siege questions.',
    ),
    SiegeError.limit => t(
      'That is all the sermon plans for today. Siege is back tomorrow.',
    ),
    SiegeError.resting => t(
      'Siege is resting until tomorrow; everyone has used today’s free questions. The rest of the app works as usual.',
    ),
    SiegeError.offline => t(
      'Siege needs a connection. Your saved answers still open, and the Bible works offline.',
    ),
    SiegeError.empty => t(
      'Siege could not put an answer together. Try asking another way.',
    ),
    SiegeError.server => t('Something went wrong. Try again in a moment.'),
  };

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return ListenableBuilder(
      listenable: siege,
      builder: (context, _) => Scaffold(
        appBar: AppBar(title: Text(t('Plan a sermon'))),
        body: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            if (!siege.unlocked) ...[
              Text(
                t(
                  'Siege studies the passage and drafts a full plan you can save to your sermon notes.',
                ),
              ),
              const SizedBox(height: 12),
              Text(
                t(
                  'Sermon plans and Go deeper are for supporters. Everyone can still ask Siege questions.',
                ),
                style: theme.textTheme.bodySmall,
              ),
              SupportCard(page: siege.settings.supportPage, compact: true),
              if (!siege.signedIn) ...[
                const SizedBox(height: 8),
                Text(
                  t('Already a supporter? Sign in to use them.'),
                  style: theme.textTheme.bodySmall,
                ),
                const SizedBox(height: 8),
                Text(
                  t('Sign in from You, Settings, Account and sync.'),
                  style: theme.textTheme.bodySmall,
                ),
              ],
            ] else if (siege.plan.isNotEmpty) ...[
              SiegeAnswer(
                text: siege.plan,
                bible: widget.bible,
                onGo: widget.onGo,
              ),
              if (siege.planCredits.isNotEmpty)
                Text(
                  siege.planCredits.join(' · '),
                  style: theme.textTheme.bodySmall,
                ),
              const SizedBox(height: 12),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  if (savedId == null)
                    FilledButton(
                      onPressed: _save,
                      child: Text(t('Save to sermon notes')),
                    ),
                  OutlinedButton(
                    onPressed: () {
                      Clipboard.setData(
                        ClipboardData(
                          text: plainTextOf(siege.plan, widget.bible.name),
                        ),
                      );
                      ScaffoldMessenger.of(
                        context,
                      ).showSnackBar(SnackBar(content: Text(t('Copied'))));
                    },
                    child: Text(t('Copy')),
                  ),
                  OutlinedButton(
                    onPressed: () {
                      setState(() => savedId = null);
                      siege.clearPlan();
                    },
                    child: Text(t('Plan another')),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              Text(
                t(
                  'A plan to pray over and make your own: check every verse and add your own stories.',
                ),
                style: theme.textTheme.bodySmall,
              ),
            ] else ...[
              SegmentedButton<bool>(
                segments: [
                  ButtonSegment(
                    value: false,
                    label: Text(t('Sermon plan')),
                    icon: const Icon(Icons.campaign_outlined),
                  ),
                  ButtonSegment(
                    value: true,
                    label: Text(t('Small group guide')),
                    icon: const Icon(Icons.groups_outlined),
                  ),
                ],
                selected: {group},
                onSelectionChanged: (v) => setState(() {
                  group = v.first;
                  minutes = group ? 60 : 25;
                  audience = group ? 'small group' : 'church';
                }),
              ),
              const SizedBox(height: 6),
              Text(
                group ? t('Questions to lead a group') : t('For preaching'),
                style: theme.textTheme.bodySmall,
              ),
              const SizedBox(height: 8),
              TextField(
                controller: _topic,
                maxLength: 300,
                decoration: InputDecoration(
                  labelText: t('Topic'),
                  hintText: t('For example: hope in suffering'),
                ),
              ),
              TextField(
                controller: _passage,
                maxLength: 60,
                decoration: InputDecoration(
                  labelText: t('Main passage (optional)'),
                  hintText: t('For example: Romans 8:18-30'),
                ),
              ),
              const SizedBox(height: 8),
              DropdownButtonFormField<String>(
                key: ValueKey('audience $group'),
                initialValue: audience,
                decoration: InputDecoration(
                  labelText: group
                      ? t('Who is in the group')
                      : t('Who will hear it'),
                ),
                items: [
                  for (final (k, name) in audiences)
                    DropdownMenuItem(value: k, child: Text(t(name))),
                ],
                onChanged: (v) => setState(() => audience = v ?? 'church'),
              ),
              const SizedBox(height: 16),
              Text(fill(t('Length: {n} minutes'), {'n': '${minutes.round()}'})),
              Slider(
                value: minutes,
                min: group ? 30 : 10,
                max: group ? 120 : 50,
                divisions: group ? 18 : 8,
                label: '${minutes.round()}',
                onChanged: (v) => setState(() => minutes = v),
              ),
              if (siege.rich)
                CheckboxListTile(
                  contentPadding: EdgeInsets.zero,
                  value: richer,
                  onChanged: (v) => setState(() => richer = v ?? false),
                  title: Text(t('Richer plan')),
                  subtitle: Text(
                    t(
                      'Studies longer and writes in more depth. Takes a few minutes.',
                    ),
                  ),
                ),
              const SizedBox(height: 8),
              FilledButton(
                onPressed:
                    siege.planning ||
                        (_topic.text.trim().isEmpty &&
                            _passage.text.trim().isEmpty)
                    ? null
                    : () => siege.planSermon(
                        topic: _topic.text,
                        passage: _passage.text,
                        audience: audience,
                        minutes: minutes.round(),
                        richer: richer,
                        group: group,
                      ),
                child: Text(
                  siege.planning
                      ? t('Planning…')
                      : group
                      ? t('Write the group guide')
                      : t('Plan the sermon'),
                ),
              ),
              if (siege.planning) ...[
                const SizedBox(height: 12),
                SiegeBrain(
                  stage: brainStageOf(siege.planStatus?.text),
                  fired: siege.planFired,
                  paths: siege.paths,
                  onRest: siege.keepPaths,
                  size: BrainSize.medium,
                ),
              ],
              if (siege.planning)
                Padding(
                  padding: const EdgeInsets.only(top: 12),
                  child: Text(
                    siege.planStatus == null
                        ? t(
                            'Studying the passage. A full plan takes about a minute.',
                          )
                        : fill(
                            t(siege.planStatus!.text),
                            siege.planStatus!.values,
                          ),
                    style: theme.textTheme.bodyMedium?.copyWith(
                      fontStyle: FontStyle.italic,
                    ),
                  ),
                ),
              if (siege.left case final left?)
                Padding(
                  padding: const EdgeInsets.only(top: 8),
                  child: Text(
                    left.unlimited
                        ? t('No daily limit')
                        : fill(t('{n} sermon plans left today'), {
                            'n': '${left.sermons}',
                          }),
                    style: theme.textTheme.bodySmall,
                  ),
                ),
            ],
            if (siege.planError case final e?)
              Card(
                margin: const EdgeInsets.only(top: 12),
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: Text(_error(e)),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

/// Siege's settings: tradition, answer length, and memory when signed in.
class SiegeSettingsScreen extends StatefulWidget {
  const SiegeSettingsScreen({super.key, required this.siege});
  final Siege siege;

  @override
  State<SiegeSettingsScreen> createState() => _SiegeSettingsScreenState();
}

class _SiegeSettingsScreenState extends State<SiegeSettingsScreen> {
  Siege get siege => widget.siege;

  @override
  void initState() {
    super.initState();
    if (siege.signedIn && siege.memories == null) siege.loadMemories();
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return ListenableBuilder(
      listenable: siege,
      builder: (context, _) => Scaffold(
        appBar: AppBar(title: Text(t('Siege settings'))),
        body: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            DropdownButtonFormField<String>(
              initialValue: siege.tradition ?? '',
              decoration: InputDecoration(
                labelText: t('Your church tradition'),
                helperText: t(
                  'Siege still shows where other Christians read things differently.',
                ),
                helperMaxLines: 3,
              ),
              items: [
                DropdownMenuItem(
                  value: '',
                  child: Text(t('Not set: show every view')),
                ),
                for (final (k, name) in traditions)
                  DropdownMenuItem(value: k, child: Text(t(name))),
              ],
              onChanged: (v) => v == null || v.isEmpty
                  ? siege.saveSettings(clearTradition: true)
                  : siege.saveSettings(tradition: v),
            ),
            const SizedBox(height: 16),
            DropdownButtonFormField<String>(
              initialValue: siege.length,
              decoration: InputDecoration(labelText: t('Answer length')),
              items: [
                DropdownMenuItem(value: 'short', child: Text(t('Short'))),
                DropdownMenuItem(value: 'normal', child: Text(t('Normal'))),
                DropdownMenuItem(value: 'long', child: Text(t('Long'))),
              ],
              onChanged: (v) => siege.saveSettings(length: v),
            ),
            const SizedBox(height: 16),
            DropdownButtonFormField<String>(
              initialValue: siege.library,
              isExpanded: true,
              decoration: InputDecoration(
                labelText: t('Books Siege may use'),
                helperText: t(
                  'The whole library adds old writings such as Enoch, Josephus and the early church. Siege says what kind of book each one is.',
                ),
                helperMaxLines: 4,
              ),
              items: [
                DropdownMenuItem(value: 'bible', child: Text(t('The 66 books'))),
                DropdownMenuItem(
                  value: 'apocrypha',
                  child: Text(t('The 66 books and the Apocrypha')),
                ),
                DropdownMenuItem(
                  value: 'all',
                  child: Text(t('The whole library, 232 books')),
                ),
              ],
              onChanged: (v) => siege.saveSettings(library: v),
            ),
            const SizedBox(height: 16),
            SwitchListTile(
              contentPadding: EdgeInsets.zero,
              value: siege.study,
              onChanged: (v) => siege.saveSettings(study: v),
              title: Text(t('Ask me again about what I studied')),
              subtitle: Text(
                t(
                  'Some answers leave one question. It comes back the next day, then less and less often.',
                ),
              ),
            ),
            if (siege.signedIn) ...[
              const SizedBox(height: 16),
              SwitchListTile(
                contentPadding: EdgeInsets.zero,
                value: siege.memory,
                onChanged: (v) => siege.saveSettings(memory: v),
                title: Text(t('Let Siege remember things')),
                subtitle: Text(
                  t(
                    'Siege may ask to keep short facts, like your church role or what you are studying. Nothing is kept unless you tap Keep.',
                  ),
                ),
              ),
              const SizedBox(height: 8),
              Text(
                t('What Siege remembers'),
                style: theme.textTheme.titleSmall,
              ),
              if (siege.memories == null)
                Padding(
                  padding: const EdgeInsets.all(8),
                  child: Text(t('Loading…')),
                )
              else if (siege.memories!.isEmpty)
                Padding(
                  padding: const EdgeInsets.all(8),
                  child: Text(t('Nothing yet.')),
                )
              else ...[
                for (final m in siege.memories!)
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    title: Text(m.text),
                    trailing: IconButton(
                      tooltip: fill(t('Forget “{title}”'), {'title': m.text}),
                      icon: const Icon(Icons.close),
                      onPressed: () => siege.forgetMemory(m.id),
                    ),
                  ),
                Align(
                  alignment: Alignment.centerLeft,
                  child: TextButton(
                    onPressed: siege.forgetAll,
                    child: Text(t('Forget everything')),
                  ),
                ),
              ],
            ],
            ListenableBuilder(
              listenable: SiegeEngine.shared,
              builder: (context, _) {
                final engine = SiegeEngine.shared;
                if (!engine.voiceKept && !engine.earsKept)
                  return const SizedBox.shrink();
                final mb =
                    (engine.voiceKept ? engine.voiceMb : 0) +
                    (engine.earsKept ? earsMb : 0);
                return ListTile(
                  contentPadding: EdgeInsets.zero,
                  title: Text(
                    fill(
                      t('Siege’s voice and hearing are kept on this device ({mb} MB).'),
                      {'mb': mb},
                    ),
                  ),
                  trailing: TextButton(
                    onPressed: engine.remove,
                    child: Text(t('Remove')),
                  ),
                );
              },
            ),
            const SizedBox(height: 24),
            const OfflineSiegeCard(),
            const SizedBox(height: 16),
            Text(
              t(
                'Siege is an AI trained on the Bible, made only for this app. It can still make mistakes, so check the verses and talk with your pastor.',
              ),
              style: theme.textTheme.bodySmall,
            ),
            const SizedBox(height: 8),
            Text(
              siege.signedIn
                  ? t(
                      'Your conversations and the facts you keep are stored in your account until you delete them. Deleting your account removes them.',
                    )
                  : t(
                      'What you ask is sent to answer it and is not stored on the server. Only a count of questions is kept, for fair use.',
                    ),
              style: theme.textTheme.bodySmall,
            ),
          ],
        ),
      ),
    );
  }
}

/// The questions Siege suggests asking next: gold-edged buttons that rise in
/// one after another when the answer lands, and ask the question when tapped.
class NextQuestions extends StatefulWidget {
  const NextQuestions({
    super.key,
    required this.questions,
    required this.onAsk,
  });

  final List<String> questions;
  final void Function(String question) onAsk;

  @override
  State<NextQuestions> createState() => _NextQuestionsState();
}

class _NextQuestionsState extends State<NextQuestions>
    with SingleTickerProviderStateMixin {
  late final AnimationController _in = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 560),
  );

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (MediaQuery.maybeDisableAnimationsOf(context) ?? false) {
      _in.value = 1;
    } else if (!_in.isAnimating && _in.value == 0) {
      _in.forward();
    }
  }

  @override
  void dispose() {
    _in.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final gold = theme.colorScheme.primary;
    // Steps that shrink as the group goes on, so it reads as one wave.
    const starts = [0.0, 0.14, 0.24];
    return Semantics(
      container: true,
      label: t('Ask next'),
      child: Padding(
        padding: const EdgeInsets.only(top: 8, bottom: 12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            for (final (k, q) in widget.questions.indexed)
              Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: AnimatedBuilder(
                  animation: _in,
                  builder: (context, child) {
                    final v = Curves.easeOutQuint.transform(
                      ((_in.value - starts[k.clamp(0, 2)]) / 0.75).clamp(
                        0.0,
                        1.0,
                      ),
                    );
                    return Opacity(
                      opacity: v,
                      child: Transform.translate(
                        offset: Offset(0, 10 * (1 - v)),
                        child: Transform.scale(
                          scale: 0.96 + 0.04 * v,
                          alignment: Alignment.centerLeft,
                          child: child,
                        ),
                      ),
                    );
                  },
                  child: Material(
                    color: Colors.transparent,
                    child: Ink(
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(22),
                        border: Border.all(
                          color: gold.withValues(alpha: k == 0 ? 1 : 0.55),
                        ),
                        gradient: LinearGradient(
                          colors: [
                            gold.withValues(alpha: 0.16),
                            gold.withValues(alpha: 0.04),
                          ],
                        ),
                      ),
                      child: InkWell(
                        borderRadius: BorderRadius.circular(22),
                        onTap: () => widget.onAsk(q),
                        child: ConstrainedBox(
                          constraints: const BoxConstraints(minHeight: 44),
                          child: Padding(
                            padding: const EdgeInsets.fromLTRB(16, 10, 12, 10),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Flexible(
                                  child: Text(
                                    q,
                                    style: theme.textTheme.bodyMedium,
                                  ),
                                ),
                                const SizedBox(width: 10),
                                Icon(
                                  Icons.arrow_forward,
                                  size: 16,
                                  color: gold,
                                ),
                              ],
                            ),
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
}

/// Marks an answer Siege lite gave offline, from what is on this phone.
class LiteTag extends StatelessWidget {
  const LiteTag({super.key, this.device = false});

  /// Written by offline Siege on the phone, not found by Siege lite.
  final bool device;

  @override
  Widget build(BuildContext context) {
    final gold = Theme.of(context).colorScheme.primary;
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Row(
        children: [
          Container(
            width: 7,
            height: 7,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: gold,
              boxShadow: [BoxShadow(color: gold, blurRadius: 8)],
            ),
          ),
          const SizedBox(width: 8),
          Text(
            (device
                    ? t('Siege offline, on this phone')
                    : t('Siege lite, offline'))
                .toUpperCase(),
            style: Theme.of(
              context,
            ).textTheme.labelSmall?.copyWith(color: gold, letterSpacing: 2),
          ),
        ],
      ),
    );
  }
}

/// The optional download that lets Siege write answers with no connection.
class OfflineSiegeCard extends StatelessWidget {
  const OfflineSiegeCard({super.key});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final gold = theme.colorScheme.primary;
    final offline = OfflineSiege.instance;
    return ListenableBuilder(
      listenable: offline,
      builder: (context, _) => Container(
        padding: const EdgeInsets.all(18),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(20),
          border: Border.all(color: gold.withValues(alpha: 0.35)),
          gradient: RadialGradient(
            center: Alignment.topRight,
            radius: 1.5,
            colors: [
              gold.withValues(alpha: 0.16),
              theme.colorScheme.surface.withValues(alpha: 0),
            ],
          ),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Icon(
                  offline.ready
                      ? Icons.offline_bolt
                      : Icons.download_for_offline_outlined,
                  color: gold,
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Text(
                    t('Offline Siege'),
                    style: const TextStyle(
                      fontFamily: 'Spectral',
                      fontSize: 22,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 8),
            Text(
              offline.ready
                  ? t(
                      'Downloaded. With no connection, Siege writes its answers on this phone, from the verses and notes it finds here.',
                    )
                  : t(
                      'An optional download of about 1.1 GB, best over Wi-Fi. With no connection, Siege then writes its answers on this phone instead of only listing verses. Answers are shorter and simpler than online.',
                    ),
              style: theme.textTheme.bodyMedium?.copyWith(
                color: theme.colorScheme.onSurfaceVariant,
                height: 1.45,
              ),
            ),
            const SizedBox(height: 14),
            if (offline.state == OfflineState.downloading) ...[
              ClipRRect(
                borderRadius: BorderRadius.circular(6),
                child: LinearProgressIndicator(
                  value: offline.progress,
                  minHeight: 8,
                ),
              ),
              const SizedBox(height: 8),
              Row(
                children: [
                  Expanded(
                    child: Text(
                      fill(t('{n}% downloaded'), {
                        'n': ((offline.progress ?? 0) * 100).floor(),
                      }),
                      style: theme.textTheme.bodySmall,
                    ),
                  ),
                  TextButton(
                    onPressed: offline.cancel,
                    child: Text(t('Pause')),
                  ),
                ],
              ),
            ] else if (offline.ready)
              OutlinedButton.icon(
                icon: const Icon(Icons.delete_outline),
                label: Text(t('Remove and free 1.1 GB')),
                onPressed: offline.remove,
              )
            else ...[
              if (offline.state == OfflineState.failed)
                Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Text(
                    t(
                      'The download stopped. Try again: it carries on from where it was.',
                    ),
                    style: theme.textTheme.bodySmall?.copyWith(
                      color: theme.colorScheme.error,
                    ),
                  ),
                ),
              FilledButton.icon(
                style: FilledButton.styleFrom(minimumSize: const Size(0, 48)),
                icon: const Icon(Icons.download),
                label: Text(t('Download offline Siege')),
                onPressed: offline.download,
              ),
            ],
          ],
        ),
      ),
    );
  }
}
