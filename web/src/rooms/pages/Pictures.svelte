<script lang="ts">
  // A menu for someone who does not read: a picture for each thing. The first
  // tap says its name out loud, the second one opens it.
  import { onDestroy, onMount } from 'svelte';
  import { host, placeOf, t } from '../host';
  import { dial, easy } from '../easy';
  const s = easy();
  interface Tile { key: string; name: string; pic: string; go: () => unknown }
  let on = $state('');
  let playing = $state('');
  const read = (ref: string) => host.ride('read', placeOf(ref)!);
  const tiles = $derived<Tile[]>([
    { key: 'go', name: t('Go on reading to me'), pic: host.art(36, true), go: async () => host.ride('read', s.at ? placeOf(s.at)! : (await host.reading()).chapters[0]) },
    { key: 'psalm', name: t('The Lord is my shepherd'), pic: host.storyArt('17'), go: () => read('PSA 23') },
    { key: 'jesus', name: t('The story of Jesus'), pic: host.storyArt('23'), go: () => read('LUK 2') },
    { key: 'home', name: t('The son who came home'), pic: host.storyArt('35'), go: () => read('LUK 15') },
    { key: 'afraid', name: t('When I am afraid'), pic: host.storyArt('31'), go: () => read('PSA 91') },
    { key: 'pray', name: t('How to pray'), pic: host.storyArt('26'), go: () => read('MAT 6') },
    ...(host.country === 'GB' ? [] : [{ key: 'radio', name: t('The radio'), pic: host.art(58, true), go: () => host.ride('radio') }]),
    { key: 'talk', name: t('Say what you want'), pic: host.art(15, true), go: () => host.visit('easy/onebutton') },
  ]);
  onMount(() => void host.ease().then((e) => e.goOn && press(tiles[0], true)));
  onDestroy(() => host.hush());
  async function press(x: Tile, now = false) {
    if (playing === x.key) { await host.ride('stop'); playing = ''; return; }
    if (on !== x.key && !now) { on = x.key; if (playing) { await host.ride('stop'); playing = ''; } host.hush(); return void host.say(x.name).catch(() => {}); }
    host.hush();
    on = x.key;
    if (x.key === 'talk') return void x.go();
    const ok = await Promise.resolve(x.go()).catch(() => false);
    if (ok) playing = x.key;
    else void host.say(t('That needs a connection. Try again in a moment.')).catch(() => {});
  }
  function call(p: { name: string; tel: string }) {
    const key = `call${p.name}`;
    if (on !== key) { on = key; host.hush(); return void host.say(t('Call {name}', { name: p.name })).catch(() => {}); }
    location.href = `tel:${dial(p.tel)}`;
  }
</script>

<div class="grid">
  {#each tiles as x (x.key)}<button class:on={on === x.key} class:playing={playing === x.key} onclick={() => press(x)}><img src={x.pic} alt="" /><span class="mark" aria-hidden="true"><svg viewBox="0 0 24 24" width="44" height="44" fill="currentColor"><path d={playing === x.key ? 'M7 5h4v14H7z M13 5h4v14h-4z' : 'M8 4.500l12 7.500-12 7.500z'} /></svg></span><strong>{x.name}</strong></button>{/each}
  {#each s.people as p (p.name)}<button class="who" class:on={on === `call${p.name}`} onclick={() => call(p)}><span class="face" aria-hidden="true">{[...p.name][0]}</span><span class="mark" aria-hidden="true"><svg viewBox="0 0 24 24" width="44" height="44" fill="currentColor"><path d="M6.600 3l3 .500 1.400 4.500-2.300 1.900a13 13 0 0 0 5.400 5.400l1.900-2.300 4.500 1.400.500 3A3 3 0 0 1 18 21C10 21 3 14 3 6a3 3 0 0 1 3.600-3z" /></svg></span><strong>{p.name}</strong></button>{/each}
</div>
<p class="note">{t('The first tap says what it is. The second tap opens it.')}</p>

<style>
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 14px; }
  .grid button { position: relative; aspect-ratio: 1 / 1.12; padding: 0; border: 4px solid transparent; border-radius: 28px; overflow: hidden; background: #0b0908; color: #fff7e6; cursor: pointer; transition: transform 160ms cubic-bezier(0.23, 1, 0.32, 1), border-color 160ms; }
  .grid button:active { transform: scale(0.97); } .grid button:focus-visible { outline: 5px solid var(--accent); outline-offset: 3px; }
  .grid img { width: 100%; height: 100%; object-fit: cover; }
  .grid .on { border-color: #f0bf62; }
  .mark { position: absolute; top: 34%; left: 50%; display: grid; place-items: center; width: 84px; height: 84px; margin: -42px; border-radius: 50%; background: #f0bf62; color: #1c1206; opacity: 0; transform: scale(0.8); transition: opacity 160ms, transform 200ms cubic-bezier(0.23, 1, 0.32, 1); }
  .on .mark { opacity: 1; transform: none; }
  strong { position: absolute; inset: auto 0 0; padding: 52px 12px 14px; background: linear-gradient(to top, rgb(11 9 8 / 0.96) 34%, transparent); font: 600 1.22rem/1.15 var(--ui-font); text-wrap: balance; }
  .face { position: absolute; inset: 0; display: grid; place-items: center; padding-bottom: 26%; background: radial-gradient(circle at 50% 35%, #7a4516, #21120a); font: 600 6rem/1 var(--reading-font); }
  @media (prefers-reduced-motion: reduce) { .grid button, .mark { transition: none; } }
</style>
