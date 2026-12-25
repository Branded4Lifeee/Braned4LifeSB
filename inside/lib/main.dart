import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:path_provider/path_provider.dart';

import 'bible.dart';
import 'journal.dart';
import 'keep.dart';
import 'look.dart';
import 'paths.dart';
import 'read.dart';
import 'vault.dart';
import 'voice.dart';

/// Branded 4 Life Inside: the Bible for prisons and recovery houses. It has
/// no way to reach the internet, no accounts, no messages and no links
/// (notes/INSIDE.md).
Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  _licences();
  final folder = await getApplicationSupportDirectory();
  final bible = await Bible.open(folder);
  final voice = Voice(bible);
  await voice.load();
  runApp(
    InsideApp(
      bible: bible,
      paths: await Path.all(),
      keep: Keep(folder),
      vault: Vault(folder),
      voice: voice,
    ),
  );
}

void _licences() => LicenseRegistry.addLicense(() async* {
  yield const LicenseEntryWithLineBreaks(
    ['Berean Standard Bible'],
    'The Berean Standard Bible and the King James Version are in the public domain.',
  );
  yield const LicenseEntryWithLineBreaks(
    ['Tyndale Open Study Notes'],
    'Study notes and book introductions adapted from Tyndale Open Study Notes. The original work by Tyndale House Publishers is available for free at tyndaleopenresources.com. © 2022 Tyndale House Publishers, CC BY-SA 4.0. Formatting changed to suit small screens; the words are as published.',
  );
  yield const LicenseEntryWithLineBreaks(
    ['Pictures and typefaces'],
    'Engravings by Gustave Doré, public domain. Spectral and Atkinson Hyperlegible, SIL Open Font License 1.1.',
  );
});

class InsideApp extends StatefulWidget {
  const InsideApp({
    super.key,
    required this.bible,
    required this.paths,
    required this.keep,
    required this.vault,
    required this.voice,
  });

  final Bible bible;
  final List<Path> paths;
  final Keep keep;
  final Vault vault;
  final Voice voice;

  @override
  State<InsideApp> createState() => _InsideAppState();
}

class _InsideAppState extends State<InsideApp> {
  late final AppLifecycleListener _leaving;

  @override
  void initState() {
    super.initState();
    _leaving = AppLifecycleListener(onHide: widget.vault.lock);
  }

  @override
  void dispose() {
    _leaving.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Inside(
    bible: widget.bible,
    paths: widget.paths,
    keep: widget.keep,
    vault: widget.vault,
    voice: widget.voice,
    child: MaterialApp(
      title: 'Branded 4 Life Inside',
      debugShowCheckedModeBanner: false,
      theme: look(),
      home: const _Shell(),
    ),
  );
}

class _Shell extends StatefulWidget {
  const _Shell();

  @override
  State<_Shell> createState() => _ShellState();
}

class _ShellState extends State<_Shell> {
  var tab = 0;

  @override
  Widget build(BuildContext context) => Scaffold(
    body: IndexedStack(
      index: tab,
      children: [
        TodayPage(onPaths: () => setState(() => tab = 2)),
        const BooksPage(),
        const PathsPage(),
        const JournalPage(),
      ],
    ),
    bottomNavigationBar: NavigationBar(
      selectedIndex: tab,
      onDestinationSelected: (to) => setState(() => tab = to),
      destinations: const [
        NavigationDestination(icon: Icon(Icons.wb_twilight), label: 'Today'),
        NavigationDestination(icon: Icon(Icons.menu_book), label: 'Bible'),
        NavigationDestination(icon: Icon(Icons.route), label: 'Paths'),
        NavigationDestination(icon: Icon(Icons.lock_outline), label: 'Journal'),
      ],
    ),
  );
}

/// A word for the day, and the way back to where the reader was.
class TodayPage extends StatelessWidget {
  const TodayPage({super.key, required this.onPaths});

  final VoidCallback onPaths;

  static const _words = [
    'PSA 34:18',
    'ROM 8:1',
    'ISA 43:18',
    'LAM 3:22',
    'JHN 8:36',
    'PSA 40:2',
    'MAT 11:28',
    'PSA 27:1',
    '2CO 5:17',
    'ISA 41:10',
    'PSA 142:7',
    'MIC 7:8',
    'HEB 13:3',
    'PSA 139:12',
    'ROM 8:38',
    'PSA 146:7',
    'JOL 2:25',
    'PHP 1:6',
    'ISA 61:1',
    'PSA 107:14',
    'ZEC 4:6',
    'LUK 23:43',
    'PSA 121:7',
    '1JN 1:9',
    'DEU 31:8',
    'PSA 51:10',
    'JER 29:11',
    'ACT 16:25',
    'PSA 30:5',
    'REV 21:5',
    'PSA 69:33',
  ];
  static const _art = [92, 84, 6, 78, 52, 91, 64, 57];

  @override
  Widget build(BuildContext context) {
    final inside = Inside.of(context);
    final now = DateTime.now();
    final today = DateTime.utc(
      now.year,
      now.month,
      now.day,
    ).difference(DateTime.utc(2026)).inDays;
    final word = inside.bible.place(_words[today % _words.length]);
    return ListenableBuilder(
      listenable: inside.keep,
      builder: (context, _) {
        final keep = inside.keep;
        final reading = inside.bible.place('${keep.reading}:1');
        final path = inside.paths
            .where((path) => path.id == keep.lastPath)
            .firstOrNull;
        final at = path == null ? 0 : keep.step(path.id) ?? 0;
        return ListView(
          padding: const EdgeInsets.only(bottom: 24),
          children: [
            Scene(
              art: _art[today % _art.length],
              height: 480,
              children: [
                Text(
                  inside.bible.verse(word),
                  style: title(30).copyWith(height: 1.25),
                ),
                const SizedBox(height: 10),
                TextButton(
                  style: TextButton.styleFrom(padding: EdgeInsets.zero),
                  onPressed: () => openPlace(context, word),
                  child: Text('$word'),
                ),
              ],
            ),
            const SizedBox(height: 16),
            Slab(
              name: '${Place(reading.book, reading.chapter)}',
              under: 'Keep reading',
              onTap: () =>
                  openPlace(context, Place(reading.book, reading.chapter)),
            ),
            if (path != null)
              Slab(
                name: path.title,
                under: '${path.each} ${at + 1} of ${path.steps.length}',
                share: (at + 1) / path.steps.length,
                onTap: () => openPath(context, path),
              )
            else
              Slab(
                name: 'Begin a path',
                under: 'Getting free, anger, missing someone, going home',
                onTap: onPaths,
              ),
            Center(
              child: TextButton(
                onPressed: () => showLicensePage(
                  context: context,
                  applicationName: 'Branded 4 Life Inside',
                ),
                child: const Text('Sources and credits'),
              ),
            ),
          ],
        );
      },
    );
  }
}
