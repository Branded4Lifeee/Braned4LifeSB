/// Shown in place of a part of a page that could not be drawn.
library;

import 'package:flutter/material.dart';

import '../i18n/i18n.dart';
import 'report_sheet.dart';

class BrokenPart extends StatelessWidget {
  const BrokenPart({super.key});

  @override
  Widget build(BuildContext context) => Directionality(
    textDirection: TextDirection.ltr,
    child: Material(
      type: MaterialType.transparency,
      child: Center(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                t('Part of this page did not load.'),
                textAlign: TextAlign.center,
              ),
              if (Navigator.maybeOf(context) != null) ...[
                const SizedBox(height: 10),
                const SomethingWrong(),
              ],
            ],
          ),
        ),
      ),
    ),
  );
}
