// The camp by the sea: where a run starts from. Runners, upgrades, challenges
// and the board, over the 3D scene.
import { host, msg, t } from '../host';
import { flyIn, h, pill, svg, type Arena } from '../kit';
import { sfx } from '../sound';
import { board, choose, purchase, purse, rename, settle, wallet } from './purse';
import { CALEB_SET, dailies, GIFTS, has, levelOfItem, priceOf, setOf, SHOP, timesOf, type Gift, type Purse, type Task } from './rules';
import { today } from '../bank';

export const GIFT_WORDS: Record<Gift | 'head' | 'eagle' | 'breath' | 'hands' | 'hay' | 'pitch', [string, string, string]> = {
  cloud: [msg('Pillar of cloud'), msg('Stands behind you, and takes one fall for you'), 'M7 18a4 4 0 0 1-1-8 6 6 0 0 1 11-2 5 5 0 0 1 0 10z'],
  wind: [msg('East wind'), msg('Carries you through everything in the way'), 'M3 9h11a3 3 0 1 0-3-3 M3 13h16a3 3 0 1 1-3 3 M3 17h7'],
  staff: [msg('Staff of Moses'), msg('Draws the gold to you from every lane'), 'M9 21V8a4 4 0 1 1 8 0'],
  jubilee: [msg('Jubilee'), msg('Gold and points count twice'), 'M4 10c6 0 9-2 13-5v14c-4-3-7-5-13-5z M20 9v6'],
  hind: [msg('Feet like a deer'), msg('Jump right over the rocks'), 'M6 20l4-9 5-2 3-5 M10 11l4 9 M18 4l3 2'],
  head: [msg('Early start'), msg('The chariots fall back sooner'), 'M12 7v5l4 2 M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z'],
  eagle: [msg('Eagles’ wings'), msg('Fly over the first 400 steps. Tap it as the run begins.'), 'M12 14C9 8 5 7 2 7c1 5 4 8 10 10 6-2 9-5 10-10-3 0-7 1-10 7z'],
  hands: [msg('Shem, Ham and Japheth'), msg('More hands: beams forgive more, and there is more time'), 'M8 11a3 3 0 1 0 0-.1 M16 11a3 3 0 1 0 0-.1 M3 20c0-6 10-6 10 0 M13 15c4-2 8 0 8 5'],
  hay: [msg('Full stores'), msg('The animals wait longer before they fret'), 'M4 20h16l-2-9H6z M8 11c0-6 8-6 8 0'],
  pitch: [msg('Thicker pitch'), msg('The ark can take one more blow'), 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z'],
  breath: [msg('Second wind'), msg('Get up one more time after a fall'), 'M12 20C5 15 3 12 3 8.500a4.500 4.500 0 0 1 9-1 4.500 4.500 0 0 1 9 1C21 12 19 15 12 20z'],
};
const WHO: Record<string, [string, string]> = {
  eli: [msg('Eli'), msg('With the bread that had no time to rise')],
  naomi: [msg('Naomi'), msg('Would not leave her mother’s jar behind')],
  shua: [msg('Old Shua'), msg('A shepherd who can still outrun you')],
  khepri: [msg('Khepri'), msg('An Egyptian who came along (Exodus 12:38)')],
  miriam: [msg('Miriam'), msg('Her tambourine is ready for the far shore')],
  caleb: [msg('Caleb'), msg('Already sure of the land ahead')],
};
export const coin = (n: number | string) => h('span', { class: 'purse' }, String(n));

/** A task in words. */
export function wordsOf(x: Task): string {
  const n = { n: x.goal };
  if (x.stat === 'steps') return x.once ? t('Run {n} steps in one run', n) : t('Run {n} steps in all', n);
  if (x.stat === 'gold') return x.once ? t('Gather {n} gold in one run', n) : t('Gather {n} gold', n);
  if (x.stat === 'jumps') return x.once ? t('Jump {n} times in one run', n) : t('Jump {n} times', n);
  if (x.stat === 'slides') return x.once ? t('Slide {n} times in one run', n) : t('Slide {n} times', n);
  if (x.stat === 'corners') return x.once ? t('Take {n} corners in one run', n) : t('Take {n} corners', n);
  if (x.stat === 'gifts') return x.once ? t('Pick up {n} gifts in one run', n) : t('Pick up {n} gifts', n);
  if (x.stat === 'calm') return t('Run {n} steps without a stumble', n);
  return x.goal === 1 ? t('Reach the far shore') : t('Reach the far shore {n} times', n);
}
export function taskRow(x: Task, done: number, fresh = false) {
  const full = done >= x.goal;
  return h('li', { class: `task ${full ? 'full' : ''} ${fresh ? 'fresh' : ''}` }, h('span', {}, wordsOf(x)), full ? svg('M5 12l5 5 9-11') : coin(`+${x.pays}`), h('div', { class: 'fuse' }, h('i', { style: `transform:scaleX(${Math.min(1, done / x.goal)})` })), h('small', {}, `${Math.min(done, x.goal)} / ${x.goal}`));
}
export const missions = (p: Purse, fresh: number[] = []) => h('ul', { class: 'tasks' }, ...setOf(p.set).map((x, i) => taskRow(x, p.going[i], fresh.includes(i))));
export const todays = (p: Purse, fresh: number[] = []) => {
  const now = p.day.day === today();
  return h('ul', { class: 'tasks' }, ...dailies(today()).map((x, i) => taskRow(x, now ? p.day.going[i] : 0, fresh.includes(i))));
};

/** Buys, or says what is missing. */
export async function wants(a: Arena, item: string, b: HTMLButtonElement, then: () => void, note: (text: string) => void, sign: () => void) {
  const price = priceOf(purse(), item);
  if (price === null) return;
  if (wallet.signedIn === false) return sign();
  if (purse().coins < price) return a.bad(b), note(t('{n} more coins for that. Run, read or meet a challenge.', { n: price - purse().coins }));
  b.disabled = true;
  const ok = await purchase(item);
  if (a.gone) return;
  b.disabled = false;
  if (!ok) return !wallet.signedIn && navigator.onLine ? sign() : note(t('The shop needs a connection. Try again when you are online.'));
  a.fx.at(b, 40);
  sfx.win();
  then();
}
const home = () => [h('h2', {}, t('Your coins need a home')), h('p', {}, t('Coins, unlocks and your place on the board are kept with your free account, so they follow you between the app and the website. What you have run so far comes with you.')), h('div', { class: 'pills' }, pill(t('Sign in or sign up'), () => host.signIn(), true))];
/** One thing in the shop, with its button. */
export function ware(a: Arena, item: keyof typeof GIFT_WORDS, then: () => void) {
  const p = purse();
  const [title, about, icon] = GIFT_WORDS[item];
  const s = SHOP[item];
  const n = levelOfItem(p, item);
  const price = priceOf(p, item);
  const said = h('small', { class: 'gold', role: 'status' });
  return h('li', { class: 'ware' }, svg(icon), h('div', {}, h('strong', {}, t(title)), h('span', {}, t(about)), s.kind === 'help' ? h('small', {}, t('You have {n}', { n })) : h('span', { class: 'pips', role: 'img', 'aria-label': `${n} / ${s.price.length}` }, ...s.price.map((_, i) => h('i', { class: i < n ? 'on' : '' }))), said), price === null ? h('b', {}, t('Full')) : h('button', { class: `pill ${p.coins >= price ? 'main' : ''}`, 'aria-label': `${t(title)}: ${price}`, onclick: (e: Event) => {
    const b = e.currentTarget as HTMLButtonElement;
    void wants(a, item, b, then, (text) => (said.textContent = text), () => b.closest('.sheetbox')?.replaceChildren(...home()));
  } }, coin(price)));
}

export interface Camp {
  close(): void;
}
/** [seen] shows a runner in the scene, [run] starts. */
export function camp(a: Arena, seen: (runner: string) => void, run: () => void): Camp {
  const root = h('div', { class: 'camp' });
  const sheet = h('div', { class: 'sheetbox', hidden: true });
  const money = h('div', { class: 'money' });
  const order = Object.keys(WHO);
  let at = Math.max(0, order.indexOf(purse().runner));
  const name = h('h1', {});
  const line = h('p', {});
  const under = h('div', { class: 'pills' });

  const want = (item: string, b: HTMLButtonElement, then: () => void) => wants(a, item, b, () => (paint(), then()), note, () => open('sign'));
  const said = h('p', { class: 'note', role: 'status' });
  const note = (text: string) => {
    said.textContent = text;
    flyIn([said]);
    a.after(3200, () => said.textContent === text && (said.textContent = ''));
  };
  const paint = () => {
    const p = purse();
    money.replaceChildren(coin(p.coins), h('span', { class: 'times' }, `×${timesOf(p)}`));
    const who = order[at];
    name.textContent = t(WHO[who][0]);
    line.textContent = t(WHO[who][1]);
    const mine = has(p, who);
    const price = priceOf(p, who);
    under.replaceChildren(
      mine
        ? h('button', { class: 'pill main run', onclick: () => {
          if (p.runner !== who) void choose(who);
          sfx.open();
          run();
        } }, t('Run'))
        : who === 'caleb'
          ? h('p', { class: 'gold' }, t('Comes along after {n} sets of missions', { n: CALEB_SET }))
          : h('button', { class: 'pill main', onclick: (e: Event) => void want(who, e.currentTarget as HTMLButtonElement, () => seen(who)) }, t('Unlock'), coin(price ?? 0)),
    );
  };
  const turn = (d: number) => {
    at = (at + d + order.length) % order.length;
    sfx.tap();
    seen(order[at]);
    paint();
    flyIn([name, line], `translateX(${d * 40}px)`);
  };

  type Page = 'shop' | 'tasks' | 'board' | 'sign';
  const open = (page: Page) => {
    sheet.hidden = false;
    const p = purse();
    const kids: HTMLElement[] = [];
    if (page === 'shop') {
      const row = (item: keyof typeof GIFT_WORDS) => ware(a, item, () => (paint(), open('shop')));
      kids.push(h('h2', {}, t('Upgrades')), h('p', { class: 'soft' }, t('Kept for good. Coins are earned, never bought with money.')), h('ul', { class: 'wares' }, ...GIFTS.map((g) => row(g)), row('head')), h('h2', {}, t('For one run')), h('ul', { class: 'wares' }, row('eagle'), row('breath')));
    } else if (page === 'tasks') {
      kids.push(h('h2', {}, t('Today')), todays(p), h('h2', {}, t('Missions, set {n}', { n: p.set + 1 })), h('p', { class: 'soft' }, t('Each finished set makes all your points count once more: now ×{n}.', { n: timesOf(p) })), missions(p));
    } else if (page === 'board') {
      const list = h('ol', { class: 'ranks' });
      const mine = h('p', { class: 'soft' }, t('Fetching the board…'));
      kids.push(h('h2', {}, t('This week, furthest run')), mine, list);
      void board().then((b) => {
        if (!b) return void (wallet.signedIn === false ? open('sign') : (mine.textContent = t('The board needs a connection. Try again when you are online.')));
        mine.textContent = b.mine ? t('You are number {n}, with {steps} steps.', { n: b.mine.place, steps: b.mine.steps }) : t('Run once this week to be on it.');
        list.replaceChildren(...b.top.map((r, i) => h('li', { class: r.me ? 'me' : '' }, h('b', {}, String(i + 1)), h('span', {}, r.name, r.me && h('small', {}, ` ${t('You')}`)), h('strong', {}, String(r.steps)))));
        const who = () => `${t('Others see you as “{name}”, never your own name.', { name: wallet.name })}`;
        const words = h('p', { class: 'soft' }, who());
        const hide = pill(wallet.shown ? t('Hide me') : t('Show me'), async () => {
          await rename({ shown: !wallet.shown });
          hide.textContent = wallet.shown ? t('Hide me') : t('Show me');
        });
        sheet.append(words, h('div', { class: 'pills' }, pill(t('Another name'), async () => {
          await rename({ another: true });
          words.textContent = who();
        }), hide));
      });
    } else {
      kids.push(...home());
    }
    sheet.replaceChildren(h('button', { class: 'round', 'aria-label': t('Close'), onclick: () => (sheet.hidden = true) }, svg('M6 6l12 12M18 6L6 18')), ...kids);
    sheet.scrollTop = 0;
    flyIn([sheet], 'translateY(60px)');
  };
  const tab = (page: Page, text: string, icon: string) => h('button', { class: 'tab', onclick: () => (sfx.tap(), open(page)) }, svg(icon), h('span', {}, text));
  root.append(
    money,
    h('div', { class: 'who' }, h('button', { class: 'round', 'aria-label': t('Previous'), onclick: () => turn(-1) }, svg('M15 5l-7 7 7 7')), h('div', {}, name, line), h('button', { class: 'round', 'aria-label': t('Next'), onclick: () => turn(1) }, svg('M9 5l7 7-7 7'))),
    said,
    under,
    h('nav', { class: 'tabs' }, tab('shop', t('Upgrades'), GIFT_WORDS.wind[2]), tab('tasks', t('Challenges'), 'M5 12l4 4L19 6 M5 20h14'), tab('board', t('Leaderboard'), 'M8 4h8v7a4 4 0 0 1-8 0z M12 15v5 M8 20h8 M8 6H4c0 3 1 5 4 5 M16 6h4c0 3-1 5-4 5')),
    sheet,
  );
  a.body.append(root);
  paint();
  flyIn([...root.children].filter((x) => x !== sheet));
  void settle().then(() => !a.gone && root.isConnected && paint());
  return { close: () => root.remove() };
}
