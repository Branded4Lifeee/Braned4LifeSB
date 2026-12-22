/// The name decoder: what a Bible name means, and how that shapes the story.
library;

import 'package:flutter/material.dart';

import '../data/bible_repository.dart';
import '../i18n/i18n.dart';
import '../ui/cards.dart';
import '../ui/gallery.dart';
import 'moments.dart';
import 'stage.dart';

class NamesPage extends StatefulWidget {
  const NamesPage({super.key, required this.repository, required this.moments});

  final BibleRepository repository;
  final Moments moments;

  @override
  State<NamesPage> createState() => _NamesPageState();
}

class _NamesPageState extends State<NamesPage> {
  var _typed = '';
  String? _open;

  @override
  Widget build(BuildContext context) {
    final q = _typed.trim().toLowerCase();
    final list = [
      for (final n in widget.moments.names)
        if (n.name.toLowerCase().contains(q) ||
            n.means.toLowerCase().contains(q))
          n,
    ];
    return GalleryScaffold(
      title: t('Name decoder'),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 0, 16, 32),
        children: [
          TextField(
            onChanged: (typed) => setState(() => _typed = typed),
            decoration: InputDecoration(
              prefixIcon: const Icon(Icons.search),
              hintText: t('A name, or a meaning'),
            ),
          ),
          const SizedBox(height: 12),
          if (list.isEmpty)
            Text(
              t('That name is not in this list yet.'),
              style: quietOf(context),
            ),
          for (final n in list)
            Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: SoftCard(
                lit: _open == n.name,
                onTap: () =>
                    setState(() => _open = _open == n.name ? null : n.name),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      n.name,
                      style: galleryTitle(
                        context,
                        21,
                      ).copyWith(fontWeight: FontWeight.w400),
                    ),
                    Text(n.means, style: quietOf(context)),
                    if (_open == n.name) ...[
                      const SizedBox(height: 12),
                      Text(n.story, style: proseOf(context)),
                      const SizedBox(height: 14),
                      VerseWords(n.ref, repository: widget.repository),
                    ],
                  ],
                ),
              ),
            ),
        ],
      ),
    );
  }
}
