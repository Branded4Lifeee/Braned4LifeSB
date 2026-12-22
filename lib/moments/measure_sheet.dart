/// What a measure in the text comes to today: opened by tapping it.
library;

import 'package:flutter/material.dart';

import '../i18n/i18n.dart';
import 'moments.dart';
import 'say.dart';
import 'stage.dart';

Future<void> showMeasure(BuildContext context, Tapped tapped, int book) =>
    showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      useSafeArea: true,
      isScrollControlled: true,
      builder: (context) {
        final measure = tapped.measure;
        final now = measure == null
            ? null
            : Moments.now!.reckon(measure, tapped.amount, book);
        final big = TextStyle(
          fontFamily: 'Spectral',
          fontSize: 32,
          height: 1.2,
          color: Theme.of(context).colorScheme.primary,
        );
        // Metric leads outside English.
        final sizes = now?.us == null
            ? const <String>[]
            : Menus.code == 'en'
            ? [sized(now!.us!), sized(now.metric!)]
            : [sized(now!.metric!), sized(now.us!)];
        String like(String what, double times) => times < 1.25
            ? 'About $what'
            : '${what[0].toUpperCase()}${what.substring(1)} × ${numberWords(tidy(times))}';
        return SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(24, 0, 24, 32),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(tapped.text, style: proseOf(context).copyWith(fontSize: 20)),
              const SizedBox(height: 6),
              if (tapped.hour case final hour?) ...[
                Text(hour, style: big),
                const SizedBox(height: 14),
                Text(
                  t('Hours were counted from sunrise, about 6 in the morning.'),
                  style: quietOf(context),
                ),
              ] else ...[
                if (now?.days case final days?) Text(payWords(days), style: big),
                if (sizes.isNotEmpty) ...[
                  Text(
                    fill(t('about {size}'), {'size': sizes.first}),
                    style: big,
                  ),
                  Text(sizes.last, style: quietOf(context)),
                ],
                if (now?.like case (final what, final times)) ...[
                  const SizedBox(height: 14),
                  Text(like(what, times), style: proseOf(context)),
                ],
                const SizedBox(height: 14),
                Text(measure!.about, style: proseOf(context)),
                const SizedBox(height: 10),
                Text(
                  t(
                    'Ancient measures varied from place to place, so these are close, not exact.',
                  ),
                  style: quietOf(context),
                ),
              ],
            ],
          ),
        );
      },
    );
