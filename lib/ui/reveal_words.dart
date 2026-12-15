import 'package:flutter/material.dart';

/// Words that surface one after another, each rising out of a haze, the way
/// the verse of the day appears on the website. Shown whole at once when the
/// phone asks for less motion.
class RevealWords extends StatefulWidget {
  const RevealWords(this.text, {super.key, required this.style});

  final String text;
  final TextStyle style;

  @override
  State<RevealWords> createState() => _RevealWordsState();
}

class _RevealWordsState extends State<RevealWords>
    with SingleTickerProviderStateMixin {
  late final _run = AnimationController(vsync: this);

  List<String> get _words => widget.text.split(' ');

  void _start() {
    // Each word takes 0.6 s and the next starts 70 ms after it.
    _run.duration = Duration(milliseconds: 600 + 70 * _words.length);
    _run.forward(from: 0);
  }

  @override
  void initState() {
    super.initState();
    _start();
  }

  @override
  void didUpdateWidget(RevealWords old) {
    super.didUpdateWidget(old);
    if (old.text != widget.text) _start();
  }

  @override
  void dispose() {
    _run.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (MediaQuery.disableAnimationsOf(context)) {
      return Text(widget.text, style: widget.style);
    }
    final base = widget.style.color ?? DefaultTextStyle.of(context).style.color!;
    return AnimatedBuilder(
      animation: _run,
      builder: (context, _) {
        final words = _words;
        final total = _run.duration!.inMilliseconds.toDouble();
        final now = _run.value * total;
        return Text.rich(
          TextSpan(
            children: [
              for (final (i, word) in words.indexed) ...[
                TextSpan(
                  text: word,
                  style: TextStyle(
                    color: base.withValues(
                      alpha: base.a *
                          Curves.easeOutCubic.transform(
                            ((now - i * 70) / 600).clamp(0.0, 1.0),
                          ),
                    ),
                  ),
                ),
                if (i < words.length - 1) const TextSpan(text: ' '),
              ],
            ],
          ),
          style: widget.style,
        );
      },
    );
  }
}
