// The cards, which come from reading. The temple is in temple.ts.
import { BANK, named, placeOf } from '../bank';
import { host, msg, t } from '../host';
import { flyIn, goRead, h, pill, svg, type Arena, type Game } from '../kit';
import { save, sealed, state, wasRead } from '../state';
import { sfx } from '../sound';

// Cards: a chapter read leaves a sealed pack; tear it open.

const KIND = { person: msg('Person'), place: msg('Place'), object: msg('Object') };
type Card = (typeof BANK.cards)[number];
function face(c: Card, big = false): HTMLElement {
  const el = h('div', { class: `card ${c[0]}${big ? ' large' : ''}` }, h('img', { src: host.art(c[3], false), alt: '', loading: 'lazy' }), h('div', { class: 'foil' }), h('div', { class: 'words' }, h('small', {}, t(KIND[c[0]])), h('strong', {}, c[1]), big && h('p', {}, c[4])));
  if (big) {
    // It turns in the light under the finger.
    const lean = (x: number, y: number) => {
      el.style.setProperty('--rx', `${(0.5 - y) * 28}deg`);
      el.style.setProperty('--ry', `${(x - 0.5) * 34}deg`);
      el.style.setProperty('--fx', `${x * 100}%`);
      el.style.setProperty('--fy', `${y * 100}%`);
    };
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      lean((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    });
    el.addEventListener('pointerleave', () => lean(0.5, 0.5));
  }
  return el;
}
function cards(a: Arena) {
  const book = () => {
    const packs = sealed();
    const got = BANK.cards.filter((c) => c[1] in state.cards);
    const near = BANK.cards.filter((c) => !(c[1] in state.cards) && !wasRead(c[2]));
    a.scene(
      h('div', { class: 'binder' }, h('h2', {}, t('{n} of {all} cards', { n: got.length, all: BANK.cards.length })),
        packs.length ? h('button', { class: 'packs', onclick: () => tear(packs[0]) }, h('span', { class: 'pack' }), h('span', {}, h('strong', {}, t('Packs to open: {n}', { n: packs.length })), h('br'), t('Tap to open one'))) : h('p', { class: 'soft' }, t('Every card is hidden in a chapter. Read it, and the pack is here.')),
        h('div', { class: 'grid' }, ...got.map((c) => {
          const el = h('button', { class: 'bare', 'aria-label': c[1], onclick: () => show(c) }, face(c));
          return el;
        }), ...near.map((c) => h('button', { class: 'bare', onclick: () => host.open(placeOf(c[2])) }, h('div', { class: 'card none' }, h('strong', {}, '?'), h('small', {}, t('Read {place}', { place: named(c[2]) }))))))),
    );
  };
  const show = (c: Card) => {
    a.scene(h('div', { class: 'one' }, face(c, true), goRead(c[2]), h('div', { class: 'pills' }, pill(t('All cards'), book, true))));
    sfx.whoosh();
  };
  const tear = (c: Card) => {
    let torn = 0;
    const strip = h('span', { class: 'strip' });
    const pack = h('div', { class: 'pack giant', role: 'button', tabindex: '0', 'aria-label': t('Tear it open') }, strip, svg('M12 3c3 4 6 6 6 10a6 6 0 0 1-12 0c0-2 1-3 2-4 0 2 1 3 2 3-1-3 0-6 2-9z'));
    const open = () => {
      if (torn >= 1) return;
      torn = 1;
      state.cards[c[1]] = Date.now();
      state.light += 15;
      save();
      sfx.open();
      host.buzz(60);
      a.fx.at(pack, 80);
      pack.animate([{ transform: 'none' }, { transform: 'scale(1.3)', opacity: 0 }], { duration: 400, fill: 'forwards' });
      a.after(330, () => {
        const card = face(c, true);
        a.scene(h('div', { class: 'one' }, card, goRead(c[2]), h('div', { class: 'pills' }, sealed().length > 0 && pill(t('Open the next'), () => tear(sealed()[0]), true), pill(t('All cards'), book))));
        if (!host.calm) card.animate([{ transform: 'perspective(900px) rotateY(180deg) scale(0.5)' }, { transform: 'perspective(900px) rotateY(0) scale(1)' }], { duration: 900, easing: 'cubic-bezier(0.22,1,0.36,1)' });
      });
    };
    let x0: number | null = null;
    pack.addEventListener('pointerdown', (e) => ((x0 = e.clientX), pack.setPointerCapture(e.pointerId)));
    pack.addEventListener('pointermove', (e) => {
      if (x0 === null || torn >= 1) return;
      const p = Math.min(1, Math.abs(e.clientX - x0) / (pack.offsetWidth * 0.75));
      strip.style.clipPath = `inset(0 0 0 ${p * 100}%)`;
      if (Math.random() < 0.3) sfx.scratch(), a.fx.burst(e.clientX, pack.getBoundingClientRect().top + 24, 2);
      if (p === 1) open();
    });
    pack.addEventListener('pointerup', () => (x0 = null));
    pack.addEventListener('keydown', (e) => (e.key === 'Enter' || e.key === ' ') && open());
    a.scene(h('div', { class: 'one' }, pack, h('p', { class: 'soft' }, t('Swipe across the top to tear it')), h('div', { class: 'pills' }, pill(t('Open it'), open))));
    flyIn([pack], 'translateY(-60vh) rotate(-12deg)');
  };
  book();
}

// Choose the road: stand where they stood, and choose before you know.

// Armor of God: forge a piece for each habit kept, then stand behind the shield.

// Arc hunter: draw a line of light from one verse to the one it belongs with.

// Forty days: one small task a day, and the road waits for you when you miss one.

// Hidden scrolls: a riddle, a chapter few people read, and something in a jar.

export const REWARDS: Game[] = [
  { key: 'cards', title: msg('Collectible cards'), under: msg('Found by reading, never for sale'), how: '', straight: true, icon: 'M6 4h9v14H6z M15 7l4 1-3 12-8-2', art: 57, sound: 'heaven', play: cards },
];
