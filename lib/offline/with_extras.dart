import 'package:flutter/material.dart';

import '../data/bible_repository.dart';
import '../i18n/i18n.dart';
import 'extras.dart';

/// A page or part of one that needs something the app fetches when it is first
/// wanted. It is built at once with what is there, and again as the rest comes.
class WithExtras extends StatefulWidget {
  const WithExtras({
    super.key,
    required this.repository,
    required this.wants,
    required this.builder,
  });

  final BibleRepository repository;
  final List<StudyExtra> wants;

  /// Builds the page. The widget says that something is on its way or did not
  /// come; null once nothing is missing.
  final Widget Function(BuildContext context, Widget? status) builder;

  @override
  State<WithExtras> createState() => _WithExtrasState();
}

class _WithExtrasState extends State<WithExtras> {
  late final Extras? extras = widget.repository.extras;
  String? _problem;

  Iterable<StudyExtra> get _missing =>
      widget.wants.where(widget.repository.canFetch);

  @override
  void initState() {
    super.initState();
    extras?.addListener(_changed);
    _fetch();
  }

  @override
  void dispose() {
    extras?.removeListener(_changed);
    super.dispose();
  }

  void _changed() {
    if (mounted) setState(() {});
  }

  Future<void> _fetch() async {
    _problem = null;
    try {
      for (final each in _missing.toList()) {
        await extras!.get(each.file);
      }
    } on ExtraProblem catch (problem) {
      if (mounted) setState(() => _problem = problem.message);
    }
  }

  @override
  Widget build(BuildContext context) => widget.builder(
    context,
    _missing.isEmpty
        ? null
        : _Status(
            what: _missing.map((each) => each.title).join(', '),
            problem: _problem,
            onAgain: () {
              _fetch();
              setState(() {});
            },
          ),
  );
}

class _Status extends StatelessWidget {
  const _Status({
    required this.what,
    required this.problem,
    required this.onAgain,
  });

  final String what;
  final String? problem;
  final VoidCallback onAgain;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 8),
    child: Row(
      children: [
        if (problem == null)
          const SizedBox.square(
            dimension: 18,
            child: CircularProgressIndicator(strokeWidth: 2),
          )
        else
          const Icon(Icons.cloud_off_outlined, size: 18),
        const SizedBox(width: 10),
        Expanded(
          child: Text(
            problem == null
                ? fill(t('Downloading once: {what}'), {'what': what})
                : fill(
                    t(
                      '{what}: needs the internet the first time, then works without it.',
                    ),
                    {'what': what},
                  ),
          ),
        ),
        if (problem != null)
          TextButton(onPressed: onAgain, child: Text(t('Try again'))),
      ],
    ),
  );
}
