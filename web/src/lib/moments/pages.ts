// The quick wins, for Explore's two rooms, the jump menu and Moments.svelte.
import { msg } from '../i18n/msg';

export type Room = 'now' | 'discover' | 'listen' | 'page';

export interface MomentPage {
  room: Room;
  key: string;
  title: string;
  under: string;
  /** Other words for it in the jump menu, in English. */
  also: string;
  /** A line icon, 24 by 24. */
  icon: string;
}

const now = (key: string, title: string, under: string, also: string, icon: string): MomentPage => ({ room: 'now', key, title, under, also, icon });
const find = (key: string, title: string, under: string, also: string, icon: string): MomentPage => ({ room: 'discover', key, title, under, also, icon });
const hear = (key: string, title: string, under: string, also: string, icon: string): MomentPage => ({ room: 'listen', key, title, under, also, icon });

const see = (key: string, title: string, under: string, also: string, icon: string): MomentPage => ({ room: 'page', key, title, under, also, icon });

export const MOMENT_PAGES: MomentPage[] = [
  now('night', msg('3 a.m.'), msg('Awake in the dark: one psalm, one prayer'), 'night sleep insomnia cannot sleep dark', 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z'),
  now('sos', msg('Emergency verses'), msg('Fear, anger, temptation, grief'), 'afraid angry tempted sad help urgent', 'M12 3l9 16H3z M12 9v5 M12 16.5v.1'),
  now('breathe', msg('Breathe a verse'), msg('Slow breaths with the words'), 'calm anxiety panic breath', 'M3 9h11a3 3 0 1 0-3-3 M3 13h15a3 3 0 1 1-3 3 M3 17h7'),
  now('burn', msg('Burn it'), msg('Write it down and watch it go'), 'let go shame worry fire', 'M12 3c3 4 6 6 6 10a6 6 0 0 1-12 0c0-2 1-3 2-4 0 2 1 3 2 3-1-3 0-6 2-9z'),
  now('talk', msg('Before the hard talk'), msg('Two minutes to get ready'), 'conversation conflict argument', 'M4 5h16v11H9l-5 4z M8 9h8 M8 12h5'),
  now('thanks', msg('Thank you jar'), msg('Add one good thing a day'), 'gratitude thankful', 'M7 7h10v2l2 3v8H5v-8l2-3z M8 4h8v3H8z M9 15h.1 M13 17h.1 M14 13h.1'),
  now('rest', msg('Hospital mode'), msg('Large words, one hand'), 'sick ill large text bed', 'M3 18v-7h13a5 5 0 0 1 5 5v2 M3 6v14 M21 18v2 M3 16h18 M7 8h.1'),
  find('word', msg('Word of the day'), msg('One Hebrew or Greek word'), 'hebrew greek vocabulary', 'M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2z M9 9h6 M12 9v7'),
  find('history', msg('Today in Bible history'), msg('What happened on this day'), 'dates on this day church', 'M5 5h14v15H5z M5 9h14 M9 3v4 M15 3v4 M12 12v3l2 1'),
  find('names', msg('Name decoder'), msg('What Bible names mean'), 'meaning of names', 'M4 6h16v12H4z M8 13a2 2 0 1 1 0-.1 M13 10h4 M13 14h4'),
  find('lost', msg('Why isn’t this in my Bible?'), msg('One honest page for each extra book'), 'canon apocrypha enoch lost books', 'M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2z M10 9a2 2 0 1 1 2.5 2c-.4.2-.5.5-.5 1.2 M12 15v.1'),
  find('acrostics', msg('Hidden alphabets'), msg('Poems built on the Hebrew letters'), 'acrostic psalm 119 letters', 'M4 5h4 M4 10h4 M4 15h4 M4 20h4 M11 5h9 M11 10h7 M11 15h9 M11 20h6'),
  find('cost', msg('What did it cost?'), msg('Bible prices in days of work'), 'money price denarius shekel talent wage', 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z M14.5 9.5c-1-1.5-5-1.2-5 .8s5 1.2 5 3.4-4 2.3-5 .6 M12 7v10'),
  find('city', msg('The Bible over my city'), msg('How far they walked, from your door'), 'map distance walk near me', 'M12 21c5-5 7-8 7-11a7 7 0 1 0-14 0c0 3 2 6 7 11z M12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4z'),
  find('coloring', msg('Coloring pages'), msg('The old engravings, to color or print'), 'colouring kids draw print paint', 'M4 20l4-1L19 8l-3-3L5 16z M14 7l3 3'),
  find('stickers', msg('Verse stickers'), msg('To send in a chat'), 'whatsapp share image', 'M4 4h16v10l-6 6H4z M20 14h-6v6'),
  find('iphone', msg('Put it on an iPhone'), msg('Add it to the Home Screen'), 'ios ipad install safari app', 'M7 3h10v18H7z M11 18h2'),
  hear('sleep', msg('Sleep psalms'), msg('Slow psalms over rain, then silence'), 'night rain bedtime insomnia relax', 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z M15 4h4l-4 5h4'),
  hear('whisper', msg('Whisper mode'), msg('Hushed, beside someone sleeping'), 'quiet soft asmr night', 'M4 10v4h3l5 4V6L7 10z M16 10.5a2 2 0 0 1 0 3'),
  hear('beats', msg('Bible beats'), msg('Music for studying, with no words'), 'instrumental lofi lo-fi focus study music', 'M9 18a3 3 0 1 1-3-3 3 3 0 0 1 3 3z M9 18V5l11-2v13 M20 16a3 3 0 1 1-3-3 3 3 0 0 1 3 3z'),
  hear('commute', msg('Commute mode'), msg('Chapters that end as you arrive'), 'drive car bus train travel', 'M4 16v-4l2-6h12l2 6v4z M4 12h16 M7 16v3 M17 16v3'),
  hear('workout', msg('Workout Word'), msg('Strong passages over a beat'), 'gym run running walk exercise fitness', 'M3 10v4 M6 7v10 M18 7v10 M21 10v4 M6 12h12'),
  hear('battle', msg('Battle cry'), msg('One minute, before something hard'), 'courage strength fear fight', 'M12 3l7 3v6c0 5-3 8-7 9-4-1-7-4-7-9V6z'),
  hear('drop', msg('Daily drop'), msg('Five minutes for this morning'), 'podcast episode devotional morning audio', 'M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z M12 17a3 3 0 0 0 3-3'),
  hear('minute', msg('One-minute answer'), msg('Ask, and hear it answered'), 'siege question ai ask quick', 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z M12 8v4l3 2'),
  hear('echo', msg('Echo reading'), msg('It reads a phrase, you say it back'), 'repeat memorize speak aloud practice', 'M4 12h2 M8 8v8 M12 5v14 M16 8v8 M20 11v2'),
  hear('original', msg('The original first'), msg('Hebrew or Greek, then English'), 'hebrew greek language hear pronounce', 'M5 4h14v16H5z M9 8h6 M9 12h6 M9 16h3'),
  hear('hymns', msg('Hymn finder'), msg('Old hymns for the chapter you are in'), 'sing song music worship tune lyrics', 'M6 4h12v16H6z M10 15a1.5 1.5 0 1 1-1.5-1.5 M10 15V8l5-1v6'),
  hear('pray', msg('Pray it with me'), msg('Bible prayers, a phrase at a time'), 'prayer guided lords prayer our father', 'M12 4l-4 9v6h4z M12 4l4 9v6h-4z'),
  hear('theater', msg('Bedtime theater'), msg('A story in the dark, with voices'), 'kids children story night sleep', 'M4 5h16v9a8 8 0 0 1-16 0z M8 9h2 M14 9h2 M9 14c2 2 4 2 6 0'),
  hear('clip', msg('Clip that'), msg('Verses as a video, with moving words'), 'share video reel shorts story tiktok instagram audio', 'M4 5h16v14H4z M10 9l5 3-5 3z'),
  hear('instruments', msg('Sound of the shofar'), msg('Hear the instruments of the Bible'), 'horn trumpet harp lyre flute cymbals music', 'M4 17c8 1 14-4 15-13l2 1c0 11-7 17-17 15z'),
  see('chats', msg('Chat view'), msg('Bible talks as message threads'), 'text messages nicodemus job conversation bubbles', 'M4 5h12v8H9l-5 4z M9 16h7l4 3V9h-2'),
  see('gospels', msg('Four Gospels at once'), msg('The same moment, side by side'), 'harmony parallel synoptic split screen matthew mark luke john', 'M4 5v14 M9.3 5v14 M14.6 5v14 M20 5v14'),
  see('letters', msg('Letters from Paul’s desk'), msg('Who sent it, and what had gone wrong'), 'epistle mail romans corinthians letter', 'M3 6h18v12H3z M3 7l9 7 9-7'),
  see('look', msg('Bible in your colors'), msg('A look made from any photo'), 'theme color photo custom share code', 'M12 4a8 8 0 1 0 0 16c1.5 0 2-1 1.5-2-.6-1.3.3-2.5 1.7-2.5H18a3 3 0 0 0 3-3c0-4.5-4-8.5-9-8.5z M8 11h.1 M11 8h.1 M15.5 9h.1'),
  see('untranslatable', msg('The untranslatables'), msg('Words no English word can carry'), 'hesed shalom logos ruach hebrew greek', 'M4 5h16v11H9l-5 4z M9 9l6 4 M15 9l-6 4'),
  see('puns', msg('Puns you missed'), msg('Jokes that only work in Hebrew or Greek'), 'wordplay adam adamah joke humor', 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z M8.5 13.5c1.5 3 5.5 3 7 0z M9 9.5h.1 M15 9.5h.1'),
  see('families', msg('Family of a word'), msg('One root, grown into a tree'), 'root hebrew greek tree shalom amen', 'M12 21v-9 M12 12c0-4-3-6-7-6 0 4 3 6 7 6z M12 15c0-4 3-7 7-7 0 4-3 7-7 7z'),
  see('travel', msg('Translation time travel'), msg('One verse, from Greek to today'), 'wycliffe tyndale geneva king james old english history versions', 'M12 4a8 8 0 1 1-7.5 5.200 M4 4v5.5h5.5 M12 8v4.5l3 2'),
  see('josephus', msg('Josephus was there'), msg('His account beside the Bible’s'), 'history first century jewish historian antiquities war', 'M5 4h6v16H5z M13 4h6v16h-6z M7 8h2 M15 8h2 M7 12h2 M15 12h2'),
  see('claims', msg('Compare the claims'), msg('Later gospels beside the four'), 'thomas judas mary gnostic apocryphal lost gospels', 'M12 4v16 M5 8h14 M5 8l-2.5 6h5z M19 8l-2.5 6h5z'),
  see('canon', msg('Switch my canon'), msg('Jewish, Protestant, Catholic, Orthodox, Ethiopian'), 'books order tanakh apocrypha deuterocanon tradition', 'M5 4v16 M9 4v16 M13 4l4 16 M4 20h16'),
  see('witness', msg('Interview the witness'), msg('Ask Peter or Ruth, in their own words'), 'siege ai ask character person talk', 'M12 4a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z M5 20c0-4 3-6 7-6s7 2 7 6'),
  see('detective', msg('Verse detective'), msg('Find a verse you half remember'), 'siege ai search forgot what is the verse find', 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13z M15.5 15.5l5 5 M8 10.5h5'),
  see('thread', msg('The thread puller'), msg('One theme from Genesis to Revelation'), 'siege ai trace theme topic water lamb light', 'M4 18c4 0 3-12 8-12s4 12 8 12 M4 18h.1 M20 18h.1'),
];

/** What the menu says for one: "now/night". */
export const viewOf = (p: MomentPage) => `${p.room}/${p.key}`;
