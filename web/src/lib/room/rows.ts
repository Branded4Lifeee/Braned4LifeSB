// What the screening room shows: every page as a poster, in rows, and the
// buttons that narrow the rows down. tests/room.test.ts checks that every page
// of the jump menu (menu.ts) is in a row and has a picture of its own.
import { msg } from '../i18n/msg';
import { at } from '../base';
import { PAGES } from '../menu';

export const CHANNELS: { key: string; title: string; rows: string[] }[] = [
  { key: 'all', title: msg('row|Everything'), rows: [] },
  { key: 'watch', title: msg('Watch'), rows: ['watch', 'daily'] },
  { key: 'listen', title: msg('Listen'), rows: ['listen', 'night', 'heart'] },
  { key: 'pray', title: msg('Pray'), rows: ['pray', 'moment', 'sober'] },
  { key: 'study', title: msg('Study'), rows: ['siege', 'ideas', 'words', 'plans', 'bible'] },
  { key: 'places', title: msg('Places'), rows: ['map', 'time', 'then', 'lost'] },
  { key: 'people', title: msg('People'), rows: ['family', 'together', 'church', 'you'] },
];
CHANNELS[0].rows = CHANNELS.flatMap((c) => c.rows);

export interface Row {
  title: string;
  pages: string[];
}
export const ROWS: Record<string, Row> = {
  watch: { title: msg('Pictures and films'), pages: ['sight/films', 'sight/paintings', 'listen/clip', 'sight/then'] },
  daily: { title: msg('Today'), pages: ['today', 'light', 'feasts', 'daily/begin', 'daily/deed', 'listen/drop'] },
  listen: { title: msg('Listen'), pages: ['radio', 'sight/scenes', 'sight/psalms', 'listen/commute', 'listen/workout', 'listen/beats', 'listen/echo', 'listen/original', 'listen/hymns'] },
  night: { title: msg('For the night'), pages: ['now/night', 'listen/sleep', 'listen/whisper', 'listen/theater'] },
  pray: { title: msg('Pray'), pages: ['prayer', 'prayerbook', 'journal', 'listen/pray', 'life/letters', 'life/answered', 'life/walkpray', 'life/fast', 'now/thanks'] },
  moment: { title: msg('For this moment'), pages: ['guide', 'now/sos', 'now/breathe', 'now/burn', 'now/talk', 'now/rest', 'listen/battle', 'life/grief', 'life/freedom', 'life/swap', 'life/sabbath'] },
  sober: { title: msg('The sober road'), pages: ['sober/ride', 'sober/partner', 'sober/year', 'sober/miles', 'sober/slip', 'sober/strong', 'sober/meet', 'sober/log', 'sober/loved'] },
  heart: { title: msg('Memorize it'), pages: ['heart/tracks', 'heart/drills', 'heart/twelve', 'heart/chapter', 'heart/meaning', 'heart/slips', 'heart/myvoice', 'heart/reciting', 'heart/fade', 'heart/helmet'] },
  siege: { title: msg('Ask Siege'), pages: ['siege', 'page/witness', 'page/detective', 'listen/minute', 'daily/teach'] },
  ideas: { title: msg('What it means'), pages: ['guides', 'topics', 'articles', 'connect', 'connections', 'page/thread', 'page/claims', 'page/josephus', 'daily/around', 'daily/check', 'make/wall', 'world/prophecy', 'discover/lost', 'discover/cost'] },
  words: { title: msg('The first words'), pages: ['dictionary', 'learn', 'aramaic', 'variants', 'quotes', 'discover/word', 'discover/names', 'discover/acrostics', 'page/untranslatable', 'page/puns', 'page/families', 'page/travel'] },
  plans: { title: msg('Learn and keep'), pages: ['plans', 'paths', 'packs', 'memory', 'daily/house', 'life/first', 'life/money', 'life/hand'] },
  bible: { title: msg('The Bible'), pages: ['read', 'library', 'shelf', 'search', 'kinds', 'glance', 'compare', 'retold', 'page/gospels', 'page/chats', 'page/letters', 'page/canon'] },
  map: { title: msg('Places'), pages: ['maps', 'world/stand', 'world/ark', 'world/road', 'world/temples', 'world/battles', 'world/walk', 'discover/city'] },
  time: { title: msg('Kings and empires'), pages: ['timeline', 'charts', 'world/kings', 'world/tide', 'world/silent', 'world/meanwhile', 'world/week', 'world/knew', 'discover/history'] },
  then: { title: msg('Daily life then'), pages: ['world/day', 'world/kitchen', 'world/seasons', 'world/sky', 'world/found', 'listen/instruments'] },
  lost: { title: msg('Lost books'), pages: ['world/vault', 'world/descent'] },
  family: { title: msg('Family'), pages: ['stories', 'games', 'home/altar', 'home/tonight', 'home/voice', 'home/draw', 'home/school', 'home/youth', 'home/doors', 'life/marriage', 'discover/coloring'] },
  together: { title: msg('Together'), pages: ['together', 'messages', 'live', 'gallery'] },
  church: { title: msg('Church and sharing'), pages: ['church', 'sermons', 'home/street', 'home/kit', 'make/print', 'make/tap', 'home/card', 'discover/stickers'] },
  you: { title: msg('Yours'), pages: ['mine', 'studies', 'notebook', 'recap', 'page/look', 'settings', 'discover/iphone', 'about', 'privacy', 'terms'] },
};

// Each page's picture: d is an engraving (its number), p a painting and t an
// old photograph (their numbers in public/pictures).
export const PICTURE: Record<string, string> = {
  'today': 'd63',
  'light': 'p437611',
  'feasts': 'd62',
  'daily/begin': 'p437403',
  'daily/deed': 'p436302',
  'listen/drop': 't05669',
  'read': 'p702752',
  'library': 'd36',
  'shelf': 't15645',
  'search': 'd99',
  'kinds': 'p435962',
  'glance': 'p458971',
  'compare': 'p437213',
  'retold': 'p436453',
  'page/gospels': 'd92',
  'page/chats': 'd78',
  'page/letters': 'd94',
  'page/canon': 'd22',
  'dictionary': 'd35',
  'learn': 'd21',
  'aramaic': 'd70',
  'variants': 'd54',
  'quotes': 'p437736',
  'discover/word': 'd12',
  'discover/names': 'p436643',
  'discover/acrostics': 'd6',
  'page/untranslatable': 'd68',
  'page/puns': 'd11',
  'page/families': 't06704',
  'page/travel': 'd56',
  'guides': 'd51',
  'topics': 'd65',
  'articles': 'd18',
  'connect': 'd71',
  'connections': 'd67',
  'page/thread': 'd2',
  'page/claims': 'd66',
  'page/josephus': 'd38',
  'daily/around': 'p436034',
  'daily/check': 'd42',
  'world/prophecy': 'd47',
  'discover/lost': 'd48',
  'discover/cost': 'p436301',
  'siege': 'd72',
  'page/witness': 'p437986',
  'page/detective': 'd10',
  'listen/minute': 't00040',
  'daily/teach': 'd13',
  'plans': 'd59',
  'paths': 't00838',
  'packs': 'd9',
  'memory': 'd4',
  'daily/house': 'p435899',
  'life/first': 'p435755',
  'life/money': 'd80',
  'life/hand': 'd49',
  'maps': 't06729',
  'world/stand': 't06882',
  'world/ark': 'd30',
  'world/road': 't01377',
  'world/temples': 't05899',
  'world/battles': 'd33',
  'world/walk': 't01504',
  'discover/city': 't07477',
  'sight/then': 't07485',
  'timeline': 't13205',
  'charts': 'd17',
  'world/kings': 'p435769',
  'world/tide': 't07380',
  'world/silent': 't06980',
  'world/meanwhile': 't03838',
  'world/week': 'd88',
  'world/knew': 'd85',
  'discover/history': 't07385',
  'world/day': 't05406',
  'world/kitchen': 't18967',
  'world/seasons': 't02971',
  'world/sky': 'd58',
  'world/found': 't00922',
  'listen/instruments': 'd31',
  'world/vault': 't05079',
  'world/descent': 'd100',
  'sight/films': 'p436205',
  'sight/paintings': 'p436572',
  'listen/clip': 'p13200',
  'radio': 't07042',
  'listen/commute': 't05367',
  'listen/workout': 'd32',
  'listen/beats': 't03691',
  'listen/echo': 't02193',
  'listen/original': 't07246',
  'listen/hymns': 'p436571',
  'now/night': 'd46',
  'listen/sleep': 'd64',
  'listen/whisper': 'p13199',
  'listen/theater': 'd57',
  'prayer': 'd84',
  'prayerbook': 'p437371',
  'journal': 'd53',
  'listen/pray': 'd83',
  'life/letters': 'd44',
  'life/answered': 'p435671',
  'life/walkpray': 't02601',
  'life/fast': 'p437157',
  'now/thanks': 'p437821',
  'guide': 't04001',
  'now/sos': 'd45',
  'now/breathe': 't04248',
  'now/burn': 'd97',
  'now/talk': 'p437414',
  'now/rest': 'd79',
  'listen/battle': 'd25',
  'life/grief': 'd90',
  'life/freedom': 'p437777',
  'life/swap': 'd74',
  'life/sabbath': 't00063',
  'sober/ride': 'd14',
  'sober/partner': 'd7',
  'sober/year': 'd19',
  'sober/miles': 'd69',
  'sober/slip': 'd86',
  'sober/strong': 'd81',
  'sober/meet': 'd77',
  'sober/log': 'd50',
  'sober/loved': 'd75',
  'stories': 'p437820',
  'home/altar': 'p437034',
  'home/tonight': 'p437849',
  'home/voice': 'd28',
  'home/draw': 't01737',
  'home/school': 'p436035',
  'home/youth': 'd55',
  'home/doors': 'p435724',
  'life/marriage': 'p436801',
  'discover/coloring': 'd15',
  'games': 'd52',
  'together': 'p459131',
  'messages': 't04073',
  'live': 'd82',
  'gallery': 'd29',
  'church': 'd95',
  'sermons': 'd96',
  'home/street': 't09034',
  'home/kit': 'd5',
  'home/card': 'p436096',
  'discover/stickers': 'p435817',
  'mine': 'p441971',
  'studies': 'p437333',
  'notebook': 'd37',
  'recap': 't10178',
  'page/look': 'p436416',
  'settings': 'd1',
  'discover/iphone': 't05938',
  'about': 't07068',
  'privacy': 'd91',
  'terms': 'd26',
  'sight/scenes': 'p436176',
  'sight/psalms': 't05252',
  'make/wall': 'p435776',
  'make/print': 'p459055',
  'make/tap': 'p441229',
  'heart/tracks': 'd16',
  'heart/drills': 'd23',
  'heart/twelve': 'd24',
  'heart/chapter': 'd27',
  'heart/meaning': 'd34',
  'heart/slips': 'd43',
  'heart/myvoice': 'd76',
  'heart/reciting': 'd87',
  'heart/fade': 'd89',
  'heart/helmet': 'p12569',
};

/** Books as posters, by their English names. The books not here are under "All books". */
export const SHELVES: { title: string; books: [string, string][] }[] = [
  { title: msg('The four Gospels, and after'), books: [['Matthew', 'd63'], ['Mark', 'p436176'], ['Luke', 'p436966'], ['John', 'p702752'], ['Acts', 'd95']] },
  { title: msg('How it began'), books: [['Genesis', 'p458971'], ['Exodus', 'p436205'], ['Leviticus', 't06490'], ['Numbers', 't01953'], ['Deuteronomy', 'p13200']] },
  { title: msg('Judges, kings and exiles'), books: [['Joshua', 'd20'], ['Judges', 'p436603'], ['Ruth', 't10178'], ['1 Samuel', 'd31'], ['2 Samuel', 'd35'], ['1 Kings', 'p435769'], ['2 Kings', 'd41'], ['1 Chronicles', 'd33'], ['2 Chronicles', 't05079'], ['Ezra', 't07485'], ['Nehemiah', 't07477'], ['Esther', 'p436453']] },
  { title: msg('Songs and wisdom'), books: [['Job', 't15645'], ['Psalms', 't05669'], ['Proverbs', 'd36'], ['Ecclesiastes', 't01737'], ['Song', 't12776']] },
  { title: msg('The prophets'), books: [['Isaiah', 'd44'], ['Jeremiah', 'd46'], ['Lamentations', 't05899'], ['Ezekiel', 'd48'], ['Daniel', 'd52'], ['Hosea', 't02971'], ['Joel', 't22417'], ['Amos', 'd53'], ['Obadiah', 't06882'], ['Jonah', 'd54'], ['Micah', 't00971'], ['Nahum', 't16226'], ['Habakkuk', 't07380'], ['Zephaniah', 't06142'], ['Haggai', 'd38'], ['Zechariah', 'd69'], ['Malachi', 'p435671']] },
  { title: msg('Letters'), books: [['Romans', 'd98'], ['1 Corinthians', 'd97'], ['2 Corinthians', 't04001'], ['Galatians', 'd86'], ['Ephesians', 't05600'], ['Philippians', 'p437777'], ['Colossians', 't02193'], ['1 Thessalonians', 'd93'], ['2 Thessalonians', 'd92'], ['1 Timothy', 'd65'], ['2 Timothy', 'd96'], ['Titus', 't01193'], ['Philemon', 't02601'], ['Hebrews', 'p437815'], ['James', 't05406'], ['1 Peter', 'p441971'], ['2 Peter', 'p437986'], ['1 John', 'p436572'], ['2 John', 'p436801'], ['3 John', 'd66'], ['Jude', 'd3'], ['Revelation', 'd100']] },
  { title: msg('Beyond the 66'), books: [['1 Enoch', 'd4'], ['Jubilees', 'p437897'], ['Tobit', 'p13199'], ['Judith', 't06980'], ['1 Maccabees', 't05523'], ['2 Maccabees', 'd56'], ['Sirach', 'd61'], ['Wisdom of Solomon', 'd37'], ['Baruch', 't07385'], ['Psalm 151', 't05252']] },
];

// These engravings are kept only at the larger size (art.json).
const HERO = new Set(['6', '15', '31', '36', '38', '44', '46', '52', '57', '58', '59', '61', '63', '64', '68', '69', '75', '78', '82', '84', '88', '91', '92', '93']);

/** Where a picture is. Small ones are for posters. */
export function picture(id: string, large = false): string {
  const n = id.slice(1);
  if (id[0] === 'd') return at(large ? `data/pictures/art/${n.padStart(3, '0')}.webp` : `data/art/${HERO.has(n) ? 'hero' : 'thumb'}/${n.padStart(3, '0')}.webp`);
  return at(`pictures/${id[0] === 'p' ? 'painting' : 'then'}-${n}${large ? '' : '-s'}.webp`);
}

// Two pages the jump menu does not name.
const MORE = [
  { view: 'messages', title: msg('Messages') },
  { view: 'live', title: msg('Live together') },
];
export const pageOf = (view: string): { view: string; title: string } | undefined => PAGES.find((p) => p.view === view) ?? MORE.find((p) => p.view === view);

/** Up to eight pages that go well with one: its own row first, then the rows beside it. */
export function beside(view: string): string[] {
  const channel = CHANNELS.slice(1).find((c) => c.rows.some((r) => ROWS[r].pages.includes(view)));
  if (!channel) return [];
  const own = channel.rows.find((r) => ROWS[r].pages.includes(view))!;
  const near = ROWS[own].pages;
  const from = near.indexOf(view);
  const rest = channel.rows.filter((r) => r !== own).flatMap((r) => ROWS[r].pages);
  return [...near.slice(from + 1), ...near.slice(0, from), ...rest].filter((v) => v !== 'read').slice(0, 8);
}
