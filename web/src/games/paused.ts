// The 3D games, set aside on 2026-12-23: the owner wants only the flat ones
// for now. Nothing imports this file, so they are not in the site or the app.
// To bring them back, add these lists to `all` and to the hall in hub.ts.
import seaPic from './pics/sea.webp?inline';
import arkPic from './pics/ark.webp?inline';
import jerichoPic from './pics/jericho.webp?inline';
import slingPic from './pics/sling.webp?inline';
import { msg } from './host';
import type { Game } from './kit';

/** What each action game looks like, for its poster in the hall. */
export const PICS: Record<string, string> = { sea: seaPic, ark: arkPic, jericho: jerichoPic, sling: slingPic };
export const BIG: Game[] = [
  { key: 'sea', title: msg('Red Sea run'), under: msg('Jump, slide and turn. The chariots are behind you.'), how: '', straight: true, icon: 'M3 7c3-3 5 3 8 0s5 3 9 0 M3 17c3-3 5 3 8 0s5 3 9 0 M13 12h7 M17 9l3 3-3 3', art: 15, sound: 'beat-140', play: (a) => void import('./g/sea').then((m) => !a.gone && m.sea(a)) },
  { key: 'ark', title: msg('Noah’s ark'), under: msg('Build it, fill it, ride the flood, send the dove'), how: '', straight: true, icon: 'M3 14h18l-3 5H6z M6 14V9h12v5 M4 9l8-5 8 5', art: 6, sound: 'waves', play: (a) => void import('./g/ark').then((m) => !a.gone && m.ark(a)) },
  { key: 'jericho', title: msg('Walls of Jericho'), under: msg('March on the beat, blow the horns, bring them down'), how: '', straight: true, icon: 'M3 20V8h4v3h3V8h4v3h3V8h4v12z M10 20v-5h4v5', art: 24, play: (a) => void import('./g/jericho').then((m) => !a.gone && m.jericho(a)) },
  { key: 'sling', title: msg('David’s sling'), under: msg('The lion, the bear and Goliath, in 3D'), how: '', straight: true, icon: 'M5 19c4-1 6-4 7-8s4-6 7-6 M19 5a2 2 0 1 0 0 .1 M4 19a1.500 1.500 0 1 0 0 .1', art: 31, sound: 'wind', play: (a) => void import('./g/sling').then((m) => !a.gone && m.sling(a)) },
];
/** Slower ones, to think or build in. */
export const CALM: Game[] = [
  { key: 'rooms', title: msg('Escape the lions’ den'), under: msg('Three rooms to get out of, all around you'), how: '', straight: true, icon: 'M6 21V4h12v17 M4 21h16 M14 12v1', art: 52, sound: 'night', play: (a) => void import('./g/rooms').then((m) => !a.gone && m.rooms(a)) },
  { key: 'temple', title: msg('Build the temple'), under: msg('Raise it in 3D from what you read'), how: '', straight: true, icon: 'M3 9l9-5 9 5z M5 9v9 M10 9v9 M14 9v9 M19 9v9 M3 20h18', art: 38, sound: 'birds', play: (a) => void import('./g/temple').then((m) => !a.gone && m.temple(a)) },
];
