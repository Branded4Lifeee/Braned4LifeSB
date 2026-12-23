// The coins: how many there are, what brings them, and the looks they buy.
import { today } from '../bank';
import { host, msg, t } from '../host';
import { flyIn, h, pill, type Arena } from '../kit';
import { lookFrom } from '../../lib/page/look';
import { save, state } from '../state';
import { sfx } from '../sound';
import { coin, wants } from './camp';
import { codeOf, LOOKS } from './looks';
import { earned, purse, settle, wallet } from './purse';
import { EARN, levelOfItem, priceOf } from './rules';

/**
 * Coins for the chapters read since the last time, up to what a day allows.
 * A reader who comes for the first time is paid for the week before.
 */
export function gather(): number {
  const since = state.gathered ?? Date.now() - 7 * 864e5;
  const fresh = Object.entries(host.read).filter(([, at]) => at > since).sort((a, b) => a[1] - b[1]);
  const midnight = new Date().setHours(0, 0, 0, 0);
  let got = fresh.some(([, at]) => at >= midnight) ? earned('day', String(today())) : 0;
  let last = since;
  for (const [key, at] of fresh) {
    const c = earned('chapter', key);
    // The rest waits for tomorrow, when the day has room again.
    if (!c && (purse().day.made.chapter?.length ?? 0) >= EARN.chapter[1]) break;
    got += c;
    last = at;
  }
  state.gathered = last;
  save();
  return got;
}

const WAYS: [string, string][] = [
  [msg('A chapter read'), 'chapter'],
  [msg('A day with reading in it'), 'day'],
  [msg('A chapter of the ark finished'), 'ark'],
  [msg('A battle won, at Jericho or in the valley'), 'game'],
];
export function coins(a: Arena) {
  const held = h('div', { class: 'held' });
  const note = h('p', { class: 'gold', role: 'status' });
  const looks = h('div', { class: 'looks' });
  const root = h('div', { class: 'coins' });
  const wear = (code: string | null) => {
    // The look made from the reader's own picture is kept, to go back to.
    if (host.look && !Object.keys(LOOKS).some((k) => codeOf(k) === host.look)) state.ownLook = host.look;
    save();
    host.look = code;
    host.wear(code);
    sfx.open();
    paint();
  };
  const card = (code: string | null, title: string, about: string, recipe: Parameters<typeof lookFrom> | null, price: number | null, tap: (b: HTMLButtonElement) => void) => {
    const on = (host.look ?? null) === code;
    const c = recipe ? lookFrom(...recipe) : { base: '#0b0908', glow: '#d9742a', line: '#2f2824', text: '#f2ebdf', accent: '#dcb36a' };
    return h('button', { class: `look ${on ? 'on' : ''}`, 'aria-pressed': String(on), style: `--l-base:${c.base};--l-glow:${c.glow};--l-line:${c.line};--l-text:${c.text};--l-accent:${c.accent}`, onclick: (e: Event) => tap(e.currentTarget as HTMLButtonElement) }, h('div', {}, h('strong', {}, title), h('br'), h('span', {}, about)), on ? h('b', {}, t('Worn now')) : price === null ? h('b', {}, t('Wear it')) : coin(price));
  };
  const paint = () => {
    const p = purse();
    held.replaceChildren(coin(p.coins));
    looks.replaceChildren(
      ...Object.entries(LOOKS).map(([key, l]) => {
        const { page, light, strength, dark } = l.recipe;
        const mine = levelOfItem(p, key) > 0;
        return card(codeOf(key), t(l.title), t(l.about), [page, light, strength, dark], mine ? null : priceOf(p, key), (b) => {
          if (mine) return wear(codeOf(key));
          void wants(a, key, b, () => wear(codeOf(key)), (text) => ((note.textContent = text), note.scrollIntoView({ block: 'center', behavior: host.calm ? 'auto' : 'smooth' })), () => host.signIn());
        });
      }),
      card(null, t('Ember'), t('The dark look everyone starts with'), null, null, () => wear(null)),
      ...(state.ownLook ? [card(state.ownLook, t('Your own look'), t('Made from your picture'), null, null, () => wear(state.ownLook!))] : []),
    );
  };
  root.append(
    held,
    h('p', { class: 'soft' }, t('Kept for good. Coins are earned, never bought with money.')),
    ...(wallet.signedIn === false ? [h('p', {}, t('Coins, unlocks and your place on the board are kept with your free account, so they follow you between the app and the website. What you have run so far comes with you.')), h('div', { class: 'pills' }, pill(t('Sign in or sign up'), () => host.signIn(), true))] : []),
    h('h2', {}, t('Looks for the whole app')),
    note,
    looks,
    h('h2', {}, t('What brings coins')),
    h('ul', { class: 'ways' }, h('li', {}, h('span', {}, t('Gold gathered in the Red Sea run')), coin('+1')), ...WAYS.map(([text, what]) => h('li', {}, h('span', {}, t(text), ' ', h('small', { class: 'soft' }, t('up to {n} a day', { n: EARN[what][1] }))), coin(`+${EARN[what][0]}`)))),
  );
  a.scene(root);
  paint();
  flyIn([...looks.children]);
  void settle().then(() => !a.gone && paint());
}
