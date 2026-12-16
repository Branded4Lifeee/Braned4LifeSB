// Daily devotionals: one a day for everyone, written by Siege from the day's
// passage, checked like every answer, and kept in the bucket at
// devotionals/<language>/<day>.json, so it is written once and read by all.
// The passages run in a fixed order through the year (dayOfYear).

/** The day's passage, in order through the year: well-loved passages from the whole Bible. */
export const PASSAGES = [
  'Genesis 1:1-5', 'Psalm 23', 'John 1:1-14', 'Matthew 5:1-12', 'Isaiah 40:28-31', 'Romans 8:28-39', 'Philippians 4:4-9', 'Proverbs 3:1-8',
  'Lamentations 3:19-26', 'Psalm 46', 'Matthew 6:25-34', 'John 15:1-11', 'Hebrews 11:1-6', 'Joshua 1:1-9', 'Psalm 139:1-14', 'Micah 6:6-8',
  '1 Corinthians 13', 'Romans 12:1-2', 'Ephesians 2:1-10', 'Isaiah 53:3-6', 'Luke 15:11-24', 'John 3:16-21', 'Psalm 51:1-12', 'Matthew 11:25-30',
  'Galatians 5:16-26', 'James 1:2-8', 'Psalm 121', 'Colossians 3:12-17', '2 Corinthians 4:16-18', 'John 14:1-7', 'Psalm 103:1-14', 'Exodus 3:1-12',
  'Isaiah 43:1-7', 'Matthew 14:22-33', 'Psalm 27:1-5', 'Romans 5:1-8', 'Hebrews 12:1-3', '1 John 4:7-12', 'Deuteronomy 6:4-9', 'Psalm 1',
  'Luke 10:38-42', 'John 11:17-27', 'Philippians 2:1-11', 'Psalm 91:1-6', 'Habakkuk 3:17-19', '1 Peter 5:6-11', 'Mark 4:35-41', 'Psalm 34:1-10',
  'Ecclesiastes 3:1-8', 'Luke 1:46-55', 'Ruth 1:15-18', 'John 10:7-15', 'Psalm 62:1-8', 'Romans 15:13', '2 Timothy 1:6-10', 'Isaiah 41:10-13',
  'Matthew 28:16-20', 'Psalm 37:1-7', 'Acts 2:42-47', 'Zephaniah 3:14-17', 'John 6:35-40', 'Psalm 40:1-5', '1 Thessalonians 5:16-24', 'Genesis 50:15-21',
  'Matthew 7:7-12', 'Psalm 16', 'Jeremiah 29:11-14', 'Luke 18:9-14', 'Ephesians 3:14-21', 'Psalm 84', 'John 13:1-15', 'Nehemiah 8:9-12',
  'Hebrews 4:14-16', 'Psalm 8', 'Mark 10:13-16', 'Isaiah 55:6-11', 'John 21:15-19', 'Psalm 32:1-7', 'Romans 10:9-13', 'Daniel 3:16-18',
  '1 Samuel 16:6-13', 'Psalm 145:13-21', 'Luke 5:1-11', 'Galatians 6:7-10', '2 Corinthians 12:7-10', 'Psalm 42', 'Matthew 18:21-35', 'Isaiah 9:2-7',
  'John 20:24-29', 'Psalm 100', '1 Kings 19:9-13', 'Colossians 1:15-20', 'Luke 24:13-35', 'Psalm 130', 'Ephesians 6:10-18', 'Proverbs 16:1-9',
  'Mark 12:28-34', 'Psalm 19:1-14', 'Revelation 21:1-5', 'James 3:1-12', 'John 4:7-26', 'Psalm 73:21-28', 'Hebrews 13:1-8', 'Esther 4:12-17',
  'Matthew 25:31-40', 'Psalm 90:1-12', 'Philippians 3:7-14', 'Isaiah 6:1-8', '1 Corinthians 15:50-58', 'Psalm 116:1-9', 'Luke 12:13-21', 'Romans 8:18-27',
  'John 17:20-26', 'Psalm 4', 'Jonah 2', 'Acts 16:25-34', 'Psalm 63:1-8', '2 Peter 1:3-8', 'Matthew 13:44-46', 'Psalm 136:1-9',
];

/** Days since 1 January of [day]'s year, 0 for 1 January. */
export function dayOfYear(day: string): number {
  const [y, m, d] = day.split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 1)) / 86400000);
}

export const passageFor = (day: string) => PASSAGES[dayOfYear(day) % PASSAGES.length];

const LANGUAGE_NAMES: Record<string, string> = { en: 'English', es: 'Spanish', de: 'German', fr: 'French', it: 'Italian', vi: 'Vietnamese' };

/** What a devotional asks for, after Siege's system prompt. */
export function devotionalNote(day: string, lang: string): string {
  return [
    `Answer in ${LANGUAGE_NAMES[lang] ?? 'English'}. Today is ${day}.`,
    `TASK: write today's devotional for the Branded 4 Life Bible app, read by everyone who opens the app today. The passage is ${passageFor(day)}.`,
    'First read the passage with get_passage, and check study_notes or original_words where a word carries the meaning. Then write, warm and plain, for an ordinary believer on an ordinary day.',
    'Use exactly this shape:',
    '## A short title (three to seven words, the title itself as the heading text)',
    'One or two key verses of the passage as [[q:...]] on their own line.',
    'A reflection of about 180 to 260 words in short paragraphs: what the passage says, what it shows about God, and how it meets real life today. Mark interpretation as such.',
    '## Pray',
    'A short prayer of three to five sentences, in the first person.',
    '## Ask yourself',
    'Two short questions as a "- " list.',
    'Do not add a NEXT line, any other sections, or anything after the questions.',
  ].join('\n');
}

export interface Devotional {
  day: string;
  lang: string;
  passage: string;
  title: string;
  text: string;
  credits: string[];
  made: number;
}

/** The title from the first heading, and the text without it. */
export function splitTitle(text: string): { title: string; body: string } {
  const m = /^\s*#{1,3}\s*(.+)\n/.exec(text);
  if (!m) return { title: '', body: text.trim() };
  return { title: m[1].replace(/\*\*/g, '').trim(), body: text.slice(m[0].length).trim() };
}
