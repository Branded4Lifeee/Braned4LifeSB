// The quick wins, for Explore's two rooms, the jump menu and Moments.svelte.
import { msg } from '../i18n/msg';

export interface MomentPage {
  room: 'now' | 'discover';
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
];

/** What the menu says for one: "now/night". */
export const viewOf = (p: MomentPage) => `${p.room}/${p.key}`;
