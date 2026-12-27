// Every room, for Explore, the jump menu and Rooms.svelte. The app shows the
// same list (lib/rooms/rooms.dart; test/rooms_test.dart checks they match).
import { msg } from '../lib/i18n/msg';

export type Wing = 'daily' | 'sight' | 'make' | 'world' | 'life' | 'home' | 'sober' | 'heart' | 'heart' | 'dads' | 'easy' | 'giveout' | 'wear' | 'parish' | 'tongues' | 'riders' | 'giveback' | 'onair';
export interface RoomPage {
  wing: Wing;
  key: string;
  title: string;
  under: string;
  /** Other words for it in the jump menu, in English. */
  also: string;
  /** A line icon, 24 by 24. */
  icon: string;
}
const at = (wing: Wing) => (key: string, title: string, under: string, also: string, icon: string): RoomPage => ({ wing, key, title, under, also, icon });
const daily = at('daily');
const sight = at('sight');
const make = at('make');
const world = at('world');
const life = at('life');
const home = at('home');
const sober = at('sober');
const heart = at('heart');
const dads = at('dads');
const easy = at('easy');
const giveout = at('giveout');
const wear = at('wear');
const parish = at('parish');
const tongues = at('tongues');
const riders = at('riders');
const giveback = at('giveback');
const onair = at('onair');

export const ROOM_PAGES: RoomPage[] = [
  daily('begin', msg('Start my day'), msg('Five, ten or twenty minutes that play by themselves'), 'morning routine session hands free devotion quiet time', 'M8 5l11 7-11 7z M4 5v14'),
  daily('deed', msg('Do one thing'), msg('One small thing from today’s chapter'), 'action apply obey challenge serve evening', 'M4 12.5l5 5L20 6.5'),
  daily('house', msg('Memory house'), msg('Leave verses in the rooms of your own home'), 'memorize memory palace photos rooms by heart', 'M4 11l8-7 8 7v9H4z M10 20v-6h4v6'),
  daily('teach', msg('Teach it back'), msg('Explain a passage aloud, and see what you caught'), 'explain retell speak recall test understanding', 'M5 5h14v10H11l-5 4v-4H5z M9 9h6 M9 12h4'),
  daily('around', msg('Read around it'), msg('A hundred famous verses, with what stands around them'), 'context out of context misquoted verses background', 'M4 6h16 M4 10h4 M16 10h4 M9 13h6 M4 16h4 M16 16h4 M4 20h16'),
  daily('check', msg('Check this teaching'), msg('Is that post really in the Bible?'), 'fact check false teaching post screenshot meme claim discern', 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z M16 16l5 5 M8.5 11l2 2 3.5-4'),
  sight('films', msg('Word films'), msg('Ten passages as moving words, with sound'), 'video movie watch genesis flood red sea jericho resurrection', 'M4 5h16v14H4z M4 9h16 M4 15h16 M8 5v4 M16 5v4 M8 15v4 M16 15v4'),
  sight('paintings', msg('Walk the painting'), msg('66 paintings, one detail at a time'), 'art museum gallery caravaggio rembrandt el greco masterpiece', 'M4 4h16v13H4z M4 14l5-5 4 4 2-2 5 5 M9 21h6'),
  sight('then', msg('Then and now'), msg('86 old photographs of the places, and the map beneath them'), 'photographs photos old holy land jerusalem galilee matson history', 'M4 7h4l2-2h4l2 2h4v12H4z M12 10a3 3 0 1 0 0 6 3 3 0 0 0 0-6z'),
  sight('scenes', msg('Stand inside it'), msg('Ten scenes in 3D sound, for headphones'), '3d audio spatial listen headphones storm jericho lions den', 'M4 15v-3a8 8 0 0 1 16 0v3 M4 14h3v6H4z M17 14h3v6h-3z'),
  sight('psalms', msg('Psalms over music'), msg('Ten psalms, spoken over harp and strings'), 'psalm music song calm sleep pray harp 23 91 121', 'M9 18V6l10-2v12 M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z M19 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z'),
  make('wall', msg('Study wall'), msg('Pin verses, names and pictures, and tie them with thread'), 'detective board pin thread string connect corkboard investigation', 'M4 4h16v16H4z M8 8h.1 M16 9h.1 M12 16h.1 M8 8l8 1-4 7z'),
  make('print', msg('Print a Bible book'), msg('With your highlights and notes in the margin'), 'pdf paper gift dedication margins notes home printer', 'M7 9V4h10v5 M5 9h14v8h-3 M8 17H5V9 M8 14h8v6H8z'),
  make('tap', msg('Tap cards'), msg('A card or a sticker that opens a verse'), 'nfc tag qr code sticker business card write', 'M4 6h11v13H4z M18 9a5 5 0 0 1 0 7 M20.5 6.5a9 9 0 0 1 0 12 M7 10h5'),
  world('stand', msg('Stand here'), msg('Choose a place and see all that happened there'), 'place history events jerusalem map', 'M12 21c5-5 7-8 7-11a7 7 0 1 0-14 0c0 3 2 6 7 11z M12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4z'),
  world('kings', msg('Kings scoreboard'), msg('Every king, his years and his verdict'), 'kings of israel judah reign list', 'M4 18V8l4 4 4-7 4 7 4-4v10z'),
  world('ark', msg('Follow the ark'), msg('From Sinai to the temple, stop by stop'), 'ark of the covenant journey', 'M4 11h16v7H4z M3 11h18 M8 11V7h8v4 M2 15h20'),
  world('found', msg('Found in the ground'), msg('Discoveries that touch the Bible'), 'archaeology digs evidence proof stones', 'M4 20h16 M6 20c0-6 3-9 6-9s6 3 6 9 M12 11V4 M9 6h6'),
  world('meanwhile', msg('Meanwhile, elsewhere'), msg('What the rest of the world was doing'), 'world history china rome greece', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M3 12h18 M12 3c3 3 3 15 0 18 M12 3c-3 3-3 15 0 18'),
  world('week', msg('Holy Week, hour by hour'), msg('Live, as it happens in the week before Easter'), 'easter passion good friday palm sunday timeline live', 'M12 3v18 M7 8h10'),
  world('road', msg('The road of a letter'), msg('Romans, from Corinth to Rome'), 'phoebe paul epistle travel', 'M3 6h18v12H3z M3 7l9 7 9-7'),
  world('temples', msg('The temple through time'), msg('Four floor plans, one on top of the other'), 'tabernacle solomon herod floor plan', 'M4 20V9l8-5 8 5v11 M4 20h16 M10 20v-7h4v7'),
  world('kitchen', msg('Bible kitchen'), msg('Cook what they ate'), 'recipes food bread lentil stew cooking', 'M5 10h14v4a6 6 0 0 1-6 6h-2a6 6 0 0 1-6-6z M9 7c0-2 2-2 2-4 M13 7c0-2 2-2 2-4'),
  world('seasons', msg('Weather and seasons'), msg('Rain, harvest and feasts, month by month'), 'weather farming calendar harvest months', 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z M12 2v3 M12 19v3 M2 12h3 M19 12h3'),
  world('day', msg('A day in the life'), msg('Be a shepherd, a priest, a fisherman or a soldier'), 'daily life first century role', 'M12 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6z M6 21c0-5 2-8 6-8s6 3 6 8 M19 4v17'),
  world('walk', msg('Walk it for real'), msg('Your steps take you along a Bible road'), 'steps pedometer exercise exodus paul', 'M8 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4z M8 9l4 3 M8 9v5l-3 6 M8 14l4 2v4 M17 5v15'),
  world('sky', msg('The night sky'), msg('The stars the Bible names, in your sky tonight'), 'stars orion pleiades astronomy constellations', 'M12 4l2 5 5 .5-4 3.5 1.5 5-4.5-3-4.5 3 1.5-5-4-3.5 5-.5z M20 4h.1 M4 18h.1'),
  world('tide', msg('The tide of empires'), msg('Borders rising and falling across two thousand years'), 'empires assyria babylon persia rome borders map', 'M3 9c3-3 6 3 9 0s6 3 9 0 M3 15c3-3 6 3 9 0s6 3 9 0'),
  world('battles', msg('Battle maps'), msg('Watch the armies move'), 'war jericho gideon tactics army', 'M5 4l14 14 M19 4L5 18 M4 15l5 5 M20 15l-5 5'),
  world('knew', msg('Who knew whom'), msg('A web of people, one tap at a time'), 'people relationships family connections', 'M6 6a2 2 0 1 0 .1 0 M18 7a2 2 0 1 0 .1 0 M12 16a2 2 0 1 0 .1 0 M8 8l8 1 M7 10l4 6 M17 11l-4 5'),
  world('prophecy', msg('Prophecy lines'), msg('The promise, and where it lands'), 'messiah fulfilled prophecies old testament new', 'M3 18c0-16 18-16 18 0 M7 18c0-9 10-9 10 0 M3 18h.1 M21 18h.1'),
  world('silent', msg('The 400 silent years'), msg('What happened between Malachi and Matthew'), 'intertestamental maccabees josephus hanukkah greek', 'M4 4h7v16H4z M13 4h7v16h-7z M11 12h2'),
  world('vault', msg('The vault of lost books'), msg('Each book as an artifact'), 'apocrypha gnostic enoch manuscripts found', 'M4 4h16v16H4z M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z M12 12l2-2'),
  world('descent', msg('Enoch, a guided descent'), msg('Down through the book that Jude quotes'), 'enoch watchers jude giants', 'M12 3v14 M7 12l5 5 5-5 M5 21h14'),
  life('first', msg('New believer, 30 days'), msg('Where to begin, one small step a day'), 'new christian start beginner baptism', 'M12 21v-9 M12 12c0-4-3-6-7-6 0 4 3 6 7 6z M12 9c0-3 3-5 6-5 0 3-2 5-6 5z'),
  life('letters', msg('Letters to God'), msg('Write it, seal it, choose when it opens'), 'write journal future prayer seal', 'M3 6h18v12H3z M3 7l9 7 9-7 M12 14v.1'),
  life('answered', msg('Answered prayer sky'), msg('A star for every prayer that was answered'), 'answered prayers stars year gratitude', 'M12 4l2 5 5 .5-4 3.5 1.5 5-4.5-3-4.5 3 1.5-5-4-3.5 5-.5z'),
  life('swap', msg('Habit swap'), msg('A verse first, when you reach for that app'), 'phone addiction scrolling social media habit screen time', 'M5 8h12l-3-3 M19 16H7l3 3'),
  life('freedom', msg('Freedom path'), msg('Day by day, and grace when you fall'), 'addiction recovery porn alcohol relapse sober private', 'M6 11V8a4 4 0 0 1 8 0 M5 11h12v9H5z M11 15v2'),
  life('grief', msg('A year of grief'), msg('Gentle readings that know the hard dates'), 'death loss mourning funeral bereavement', 'M12 21s-7-4.5-7-10a4 4 0 0 1 7-2.5 4 4 0 0 1 7 2.5c0 5.5-7 10-7 10z'),
  life('fast', msg('Fasting guide'), msg('A plan, prayer times and when not to'), 'fasting food daniel fast hunger', 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z M12 8v4l3 2'),
  life('marriage', msg('Marriage nights'), msg('One passage, one question, one prayer'), 'couple husband wife spouse date', 'M9 8a5 5 0 1 0 0 10 5 5 0 0 0 0-10z M15 6a5 5 0 1 0 0 10 5 5 0 0 0 0-10z'),
  life('money', msg('Money and work'), msg('Fourteen days of plain wisdom'), 'budget debt job finances giving', 'M4 7h16v11H4z M4 11h16 M8 15h3'),
  life('sabbath', msg('Sabbath switch'), msg('The app goes quiet for a day'), 'rest quiet screen time sunday', 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z'),
  life('walkpray', msg('Prayer walk'), msg('What to pray for as you pass each place'), 'walk neighborhood street outside', 'M12 21c5-5 7-8 7-11a7 7 0 1 0-14 0c0 3 2 6 7 11z M12 7v6 M9.5 9.5h5'),
  life('hand', msg('Handwriting mode'), msg('Copy Scripture by hand, into a book of your own'), 'write handwriting stylus copy scribe pen', 'M4 20l4-1L19 8l-3-3L5 16z M13 20h7'),
  life('jericho', msg('Jericho'), msg('Name what should fall, then walk around it for seven days'), 'prayer walk wall joshua trumpet shout march stronghold', 'M4 20V9h3v3h3V9h4v3h3V9h3v11z M9 20v-4h6v4'),
  life('mirror', msg('The mirror'), msg('Your own face, and who God says you are'), 'identity shame selfie camera face worth image of god', 'M12 3a7 8 0 1 0 0 16 7 8 0 0 0 0-16z M12 19v2 M9 21h6 M10 8c-1 1-1 2-1 3'),
  home('altar', msg('Family altar'), msg('Ten minutes together, with a part for every age'), 'family devotions worship kids nightly', 'M12 3c2 2 2 4 0 5-2-1-2-3 0-5z M10 8h4v8h-4z M5 20h14 M7 16h10'),
  home('school', msg('Sunday school in a box'), msg('A lesson, craft and game from any story'), 'children teacher class lesson craft', 'M4 8h16v12H4z M4 8l3-4h10l3 4 M9 12h6'),
  home('youth', msg('Youth night kit'), msg('A whole evening, ready to go'), 'youth group teenagers icebreaker games', 'M4 20l5-13 6 6z M15 5h.1 M18 9h.1 M13 3l1 3 M20 6l-3 1'),
  home('draw', msg('Draw the story'), msg('A child draws the scenes and gets a book'), 'kids drawing picture book art', 'M4 20l4-1L19 8l-3-3L5 16z M4 4h6'),
  home('voice', msg('My voice Bible'), msg('Record chapters for the people you love'), 'record audio reading voice family', 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3z M6 11a6 6 0 0 0 12 0 M12 17v4'),
  home('tonight', msg('Grandma reads tonight'), msg('A relative records a story, wherever they live'), 'grandparents bedtime record story kids family', 'M6 5h12v14H6z M9 9h6 M9 12h6 M4 21h16'),
  home('street', msg('Street mode'), msg('The good news in a few swipes, in their language'), 'evangelism gospel share witness languages', 'M5 21L9 3 M19 21L15 3 M12 5v2 M12 11v2 M12 17v2'),
  home('kit', msg('Creator kit'), msg('Studies and series with your own name on them'), 'sermon series template brand slides church', 'M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M13 16.5h7 M16.5 13v7'),
  home('card', msg('Verse card for any site'), msg('A daily verse for a church or a blog'), 'embed widget website html code', 'M8 7l-5 5 5 5 M16 7l5 5-5 5 M13 5l-2 14'),
  home('doors', msg('Christmas and Easter doors'), msg('A scene behind each door, one a day'), 'advent calendar christmas easter lent holiday', 'M5 21V6a7 4 0 0 1 14 0v15z M12 3v18 M9.5 12v2 M14.5 12v2'),
  sober('partner', msg('Partner check-in'), msg('One tap a day, to the one person you choose'), 'accountability sponsor recovery check in shaky good need you', 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M3 20c0-4 2-6 5-6s5 2 5 6 M15 11l2.5 2.5L22 9'),
  sober('ride', msg('Ride it out'), msg('Ten minutes with a craving, with a voice beside you'), 'craving urge temptation relapse urgent help now addiction', 'M3 16c3 0 3-8 6-8s3 8 6 8 3-5 6-5 M3 20h18'),
  sober('slip', msg('The slip plan'), msg('What to do in the next 24 hours, written beforehand'), 'relapse plan fell overdose recovery emergency', 'M6 3h9l4 4v14H6z M9 12l2 2 4-4 M9 18h6'),
  sober('strong', msg('A letter from you, sober'), msg('Record it on a strong day, hear it on a weak one'), 'voice recording message to myself recovery', 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3z M6 11a6 6 0 0 0 12 0 M12 17v4'),
  sober('miles', msg('Milestones'), msg('30, 60, 90 days, a year: a verse and a picture to share'), 'sober days counter chip coin anniversary recovery', 'M6 21V4 M6 5h11l-2.5 3.5L17 12H6'),
  sober('year', msg('The daily walk'), msg('A short reading for every day of the first year'), 'recovery devotional daily sober addiction reading year', 'M5 21L9 3 M19 21L15 3 M12 5v2 M12 11v2 M12 17v2'),
  sober('meet', msg('Find a meeting'), msg('Celebrate Recovery, AA, NA and others, near you'), 'celebrate recovery aa na smart al-anon nar-anon meetings treatment rehab helpline', 'M12 21c5-5 7-8 7-11a7 7 0 1 0-14 0c0 3 2 6 7 11z M12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4z'),
  sober('log', msg('The meeting log'), msg('Dates and places, with a sheet to print and sign'), 'court sponsor attendance sheet signature meetings print', 'M5 5h14v15H5z M5 9h14 M9 3v4 M15 3v4 M8 13h8 M8 16h5'),
  sober('loved', msg('For the family'), msg('When someone you love is still using'), 'family addict alcoholic husband wife son daughter enabling boundaries al-anon', 'M12 21s-7-4.5-7-10a4 4 0 0 1 7-2.5 4 4 0 0 1 7 2.5c0 5.5-7 10-7 10z'),
  sober('hour', msg('The hard hour'), msg('A plan for the time it always comes'), 'craving time trigger diary pattern urge plan schedule', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 7v5l3.500 2'),
  sober('calls', msg('Who to call'), msg('Three people in order, and who is up tonight'), 'call list phone sponsor friend emergency night watch widget button', 'M5 4h4l2 5-2.500 1.500a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A15 15 0 0 1 3 6a2 2 0 0 1 2-2z'),
  sober('sit', msg('Just sit with me'), msg('A low fire, some company, no advice'), 'lonely alone company quiet fire night comfort', 'M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 1-3-1-5 1-9z M5 21h14'),
  sober('pulse', msg('Heartbeat psalm'), msg('A psalm that slows down with your heart'), 'pulse heart calm anxiety panic breathe camera psalm', 'M3 12h4l2-5 4 11 2.500-6H21'),
  sober('payday', msg('Payday'), msg('What happens to the money, decided before it comes'), 'money cash limit budget spend guard paycheck', 'M4 7h16v11H4z M4 11h16 M8 15h3'),
  sober('places', msg('Places to stay away from'), msg('The phone speaks up before you get there'), 'location trigger avoid bar dealer corner map alert', 'M12 21c5-5 7-8 7-11a7 7 0 1 0-14 0c0 3 2 6 7 11z M9 7l6 6 M15 7l-6 6'),
  sober('clear', msg('Clean out day'), msg('The house, the truck and the phone, with a friend'), 'throw away dispose stash drugs bottles numbers delete', 'M5 7h14l-1.500 14h-11z M3 7h18 M9 7V4h6v3 M10 11v6 M14 11v6'),
  sober('ninety', msg('Ninety in ninety'), msg('Ninety meetings in ninety days, a psalm for each'), 'meetings count streak aa na celebrate recovery psalms', 'M5 5h14v15H5z M5 9h14 M9 3v4 M15 3v4 M9 14l2 2 4-4'),
  sober('lie', msg('Answer the lie'), msg('Say Scripture back until the voice goes quiet'), 'shame accuser devil thoughts voice condemnation temptation', 'M4 5h16v11H9l-5 4z M8 9l8 4 M16 9l-8 4'),
  sober('chip', msg('Chip night'), msg('The voices of your people, on your milestone'), 'milestone celebration recording friends anniversary coin surprise', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 8l1.200 2.600 2.800.300-2.100 1.900.600 2.800L12 14.200l-2.500 1.400.600-2.800L8 10.900l2.800-.300z'),
  sober('scar', msg('Every scar has a story'), msg('Touch where it is, and tell what God did'), 'testimony wound healing story body record', 'M12 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6z M6 21c0-6 2-9 6-9s6 3 6 9 M10 16l4 2 M14 16l-4 2'),
  sober('stone', msg('A new name'), msg('Cross out what they called you, print what God calls you'), 'identity white stone revelation labels shame print', 'M5 14c-1-5 3-9 8-9s7 4 6 8-4 6-8 6-5-2-6-5z M9 12h6'),
  heart('tracks', msg('Verse tracks'), msg('Verses in time over a beat, made to loop'), 'music song beat rap spoken word loop memorize memory verse', 'M9 18V6l10-2v12 M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z M19 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z M9 10l10-2'),
  heart('drills', msg('Road drills'), msg('The voice says half, you say the rest'), 'hands free car driving recite test voice memorize', 'M12 3v3 M12 10v4 M12 18v3 M5 21L8 3 M19 21L16 3'),
  heart('twelve', msg('Twelve verses for the fight'), msg('Anger, fear, lust, pride: one verse a week'), 'anger fear lust pride despair shame worry lonely twelve weeks', 'M12 3l8 3v6c0 5-3 8-8 9-5-1-8-4-8-9V6z M9 12l2 2 4-4'),
  heart('chapter', msg('A whole chapter'), msg('A few lines at a time until it is all yours'), 'psalm 23 romans 8 john 15 memorize chapter long', 'M5 4h14v16H5z M8 8h8 M8 12h8 M8 16h4'),
  heart('meaning', msg('Meaning first'), msg('Siege asks what each line means'), 'understand explain question verse siege', 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z M9.5 9.500a2.5 2.5 0 1 1 3.5 2.300c-.7.3-1 .8-1 1.7 M12 16.500h.1'),
  heart('slips', msg('Where you slip'), msg('Only the words you miss'), 'mistakes missed words practice weak', 'M4 7h10 M4 12h6 M4 17h9 M16 10l5 5 M21 10l-5 5'),
  heart('myvoice', msg('Your voice, on loop'), msg('Record a verse and play it in the car'), 'record myself loop repeat car', 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3z M6 11a6 6 0 0 0 12 0 M12 17v4'),
  heart('reciting', msg('Say it to a person'), msg('On a call, their phone shows them the words'), 'recite call phone friend listen follow', 'M5 5h14v10H11l-5 4v-4H5z M9 10h6'),
  heart('fade', msg('The missing word'), msg('One more word gone each day'), 'blank words disappear widget home screen', 'M4 8h6 M14 8h6 M4 13h9 M17 13h3 M4 18h4 M12 18h8'),
  heart('helmet', msg('Ride mode'), msg('Four buttons big enough for gloves'), 'motorcycle biker helmet headset bluetooth gloves car truck radio', 'M4 14a8 8 0 0 1 16 0v3H4z M12 14h8 M4 17h9'),
  dads('shelf', msg('Dad’s shelf'), msg('Your stories in your voice, for any night'), 'record bedtime story father dad mom kids voice offline', 'M4 4v16 M20 4v16 M4 9h16 M4 17h16 M7 9V5h3v4 M12 9V6h2v3 M8 17v-5h3v5 M14 17v-4h3v4'),
  dads('blessing', msg('The goodnight blessing'), msg('Twenty seconds in your voice, with their name'), 'goodnight blessing numbers 6 aaronic bedtime prayer child', 'M20 13a8 8 0 1 1-9-9 6 6 0 0 0 9 9z'),
  dads('away', msg('Dad’s away'), msg('Record thirty nights in one evening'), 'trucker soldier deployment prison jail travel away thirty nights', 'M3 16V7h11v9 M14 10h4l3 3v3h-7 M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z M17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z'),
  dads('homes', msg('Two homes, one story'), msg('The same story every night at both houses'), 'divorce separated coparent mom dad custody bedtime', 'M3 11l5-4 5 4v8H3z M13 11l3-3 5 4v7h-8'),
  dads('truck', msg('Talk in the truck'), msg('Five minutes of questions for the drive'), 'drive car questions talk kids teen conversation', 'M4 13l2-6h12l2 6v5H4z M4 13h16 M7 16h1 M16 16h1'),
  dads('builds', msg('Saturday builds'), msg('Twenty things to make from wood and scraps'), 'wood craft build birdhouse project saturday hammer', 'M14 4l6 6-3 3-6-6z M11 7l-8 8 4 4 8-8'),
  dads('jar', msg('The question jar'), msg('They ask something hard, and you get help'), 'children ask hard questions answers god death heaven', 'M8 3h8v3H8z M7 8c-2 1-3 3-3 5v5c0 2 1 3 3 3h10c2 0 3-1 3-3v-5c0-2-1-4-3-5z'),
  dads('both', msg('Learn it together'), msg('One verse a week, and you say it to each other'), 'memory verse child parent week learn', 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M17 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4z M3 19c0-3 2-5 5-5s5 2 5 5 M14 19c0-2 1-4 3-4s4 1 4 4'),
  dads('firstbible', msg('First Bible day'), msg('A small ceremony, with words to read'), 'first bible gift child dedication ceremony certificate', 'M6 4h12v16H6z M12 8v6 M10 10h4'),
  dads('growing', msg('The growing-up book'), msg('What they said, prayed and drew, printed'), 'baby book memories child drawings yearbook print', 'M12 21v-9 M12 12c0-4 3-6 7-6 0 4-3 6-7 6z M12 15c0-3-2-5-6-5 0 3 2 5 6 5z'),
  easy('onebutton', msg('The one-button Bible'), msg('The whole screen is one button. Say what you want to hear'), 'blind elder voice hands easy big button speak listen', 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M10 8.5l5.500 3.500-5.500 3.500z'),
  easy('pictures', msg('The picture menu'), msg('Pictures that say their own names'), 'cannot read picture icons talking menu', 'M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M13 13h7v7h-7z'),
  easy('setup', msg('Set it up for mom'), msg('Choose it on your phone, send it to theirs'), 'mother father grandparent elder large text setup help phone', 'M7 3h10v18H7z M10 18h4 M10 8l2-2 2 2 M12 6v7'),
  easy('booklets', msg('Giant print booklets'), msg('Psalms, John and prayers, ready to print'), 'nursing home hospital large print booklet psalms print', 'M5 4h14v16H5z M9 16l3-8 3 8 M10 13h4'),
  easy('plain', msg('Plain words'), msg('A chapter in a few easy sentences, before you read it'), 'easy simple summary understand plain language', 'M4 6h16v10H9l-5 4z M8 10h8 M8 13h5'),
  easy('gone', msg('Bring it back'), msg('Deleted by mistake? It waits here for 30 days'), 'undo restore deleted trash bin recover lost note recording', 'M4 12a8 8 0 1 0 3-6.2 M4 4v5h5 M12 8v4l3 2'),
  easy('lock', msg('Lock a room'), msg('A number or your fingerprint opens it'), 'pin password private hide fingerprint lock secret', 'M6 11V8a6 6 0 0 1 12 0v3 M5 11h14v10H5z M12 15v2'),
  easy('safe', msg('Locked backup'), msg('Private things, locked with your own code'), 'backup copy encrypted new phone restore save private code', 'M4 4h16v15H4z M12 8a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z M7 19v2 M17 19v2'),
  easy('bells', msg('Reminders'), msg('Every reminder in one place, and quiet hours'), 'notification alarm alert do not disturb quiet hours notes', 'M6 17V11a6 6 0 0 1 12 0v6l2 2H4z M10 21h4'),
  easy('offline', msg('Take it with me'), msg('Choose what works without a connection'), 'download offline no signal airplane travel save data', 'M12 4v11 M7 10l5 5 5-5 M4 20h16'),
  giveout('prints', msg('Free posters and tracts'), msg('Print one at home and leave it somewhere'), 'poster tract print hang wall gospel free', 'M6 3h12v14H6z M9 21h6 M9 7h6 M9 11h6'),
  giveout('flyer', msg('A flyer in a minute'), msg('Type the event, get a poster, a post and a slide'), 'event poster social post slide church announcement cookout', 'M4 5h16v11H4z M8 20h8 M12 16v4 M8 9h8 M8 12h5'),
  giveout('streetcards', msg('Pocket cards'), msg('Ten to a sheet, in Spanish and five more languages'), 'spanish street card evangelism wallet business card tarjetas', 'M3 7h18v11H3z M6 11h6 M6 14h4 M15 11h3v3h-3z'),
  giveout('shelter', msg('The shelter kit'), msg('A poster, verse sheets and prayer cards in one file'), 'homeless shelter recovery house soup kitchen prayer cards', 'M3 11l9-7 9 7 M5 10v10h14V10 M12 12v5 M9.500 14.500h5'),
  giveout('bikes', msg('Bless the bikes'), msg('A full service for a blessing day'), 'motorcycle blessing biker rider service prayer', 'M6 18a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M18 18a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M6 15l4-6h5l3 6 M13 9l-1-3h3'),
  giveout('captain', msg('The road captain’s sheet'), msg('Stops, fuel, riders and medical notes, with no signal'), 'ride motorcycle route fuel emergency contact medical', 'M7 4h10v17H7z M10 4V2h4v2 M10 9h4 M10 13h4 M10 17h2'),
  giveout('startgroup', msg('Start a group'), msg('Four meetings written out, and a leader’s page'), 'small group bible study leader meeting kit', 'M12 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M5 20c0-4 3-6 7-6s7 2 7 6'),
  giveout('homeagain', msg('First 30 days home'), msg('Out of prison or jail, one step a day'), 'released parole reentry prison jail out probation papers work', 'M4 20V9l8-5 8 5v11 M10 20v-6h4v6 M15 17h.010'),
  wear('shirt', msg('Your verse on a shirt'), msg('Pick any verse and see it on cloth'), 'tee t-shirt hoodie merch design print clothes store shop', 'M8 4l4 2 4-2 5 4-3 4-2-1v9H8v-9l-2 1-3-4z'),
  wear('stickers', msg('Stickers and patches'), msg('For a helmet, a toolbox or a jacket'), 'decal bumper helmet patch sew sticker paper', 'M12 3a9 9 0 1 0 9 9h-6a3 3 0 0 1-3-3z M14 3l7 7'),
  wear('coin', msg('A coin you can hold'), msg('For a mark on the road, in paper or metal'), 'sobriety chip medallion milestone token anniversary', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z'),
  wear('crew', msg('Sizes for a group'), msg('One link, everyone picks, one order'), 'group order shirt size list sign up crew team', 'M4 6h16 M4 12h16 M4 18h10 M18 16v4 M16 18h4'),
  wear('story', msg('The story in the collar'), msg('A small code that tells what a shirt means'), 'tag label qr code story behind the shirt', 'M4 12l8-8h7v7l-8 8z M16 8h.010'),
  wear('ink', msg('Before the ink'), msg('A verse tattoo in Hebrew or Greek, checked, with a stencil'), 'tattoo hebrew greek stencil verse leviticus skin arm', 'M4 20l3-1L19 7l-2-2L5 17z M14 6l4 4 M4 20h7'),
  parish('weekstudy', msg('The week’s study'), msg('Sunday’s sermon, turned into an evening for a group'), 'sermon small group questions guide church discussion', 'M4 5h16v14H4z M8 9h8 M8 13h5 M15 15l2 2 3-4'),
  parish('monday', msg('The Monday letter'), msg('For whoever was not there on Sunday'), 'missed church summary email letter absent member', 'M3 6h18v12H3z M3 7l9 7 9-7'),
  parish('screens', msg('Sunday screens'), msg('Title, reading and song slides, ready to show'), 'projector slides background powerpoint worship lyrics', 'M3 5h18v11H3z M9 20h6 M12 16v4'),
  parish('visitor', msg('The visitor card'), msg('A new person scans a code and says hello'), 'new guest welcome card church qr connect card', 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21c0-4 4-6 8-6s8 2 8 6'),
  parish('serving', msg('Who’s serving'), msg('People put themselves down, and can swap'), 'volunteer rota schedule sunday helpers greeter kids', 'M4 5h16v16H4z M4 9h16 M8 3v4 M16 3v4 M9 15l2 2 4-4'),
  parish('prayerdesk', msg('The prayer desk'), msg('Each request goes to one person who follows up'), 'prayer request church team follow up intercession', 'M12 21c-5-4-8-7-8-11a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 4-3 7-8 11z'),
  parish('homebound', msg('The homebound list'), msg('Visits and calls, so nobody is forgotten'), 'shut in sick elderly nursing home visit pastoral care', 'M4 11l8-7 8 7v9H4z M12 11v5 M9.500 13.500h5'),
  parish('services', msg('Weddings, funerals, baptisms'), msg('Whole orders of service, with readings to choose'), 'wedding vows funeral memorial baptism order of service pastor officiant', 'M12 3v18 M7 8h10 M6 21h12'),
  tongues('leer', msg('The Bible in Spanish'), msg('Read aloud, with each word lit'), 'biblia en español reina valera escuchar leer spanish audio bible', 'M4 5c3 0 6 1 8 3 2-2 5-3 8-3v13c-3 0-6 1-8 3-2-2-5-3-8-3z M12 8v13'),
  tongues('english', msg('Learn English with the Bible'), msg('Slow reading, your language underneath, five words a day'), 'aprender ingles esl english lessons apprendre lernen', 'M4 19L9 6l5 13 M6 15h6 M16 9h5 M18.500 9c0 4-1 6-3 8 M17 13c1 2 2 3 4 4'),
  tongues('bridge', msg('The family bridge'), msg('Write in Spanish, they read it in English, and back'), 'grandma abuela letter translate family grandkids cartas', 'M3 17c3-8 15-8 18 0 M3 17v3 M21 17v3 M8 12.500V20 M16 12.500V20 M12 11v9'),
  tongues('readjohn', msg('Learn to read with John'), msg('Reading lessons for grown people, all out loud'), 'adult literacy learn to read alphabet phonics letters', 'M5 19V5l7 8 7-8v14 M9 21h6'),
  riders('rideday', msg('Ride days'), msg('The place, the time, who is coming, a verse at each stop'), 'motorcycle group ride plan route run rally', 'M5 17a3 3 0 1 0 0-.1z M19 17a3 3 0 1 0 0-.1z M5 17l4-7h6l4 7 M9 10L7 6h3'),
  riders('gothome', msg('Made it home'), msg('One tap tells your people you arrived'), 'safe arrival check in text me when you get home night drive', 'M4 11l8-7 8 7v9H4z M9 15l2 2 4-4'),
  riders('needhand', msg('Need a hand'), msg('Broken down? One link to your own people'), 'breakdown flat tire tow trailer stranded roadside help', 'M12 3l9 17H3z M12 10v4 M12 17v.500'),
  riders('near', msg('Groups and churches near you'), msg('Find one, or put yours on the map'), 'bible group map church finder travel boots biker church', 'M12 21c-4-5-7-8-7-12a7 7 0 0 1 14 0c0 4-3 7-7 12z M12 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4z'),
  riders('chain', msg('The chain'), msg('A chapter, one verse each, joined into one recording'), 'group recite recording voices hospital gift', 'M9 12a4 4 0 0 1 4-4h3a4 4 0 0 1 0 8h-1 M15 12a4 4 0 0 1-4 4H8a4 4 0 0 1 0-8h1'),
  riders('adopt', msg('Adopt a place'), msg('One shelter or recovery house, and what it needs'), 'shelter donation list needs recovery house nursing home', 'M4 20V9l8-5 8 5v11z M12 17c-3-2-4-3-4-5a2 2 0 0 1 4-1 2 2 0 0 1 4 1c0 2-1 3-4 5z'),
  riders('sister', msg('Sister churches'), msg('Two small churches pray for each other'), 'church partnership pray trade sermons rural mission', 'M3 20V10l4-4 4 4v10z M13 20V10l4-4 4 4v10z M7 3v3 M17 3v3'),
  riders('remembered', msg('The memorial wall'), msg('Riders and friends who have died'), 'memorial died fallen rider remember anniversary grief', 'M7 21V8a5 5 0 0 1 10 0v13z M12 7v7 M10 9h4 M4 21h16'),
  riders('marks', msg('Marks for serving'), msg('For meals, rides and visits, never for miles'), 'serve kindness log good works help', 'M12 4l2.500 5 5.500.800-4 4 1 5.500-5-2.700-5 2.700 1-5.500-4-4 5.500-.800z'),
  giveback('openbooks', msg('The open books'), msg('What came in, what went out, and the receipts'), 'money donations transparency receipts where does the money go fund', 'M4 5h7a2 2 0 0 1 1 1v14a2 2 0 0 0-1-1H4z M20 5h-7a2 2 0 0 0-1 1v14a2 2 0 0 1 1-1h7z'),
  giveback('sendbible', msg('Send a Bible'), msg('Put a printed one in someone’s hands'), 'give donate bible gift buy one round up inscription free need request card app present', 'M4 9h16v11H4z M3 6h18v3H3z M12 6v14 M12 6c-3-4-6-1-4 0 M12 6c3-4 6-1 4 0'),
  giveback('lendvoice', msg('Lend your voice'), msg('Read a chapter for those who cannot'), 'volunteer reader record audio bible read aloud blind', 'M12 15a3 3 0 0 0 3-3V7a3 3 0 0 0-6 0v5a3 3 0 0 0 3 3z M6 12a6 6 0 0 0 12 0 M12 18v3'),
  giveback('inside', msg('Letters inside'), msg('A page for someone in prison who gets no mail'), 'prison jail letter pen pal inmate mail ministry', 'M3 6h18v12H3z M3 7l9 7 9-7'),
  giveback('seen', msg('Seen on the road'), msg('Your photos of the Word out there'), 'photo wall gallery shirt sticker customer pictures', 'M4 7h4l2-2h4l2 2h4v12H4z M12 16a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7z'),
  giveback('nexttongue', msg('What’s next?'), msg('Vote for the next language'), 'language vote translate request portuguese tagalog korean', 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M3 12h18 M12 3c3 3 3 15 0 18 M12 3c-3 3-3 15 0 18'),
  onair('missed', msg('Missed it'), msg('Every Rough Road that has been on, and the podcast'), 'podcast episodes listen again radio show archive', 'M4 12a8 8 0 1 0 3-6 M7 3v3h3 M12 8v5l3 2'),
  onair('whatwas', msg('What was that?'), msg('The passage that just played, and one tap to save it'), 'radio song title now playing recently played', 'M12 19h.010 M9 9a3 3 0 1 1 4.500 2.600c-1 .600-1.500 1.200-1.500 2.400'),
  onair('dedicate', msg('Dedicate a psalm'), msg('Send someone a psalm, and when it plays'), 'request song dedication radio gift psalm', 'M9 18V6l10-2v12 M6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M16 19a3 3 0 1 0 0-6 3 3 0 0 0 0 6z'),
  onair('prayerline', msg('The prayer line'), msg('Leave a prayer by voice, and pray along at night'), 'prayer request radio voicemail hour', 'M12 21c-5-4-8-7-8-11a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 4-3 7-8 11z'),
  onair('roadstories', msg('Road stories'), msg('Tell what God brought you through, for the air'), 'testimony story record radio welcome', 'M12 15a3 3 0 0 0 3-3V7a3 3 0 0 0-6 0v5a3 3 0 0 0 3 3z M6 12a6 6 0 0 0 12 0 M12 18v3'),
];
/** The wings, as Explore names them. */
export const WINGS: Record<Wing, { title: string; groups: [string, string[]][] }> = {
  daily: {
    title: msg('Every day'),
    groups: [
      [msg('Today'), ['begin', 'deed']],
      [msg('Make it stay'), ['house', 'teach']],
      [msg('Read it right'), ['around', 'check']],
    ],
  },
  sight: {
    title: msg('Sight and sound'),
    groups: [
      [msg('To watch'), ['films']],
      [msg('To hear'), ['scenes', 'psalms']],
      [msg('To look at'), ['paintings', 'then']],
    ],
  },
  make: {
    title: msg('Make it and keep it'),
    groups: [
      [msg('To work it out'), ['wall']],
      [msg('To hold in your hand'), ['print', 'tap']],
    ],
  },
  world: {
    title: msg('Time and place'),
    groups: [
      [msg('On the map'), ['stand', 'week', 'ark', 'road', 'kings', 'temples', 'found', 'meanwhile']],
      [msg('Their daily life'), ['day', 'kitchen', 'seasons', 'sky', 'walk']],
      [msg('The big picture'), ['tide', 'battles', 'knew', 'prophecy', 'silent']],
      [msg('Lost books'), ['vault', 'descent']],
    ],
  },
  life: {
    title: msg('Guided paths'),
    groups: [
      [msg('Day by day'), ['first', 'freedom', 'grief', 'money', 'marriage']],
      [msg('Prayer'), ['letters', 'answered', 'walkpray', 'fast', 'jericho']],
      [msg('Slow down'), ['swap', 'sabbath', 'hand', 'mirror']],
    ],
  },
  home: {
    title: msg('Family and sharing'),
    groups: [
      [msg('For the season'), ['doors']],
      [msg('At home'), ['altar', 'tonight', 'voice', 'draw']],
      [msg('For a group'), ['school', 'youth', 'kit']],
      [msg('To share'), ['street', 'card']],
    ],
  },
  sober: {
    title: msg('The sober road'),
    groups: [
      [msg('Every day'), ['partner', 'year', 'miles']],
      [msg('When it is hard'), ['ride', 'slip', 'strong', 'calls', 'sit', 'pulse']],
      [msg('With other people'), ['meet', 'log', 'loved', 'chip']],
      [msg('Before it comes'), ['hour', 'payday', 'places', 'clear', 'ninety', 'lie']],
      [msg('A new story'), ['scar', 'stone']],
    ],
  },
  heart: {
    title: msg('Memorize it'),
    groups: [
      [msg('On the road'), ['drills', 'tracks', 'helmet', 'myvoice']],
      [msg('Make it yours'), ['twelve', 'chapter', 'meaning']],
      [msg('Until it stays'), ['slips', 'fade', 'reciting']],
    ],
  },
  dads: {
    title: msg('Kids and dads'),
    groups: [
      [msg('At bedtime'), ['shelf', 'blessing', 'away', 'homes']],
      [msg('In the day'), ['truck', 'builds', 'jar']],
      [msg('As they grow'), ['both', 'firstbible', 'growing']],
    ],
  },
  easy: {
    title: msg('Easy for everyone'),
    groups: [
      [msg('No reading needed'), ['onebutton', 'pictures']],
      [msg('For someone you love'), ['setup', 'booklets']],
      [msg('Easier words'), ['plain']],
      [msg('Keep it safe'), ['gone', 'lock', 'safe', 'bells', 'offline']],
    ],
  },
  giveout: {
    title: msg('Things to hand out'),
    groups: [
      [msg('To print and give'), ['prints', 'flyer', 'streetcards', 'shelter']],
      [msg('For the road'), ['bikes', 'captain']],
      [msg('To begin'), ['startgroup', 'homeagain']],
    ],
  },
  wear: {
    title: msg('Wear it'),
    groups: [
      [msg('Make it yours'), ['shirt', 'stickers', 'coin', 'ink']],
      [msg('With others'), ['crew', 'story']],
    ],
  },
  parish: {
    title: msg('The church kit'),
    groups: [
      [msg('This week'), ['weekstudy', 'monday', 'screens']],
      [msg('People'), ['visitor', 'serving', 'prayerdesk', 'homebound']],
      [msg('The big days'), ['services']],
    ],
  },
  tongues: {
    title: msg('Two languages'),
    groups: [
      [msg('Hear and learn'), ['leer', 'english']],
      [msg('Family'), ['bridge']],
      [msg('Reading'), ['readjohn']],
    ],
  },
  riders: {
    title: msg('Road groups'),
    groups: [
      [msg('On the road'), ['rideday', 'gothome', 'needhand']],
      [msg('Find each other'), ['near']],
      [msg('Do it together'), ['chain', 'adopt', 'sister']],
      [msg('Remember and serve'), ['remembered', 'marks']],
    ],
  },
  giveback: {
    title: msg('Give back'),
    groups: [
      [msg('Bibles'), ['openbooks', 'sendbible']],
      [msg('Your part'), ['lendvoice', 'inside', 'seen', 'nexttongue']],
    ],
  },
  onair: {
    title: msg('On the radio'),
    groups: [
      [msg('Listen'), ['missed', 'whatwas', 'dedicate']],
      [msg('Your voice'), ['prayerline', 'roadstories']],
    ],
  },
};

/** Pages that do nearly the same thing stand behind one card, and share a row of names at the top of the page. */
export const JOINED: { title: string; under: string; keys: string[] }[] = [
  { title: msg('Print and hand out'), under: msg('Posters, flyers, pocket cards and a shelter kit'), keys: ['prints', 'flyer', 'streetcards', 'shelter'] },
  { title: msg('Your voice for your kids'), under: msg('Stories, a blessing, thirty nights, two homes'), keys: ['shelf', 'blessing', 'away', 'homes'] },
  { title: msg('Ride days'), under: msg('The plan, the captain’s sheet, and everyone home'), keys: ['rideday', 'captain', 'gothome'] },
  { title: msg('Your voice on the radio'), under: msg('A prayer, a story, or a psalm for someone'), keys: ['prayerline', 'roadstories', 'dedicate'] },
  { title: msg('Hear it again'), under: msg('Shows you missed, and what just played'), keys: ['missed', 'whatwas'] },
  { title: msg('Kings and empires'), under: msg('Every king, the empires, and the years between'), keys: ['kings', 'tide', 'meanwhile', 'silent'] },
  { title: msg('Until it stays'), under: msg('The words you miss, and saying it to someone'), keys: ['slips', 'fade', 'reciting'] },
  { title: msg('By heart in the car'), under: msg('Drills, beats and your own voice, hands free'), keys: ['drills', 'tracks', 'myvoice'] },
  { title: msg('Shirts, stickers and coins'), under: msg('Your verse on something you can hold'), keys: ['shirt', 'stickers', 'coin'] },
  { title: msg('Lost books'), under: msg('Every book left out, and a way through Enoch'), keys: ['vault', 'descent'] },
  { title: msg('Read it right'), under: msg('What stands around a verse, and is that post true'), keys: ['around', 'check'] },
  { title: msg('People to look after'), under: msg('Prayer requests, visits and new faces'), keys: ['prayerdesk', 'homebound', 'visitor'] },
  { title: msg('Give a Bible'), under: msg('One for someone, and where the money goes'), keys: ['sendbible', 'openbooks'] },
  { title: msg('Your record'), under: msg('Milestones, and the meetings you went to'), keys: ['miles', 'log'] },
];
export const joinedWith = (key: string) => JOINED.find((j) => j.keys.includes(key)) ?? null;
