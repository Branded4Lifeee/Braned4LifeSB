import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import 'about_screen.dart';
import 'ui/gallery.dart';
import 'update/update_views.dart';
import 'update/updates.dart';

/// Keep both in step with the version in pubspec.yaml.
const appVersion = '2.26.1';
const appBuild = 100;

/// The app's name, version and updates.
class AppInfoScreen extends StatelessWidget {
  const AppInfoScreen({super.key, this.updates});

  final Updates? updates;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return GalleryScaffold(
      title: 'About',
      art: heroArt(93),
      body: ListView(
        padding: EdgeInsets.fromLTRB(
          20,
          0,
          20,
          MediaQuery.paddingOf(context).bottom + 24,
        ),
        children: [
          Center(
            child: ExcludeSemantics(
              child: Image.asset('assets/brand/badge.webp', height: 190),
            ),
          ),
          const SizedBox(height: 8),
          Text(
            'Branded 4 Life Study Bible',
            textAlign: TextAlign.center,
            style: theme.textTheme.headlineMedium?.copyWith(
              fontFamily: 'Spectral',
              color: theme.colorScheme.primary,
            ),
          ),
          const Text('Version $appVersion', textAlign: TextAlign.center),
          const Divider(height: 32),
          ListTile(
            title: const Text("What's new"),
            subtitle: const Text('What changed in each version'),
            trailing: const Icon(Icons.chevron_right),
            onTap: () => Navigator.of(context).push(
              MaterialPageRoute<void>(
                builder: (_) => const ChangelogScreen(installed: appVersion),
              ),
            ),
          ),
          if (updates case final updates?) UpdateSettings(updates: updates),
          ListTile(
            title: const Text('Sources and credits'),
            subtitle: const Text('Where every text and data set comes from'),
            trailing: const Icon(Icons.chevron_right),
            onTap: () => Navigator.of(context).push(
              MaterialPageRoute<void>(builder: (_) => const AboutScreen()),
            ),
          ),
          ListTile(
            title: const Text('Privacy'),
            subtitle: const Text('What is kept, and where'),
            trailing: const Icon(Icons.open_in_new),
            onTap: () => launchUrl(
              Uri.parse('https://branded4life.net/StudyBible/privacy'),
              mode: LaunchMode.externalApplication,
            ),
          ),
          ListTile(
            title: const Text('Terms of use'),
            subtitle: const Text(
              'Plain rules for the app, the site and accounts',
            ),
            trailing: const Icon(Icons.open_in_new),
            onTap: () => launchUrl(
              Uri.parse('https://branded4life.net/StudyBible/terms'),
              mode: LaunchMode.externalApplication,
            ),
          ),
        ],
      ),
    );
  }
}
