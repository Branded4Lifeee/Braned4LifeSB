import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:path_provider/path_provider.dart';

import '../data/bible_repository.dart';
import '../data/study_share.dart';
import '../data/user_data.dart';
import '../rooms/daily.dart';
import '../rooms/rooms_page.dart';
import '../settings.dart';
import '../device/device.dart';
import '../share/share_links.dart';
import 'studies_screen.dart' show SharedLinkScreen;
import 'study_pdf.dart';
import '../share/creation.dart';
import '../share/share_sheet.dart';

/// Puts a study up under a new branded4life.net/s/ link and returns its id.
/// Tests replace it, so that nothing is sent.
@visibleForTesting
Future<String> Function(Settings, String kind, String title, Object body)
makeStudyShare = makeShare;

/// Ways to send a study, and to save it for later.
Future<void> showShareStudy(
  BuildContext context, {
  required BibleRepository repository,
  required Settings settings,
  required Study study,
  Future<Directory> Function() folder = getTemporaryDirectory,
  Future<PdfFonts> Function() fonts = PdfFonts.load,
}) {
  final messenger = ScaffoldMessenger.of(context);
  final device = DeviceScope.of(context);
  final paper = pageFormatFor(
    WidgetsBinding.instance.platformDispatcher.locale.countryCode,
  );
  void say(String message) =>
      messenger.showSnackBar(SnackBar(content: Text(message)));
  final name = studyFileName(study.title);

  Future<void> guard(Future<void> Function() act, String failed) async {
    try {
      await act();
    } on PlatformException {
      say(failed);
    } on FileSystemException {
      say(failed);
    }
  }

  Future<void> sendPdf({required bool booklet}) => guard(() async {
    say('Making the PDF…');
    final bytes = await studyPdfBytes(
      repository,
      study,
      fonts: await fonts(),
      format: paper,
      booklet: booklet,
    );
    final file = booklet ? '$name-booklet' : name;
    final directory = Directory('${(await folder()).path}/share');
    await directory.create(recursive: true);
    await File('${directory.path}/$file.pdf').writeAsBytes(bytes);
    messenger.hideCurrentSnackBar();
    await device!.shareFile('$file.pdf', 'application/pdf');
  }, 'The phone could not make the PDF.');

  // Every share is a branded4life.net/s/ link kept on the server, the same
  // as the website makes. Study codes are no longer made.
  Future<void> sendLink() async {
    say('Making the link…');
    final String link;
    try {
      link = shareLink(
        await makeStudyShare(
          settings,
          study.kind.name,
          study.title,
          jsonDecode(studyFile(repository, study)) as Object,
        ),
      );
    } on Object catch (error) {
      messenger.hideCurrentSnackBar();
      say(
        error is HttpException
            ? error.message
            : 'The link could not be made. Check the connection and try again.',
      );
      return;
    }
    messenger.hideCurrentSnackBar();
    final text =
        '${study.title}\nOpen it in the Branded 4 Life Study Bible: $link';
    if (device != null) {
      if (!context.mounted) return;
      await guard(
        () => showShareSheet(
          context,
          device: device,
          creation: Creation(study.title, text: text, link: link),
        ),
        'The phone could not send that.',
      );
    } else {
      await Clipboard.setData(ClipboardData(text: text));
      say('Link copied. Paste it into a message.');
    }
  }

  final ways = <(IconData, String, String, Future<void> Function())>[
    (
      Icons.link,
      'Send a link',
      'A branded4life.net link that opens in the app or on the website',
      sendLink,
    ),
    if (device != null)
      (
        Icons.notes,
        'Send as text',
        'The verses and your notes, for anyone to read',
        () => guard(
          () => device.share(studyText(repository, study)),
          'The phone could not send that.',
        ),
      ),
    if (device != null)
      (
        Icons.attach_file,
        'Send as a study file',
        'Another Branded 4 Life Study Bible can open it and add it',
        () => guard(() async {
          final directory = Directory('${(await folder()).path}/share');
          await directory.create(recursive: true);
          await File(
            '${directory.path}/$name.json',
          ).writeAsString(studyFile(repository, study));
          await device.shareFile('$name.json', 'application/json');
        }, 'The phone could not send the file.'),
      ),
    if (device != null && study.kind != StudyKind.plan)
      (
        Icons.picture_as_pdf,
        'Send as a PDF',
        'To print, or to read on any phone or computer',
        () => sendPdf(booklet: false),
      ),
    if (device != null && study.kind != StudyKind.plan)
      (
        Icons.menu_book,
        'Send as a booklet',
        'Small pages: print two to a sheet, double-sided, and fold',
        () => sendPdf(booklet: true),
      ),
    if (device != null)
      (
        Icons.save_alt,
        'Save a study file',
        'Keep it on this phone or in your files',
        () => guard(() async {
          if (await device.saveFile(
            '$name.json',
            studyFile(repository, study),
          )) {
            say('Study saved.');
          }
        }, 'The phone could not save the file.'),
      ),
  ];

  return showModalBottomSheet<void>(
    context: context,
    showDragHandle: true,
    isScrollControlled: true,
    useSafeArea: true,
    builder: (sheet) => SingleChildScrollView(
      padding: const EdgeInsets.only(bottom: 16),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(24, 0, 24, 4),
            child: Text(
              'Share "${study.title}"',
              style: Theme.of(sheet).textTheme.titleMedium,
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(24, 0, 24, 8),
            child: Text(switch (study.kind) {
              StudyKind.plan =>
                '${study.entries.length} chapters over ${study.days} days',
              _ => switch (study.entries.length) {
                1 => '1 place',
                final count => '$count places',
              },
            }, style: TextStyle(color: Theme.of(sheet).colorScheme.outline)),
          ),
          for (final (icon, title, about, act) in ways)
            ListTile(
              contentPadding: const EdgeInsets.symmetric(horizontal: 24),
              leading: Icon(icon),
              title: Text(title),
              subtitle: Text(about),
              onTap: () {
                Navigator.of(sheet).pop();
                act();
              },
            ),
        ],
      ),
    ),
  );
}

/// Opens a study someone sent, from a file or a pasted code, and asks before
/// adding it.
Future<void> showOpenStudy(
  BuildContext context, {
  required BibleRepository repository,
  required UserData userData,
  required Settings settings,
}) {
  final messenger = ScaffoldMessenger.of(context);
  final device = DeviceScope.of(context);
  void say(String message) =>
      messenger.showSnackBar(SnackBar(content: Text(message)));

  Future<void> read(Future<String?> Function() fetch) async {
    final String? text;
    try {
      text = await fetch();
    } on PlatformException {
      say('The phone could not use that file.');
      return;
    }
    if (text == null || !context.mounted) return;
    // A branded4life.net/s/ link: fetched, then added like a file.
    if (shareIdFrom(text) case final id?) {
      await openSharedLink(
        context,
        repository: repository,
        userData: userData,
        settings: settings,
        id: id,
      );
      return;
    }
    final ({Study study, int skipped}) found;
    try {
      found = readStudy(repository, text);
    } on FormatException {
      say('That is not a Branded 4 Life link or study.');
      return;
    }
    if (!context.mounted) return;
    await offerStudy(
      context,
      userData: userData,
      settings: settings,
      found: found,
    );
  }

  return showModalBottomSheet<void>(
    context: context,
    showDragHandle: true,
    useSafeArea: true,
    builder: (sheet) => Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(24, 0, 24, 8),
          child: Text(
            'Open a study or plan someone sent',
            style: Theme.of(sheet).textTheme.titleMedium,
          ),
        ),
        if (device != null)
          ListTile(
            contentPadding: const EdgeInsets.symmetric(horizontal: 24),
            leading: const Icon(Icons.folder_open),
            title: const Text('Open a study file'),
            onTap: () {
              Navigator.of(sheet).pop();
              read(device.openFile);
            },
          ),
        ListTile(
          contentPadding: const EdgeInsets.symmetric(horizontal: 24),
          leading: const Icon(Icons.paste),
          title: const Text('Paste a link or study code'),
          subtitle: const Text('Copy the message that holds it first'),
          onTap: () {
            Navigator.of(sheet).pop();
            read(
              () async => (await Clipboard.getData(Clipboard.kTextPlain))?.text,
            );
          },
        ),
        const SizedBox(height: 16),
      ],
    ),
  );
}

/// Asks before adding a study someone sent, then adds it.
Future<void> offerStudy(
  BuildContext context, {
  required UserData userData,
  required Settings settings,
  required ({Study study, int skipped}) found,
}) async {
  final messenger = ScaffoldMessenger.of(context);
  final study = found.study;
  final sure = await showDialog<bool>(
    context: context,
    builder: (dialog) => AlertDialog(
      title: Text('Add "${study.title}"?'),
      content: Text(_about(userData, study, found.skipped)),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(dialog).pop(false),
          child: const Text('Cancel'),
        ),
        TextButton(
          onPressed: () => Navigator.of(dialog).pop(true),
          child: const Text('Add'),
        ),
      ],
    ),
  );
  if (sure != true) return;
  final added = study.kind == StudyKind.plan
      ? addPlan(settings, study)
      : addStudy(userData, study);
  messenger.showSnackBar(SnackBar(content: Text(_done(study, added))));
}

/// The kinds of /s/ link that hold a study file: a reading list, notes or a
/// reading plan.
const studyFileKinds = {'list', 'notes', 'plan'};

/// Opens a branded4life.net/s/ link: a reading list, notes or a plan is
/// offered to add; anything else (a study to follow, a friend's chapter) opens
/// its own page. Returns a place to read, when the link names one.
Future<Passage?> openSharedLink(
  BuildContext context, {
  required BibleRepository repository,
  required UserData userData,
  required Settings settings,
  required String id,
}) async {
  final messenger = ScaffoldMessenger.of(context);
  final Share share;
  try {
    share = await fetchShare(id);
  } on Object catch (error) {
    messenger.showSnackBar(
      SnackBar(
        content: Text(
          error is HttpException
              ? error.message
              : 'Could not open the link. Check the connection and try again.',
        ),
      ),
    );
    return null;
  }
  if (!context.mounted) return null;
  if (studyFileKinds.contains(share.kind)) {
    final ({Study study, int skipped}) found;
    try {
      found = readStudy(repository, jsonEncode(share.body));
    } on FormatException {
      messenger.showSnackBar(
        const SnackBar(content: Text('That is not a Branded 4 Life study.')),
      );
      return null;
    }
    await offerStudy(
      context,
      userData: userData,
      settings: settings,
      found: found,
    );
    return null;
  }
  // A teaching someone had checked (web/src/rooms/pages/Check.svelte).
  if (share.kind == 'check') {
    if (share.body case {'claims': final List<Object?> claims}) {
      return Navigator.of(context).push<Passage>(
        MaterialPageRoute(
          builder: (_) => RoomsPage(
            'check',
            repository: repository,
            settings: settings,
            userData: userData,
            given: RoomGiven(claims: claims),
          ),
        ),
      );
    }
  }
  // A study wall or a prayer, in the room it was made in.
  final RoomGiven? given = switch ((share.kind, share.body)) {
    ('wall', final Map<String, Object?> wall) => RoomGiven(
      wall: {'title': share.title, 'wall': wall},
    ),
    ('prayer', {'text': final String text}) => RoomGiven(
      prayer: {'title': share.title, 'text': text},
    ),
    _ => null,
  };
  if (given != null) {
    return Navigator.of(context).push<Passage>(
      MaterialPageRoute(
        builder: (_) => RoomsPage(
          given.wall == null ? 'tap' : 'wall',
          repository: repository,
          settings: settings,
          userData: userData,
          given: given,
        ),
      ),
    );
  }
  return Navigator.of(context).push<Passage>(
    MaterialPageRoute(
      builder: (_) => SharedLinkScreen(
        repository: repository,
        settings: settings,
        id: id,
        share: share,
      ),
    ),
  );
}

String _about(UserData userData, Study study, int skipped) {
  final count = study.entries.length;
  final places = count == 1 ? '1 place' : '$count places';
  final lines = <String>[];
  switch (study.kind) {
    case StudyKind.list:
      final exists = userData.lists().any((each) => each.name == study.title);
      lines.add(
        exists
            ? '$places for the reading list you already have with this name. '
                  'Only places it lacks are added.'
            : '$places, as a new reading list.',
      );
    case StudyKind.notes:
      lines.add(
        '$places with notes or highlights, in a folder called '
        '"${study.title}". Verses where you already wrote a note keep your '
        'note.',
      );
    case StudyKind.plan:
      lines.add(
        'A reading plan of ${study.entries.length} chapters over ${study.days} '
        'days. It is added to your plans and shown on Today.',
      );
  }
  if (skipped > 0) {
    lines.add(
      '${skipped == 1 ? '1 place is' : '$skipped places are'} in a book this '
      'version does not have, and will be left out.',
    );
  }
  return lines.join('\n\n');
}

String _done(Study study, StudyAdded added) {
  final many = added.added == 1 ? '1 place' : '${added.added} places';
  return switch (study.kind) {
    StudyKind.list =>
      added.added == 0
          ? 'Nothing new: "${added.where}" had all of it.'
          : 'Added $many to "${added.where}".',
    StudyKind.notes =>
      added.kept > 0
          ? 'Added $many to the folder "${added.where}". '
                '${added.kept} kept your own notes.'
          : 'Added $many to the folder "${added.where}".',
    StudyKind.plan =>
      added.added == 0
          ? 'You already have "${added.where}". It is on Today.'
          : '"${added.where}" is added and shown on Today.',
  };
}
