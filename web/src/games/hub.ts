// The hall of games: every game, what has been won, and the way in and out.
import css from './games.css?inline';
import { BANK, today } from './bank';
import { host, msg, setHost, t, type Host } from './host';
import { Arena, flyIn, h, pill, svg, type Game } from './kit';
import { SMALL } from './g/small';
import { REWARDS } from './g/rewards';
import { WORDS } from './g/words';
import { ARMOR, levelOf, lightFor, loadState, sealed, state, stores, worn } from './state';
import { bed, sfx, silence, still } from './sound';

const BIG: Game[] = [
  { key: 'sling', title: msg('David’s sling'), under: msg('The lion, the bear and Goliath, in 3D'), how: '', straight: true, icon: 'M5 19c4-1 6-4 7-8s4-6 7-6 M19 5a2 2 0 1 0 0 .1 M4 19a1.500 1.500 0 1 0 0 .1', art: 31, sound: 'wind', play: (a) => void import('./g/sling').then((m) => !a.gone && m.sling(a)) },
  { key: 'quest', title: msg('Bible quest'), under: msg('Drive the shadow off all 66 books'), how: '', straight: true, icon: 'M5 20c0-6 14-4 14-9S9 9 9 5 M9 5a1.500 1.500 0 1 0 0-.1 M5 20a1.500 1.500 0 1 0 0 .1', art: 6, sound: 'wind', play: (a) => void import('./g/quest').then((m) => !a.gone && m.quest(a)) },
  { key: 'rooms', title: msg('Escape the lions’ den'), under: msg('Three rooms to get out of, all around you'), how: '', straight: true, icon: 'M6 21V4h12v17 M4 21h16 M14 12v1', art: 52, sound: 'night', play: (a) => void import('./g/rooms').then((m) => !a.gone && m.rooms(a)) },
  { key: 'temple', title: msg('Build the temple'), under: msg('Raise it in 3D from what you read'), how: '', straight: true, icon: 'M3 9l9-5 9 5z M5 9v9 M10 9v9 M14 9v9 M19 9v9 M3 20h18', art: 38, sound: 'birds', play: (a) => void import('./g/temple').then((m) => !a.gone && m.temple(a)) },
];
const all: Game[] = [...BIG, ...SMALL, ...REWARDS, ...WORDS];
const by = (key: string) => all.find((g) => g.key === key)!;
export const GAME_LIST = all.map(({ key, title, under, icon }) => ({ key, title, under, icon }));

export interface Mounted {
  /** One step back; false when there is nowhere to go but out. */
  back(): boolean;
  show(key: string | null): void;
  destroy(): void;
}
export function mountGames(into: HTMLElement, from: Host, first: string | null): Mounted {
  setHost(from);
  loadState();
  const style = h('style', {}, css);
  const root = h('div', { class: `b4lg${host.calm ? ' calm' : ''}` });
  into.append(style, root);
  let arena: Arena | null = null;

  const leave = () => {
    arena?.end();
    arena = null;
    host.went(null);
    hall();
  };
  const start = (g: Game, begun = false) => {
    arena?.end();
    hallEl?.remove();
    hallEl = null;
    host.went(g.key);
    const a = (arena = new Arena(root, g, leave, () => start(g, true)));
    bed(g.sound ?? null);
    if (g.straight || begun) return g.play(a);
    // The title page: the picture, what to do, and in.
    const best = state.best[g.key];
    const page = h('div', { class: 'intro' }, h('h1', {}, t(g.title)), h('p', {}, t(g.how)), best ? h('p', { class: 'gold' }, t('Best: {n}', { n: best })) : null, h('div', { class: 'pills' }, pill(t('Begin'), () => (sfx.strike(), bed(g.sound ?? null), g.play(a)), true), g.duel && pill(t('Two players, one phone'), () => (sfx.strike(), g.duel!(a)))));
    a.scene(page);
    flyIn([...page.children]);
  };

  let hallEl: HTMLElement | null = null;
  const tile = (g: Game, note = '') => h('button', { class: 'tile', onclick: () => start(g) }, svg(g.icon), h('strong', {}, t(g.title)), h('span', {}, note || t(g.under)));
  const poster = (g: Game, note = '') => h('button', { class: 'poster', onclick: () => start(g) }, h('img', { src: host.art(g.art, true), alt: '' }), h('strong', {}, t(g.title)), h('span', {}, note || t(g.under)));
  const hall = () => {
    hallEl?.remove();
    const level = levelOf(state.light);
    const p = (state.light - lightFor(level)) / (lightFor(level + 1) - lightFor(level));
    const packs = sealed().length;
    const done = state.daily?.day === today() && (state.daily.won || state.daily.tries.length > 5);
    const have = stores();
    const next = BANK.temple[state.built];
    const notes: Record<string, string> = {
      cards: packs ? t('Packs to open: {n}', { n: packs }) : '',
      armor: ARMOR.some(worn) ? t('{n} of 6 pieces on', { n: ARMOR.filter(worn).length }) : '',
      camp: state.camp ? t('Day {n} of 40', { n: Math.min(40, state.camp + 1) }) : '',
      scrolls: Object.keys(state.scrolls).length ? t('{n} of {all} scrolls', { n: Object.keys(state.scrolls).length, all: BANK.scrolls.length }) : '',
      temple: next && have[next[1]] >= next[2] ? t('Ready to raise: {part}', { part: next[0] }) : '',
      quest: Object.keys(state.quest).length ? t('{n} of 66 books lit', { n: Object.keys(state.quest).length }) : '',
    };
    const section = (title: string, ...kids: HTMLElement[]) => h('section', {}, h('h2', {}, title), ...kids);
    const card = h('button', { class: `today ${done ? 'done' : ''}`, onclick: () => start(by('daily')) }, h('span', { class: 'cells', 'aria-hidden': 'true' }, ...Array.from({ length: 5 }, () => h('i'))), h('strong', {}, t('Daily verse puzzle')), h('span', {}, done ? t('Done for today. {n} days running.', { n: state.streak }) : t('One missing word, the same for everyone')));
    hallEl = h('main', { class: 'hall', tabindex: '-1', 'aria-label': t('Games') },
      h('header', { class: 'halltop' }, h('img', { src: host.art(75, true), alt: '' }), h('button', { class: 'round', 'aria-label': t('Close'), onclick: () => host.close() }, svg('M6 6l12 12M18 6L6 18')), h('div', {}, h('h1', {}, t('Games')), h('div', { class: 'lampbar' }, h('span', {}, t('Level {n}', { n: level })), h('div', { class: 'fuse' }, h('i', { style: `transform:scaleX(${p})` })), h('span', {}, t('{n} light', { n: state.light }))))),
      h('div', { class: 'hallbody' }, card, h('div', { class: 'posters' }, ...BIG.map((g) => poster(g, notes[g.key]))), section(t('Quick games'), h('div', { class: 'tiles' }, ...SMALL.filter((g) => g.key !== 'daily').map((g) => tile(g)))), section(t('Grow as you read'), h('div', { class: 'tiles' }, ...REWARDS.map((g) => tile(g, notes[g.key])))), section(t('The first languages'), h('div', { class: 'tiles' }, ...WORDS.map((g) => tile(g))))),
    );
    root.append(hallEl);
    hallEl.focus({ preventScroll: true });
    // The hall itself is quiet.
    bed(null);
  };
  const show = (key: string | null) => {
    const g = all.find((x) => x.key === key);
    if (g) start(g);
    else {
      arena?.end();
      arena = null;
      hall();
    }
  };
  const seen = () => still(document.hidden);
  document.addEventListener('visibilitychange', seen);
  const key = (e: KeyboardEvent) => {
    // The page behind must not hear the arrows and letters played here.
    if (e.key === 'Escape') arena ? leave() : host.close();
  };
  root.addEventListener('keydown', key);
  show(first);
  return {
    back: () => (arena ? (leave(), true) : false),
    show,
    destroy() {
      arena?.end();
      silence();
      document.removeEventListener('visibilitychange', seen);
      root.remove();
      style.remove();
    },
  };
}
