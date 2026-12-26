/// What the screening room shows: every page as a poster, in rows, and the
/// buttons that narrow the rows down. The website has the same list in
/// web/src/lib/room/rows.ts. test/room_test.dart checks that every page is in
/// a row, has a picture of its own and opens.
library;

import '../i18n/i18n.dart';

/// One page: where it is, its name, its picture (see picture.dart) and other
/// words people may look for it by.
typedef RoomPage = ({String view, String title, String picture, String also});

RoomPage _p(String view, String title, String picture, [String also = '']) =>
    (view: view, title: title, picture: picture, also: also);

typedef RoomRow = ({String key, String title, List<RoomPage> pages});

final roomRows = <RoomRow>[
  (
    key: 'watch',
    title: msg('Pictures and films'),
    pages: [
      _p('sight/films', msg('Word films'), 'p436205', 'video movie watch genesis flood red sea jericho resurrection'),
      _p('sight/paintings', msg('Walk the painting'), 'p436572', 'art museum gallery caravaggio rembrandt el greco masterpiece'),
      _p('listen/clip', msg('Clip that'), 'p13200', 'share video reel shorts story tiktok instagram audio'),
      _p('sight/then', msg('Then and now'), 't07485', 'photographs photos old holy land jerusalem galilee matson history'),
    ],
  ),
  (
    key: 'daily',
    title: msg('Today'),
    pages: [
      _p('today', msg('Today'), 'd63', 'home start verse of the day'),
      _p('light', msg('Daily Light'), 'p437611', 'devotional morning evening'),
      _p('feasts', msg('Feasts and seasons'), 'd62', 'calendar holidays easter passover'),
      _p('daily/begin', msg('Start my day'), 'p437403', 'morning routine session hands free devotion quiet time'),
      _p('daily/deed', msg('Do one thing'), 'p436302', 'action apply obey challenge serve evening'),
      _p('listen/drop', msg('Daily drop'), 't05669', 'podcast episode devotional morning audio'),
    ],
  ),
  (
    key: 'listen',
    title: msg('Listen'),
    pages: [
      _p('radio', msg('Christian radio'), 't07042', 'music worship stations'),
      _p('sight/scenes', msg('Stand inside it'), 'p436176', '3d audio spatial listen headphones storm jericho lions den'),
      _p('sight/psalms', msg('Psalms over music'), 't05252', 'psalm music song calm sleep pray harp 23 91 121'),
      _p('listen/commute', msg('Commute mode'), 't05367', 'drive car bus train travel'),
      _p('listen/workout', msg('Workout Word'), 'd32', 'gym run running walk exercise fitness'),
      _p('listen/beats', msg('Bible beats'), 't03691', 'instrumental lofi lo-fi focus study music'),
      _p('listen/echo', msg('Echo reading'), 't02193', 'repeat memorize speak aloud practice'),
      _p('listen/original', msg('The original first'), 't07246', 'hebrew greek language hear pronounce'),
      _p('listen/hymns', msg('Hymn finder'), 'p436571', 'sing song music worship tune lyrics'),
    ],
  ),
  (
    key: 'night',
    title: msg('For the night'),
    pages: [
      _p('now/night', msg('3 a.m.'), 'd46', 'night sleep insomnia cannot sleep dark'),
      _p('listen/sleep', msg('Sleep psalms'), 'd64', 'night rain bedtime insomnia relax'),
      _p('listen/whisper', msg('Whisper mode'), 'p13199', 'quiet soft asmr night'),
      _p('listen/theater', msg('Bedtime theater'), 'd57', 'kids children story night sleep'),
      _p('listen/alarm', msg('Verse alarm'), 'd39', 'wake morning clock'),
    ],
  ),
  (
    key: 'pray',
    title: msg('Pray'),
    pages: [
      _p('prayer', msg('Daily prayer'), 'd84', 'pray office'),
      _p('prayerbook', msg('Prayer book'), 'p437371', 'pray prayers'),
      _p('journal', msg('Prayer journal'), 'd53', 'pray requests answered'),
      _p('listen/pray', msg('Pray it with me'), 'd83', 'prayer guided lords prayer our father'),
      _p('life/letters', msg('Letters to God'), 'd44', 'write journal future prayer seal'),
      _p('life/answered', msg('Answered prayer sky'), 'p435671', 'answered prayers stars year gratitude'),
      _p('life/walkpray', msg('Prayer walk'), 't02601', 'walk neighborhood street outside'),
      _p('life/fast', msg('Fasting guide'), 'p437157', 'fasting food daniel fast hunger'),
      _p('now/thanks', msg('Thank you jar'), 'p437821', 'gratitude thankful'),
    ],
  ),
  (
    key: 'moment',
    title: msg('For this moment'),
    pages: [
      _p('guide', msg('How are you?'), 't04001', 'feelings anxious sad help'),
      _p('now/sos', msg('Emergency verses'), 'd45', 'afraid angry tempted sad help urgent'),
      _p('now/breathe', msg('Breathe a verse'), 't04248', 'calm anxiety panic breath'),
      _p('now/burn', msg('Burn it'), 'd97', 'let go shame worry fire'),
      _p('now/talk', msg('Before the hard talk'), 'p437414', 'conversation conflict argument'),
      _p('now/rest', msg('Hospital mode'), 'd79', 'sick ill large text bed'),
      _p('listen/battle', msg('Battle cry'), 'd25', 'courage strength fear fight'),
      _p('life/grief', msg('A year of grief'), 'd90', 'death loss mourning funeral bereavement'),
      _p('life/freedom', msg('Freedom path'), 'p437777', 'addiction recovery porn alcohol relapse sober private'),
      _p('life/swap', msg('Habit swap'), 'd74', 'phone addiction scrolling social media habit screen time'),
      _p('life/sabbath', msg('Sabbath switch'), 't00063', 'rest quiet screen time sunday'),
    ],
  ),
  (
    key: 'sober',
    title: msg('The sober road'),
    pages: [
      _p('sober/ride', msg('Ride it out'), 'd14', 'craving urge temptation relapse urgent help now addiction'),
      _p('sober/partner', msg('Partner check-in'), 'd7', 'accountability sponsor recovery check in shaky good need you'),
      _p('sober/year', msg('The daily walk'), 'd19', 'recovery devotional daily sober addiction reading year'),
      _p('sober/miles', msg('Milestones'), 'd69', 'sober days counter chip coin anniversary recovery'),
      _p('sober/slip', msg('The slip plan'), 'd86', 'relapse plan fell overdose recovery emergency'),
      _p('sober/strong', msg('A letter from you, sober'), 'd81', 'voice recording message to myself recovery'),
      _p('sober/meet', msg('Find a meeting'), 'd77', 'celebrate recovery aa na smart al-anon nar-anon meetings treatment rehab helpline'),
      _p('sober/log', msg('The meeting log'), 'd50', 'court sponsor attendance sheet signature meetings print'),
      _p('sober/loved', msg('For the family'), 'd75', 'family addict alcoholic husband wife son daughter enabling boundaries al-anon'),
    ],
  ),
  (
    key: 'heart',
    title: msg('Memorize it'),
    pages: [
      _p('heart/tracks', msg('Verse tracks'), 'd16', 'music song beat rap spoken word loop memorize memory verse'),
      _p('heart/drills', msg('Road drills'), 'd23', 'hands free car driving recite test voice memorize'),
      _p('heart/twelve', msg('Twelve verses for the fight'), 'd24', 'anger fear lust pride despair shame worry lonely twelve weeks'),
      _p('heart/chapter', msg('A whole chapter'), 'd27', 'psalm 23 romans 8 john 15 memorize chapter long'),
      _p('heart/meaning', msg('Meaning first'), 'd34', 'understand explain question verse siege'),
      _p('heart/slips', msg('Where you slip'), 'd43', 'mistakes missed words practice weak'),
      _p('heart/myvoice', msg('Your voice, on loop'), 'd76', 'record myself loop repeat car'),
      _p('heart/reciting', msg('Say it to a person'), 'd87', 'recite call phone friend listen follow'),
      _p('heart/fade', msg('The missing word'), 'd89', 'blank words disappear widget home screen'),
      _p('heart/helmet', msg('Ride mode'), 'p12569', 'motorcycle biker helmet headset bluetooth gloves car truck radio'),
    ],
  ),
  (
    key: 'dads',
    title: msg('Kids and dads'),
    pages: [
      _p('dads/shelf', msg('Dad’s shelf'), 'p435580', 'record bedtime story father dad mom kids voice offline'),
      _p('dads/blessing', msg('The goodnight blessing'), 'p435619', 'goodnight blessing numbers 6 aaronic bedtime prayer child'),
      _p('dads/away', msg('Dad’s away'), 'p435898', 'trucker soldier deployment prison jail travel away thirty nights'),
      _p('dads/homes', msg('Two homes, one story'), 'p436041', 'divorce separated coparent mom dad custody bedtime'),
      _p('dads/truck', msg('Talk in the truck'), 'p436266', 'drive car questions talk kids teen conversation'),
      _p('dads/builds', msg('Saturday builds'), 'p436504', 'wood craft build birdhouse project saturday hammer'),
      _p('dads/jar', msg('The question jar'), 'p436523', 'children ask hard questions answers god death heaven'),
      _p('dads/both', msg('Learn it together'), 'p436835', 'memory verse child parent week learn'),
      _p('dads/firstbible', msg('First Bible day'), 'p436929', 'first bible gift child dedication ceremony certificate'),
      _p('dads/growing', msg('The growing-up book'), 'p436950', 'baby book memories child drawings yearbook print'),
    ],
  ),
  (
    key: 'easy',
    title: msg('Easy for everyone'),
    pages: [
      _p('easy/onebutton', msg('The one-button Bible'), 'p437217', 'blind elder voice hands easy big button speak listen'),
      _p('easy/pictures', msg('The picture menu'), 'p437739', 'cannot read picture icons talking menu'),
      _p('easy/setup', msg('Set it up for mom'), 'p437871', 'mother father grandparent elder large text setup help phone'),
      _p('easy/booklets', msg('Giant print booklets'), 'p438338', 'nursing home hospital large print booklet psalms print'),
      _p('easy/plain', msg('Plain words'), 'p459000', 'easy simple summary understand plain language'),
    ],
  ),
  (
    key: 'siege',
    title: msg('Ask Siege'),
    pages: [
      _p('siege', msg('Ask Siege'), 'd72', 'question teacher ai'),
      _p('page/witness', msg('Interview the witness'), 'p437986', 'siege ai ask character person talk'),
      _p('page/detective', msg('Verse detective'), 'd10', 'siege ai search forgot what is the verse find'),
      _p('listen/minute', msg('One-minute answer'), 't00040', 'siege question ai ask quick'),
      _p('daily/teach', msg('Teach it back'), 'd13', 'explain retell speak recall test understanding'),
    ],
  ),
  (
    key: 'ideas',
    title: msg('What it means'),
    pages: [
      _p('guides', msg('Book guides'), 'd51', 'introduction author'),
      _p('topics', msg('Topics'), 'd65', 'themes subjects'),
      _p('articles', msg('Themes and people'), 'd18', 'characters encyclopedia'),
      _p('connect', msg('Connections'), 'd71', 'cross references links'),
      _p('connections', msg('Every connection'), 'd67', 'cross references arcs'),
      _p('page/thread', msg('The thread puller'), 'd2', 'siege ai trace theme topic water lamb light'),
      _p('page/claims', msg('Compare the claims'), 'd66', 'thomas judas mary gnostic apocryphal lost gospels'),
      _p('page/josephus', msg('Josephus was there'), 'd38', 'history first century jewish historian antiquities war'),
      _p('daily/around', msg('Read around it'), 'p436034', 'context out of context misquoted verses background'),
      _p('daily/check', msg('Check this teaching'), 'd42', 'fact check false teaching post screenshot meme claim discern'),
      _p('make/wall', msg('Study wall'), 'p435776', 'detective board pin thread string connect corkboard investigation'),
      _p('world/prophecy', msg('Prophecy lines'), 'd47', 'messiah fulfilled prophecies old testament new'),
      _p('discover/lost', msg('Why isn’t this in my Bible?'), 'd48', 'canon apocrypha enoch lost books'),
      _p('discover/cost', msg('What did it cost?'), 'p436301', 'money price denarius shekel talent wage'),
    ],
  ),
  (
    key: 'words',
    title: msg('The first words'),
    pages: [
      _p('dictionary', msg('Dictionary'), 'd35', 'words meaning'),
      _p('learn', msg('Learn Hebrew and Greek'), 'd21', 'original language alphabet'),
      _p('aramaic', msg('Aramaic'), 'd70', 'syriac peshitta'),
      _p('variants', msg('Where the copies differ'), 'd54', 'manuscripts textual'),
      _p('quotes', msg('The Old Testament in the New'), 'p437736', 'quotations'),
      _p('discover/word', msg('Word of the day'), 'd12', 'hebrew greek vocabulary'),
      _p('discover/names', msg('Name decoder'), 'p436643', 'meaning of names'),
      _p('discover/acrostics', msg('Hidden alphabets'), 'd6', 'acrostic psalm 119 letters'),
      _p('page/untranslatable', msg('The untranslatables'), 'd68', 'hesed shalom logos ruach hebrew greek'),
      _p('page/puns', msg('Puns you missed'), 'd11', 'wordplay adam adamah joke humor'),
      _p('page/families', msg('Family of a word'), 't06704', 'root hebrew greek tree shalom amen'),
      _p('page/travel', msg('Translation time travel'), 'd56', 'wycliffe tyndale geneva king james old english history versions'),
    ],
  ),
  (
    key: 'plans',
    title: msg('Learn and keep'),
    pages: [
      _p('plans', msg('Reading plans'), 'd59', 'schedule year'),
      _p('paths', msg('Study paths'), 't00838', 'course lessons'),
      _p('packs', msg('Study packs'), 'd9', 'bundles'),
      _p('memory', msg('Learn by heart'), 'd4', 'memorize memory verses'),
      _p('daily/house', msg('Memory house'), 'p435899', 'memorize memory palace photos rooms by heart'),
      _p('life/first', msg('New believer, 30 days'), 'p435755', 'new christian start beginner baptism'),
      _p('life/money', msg('Money and work'), 'd80', 'budget debt job finances giving'),
      _p('life/hand', msg('Handwriting mode'), 'd49', 'write handwriting stylus copy scribe pen'),
    ],
  ),
  (
    key: 'bible',
    title: msg('The Bible'),
    pages: [
      _p('read', msg('Bible'), 'p702752', 'read chapter text'),
      _p('library', msg('Library'), 'd36', 'books'),
      _p('shelf', msg('Your bookshelf'), 't15645', 'progress read'),
      _p('search', msg('Search'), 'd99', 'find words'),
      _p('kinds', msg('Browse by kind'), 'p435962', 'genre parables psalms'),
      _p('glance', msg('Your Bible at a glance'), 'p458971', 'overview'),
      _p('compare', msg('Side by side'), 'p437213', 'parallel gospels'),
      _p('retold', msg('Told again'), 'p436453', 'josephus retold'),
      _p('page/gospels', msg('Four Gospels at once'), 'd92', 'harmony parallel synoptic split screen matthew mark luke john'),
      _p('page/chats', msg('Chat view'), 'd78', 'text messages nicodemus job conversation bubbles'),
      _p('page/letters', msg('Letters from Paul’s desk'), 'd94', 'epistle mail romans corinthians letter'),
      _p('page/canon', msg('Switch my canon'), 'd22', 'books order tanakh apocrypha deuterocanon tradition'),
    ],
  ),
  (
    key: 'map',
    title: msg('Places'),
    pages: [
      _p('maps', msg('Maps'), 't06729', 'places geography journeys exodus abraham paul travels animated'),
      _p('world/stand', msg('Stand here'), 't06882', 'place history events jerusalem map'),
      _p('world/ark', msg('Follow the ark'), 'd30', 'ark of the covenant journey'),
      _p('world/road', msg('The road of a letter'), 't01377', 'phoebe paul epistle travel'),
      _p('world/temples', msg('The temple through time'), 't05899', 'tabernacle solomon herod floor plan'),
      _p('world/battles', msg('Battle maps'), 'd33', 'war jericho gideon tactics army'),
      _p('world/walk', msg('Walk it for real'), 't01504', 'steps pedometer exercise exodus paul'),
      _p('discover/city', msg('The Bible over my city'), 't07477', 'map distance walk near me'),
    ],
  ),
  (
    key: 'time',
    title: msg('Kings and empires'),
    pages: [
      _p('timeline', msg('Timeline'), 't13205', 'dates history'),
      _p('charts', msg('Charts and family trees'), 'd17', 'genealogy'),
      _p('world/kings', msg('Kings scoreboard'), 'p435769', 'kings of israel judah reign list'),
      _p('world/tide', msg('The tide of empires'), 't07380', 'empires assyria babylon persia rome borders map'),
      _p('world/silent', msg('The 400 silent years'), 't06980', 'intertestamental maccabees josephus hanukkah greek'),
      _p('world/meanwhile', msg('Meanwhile, elsewhere'), 't03838', 'world history china rome greece'),
      _p('world/week', msg('Holy Week, hour by hour'), 'd88', 'easter passion good friday palm sunday timeline live'),
      _p('world/knew', msg('Who knew whom'), 'd85', 'people relationships family connections'),
      _p('discover/history', msg('Today in Bible history'), 't07385', 'dates on this day church'),
    ],
  ),
  (
    key: 'then',
    title: msg('Daily life then'),
    pages: [
      _p('world/day', msg('A day in the life'), 't05406', 'daily life first century role'),
      _p('world/kitchen', msg('Bible kitchen'), 't18967', 'recipes food bread lentil stew cooking'),
      _p('world/seasons', msg('Weather and seasons'), 't02971', 'weather farming calendar harvest months'),
      _p('world/sky', msg('The night sky'), 'd58', 'stars orion pleiades astronomy constellations'),
      _p('world/found', msg('Found in the ground'), 't00922', 'archaeology digs evidence proof stones'),
      _p('listen/instruments', msg('Sound of the shofar'), 'd31', 'horn trumpet harp lyre flute cymbals music'),
    ],
  ),
  (
    key: 'lost',
    title: msg('Lost books'),
    pages: [
      _p('world/vault', msg('The vault of lost books'), 't05079', 'apocrypha gnostic enoch manuscripts found'),
      _p('world/descent', msg('Enoch, a guided descent'), 'd100', 'enoch watchers jude giants'),
    ],
  ),
  (
    key: 'family',
    title: msg('Family'),
    pages: [
      _p('stories', msg('Story books'), 'p437820', 'children pictures'),
      _p('games', msg('Games'), 'd52', 'play puzzle daily drill cards engraving scribe aramaic coins shop themes looks fun'),
      _p('home/altar', msg('Family altar'), 'p437034', 'family devotions worship kids nightly'),
      _p('home/tonight', msg('Grandma reads tonight'), 'p437849', 'grandparents bedtime record story kids family'),
      _p('home/voice', msg('My voice Bible'), 'd28', 'record audio reading voice family'),
      _p('home/draw', msg('Draw the story'), 't01737', 'kids drawing picture book art'),
      _p('home/school', msg('Sunday school in a box'), 'p436035', 'children teacher class lesson craft'),
      _p('home/youth', msg('Youth night kit'), 'd55', 'youth group teenagers icebreaker games'),
      _p('home/doors', msg('Christmas and Easter doors'), 'p435724', 'advent calendar christmas easter lent holiday'),
      _p('life/marriage', msg('Marriage nights'), 'p436801', 'couple husband wife spouse date'),
      _p('discover/coloring', msg('Coloring pages'), 'd15', 'colouring kids draw print paint'),
    ],
  ),
  (
    key: 'together',
    title: msg('Together'),
    pages: [
      _p('together', msg('Together'), 'p459131', 'friends group share room'),
      _p('messages', msg('Messages'), 't04073', 'chat call video'),
      _p('live', msg('Live together'), 'd82', 'room watch'),
      _p('gallery', msg('Public studies'), 'd29', 'gallery community shared studies follow'),
    ],
  ),
  (
    key: 'church',
    title: msg('Church and sharing'),
    pages: [
      _p('church', msg('Church mode'), 'd95', 'order of service projector worship songs'),
      _p('sermons', msg('Sermon notes'), 'd96', 'preach'),
      _p('home/street', msg('Street mode'), 't09034', 'evangelism gospel share witness languages'),
      _p('home/kit', msg('Creator kit'), 'd5', 'sermon series template brand slides church'),
      _p('make/print', msg('Print a Bible book'), 'p459055', 'pdf paper gift dedication margins notes home printer'),
      _p('make/tap', msg('Tap cards'), 'p441229', 'nfc tag qr code sticker business card write'),
      _p('home/card', msg('Verse card for any site'), 'p436096', 'embed widget website html code'),
      _p('discover/stickers', msg('Verse stickers'), 'p435817', 'whatsapp share image'),
    ],
  ),
  (
    key: 'you',
    title: msg('Yours'),
    pages: [
      _p('mine', msg('You'), 'p441971', 'notes highlights bookmarks'),
      _p('app/marks', msg('Notes and highlights'), 'd8', 'bookmark marked saved'),
      _p('app/lists', msg('Reading lists'), 'd60', 'playlist verses'),
      _p('studies', msg('Your studies'), 'p437333'),
      _p('recap', msg('Your year'), 't10178', 'stats summary'),
      _p('page/look', msg('Bible in your colors'), 'p436416', 'theme color photo custom share code'),
      _p('settings', msg('Settings'), 'd1', 'account preferences options sync'),
      _p('app/downloads', msg('Offline downloads'), 'd40', 'no internet voices pictures'),
      _p('app/widgets', msg('Home screen widgets'), 'd41', 'phone'),
      _p('app/access', msg('Accessibility'), 'd73', 'dyslexia large text contrast'),
      _p('about', msg('Sources and credits'), 't07068', 'about licenses'),
    ],
  ),
];

/// The buttons over the rows, and the rows each one keeps; none for all.
final roomChannels = <(String, List<String>)>[
  (msg('row|Everything'), []),
  (msg('Watch'), ['watch', 'daily']),
  (msg('Listen'), ['listen', 'night', 'heart', 'easy']),
  (msg('Pray'), ['pray', 'moment', 'sober']),
  (msg('Study'), ['siege', 'ideas', 'words', 'plans', 'bible']),
  (msg('Places'), ['map', 'time', 'then', 'lost']),
  (msg('People'), ['family', 'together', 'church', 'you', 'dads']),
];

/// Books as posters, by their English names. The others are under "All books".
final roomShelves = <(String, List<(String, String)>)>[
  (msg('The four Gospels, and after'), [
    ('Matthew', 'd63'),
    ('Mark', 'p436176'),
    ('Luke', 'p436966'),
    ('John', 'p702752'),
    ('Acts', 'd95'),
  ]),
  (msg('How it began'), [
    ('Genesis', 'p458971'),
    ('Exodus', 'p436205'),
    ('Leviticus', 't06490'),
    ('Numbers', 't01953'),
    ('Deuteronomy', 'p13200'),
  ]),
  (msg('Judges, kings and exiles'), [
    ('Joshua', 'd20'),
    ('Judges', 'p436603'),
    ('Ruth', 't10178'),
    ('1 Samuel', 'd31'),
    ('2 Samuel', 'd35'),
    ('1 Kings', 'p435769'),
    ('2 Kings', 'd41'),
    ('1 Chronicles', 'd33'),
    ('2 Chronicles', 't05079'),
    ('Ezra', 't07485'),
    ('Nehemiah', 't07477'),
    ('Esther', 'p436453'),
  ]),
  (msg('Songs and wisdom'), [
    ('Job', 't15645'),
    ('Psalms', 't05669'),
    ('Proverbs', 'd36'),
    ('Ecclesiastes', 't01737'),
    ('Song', 't12776'),
  ]),
  (msg('The prophets'), [
    ('Isaiah', 'd44'),
    ('Jeremiah', 'd46'),
    ('Lamentations', 't05899'),
    ('Ezekiel', 'd48'),
    ('Daniel', 'd52'),
    ('Hosea', 't02971'),
    ('Joel', 't22417'),
    ('Amos', 'd53'),
    ('Obadiah', 't06882'),
    ('Jonah', 'd54'),
    ('Micah', 't00971'),
    ('Nahum', 't16226'),
    ('Habakkuk', 't07380'),
    ('Zephaniah', 't06142'),
    ('Haggai', 'd38'),
    ('Zechariah', 'd69'),
    ('Malachi', 'p435671'),
  ]),
  (msg('Letters'), [
    ('Romans', 'd98'),
    ('1 Corinthians', 'd97'),
    ('2 Corinthians', 't04001'),
    ('Galatians', 'd86'),
    ('Ephesians', 't05600'),
    ('Philippians', 'p437777'),
    ('Colossians', 't02193'),
    ('1 Thessalonians', 'd93'),
    ('2 Thessalonians', 'd92'),
    ('1 Timothy', 'd65'),
    ('2 Timothy', 'd96'),
    ('Titus', 't01193'),
    ('Philemon', 't02601'),
    ('Hebrews', 'p437815'),
    ('James', 't05406'),
    ('1 Peter', 'p441971'),
    ('2 Peter', 'p437986'),
    ('1 John', 'p436572'),
    ('2 John', 'p436801'),
    ('3 John', 'd66'),
    ('Jude', 'd3'),
    ('Revelation', 'd100'),
  ]),
  (msg('Beyond the 66'), [
    ('1 Enoch', 'd4'),
    ('Jubilees', 'p437897'),
    ('Tobit', 'p13199'),
    ('Judith', 't06980'),
    ('1 Maccabees', 't05523'),
    ('2 Maccabees', 'd56'),
    ('Sirach', 'd61'),
    ('Wisdom of Solomon', 'd37'),
    ('Baruch', 't07385'),
    ('Psalm 151', 't05252'),
  ]),
];

/// What people look for, as the doors of Search.
final roomDoors = <(String, String, List<String>)>[
  (msg('I can’t sleep'), 'd46', ['now/night', 'listen/sleep', 'listen/whisper', 'listen/theater', 'life/sabbath', 'now/thanks']),
  (msg('I’m afraid'), 'd64', ['now/sos', 'now/breathe', 'guide', 'listen/battle', 'prayer', 'live']),
  (msg('For my kids'), 'p437820', ['stories', 'home/altar', 'home/tonight', 'home/draw', 'home/school', 'games', 'discover/coloring', 'home/doors']),
  (msg('Take me there'), 't06882', ['maps', 'sight/then', 'world/stand', 'world/walk', 'world/road', 'world/temples', 'discover/city']),
  (msg('Teach me'), 'd61', ['siege', 'guides', 'learn', 'paths', 'life/first', 'dictionary', 'world/kings', 'daily/check']),
  (msg('Something to hear'), 't05252', ['sight/psalms', 'sight/scenes', 'radio', 'listen/hymns', 'listen/commute', 'listen/original']),
];

RoomPage? roomPageOf(String view) {
  for (final row in roomRows) {
    for (final page in row.pages) {
      if (page.view == view) return page;
    }
  }
  return null;
}
