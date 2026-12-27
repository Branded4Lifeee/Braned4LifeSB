/// Who can read to you.
enum VoiceKind {
  /// The phone's own speech, which works for everything without a download.
  phone,

  /// A person's recording.
  person,

  /// Made ahead of time by a speech engine and downloaded.
  computer,
}

class Voice {
  const Voice(this.id, this.name, this.kind, this.about);

  /// Also names the files and the release they come from.
  final String id;
  final String name;
  final VoiceKind kind;
  final String about;

  static const phone = Voice(
    'phone',
    'Phone voice',
    VoiceKind.phone,
    'Your phone reads every book, with nothing to download.',
  );
  static const barry = Voice(
    'hays',
    'Barry Hays',
    VoiceKind.person,
    "A person's recording of the 66 books.",
  );
  static const bob = Voice(
    'souer',
    'Bob Souer',
    VoiceKind.person,
    "A person's recording of the 66 books.",
  );
  static const jordan = Voice(
    'gilbert',
    'Jordan Gilbert',
    VoiceKind.person,
    "A person's recording of the 66 books.",
  );
  static const hannah = Voice(
    'af_heart',
    'Hannah',
    VoiceKind.computer,
    'A computer voice, American. Reads every book.',
  );
  static const bella = Voice(
    'af_bella',
    'Bella',
    VoiceKind.computer,
    'A computer voice, American. Reads every book.',
  );
  static const emma = Voice(
    'bf_emma',
    'Emma',
    VoiceKind.computer,
    'A computer voice, British. Reads every book.',
  );

  /// Everyone who speaks has a voice of their own, in the [castBooks].
  static const cast = Voice(
    'cast',
    'Full cast',
    VoiceKind.computer,
    'Computer voices, a different one for each person. Mark for now; Barry '
        'Hays reads the other books.',
  );

  /// Stands in for the men where there is no recording of them.
  static const michael = Voice(
    'am_michael',
    'Michael',
    VoiceKind.computer,
    'A computer voice, American.',
  );

  /// Only for whisper mode, so it is not among the choices.
  static const whisper = Voice(
    'af_nicole',
    'A whisper',
    VoiceKind.computer,
    '',
  );

  /// The voices to choose from. The phone's own is last: it sounds like a
  /// machine.
  static const choices = [barry, bob, jordan, cast, hannah, bella, emma, phone];

  static Voice byId(String? id) =>
      choices.firstWhere((voice) => voice.id == id, orElse: () => phone);

  /// Who actually reads the book with [code] when this voice is chosen.
  Voice forBook(String code) {
    if (id == cast.id) {
      return castBooks.contains(code) ? this : barry.forBook(code);
    }
    if (kind == VoiceKind.phone) return this;
    if (kind == VoiceKind.person && recordedBooks.containsKey(code))
      return this;
    final first = kind == VoiceKind.person ? michael : this;
    return [first, michael, emma, bella, hannah].firstWhere(
      (voice) =>
          !(unmade[voice.id]?.contains(code) ?? false) &&
          (voice.id != michael.id || !recordedBooks.containsKey(code)),
      orElse: () => first,
    );
  }
}

/// Books each computer voice has not recorded yet (UNMADE in
/// web/src/lib/listen.svelte.ts).
final unmade = {
  for (final (id, codes) in [
    (
      'am_michael',
      'HERM DIOGN GTHOM GMARY GJUD SJAS STRAN GPET EGER2 P5575 SMARK '
          'PROTJ PSMAT NATMA JOSEP INFTA INFTB ATHOM CTHOM MBART ATHAD AJOHN '
          'AXANT VPAUL TAB1 TAB2 ZOSIM APMOS APETE AJ01 AJ02 AJ03 AJ04 AJ05 '
          'AJ07 AJ08 AJ09 AJ10 AJ11 AJ12 AJ13 AJ14 AJ15 AJ16 AJ19 AJ20 BJ00 '
          'BJ01 BJ02 BJ05 BJ06 BJ07 AP01 AP02 VITA ',
    ),
    (
      'bf_emma',
      'NATMA JOSEP INFTA INFTB APEPA ATHEC ABARN APHIL AANDR ATHOM CTHOM '
          'MBART ATHAD AJOHN AXANT TAB1 TAB2 ZOSIM APMOS AJNPK GHEB GEBI '
          'PISTI AJ02 AJ03 AJ04 AJ05 AJ07 AJ08 AJ09 AJ12 AJ13 AJ14 AJ15 AJ16 '
          'BJ02 BJ03 BJ04 BJ05 BJ06 VITA ',
    ),
    (
      'af_bella',
      'PSMAT NATMA JOSEP INFTA INFTB NJOSA AVENG APEPA ATHEC ABARN APHIL '
          'AANDR ATHOM CTHOM MBART ATHAD AJOHN AXANT EPAPO 3COR AJNPK GHEB '
          'GEBI PISTI AJ01 AJ02 AJ03 AJ04 AJ05 AJ06 AJ07 AJ08 AJ09 AJ10 AJ11 '
          'AJ12 AJ13 AJ14 AJ15 AJ16 AJ17 AJ18 BJ03 BJ04 BJ05 BJ06 BJ07 AP01 '
          'AP02 VITA ',
    ),
    (
      'af_heart',
      'PSMAT NATMA JOSEP INFTA INFTB DORMJ PASSM APILA APILB DESCG APILL '
          'AVENG APEPA ATHEC ABARN APHIL AANDR ATHOM CTHOM MBART ATHAD AJOHN '
          'AXANT VPAUL TAB1 TAB2 ZOSIM APMOS APETE PISTI AJ02 AJ03 AJ04 AJ05 '
          'AJ06 AJ07 AJ08 AJ09 AJ10 AJ11 AJ12 AJ13 AJ14 AJ15 AJ16 AJ17 AJ18 '
          'AJ19 AJ20 BJ00 BJ01 BJ02 BJ03 BJ07 AP01 AP02 VITA ',
    ),
  ])
    id: codes.trim().split(' ').toSet(),
};

/// The books the cast reads, as published by the workflow "Cast".
const castBooks = {'MRK'};

/// The books people have recorded, in their order, with the short names the
/// recordings use for them.
const recordedBooks = {
  'GEN': 'Gen', 'EXO': 'Exo', 'LEV': 'Lev', 'NUM': 'Num', 'DEU': 'Deu', //
  'JOS': 'Jos', 'JDG': 'Jdg', 'RUT': 'Rut', '1SA': '1Sa', '2SA': '2Sa',
  '1KI': '1Ki', '2KI': '2Ki', '1CH': '1Ch', '2CH': '2Ch', 'EZR': 'Ezr',
  'NEH': 'Neh', 'EST': 'Est', 'JOB': 'Job', 'PSA': 'Psa', 'PRO': 'Pro',
  'ECC': 'Ecc', 'SNG': 'Sng', 'ISA': 'Isa', 'JER': 'Jer', 'LAM': 'Lam',
  'EZK': 'Ezk', 'DAN': 'Dan', 'HOS': 'Hos', 'JOL': 'Jol', 'AMO': 'Amo',
  'OBA': 'Oba', 'JON': 'Jon', 'MIC': 'Mic', 'NAM': 'Nam', 'HAB': 'Hab',
  'ZEP': 'Zep', 'HAG': 'Hag', 'ZEC': 'Zec', 'MAL': 'Mal', 'MAT': 'Mat',
  'MRK': 'Mrk', 'LUK': 'Luk', 'JHN': 'Jhn', 'ACT': 'Act', 'ROM': 'Rom',
  '1CO': '1Co', '2CO': '2Co', 'GAL': 'Gal', 'EPH': 'Eph', 'PHP': 'Php',
  'COL': 'Col', '1TH': '1Th', '2TH': '2Th', '1TI': '1Ti', '2TI': '2Ti',
  'TIT': 'Tts', 'PHM': 'Phm', 'HEB': 'Heb', 'JAS': 'Jas', '1PE': '1Pe',
  '2PE': '2Pe', '1JN': '1Jn', '2JN': '2Jn', '3JN': '3Jn', 'JUD': 'Jud',
  'REV': 'Rev',
};

/// Where a person's recording of a chapter is kept. The recordings are in the
/// public domain.
Uri recordingAddress(Voice voice, String code, int chapter) {
  final number = recordedBooks.keys.toList().indexOf(code) + 1;
  final end = switch (voice.id) {
    'hays' => '_H',
    'gilbert' => '_G',
    _ => '',
  };
  String pad(int value, int width) => '$value'.padLeft(width, '0');
  return Uri.parse(
    'https://openbible.com/audio/${voice.id}/BSB_${pad(number, 2)}_'
    '${recordedBooks[code]}_${pad(chapter, 3)}$end.mp3',
  );
}
