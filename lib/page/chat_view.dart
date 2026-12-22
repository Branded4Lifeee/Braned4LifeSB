/// A chapter as a message thread. Every word of it is here, in order; the
/// story between the talking stands in the middle.
library;

import 'package:flutter/material.dart';

import '../data/bible_repository.dart';
import '../i18n/i18n.dart';
import '../moments/stage.dart';
import 'page.dart';

class ChatView extends StatefulWidget {
  const ChatView({super.key, required this.repository, required this.passage});

  final BibleRepository repository;
  final Passage passage;

  @override
  State<ChatView> createState() => _ChatViewState();
}

class _ChatViewState extends State<ChatView> {
  late final _facts = widget.repository.page.facts(
    widget.passage.book,
    widget.passage.chapter,
  );
  late final _voices = widget.repository.page.voices;
  late final _bubbles = bubblesOf(
    widget.repository.chapter(widget.passage),
    _facts,
  );
  late final _colors = voiceColors(_facts, _voices, dark: true);
  late final _right = rightOf(_bubbles, _voices);

  static String _letters(String name) => name
      .replaceAll(RegExp('[^A-Za-z ]'), '')
      .split(' ')
      .where((w) => w.isNotEmpty && w[0] == w[0].toUpperCase())
      .take(2)
      .map((w) => w[0])
      .join();

  @override
  Widget build(BuildContext context) {
    final book = widget.repository.book(widget.passage.book);
    final names = {
      for (final b in _bubbles)
        if (b.voice case final v?) _voices[v]?.name ?? '',
    };
    return Stage(
      label: t('Chat view'),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(22, 0, 22, 12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  '${book.name} ${widget.passage.chapter}',
                  style: const TextStyle(
                    fontFamily: 'Spectral',
                    fontSize: 22,
                    fontWeight: FontWeight.w500,
                    color: stageInk,
                  ),
                ),
                Text(
                  names.take(4).join(', '),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(fontSize: 13.5, color: stageSoft),
                ),
              ],
            ),
          ),
          const Divider(height: 1, color: Color(0x14FFFFFF)),
          Expanded(
            child: ListView.builder(
              padding: const EdgeInsets.fromLTRB(14, 14, 14, 48),
              itemCount: _bubbles.length,
              itemBuilder: (context, i) => Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 680),
                  child: _bubble(i),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _bubble(int i) {
    final b = _bubbles[i];
    final voice = b.voice;
    if (voice == null) {
      return Padding(
        padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 14),
        child: Text(
          b.text,
          textAlign: TextAlign.center,
          style: const TextStyle(
            fontFamily: 'Spectral',
            fontStyle: FontStyle.italic,
            fontSize: 16,
            height: 1.5,
            color: stageSoft,
          ),
        ),
      );
    }
    final right = voice == _right;
    final first = i == 0 || _bubbles[i - 1].voice != voice;
    final color = _colors[voice] ?? stageGold;
    final name = _voices[voice]?.name ?? '';
    final radius = BorderRadius.only(
      topLeft: const Radius.circular(20),
      topRight: const Radius.circular(20),
      bottomLeft: Radius.circular(right ? 20 : 6),
      bottomRight: Radius.circular(right ? 6 : 20),
    );
    final face = SizedBox.square(
      dimension: 34,
      child: first
          ? DecoratedBox(
              decoration: BoxDecoration(shape: BoxShape.circle, color: color),
              child: Center(
                child: Text(
                  _letters(name),
                  style: const TextStyle(
                    fontSize: 12.5,
                    fontWeight: FontWeight.w700,
                    color: Color(0xFF14100C),
                  ),
                ),
              ),
            )
          : null,
    );
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 3),
      child: Row(
        textDirection: right ? TextDirection.rtl : TextDirection.ltr,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.only(top: 4),
            child: ExcludeSemantics(child: face),
          ),
          const SizedBox(width: 8),
          Flexible(
            child: FractionallySizedBox(
              widthFactor: 0.88,
              alignment: right ? Alignment.centerRight : Alignment.centerLeft,
              child: Align(
                alignment: right ? Alignment.centerRight : Alignment.centerLeft,
                child: Material(
                  color: right
                      ? Color.alphaBlend(
                          color.withValues(alpha: 0.24),
                          const Color(0xFF17110D),
                        )
                      : const Color(0x17FFFFFF),
                  borderRadius: radius,
                  child: InkWell(
                    borderRadius: radius,
                    onTap: () => Navigator.of(context).pop(
                      Passage(
                        widget.passage.book,
                        widget.passage.chapter,
                        b.verse,
                      ),
                    ),
                    child: Padding(
                      padding: const EdgeInsets.fromLTRB(14, 10, 14, 8),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          if (first)
                            Text(
                              name,
                              style: TextStyle(
                                fontSize: 13,
                                fontWeight: FontWeight.w600,
                                color: color,
                              ),
                            ),
                          Text(
                            b.text,
                            style: const TextStyle(
                              fontFamily: 'Spectral',
                              fontSize: 17,
                              height: 1.45,
                              color: stageInk,
                            ),
                          ),
                          Text(
                            b.last > b.verse
                                ? '${b.verse}–${b.last}'
                                : '${b.verse}',
                            style: const TextStyle(
                              fontSize: 12,
                              color: stageSoft,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
