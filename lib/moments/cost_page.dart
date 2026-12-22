/// What did it cost: prices in the Bible, counted in days of work. Put in a
/// day of your own pay to see them in your money (kept on this phone).
library;

import 'package:flutter/material.dart';

import '../data/bible_repository.dart';
import '../i18n/i18n.dart';
import '../settings.dart';
import '../ui/cards.dart';
import '../ui/gallery.dart';
import 'moments.dart';
import 'say.dart';
import 'stage.dart';

class CostPage extends StatefulWidget {
  const CostPage({
    super.key,
    required this.repository,
    required this.moments,
    required this.settings,
  });

  final BibleRepository repository;
  final Moments moments;
  final Settings settings;

  @override
  State<CostPage> createState() => _CostPageState();
}

class _CostPageState extends State<CostPage> {
  late double? _pay = widget.settings.dayPay;
  late final _typed = TextEditingController(
    text: switch (_pay) {
      final pay? => pay == pay.roundToDouble() ? '${pay.round()}' : '$pay',
      null => '',
    },
  );

  @override
  void dispose() {
    _typed.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return GalleryScaffold(
      title: t('What did it cost?'),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 0, 16, 32),
        children: [
          Text(
            t('The Bible’s own measure is a day of work.'),
            style: proseOf(context),
          ),
          const SizedBox(height: 16),
          TextField(
            controller: _typed,
            keyboardType: const TextInputType.numberWithOptions(decimal: true),
            onChanged: (typed) {
              final pay = double.tryParse(typed.trim().replaceAll(',', '.'));
              setState(() => _pay = pay != null && pay > 0 ? pay : null);
              widget.settings.dayPay = _pay;
            },
            decoration: InputDecoration(
              labelText: t('What you earn in a day, if you like'),
              helperText: t('Kept on this device only.'),
            ),
          ),
          for (final c in widget.moments.cost) ...[
            const SizedBox(height: 14),
            SoftCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    c.title,
                    style: galleryTitle(
                      context,
                      21,
                    ).copyWith(fontWeight: FontWeight.w400),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    c.price,
                    style: TextStyle(
                      fontSize: 17,
                      fontWeight: FontWeight.w600,
                      color: scheme.primary,
                    ),
                  ),
                  if (c.days case final days?) ...[
                    Text(payWords(days), style: quietOf(context)),
                    if (_pay case final pay?)
                      Text(
                        fill(t('About {n} in your money'), {
                          'n': numberWords(
                            days * pay < 10
                                ? double.parse((days * pay).toStringAsFixed(2))
                                : (days * pay).round(),
                          ),
                        }),
                        style: const TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                  ],
                  const SizedBox(height: 10),
                  Text(c.about, style: proseOf(context)),
                  const SizedBox(height: 14),
                  VerseWords(c.ref, repository: widget.repository),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }
}
