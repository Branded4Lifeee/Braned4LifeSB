// The hall of games: every game, what has been won, and the way in and out.
import css from './games.css?inline';
import seaPic from './pics/sea.webp?inline';
import arkPic from './pics/ark.webp?inline';
import jerichoPic from './pics/jericho.webp?inline';
import slingPic from './pics/sling.webp?inline';
import { BANK, today } from './bank';
import { host, msg, setHost, t, type Host } from './host';
import { Arena, flyIn, h, pill, svg, type Game } from './kit';
import { SMALL } from './g/small';
import { REWARDS } from './g/rewards';
import { WORDS } from './g/words';
import { levelOf, lightFor, loadState, sealed, state, stores } from './state';
import { coin } from './run/camp';
import { coins, gather } from './run/coins';
import { purse, settle } from './run/purse';
import { bed, sfx, silence, still } from './sound';

/** What each action game looks like, for its poster in the hall. */
const PICS: Record<string, string> = { sea: seaPic, ark: arkPic, jericho: jerichoPic, sling: slingPic };
const BIG: Game[] = [
  { key: 'sea', title: msg('Red Sea run'), under: msg('Jump, slide and turn. The chariots are behind you.'), how: '', straight: true, icon: 'M3 7c3-3 5 3 8 0s5 3 9 0 M3 17c3-3 5 3 8 0s5 3 9 0 M13 12h7 M17 9l3 3-3 3', art: 15, sound: 'beat-140', play: (a) => void import('./g/sea').then((m) => !a.gone && m.sea(a)) },
  { key: 'ark', title: msg('Noah’s ark'), under: msg('Build it, fill it, ride the flood, send the dove'), how: '', straight: true, icon: 'M3 14h18l-3 5H6z M6 14V9h12v5 M4 9l8-5 8 5', art: 6, sound: 'waves', play: (a) => void import('./g/ark').then((m) => !a.gone && m.ark(a)) },
  { key: 'jericho', title: msg('Walls of Jericho'), under: msg('March on the beat, blow the horns, bring them down'), how: '', straight: true, icon: 'M3 20V8h4v3h3V8h4v3h3V8h4v12z M10 20v-5h4v5', art: 24, play: (a) => void import('./g/jericho').then((m) => !a.gone && m.jericho(a)) },
  { key: 'sling', title: msg('David’s sling'), under: msg('The lion, the bear and Goliath, in 3D'), how: '', straight: true, icon: 'M5 19c4-1 6-4 7-8s4-6 7-6 M19 5a2 2 0 1 0 0 .1 M4 19a1.500 1.500 0 1 0 0 .1', art: 31, sound: 'wind', play: (a) => void import('./g/sling').then((m) => !a.gone && m.sling(a)) },
];
/** Slower ones, to think or build in. */
const CALM: Game[] = [
  { key: 'rooms', title: msg('Escape the lions’ den'), under: msg('Three rooms to get out of, all around you'), how: '', straight: true, icon: 'M6 21V4h12v17 M4 21h16 M14 12v1', art: 52, sound: 'night', play: (a) => void import('./g/rooms').then((m) => !a.gone && m.rooms(a)) },
  { key: 'temple', title: msg('Build the temple'), under: msg('Raise it in 3D from what you read'), how: '', straight: true, icon: 'M3 9l9-5 9 5z M5 9v9 M10 9v9 M14 9v9 M19 9v9 M3 20h18', art: 38, sound: 'birds', play: (a) => void import('./g/temple').then((m) => !a.gone && m.temple(a)) },
];
/** Not a game: the coins and what they buy, at its own address. */
const COINS: Game = { key: 'coins', title: msg('Coins and looks'), under: msg('New colours for the whole app, for coins you earn'), how: '', straight: true, icon: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z M12 8v8 M9.500 10h5 M9.500 14h5', art: 75, play: coins };
const all: Game[] = [...BIG, ...CALM, ...SMALL, ...REWARDS, ...WORDS, COINS];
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
  const poster = (g: Game, note = '') => h('button', { class: `poster ${g.key in PICS ? 'real' : ''} ${g.key === 'sea' || g.key === 'sling' ? 'wide' : ''}`, onclick: () => start(g) }, h('img', { src: PICS[g.key] ?? host.art(g.art, true), alt: '' }), h('strong', {}, t(g.title)), h('span', {}, note || t(g.under)));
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
      temple: next && have[next[1]] >= next[2] ? t('Ready to raise: {part}', { part: next[0] }) : '',
    };
    const stars = Object.values(state.ark).reduce((a, b) => a + b, 0);
    if (stars) notes.ark = t('{n} of {all} stars', { n: stars, all: 15 });
    if (purse().best) notes.sea = t('Best: {n}', { n: purse().best });
    const bank = h('button', { class: 'bank', 'aria-label': t('Coins and looks'), onclick: () => start(COINS) }, coin(purse().coins));
    const section = (title: string, ...kids: HTMLElement[]) => h('section', {}, h('h2', {}, title), ...kids);
    const card = h('button', { class: `today ${done ? 'done' : ''}`, onclick: () => start(by('daily')) }, h('span', { class: 'cells', 'aria-hidden': 'true' }, ...Array.from({ length: 5 }, () => h('i'))), h('strong', {}, t('Daily verse puzzle')), h('span', {}, done ? t('Done for today. {n} days running.', { n: state.streak }) : t('One missing word, the same for everyone')));
    hallEl = h('main', { class: 'hall', tabindex: '-1', 'aria-label': t('Games') },
      h('header', { class: 'halltop' }, h('img', { src: host.art(75, true), alt: '' }), h('button', { class: 'round', 'aria-label': t('Close'), onclick: () => host.close() }, svg('M6 6l12 12M18 6L6 18')), h('div', {}, bank, h('h1', {}, t('Games')), h('div', { class: 'lampbar' }, h('span', {}, t('Level {n}', { n: level })), h('div', { class: 'fuse' }, h('i', { style: `transform:scaleX(${p})` })), h('span', {}, t('{n} light', { n: state.light }))))),
      h('div', { class: 'hallbody' },
        h('div', { class: 'posters' }, ...BIG.map((g) => poster(g, notes[g.key]))),
        card,
        section(t('Take your time'), h('div', { class: 'posters two' }, ...CALM.map((g) => poster(g, notes[g.key])))),
        section(t('A minute or two'), h('div', { class: 'tiles' }, ...[...SMALL.filter((g) => g.key !== 'daily'), ...REWARDS, ...WORDS].map((g) => tile(g, notes[g.key])), tile(COINS))),
      ),
    );
    root.append(hallEl);
    hallEl.focus({ preventScroll: true });
    // The hall itself is quiet.
    bed(null);
    const got = gather();
    const tell = () => bank.replaceChildren(coin(purse().coins));
    tell();
    if (got) {
      const said = h('p', { class: 'got', role: 'status' }, t('+{n} coins for your reading', { n: got }));
      bank.after(said);
      flyIn([said]);
    }
    void settle().then(() => bank.isConnected && tell());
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
