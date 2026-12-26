<script lang="ts">
  // The whole screen is one button. Tap: it reads, or stops. Hold and talk:
  // it does what you say.
  import { onDestroy, onMount } from 'svelte';
  import { host, named, placeOf, refAt, t, tongue, type Place } from '../host';
  import { easy, dial } from '../easy';
  import { chime, deaf, finish, listen, wakeEar } from '../ear';
  import { personIn, wishOf } from '../spoken';
  const s = easy();
  let at = $state<Place>({ book: 0, chapter: 1 });
  let on = $state(false);
  let mode = $state<'rest' | 'hear' | 'think'>('rest');
  let said = $state('');
  let loud = $state(0);
  let held: ReturnType<typeof setTimeout> | undefined;
  let holding = false;
  let gone = false;
  const label = $derived(at.book ? named(refAt(at)) : '');
  onMount(async () => {
    const kept = s.at ? placeOf(s.at) : null;
    at = kept ?? (await host.reading()).chapters[0] ?? { book: 19, chapter: 23 };
    host.awake(true);
    if ((await host.ease()).goOn && !gone) void read(at);
  });
  onDestroy(() => { gone = true; clearTimeout(held); deaf(); host.hush(); host.awake(false); });
  async function tell(text: string) { said = text; await host.say(text).catch(() => {}); }
  async function read(place: Place) {
    at = { book: place.book, chapter: place.chapter };
    s.at = refAt(at);
    host.hush();
    on = await host.ride('read', at).catch(() => false);
    said = on ? '' : t('That needs a connection. Try again in a moment.');
  }
  async function stop() { host.hush(); await host.ride('stop').catch(() => false); on = false; }
  function step(by: 1 | -1) {
    const n = host.books.findIndex((b) => b.id === at.book);
    const b = host.books[n];
    const c = at.chapter + by;
    if (c >= 1 && c <= b.chapters) return read({ book: b.id, chapter: c });
    const o = host.books[n + by];
    return read(o ? { book: o.id, chapter: by > 0 ? 1 : o.chapters } : at);
  }
  const HELP = () => t('Hold the screen and say: read Psalm 23. Or say: next chapter, stop, radio, pray, or call and a name.');
  async function hear() {
    await stop();
    mode = 'hear';
    navigator.vibrate?.(30);
    wakeEar();
    await chime();
    if (!holding) { mode = 'rest'; return; }
    const got = await listen((n) => (loud = n));
    loud = 0;
    mode = 'think';
    if ('why' in got) {
      mode = 'rest';
      return void tell(got.why === 'mic' ? t('The microphone is not allowed. Allow it in the settings of this device, and try again.') : got.why === 'silent' ? HELP() : got.why === 'limit' ? t('I cannot listen any more today. Tap the screen, and I will read.') : t('I need the internet to understand you. Tap the screen, and I will read.'));
    }
    mode = 'rest';
    said = `“${got.text}”`;
    const w = wishOf(got.text, host.books, tongue() === 'es');
    if (!w || w.do === 'help') return void tell(HELP());
    if (w.do === 'read') { await tell(named(refAt({ book: w.place.book, chapter: w.place.chapter }))); return void read(w.place); }
    if (w.do === 'go' || w.do === 'again') return void read(at);
    if (w.do === 'next') return void step(1);
    if (w.do === 'back') return void step(-1);
    if (w.do === 'radio') { on = await host.ride('radio').catch(() => false); if (!on) void tell(t('The radio needs the internet.')); return; }
    if (w.do === 'story') return void read({ book: placeOf('LUK 15')!.book, chapter: 15 });
    if (w.do === 'pray') return void read({ book: placeOf('PSA 51')!.book, chapter: 51 });
    if (w.do === 'call') {
      const p = personIn(w.name, s.people);
      if (!p) return void tell(t('I do not have a number for {name}.', { name: w.name }));
      await tell(t('Calling {name}.', { name: p.name }));
      location.href = `tel:${dial(p.tel)}`;
    }
  }
  function down(e: PointerEvent) {
    if (mode !== 'rest' || e.button) return;
    holding = true;
    held = setTimeout(() => { held = undefined; void hear(); }, 420);
  }
  function up() {
    if (!holding) return;
    holding = false;
    if (held) { clearTimeout(held); held = undefined; void (on ? stop() : read(at)); }
    // It may only just have begun: what is said right after the button counts too.
    else if (mode === 'hear') setTimeout(finish, 250);
  }
  /** Space and Enter tap; holding Space talks. */
  function key(e: KeyboardEvent, dir: 'down' | 'up') {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    e.preventDefault();
    if (e.repeat) return;
    if (dir === 'down') down(new PointerEvent('pointerdown')); else up();
  }
</script>

<div class="full one" class:on class:hear={mode === 'hear'}>
  <button class="all" style="--l:{loud}" onpointerdown={down} onpointerup={up} onpointercancel={up} onkeydown={(e) => key(e, 'down')} onkeyup={(e) => key(e, 'up')} oncontextmenu={(e) => e.preventDefault()} aria-describedby="onebutton-tip">
    <span class="disc" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d={mode === 'hear' ? 'M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3z M6 11h2a4 4 0 0 0 8 0h2a6 6 0 0 1-5 5.900V21h-2v-4.100A6 6 0 0 1 6 11z' : on ? 'M7 5h4v14H7z M13 5h4v14h-4z' : 'M8 4.500l12 7.500-12 7.500z'} /></svg></span>
    <span class="name" lang={tongue()}>{mode === 'hear' ? '' : label}</span>
    <span class="what">{mode === 'hear' ? t('I am listening') : mode === 'think' ? t('One moment…') : on ? t('Tap to stop') : t('Tap to hear it')}</span>
    <span class="tip" id="onebutton-tip">{said || t('Hold and say: read Psalm 23')}</span>
  </button>
  <p class="sr" role="status">{said}</p>
  <button class="shut" onclick={() => host.visit('today')} aria-label={t('Close')}>✕</button>
</div>

<style>
  .one { background: radial-gradient(120% 80% at 50% 34%, #57300f, #150c05 72%); transition: background 300ms; }
  .all { display: grid; align-content: center; justify-items: center; gap: 22px; width: 100%; min-height: 100dvh; padding: 72px 24px 40px; border: 0; background: none; color: #fff7e6; cursor: pointer; touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
  .all:focus-visible { outline: 8px solid #ffd27a; outline-offset: -12px; }
  .disc { display: grid; place-items: center; width: min(58vw, 300px); aspect-ratio: 1; border-radius: 50%; background: #f0bf62; color: #1c1206; box-shadow: 0 0 0 calc(var(--l, 0) * 60px) rgb(240 191 98 / 0.28); transition: transform 160ms cubic-bezier(0.23, 1, 0.32, 1), background 200ms, box-shadow 90ms; }
  .all:active .disc { transform: scale(0.95); } .hear .disc { background: #ffefd0; }
  svg { width: 56%; }
  .name { font: 600 clamp(2.6rem, 13vw, 4.6rem)/1.05 var(--reading-font); text-align: center; min-height: 1.05em; }
  .what { font: 700 clamp(1.6rem, 7vw, 2.3rem) var(--ui-font); }
  .tip { max-width: 22em; font: 500 clamp(1.2rem, 5vw, 1.55rem)/1.35 var(--ui-font); color: #f0dcb8; text-align: center; text-wrap: balance; }
  .one .shut { width: 60px; height: 60px; }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  @media (prefers-reduced-motion: reduce) { .disc { transition: none; } }
</style>
