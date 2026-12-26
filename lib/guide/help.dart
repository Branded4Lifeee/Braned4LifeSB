import 'package:flutter/material.dart';

import '../i18n/i18n.dart';
import '../theme.dart';
import 'guide.dart';

/// Which page this is, by the website's name for it, so that its head can
/// carry the small "?".
class GuideView extends InheritedWidget {
  const GuideView(this.view, {super.key, required super.child});

  final String view;

  static String? of(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<GuideView>()?.view;

  @override
  bool updateShouldNotify(GuideView old) => old.view != view;
}

/// The small "?" at the head of a page: what it is for, how it works and one
/// example. Nothing on a page the guide does not know.
class HelpButton extends StatelessWidget {
  const HelpButton({super.key, this.view});

  /// The page; the [GuideView] around it when null.
  final String? view;

  @override
  Widget build(BuildContext context) {
    final view = this.view ?? GuideView.of(context);
    return ListenableBuilder(
      listenable: Guide.changes,
      builder: (context, _) {
        final lines = view == null ? null : Guide.now.value?.helpFor(view);
        if (lines == null) return const SizedBox.shrink();
        return IconButton(
          tooltip: t('What is this page for?'),
          icon: const Icon(Icons.help_outline),
          onPressed: () => showModalBottomSheet<void>(
            context: context,
            showDragHandle: true,
            useSafeArea: true,
            isScrollControlled: true,
            builder: (sheet) => _Help(lines),
          ),
        );
      },
    );
  }
}

class _Help extends StatelessWidget {
  const _Help(this.lines);
  final List<String> lines;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(24, 0, 24, 32),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          for (final (i, name) in [
            t('What it’s for'),
            t('How it works'),
            t('For example'),
          ].indexed) ...[
            Text(name, style: TextStyle(color: scheme.onSurfaceVariant)),
            const SizedBox(height: 2),
            Text(
              g(lines[i]),
              style: TextStyle(
                fontFamily: headingFont(context),
                fontSize: 20,
                height: 1.4,
              ),
            ),
            const SizedBox(height: 18),
          ],
        ],
      ),
    );
  }
}
