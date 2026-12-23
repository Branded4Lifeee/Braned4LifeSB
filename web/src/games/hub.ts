// The hall of games: every game, what has been won, and the way in and out.
import css from './games.css?inline';
import { today } from './bank';
import { host, msg, setHost, t, type Host } from './host';
import { Arena, flyIn, h, pill, svg, type Game } from './kit';
import { SMALL } from './g/small';
import { REWARDS } from './g/rewards';
import { WORDS } from './g/words';
import { levelOf, lightFor, loadState, sealed, state } from './state';
import { coin } from './run/camp';
import { coins, gather } from './run/coins';
import { purse, settle } from './run/purse';
import { bed, sfx, silence, still } from './sound';

/** Not a game: the coins and what they buy, at its own address. */
const COINS: Game = { key: 'coins', title: msg('Coins and looks'), under: msg('New colours for the whole app, for coins you earn'), how: '', straight: true, icon: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z M12 8v8 M9.500 10h5 M9.500 14h5', art: 75, play: coins };
const all: Game[] = [...SMALL, ...REWARDS, ...WORDS, COINS];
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
  const poster = (g: Game, note = '') => h('button', { class: 'poster', onclick: () => start(g) }, h('img', { src: host.art(g.art, true), alt: '' }), h('strong', {}, t(g.title)), h('span', {}, note || t(g.under)));
  const hall = () => {
    hallEl?.remove();
    const level = levelOf(state.light);
    const p = (state.light - lightFor(level)) / (lightFor(level + 1) - lightFor(level));
    const packs = sealed().length;
    const done = state.daily?.day === today() && (state.daily.won || state.daily.tries.length > 5);
    const notes: Record<string, string> = {
      cards: packs ? t('Packs to open: {n}', { n: packs }) : '',
    };
    const bank = h('button', { class: 'bank', 'aria-label': t('Coins and looks'), onclick: () => start(COINS) }, coin(purse().coins));
    const card = h('button', { class: `today ${done ? 'done' : ''}`, onclick: () => start(by('daily')) }, h('span', { class: 'cells', 'aria-hidden': 'true' }, ...Array.from({ length: 5 }, () => h('i'))), h('strong', {}, t('Daily verse puzzle')), h('span', {}, done ? t('Done for today. {n} days running.', { n: state.streak }) : t('One missing word, the same for everyone')));
    hallEl = h('main', { class: 'hall', tabindex: '-1', 'aria-label': t('Games') },
      h('header', { class: 'halltop' }, h('img', { src: host.art(75, true), alt: '' }), h('button', { class: 'round', 'aria-label': t('Close'), onclick: () => host.close() }, svg('M6 6l12 12M18 6L6 18')), h('div', {}, bank, h('h1', {}, t('Games')), h('div', { class: 'lampbar' }, h('span', {}, t('Level {n}', { n: level })), h('div', { class: 'fuse' }, h('i', { style: `transform:scaleX(${p})` })), h('span', {}, t('{n} light', { n: state.light }))))),
      h('div', { class: 'hallbody' },
        card,
        h('div', { class: 'posters' }, ...[...SMALL.filter((g) => g.key !== 'daily'), ...REWARDS, ...WORDS].map((g) => poster(g, notes[g.key])), poster(COINS)),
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
