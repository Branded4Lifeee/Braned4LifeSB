/// Courses: "teach me Romans in 10 days" becomes a plan, a lesson each day
/// with three questions, and a final test. Earlier questions come back so they
/// stick. Kept on this phone, in the same shape as on the website
/// (web/src/lib/siege/studio/studio.svelte.ts).
library;

import 'dart:convert';

import 'package:flutter/material.dart';

import '../i18n/i18n.dart';
import '../settings.dart';
import 'siege_screen.dart';
import 'siege_service.dart';
import 'studio_parts.dart';

/// The choice made for each question, or null.
typedef Picked = List<int?>;

Picked _picked(Object? json, int length) => [
  for (var i = 0; i < length; i++)
    if (json is List && i < json.length && json[i] is int) json[i] as int else null,
];

bool answered(List<Quiz> quiz, Picked picked) =>
    quiz.indexed.every((q) => picked[q.$1] != null);

int rightOf(List<Quiz> quiz, Picked picked) =>
    quiz.indexed.where((q) => picked[q.$1] == q.$2.right).length;

class CourseDay {
  CourseDay({required this.ref, required this.title, required this.aim});

  final String ref;
  final String title;
  final String aim;
  String? lesson;
  List<String> credits = const [];
  List<Quiz> quiz = const [];
  Picked picked = [];

  /// When it was finished.
  int? done;

  static CourseDay? fromJson(Object? json) {
    if (json is! Map || json['ref'] is! String) return null;
    final day = CourseDay(
      ref: json['ref'] as String,
      title: '${json['title'] ?? ''}',
      aim: '${json['aim'] ?? ''}',
    );
    if (json['lesson'] case final Map lesson) day.teach(lesson);
    day.picked = _picked(json['picked'], day.quiz.length);
    if (json['done'] case final int done) day.done = done;
    return day;
  }

  void teach(Map from) {
    lesson = '${from['text'] ?? ''}';
    credits = stringsOf(from['credits']);
    quiz = Quiz.listOf(from['quiz']);
    picked = _picked(null, quiz.length);
  }

  Map<String, Object?> toJson() => {
    'ref': ref,
    'title': title,
    'aim': aim,
    if (lesson != null)
      'lesson': {
        'text': lesson,
        'credits': credits,
        'quiz': [for (final q in quiz) q.toJson()],
      },
    'picked': picked,
    'done': ?done,
  };
}

class Course {
  Course({
    required this.id,
    required this.title,
    required this.intro,
    required this.days,
    required this.at,
    Set<String>? recalled,
  }) : recalled = recalled ?? {};

  final String id;
  final String title;
  final String intro;
  final List<CourseDay> days;
  final int at;

  /// Questions asked again since, as "day.question".
  final Set<String> recalled;
  List<Quiz> exam = const [];
  Picked examPicked = [];

  int get finished => days.where((d) => d.done != null).length;

  static Course? fromJson(Object? json) {
    if (json is! Map || json['id'] is! String || json['days'] is! List)
      return null;
    final course = Course(
      id: json['id'] as String,
      title: '${json['title'] ?? ''}',
      intro: '${json['intro'] ?? ''}',
      days: [for (final d in json['days'] as List) ?CourseDay.fromJson(d)],
      at: json['at'] is int ? json['at'] as int : 0,
      recalled: stringsOf(json['recalled']).toSet(),
    );
    if (json['exam'] case final Map exam) {
      course.exam = Quiz.listOf(exam['quiz']);
      course.examPicked = _picked(exam['picked'], course.exam.length);
    }
    return course.days.isEmpty ? null : course;
  }

  Map<String, Object?> toJson() => {
    'id': id,
    'title': title,
    'intro': intro,
    'days': [for (final d in days) d.toJson()],
    'at': at,
    'recalled': [...recalled],
    if (exam.isNotEmpty)
      'exam': {
        'quiz': [for (final q in exam) q.toJson()],
        'picked': examPicked,
      },
  };
}

typedef Recall = ({String key, Quiz quiz, int day});

const _day = 86400000;

/// A question from an earlier day to ask again: one answered wrong the day
/// after, any other a week later, so what was learned stays. Each comes back
/// once.
Recall? recall(Course c, int day, int now) {
  Recall? later;
  for (var i = 0; i < day; i++) {
    final d = c.days[i];
    final done = d.done;
    if (done == null) continue;
    for (final (n, quiz) in d.quiz.indexed) {
      final key = '$i.$n';
      final picked = d.picked[n];
      if (c.recalled.contains(key) || picked == null) continue;
      final wrong = picked != quiz.right;
      if (wrong && now - done >= _day ~/ 2)
        return (key: key, quiz: quiz, day: i);
      if (!wrong && now - done >= 7 * _day)
        later ??= (key: key, quiz: quiz, day: i);
    }
  }
  return later;
}

/// The courses kept on this phone.
class Courses extends ChangeNotifier {
  Courses(this.settings) {
    try {
      final kept = jsonDecode(
        settings.siegeCourses.isEmpty ? '[]' : settings.siegeCourses,
      );
      list = [for (final c in kept is List ? kept : const []) ?Course.fromJson(c)];
    } on FormatException {
      list = [];
    }
  }

  final Settings settings;
  List<Course> list = [];

  void keep() {
    settings.siegeCourses = jsonEncode([for (final c in list) c.toJson()]);
    notifyListeners();
  }

  void add(Course c) {
    list = [c, ...list];
    keep();
  }

  void drop(Course c) {
    list = [
      for (final x in list)
        if (x != c) x,
    ];
    keep();
  }
}

final _ideas = [
  msg('Teach me Romans'),
  msg('The life of David'),
  msg('How to pray'),
  msg('Who is the Holy Spirit?'),
  msg('The parables of Jesus'),
];

/// What every page of the courses needs.
typedef Desk = ({
  Siege siege,
  SiegeBible bible,
  ValueChanged<String> onGo,
  Courses courses,
});

class CoursesScreen extends StatefulWidget {
  const CoursesScreen({
    super.key,
    required this.siege,
    required this.bible,
    required this.onGo,
  });

  final Siege siege;
  final SiegeBible bible;
  final ValueChanged<String> onGo;

  @override
  State<CoursesScreen> createState() => _CoursesScreenState();
}

class _CoursesScreenState extends State<CoursesScreen> {
  late final Desk desk = (
    siege: widget.siege,
    bible: widget.bible,
    onGo: widget.onGo,
    courses: Courses(widget.siege.settings),
  );
  final _goal = TextEditingController();
  int days = 7;
  bool busy = false;
  Object? problem;

  @override
  void dispose() {
    _goal.dispose();
    desk.courses.dispose();
    super.dispose();
  }

  Future<void> _plan() async {
    setState(() {
      busy = true;
      problem = null;
    });
    Course? made;
    try {
      final now = DateTime.now().millisecondsSinceEpoch;
      final d = await widget.siege.make('course', {
        'goal': _goal.text.trim(),
        'days': days,
      });
      made = Course.fromJson({
        ...d,
        'id': 'c${now.toRadixString(36)}',
        'at': now,
      });
      if (made == null) throw const StudioError(SiegeError.empty);
    } on StudioError catch (e) {
      problem = e;
    }
    if (!mounted) return;
    setState(() => busy = false);
    if (made == null) return;
    _goal.clear();
    desk.courses.add(made);
    _open(made);
  }

  void _open(Course c) => Navigator.of(context).push(
    MaterialPageRoute<void>(builder: (_) => _CourseScreen(desk: desk, c: c)),
  );

  @override
  Widget build(BuildContext context) {
    if (busy)
      return SiegeAtWork(
        title: t('Build me a course'),
        doing: t('Planning your course'),
      );
    final scheme = Theme.of(context).colorScheme;
    return ListenableBuilder(
      listenable: desk.courses,
      builder: (context, _) => StudioPage(
        title: t('Build me a course'),
        children: [
          Text(
            t(
              'Name a book or a topic. Siege plans it, teaches a lesson a day, and gives you a test at the end.',
            ),
            style: sayStyle(context),
          ),
          if (problem case final e?)
            StudioProblem(siege: widget.siege, error: e),
          TextField(
            controller: _goal,
            maxLength: 300,
            decoration: InputDecoration(
              counterText: '',
              labelText: t('What do you want to learn?'),
              border: const OutlineInputBorder(),
            ),
          ),
          IdeaChips(ideas: _ideas, into: _goal),
          Semantics(
            container: true,
            label: t('How many days'),
            child: Row(
              children: [
                for (final n in const [5, 7, 10, 14, 21])
                  Expanded(
                    child: Semantics(
                      button: true,
                      selected: days == n,
                      label: fill(t('{n} days'), {'n': n}),
                      excludeSemantics: true,
                      child: InkWell(
                        borderRadius: BorderRadius.circular(18),
                        onTap: () => setState(() => days = n),
                        child: SizedBox(
                          height: 64,
                          child: Center(
                            child: AnimatedDefaultTextStyle(
                              duration: calm(context, 200),
                              style: TextStyle(
                                fontSize: days == n ? 40 : 22,
                                fontWeight: FontWeight.w600,
                                color: days == n
                                    ? scheme.primary
                                    : scheme.onSurfaceVariant,
                              ),
                              child: Text('$n'),
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ),
          ListenableBuilder(
            listenable: _goal,
            builder: (context, _) => FilledButton(
              style: bigButton,
              onPressed: _goal.text.trim().length < 2 ? null : _plan,
              child: Text(fill(t('Plan {n} days'), {'n': days})),
            ),
          ),
          if (desk.courses.list.isNotEmpty) StudioHeading(t('Your courses')),
          for (final c in desk.courses.list)
            InkWell(
              onTap: () => _open(c),
              child: StudioCard(
                children: [
                  Text(c.title, style: Theme.of(context).textTheme.titleMedium),
                  Text(
                    fill(t('{n} of {all} days'), {
                      'n': c.finished,
                      'all': c.days.length,
                    }),
                    style: softStyle(context),
                  ),
                  LinearProgressIndicator(
                    value: c.finished / c.days.length,
                    borderRadius: BorderRadius.circular(4),
                  ),
                ],
              ),
            ),
        ],
      ),
    );
  }
}

class _CourseScreen extends StatefulWidget {
  const _CourseScreen({required this.desk, required this.c});
  final Desk desk;
  final Course c;

  @override
  State<_CourseScreen> createState() => _CourseScreenState();
}

class _CourseScreenState extends State<_CourseScreen> {
  Course get c => widget.c;
  bool busy = false;
  Object? problem;

  void _day(int i) => Navigator.of(context).push(
    MaterialPageRoute<void>(
      builder: (_) => _DayScreen(desk: widget.desk, c: c, at: i),
    ),
  );

  Future<void> _test() async {
    if (c.exam.isEmpty) {
      setState(() {
        busy = true;
        problem = null;
      });
      try {
        final d = await widget.desk.siege.make('exam', {
          'course': c.title,
          'days': [
            for (final x in c.days)
              {'ref': x.ref, 'title': x.title, 'aim': x.aim},
          ],
        });
        c.exam = Quiz.listOf(d['quiz']);
        if (c.exam.isEmpty) throw const StudioError(SiegeError.empty);
        c.examPicked = _picked(null, c.exam.length);
        widget.desk.courses.keep();
      } on StudioError catch (e) {
        problem = e;
      }
      if (!mounted) return;
      setState(() => busy = false);
    }
    if (c.exam.isEmpty) return;
    await Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => _ExamScreen(desk: widget.desk, c: c),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (busy) return SiegeAtWork(title: c.title, doing: t('Writing your test'));
    final scheme = Theme.of(context).colorScheme;
    return ListenableBuilder(
      listenable: widget.desk.courses,
      builder: (context, _) {
        final next = c.days.indexWhere((d) => d.done == null);
        return StudioPage(
          title: c.title,
          children: [
            Text(c.intro, style: sayStyle(context)),
            if (problem case final e?)
              StudioProblem(siege: widget.desk.siege, error: e),
            FilledButton(
              style: bigButton,
              onPressed: next >= 0 ? () => _day(next) : _test,
              child: Text(
                next < 0
                    ? c.exam.isNotEmpty && answered(c.exam, c.examPicked)
                          ? t('See your test')
                          : t('Take the final test')
                    : next == 0 && c.days.first.lesson == null
                    ? t('Start day 1')
                    : fill(t('Go on with day {n}'), {'n': next + 1}),
              ),
            ),
            Column(
              children: [
                for (final (i, d) in c.days.indexed)
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    leading: CircleAvatar(
                      backgroundColor: d.done != null
                          ? scheme.primary
                          : scheme.primary.withValues(
                              alpha: i == next ? 0.35 : 0.12,
                            ),
                      foregroundColor: d.done != null
                          ? scheme.onPrimary
                          : scheme.onSurface,
                      child: d.done != null
                          ? const Icon(Icons.check)
                          : Text('${i + 1}'),
                    ),
                    title: Text(d.title),
                    subtitle: Text(
                      [
                        widget.desk.bible.name(d.ref),
                        if (d.done != null && d.quiz.isNotEmpty)
                          fill(t('{n} of {all} right'), {
                            'n': rightOf(d.quiz, d.picked),
                            'all': d.quiz.length,
                          }),
                      ].join(' · '),
                    ),
                    onTap: () => _day(i),
                  ),
              ],
            ),
            Text(
              t(
                'Courses are kept on this device. Each lesson uses one of the day’s questions.',
              ),
              style: softStyle(context),
            ),
            TextButton(
              onPressed: () {
                widget.desk.courses.drop(c);
                Navigator.pop(context);
              },
              child: Text(t('Delete this course')),
            ),
          ],
        );
      },
    );
  }
}

class _DayScreen extends StatefulWidget {
  const _DayScreen({required this.desk, required this.c, required this.at});
  final Desk desk;
  final Course c;
  final int at;

  @override
  State<_DayScreen> createState() => _DayScreenState();
}

class _DayScreenState extends State<_DayScreen> {
  Desk get desk => widget.desk;
  Course get c => widget.c;
  CourseDay get d => c.days[widget.at];
  late final Recall? again = d.done != null
      ? null
      : recall(c, widget.at, DateTime.now().millisecondsSinceEpoch);
  int? againPicked;
  bool busy = false;
  Object? problem;

  Future<void> _teach() async {
    setState(() {
      busy = true;
      problem = null;
    });
    try {
      final made = await desk.siege.make('lesson', {
        'course': c.title,
        'day': widget.at + 1,
        'of': c.days.length,
        'ref': d.ref,
        'title': d.title,
        'aim': d.aim,
      });
      d.teach(made);
      desk.courses.keep();
    } on StudioError catch (e) {
      problem = e;
    }
    if (mounted) setState(() => busy = false);
  }

  @override
  Widget build(BuildContext context) {
    if (busy)
      return SiegeAtWork(title: d.title, doing: t('Preparing today’s lesson'));
    return StudioPage(
      title: d.title,
      children: [
        Text(
          '${fill(t('Day {n} of {all}'), {'n': widget.at + 1, 'all': c.days.length})}. ${d.aim}',
          style: softStyle(context),
        ),
        if (again case final again?)
          StudioCard(
            children: [
              StudioHeading(
                fill(t('Do you remember? From day {n}'), {'n': again.day + 1}),
              ),
              QuizCard(
                quiz: again.quiz,
                picked: againPicked,
                bible: desk.bible,
                onGo: desk.onGo,
                onPick: (i) {
                  setState(() => againPicked = i);
                  c.recalled.add(again.key);
                  desk.courses.keep();
                },
              ),
            ],
          ),
        VerseCard(ref: d.ref, bible: desk.bible, onGo: desk.onGo, most: 60),
        if (problem case final e?) StudioProblem(siege: desk.siege, error: e),
        if (d.lesson case final lesson?) ...[
          SiegeAnswer(text: lesson, bible: desk.bible, onGo: desk.onGo),
          if (d.credits.isNotEmpty)
            Text(d.credits.join(' · '), style: softStyle(context)),
          for (final (i, q) in d.quiz.indexed)
            QuizCard(
              quiz: q,
              n: i + 1,
              picked: d.picked[i],
              bible: desk.bible,
              onGo: desk.onGo,
              onPick: (k) {
                setState(() => d.picked[i] = k);
                desk.courses.keep();
              },
            ),
          if (d.done == null)
            FilledButton(
              style: bigButton,
              onPressed: !answered(d.quiz, d.picked)
                  ? null
                  : () {
                      d.done = DateTime.now().millisecondsSinceEpoch;
                      desk.courses.keep();
                      Navigator.pop(context);
                    },
              child: Text(fill(t('Finish day {n}'), {'n': widget.at + 1})),
            ),
        ] else
          FilledButton(
            style: bigButton,
            onPressed: _teach,
            child: Text(t('I have read it. Teach me')),
          ),
      ],
    );
  }
}

class _ExamScreen extends StatefulWidget {
  const _ExamScreen({required this.desk, required this.c});
  final Desk desk;
  final Course c;

  @override
  State<_ExamScreen> createState() => _ExamScreenState();
}

class _ExamScreenState extends State<_ExamScreen> {
  @override
  Widget build(BuildContext context) {
    final c = widget.c;
    return StudioPage(
      title: t('Final test'),
      children: [
        for (final (i, q) in c.exam.indexed)
          QuizCard(
            quiz: q,
            n: i + 1,
            picked: c.examPicked[i],
            bible: widget.desk.bible,
            onGo: widget.desk.onGo,
            onPick: (k) {
              setState(() => c.examPicked[i] = k);
              widget.desk.courses.keep();
            },
          ),
        if (answered(c.exam, c.examPicked))
          StudioCard(
            children: [
              Text(
                '${rightOf(c.exam, c.examPicked)}',
                style: TextStyle(
                  fontSize: 72,
                  height: 1,
                  fontWeight: FontWeight.w600,
                  color: Theme.of(context).colorScheme.primary,
                ),
              ),
              Text(
                fill(t('right out of {n}'), {'n': c.exam.length}),
                style: sayStyle(context),
              ),
            ],
          ),
      ],
    );
  }
}
