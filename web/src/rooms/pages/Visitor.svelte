<script lang="ts">
  // Someone new scans a code by the door and says hello. Nothing to install.
  import { host, t } from '../host';
  import { sheetIn, sheets, type Sheet } from '../sheets.svelte';
  import Ending from '../parts/Ending.svelte';
  import Made from '../parts/Made.svelte';
  import Mine from '../parts/Mine.svelte';
  import { paper } from '../print/plain';
  import { press, sheetsPdf } from '../print/poster';
  const box = sheets('visitor');
  let id = $state(sheetIn(host.link));
  let sheet = $state<Sheet | null>(null);
  let bad = $state('');
  let busy = $state(false);
  let church = $state('');
  let words = $state('');
  let name = $state('');
  let reach = $state('');
  let from = $state('');
  let pray = $state('');
  let thanks = $state(false);
  const size = paper();
  const url = $derived(`${host.site}parish/visitor#${id}`);
  async function run(f: () => Promise<unknown>) { busy = true; bad = ''; try { await f(); } catch (e) { bad = (e as Error).message || t('That did not work. Check the connection and try again.'); } busy = false; }
  const look = () => run(async () => { sheet = null; sheet = await box.look(id); });
  $effect(() => { if (id) void look(); });
  const make = (e: Event) => { e.preventDefault(); void run(async () => { id = await box.make(church, { words }, Date.now() + 365 * 864e5); }); };
  const hello = (e: Event) => { e.preventDefault(); void run(async () => { await box.sign(id, sheet!.title, { name, reach, from, pray }); thanks = true; scrollTo(0, 0); if (!sheet!.mine) box.forget(id); }); };
  const poster = async () => sheetsPdf([await press(size.w * 2.8, size.h * 2.8, { top: sheet!.title, big: 'New here? Say hello', line: 'Point your camera here. Nothing to install.', foot: 'Tell us your name, or only a prayer. We will not chase you.', code: url, scan: true, art: 78 })], size, 'Say hello');
  const day = (n: unknown) => new Date(Number(n)).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
</script>

{#if bad}<p class="warn" role="alert">{bad}</p>{/if}
{#if id && sheet?.mine}
  <h2 class="name">{sheet.title}</h2>
  <Made name="say-hello.pdf" label={t('Print the poster for the door')} make={poster} />
  <button class="btn soft wide top" onclick={() => host.share(url)}>{t('Send the link')}</button>
  <h2>{t('Who said hello')}</h2>
  {#each [...sheet.lines].reverse() as l (l.n)}
    <article class="card" class:done={l.done}><h3>{l.name}</h3><small>{day(l.at)}</small>
      {#if l.from}<p>{l.from}</p>{/if}{#if l.pray}<p class="pray">{l.pray}</p>{/if}{#if l.reach}<p><b>{l.reach}</b></p>{/if}
      <div class="line"><button class="btn soft" onclick={() => run(async () => { await box.note(id, l.n, { done: l.done ? '' : '1' }); sheet = await box.look(id); })}>{l.done ? t('Greeted') + ' ✓' : t('I got back to them')}</button><button class="btn soft" onclick={() => run(async () => { await box.wipe(id, l.n); sheet = await box.look(id); })}>{t('Erase')}</button></div></article>
  {:else}<p class="lead">{t('Nobody yet. Put the poster where people stand and wait: by the door, the coffee or the restroom.')}</p>{/each}
  <Ending {sheet} end={() => run(async () => { await box.end(id); id = ''; sheet = null; })} back={() => { id = ''; sheet = null; }} note={t('Only this device can read what people wrote.')} />
{:else if id && sheet && thanks}
  <div class="hero"><img src={host.art(63, true)} alt="" /><h2>{t('Thank you. We are glad you came.')}</h2></div>
  <p class="lead">{t('Someone from {church} will read this. Until then, here is a Bible that costs nothing and reads out loud.', { church: sheet.title })}</p>
  <button class="btn wide" onclick={() => host.visit('today')}>{t('Open the Bible')}</button>
{:else if id && sheet}
  <h2 class="name">{sheet.title}</h2>
  <p class="lead">{sheet.about.words || t('We are glad you are here. Tell us as much or as little as you like.')}</p>
  <form onsubmit={hello}>
    <label>{t('Your first name')}<input type="text" bind:value={name} maxlength="40" autocomplete="given-name" required /></label>
    <label>{t('What brought you here?')}<input type="text" bind:value={from} maxlength="200" /></label>
    <label>{t('Can we pray for something?')}<textarea rows="3" bind:value={pray} maxlength="400"></textarea></label>
    <label>{t('A phone number or email, only if you want to hear from us')}<input type="text" bind:value={reach} maxlength="80" /></label>
    <button class="btn wide" disabled={busy || !name.trim()}>{t('Say hello')}</button>
  </form>
  <p class="note">{t('Only the person at this church who made this card can read it. It is erased within a little over a year, or when they delete it. Nothing is sent to anyone else.')}</p>
{:else if !id}
  <p class="lead">{t('A new person points their phone at a code and says hello. No app, no form at the front, and nobody made to stand up.')}</p>
  <Mine list={box.mine} pick={(k) => (id = k)} />
  <form onsubmit={make}>
    <h2>{t('Make a card for your church')}</h2>
    <label>{t('Your church')}<input type="text" bind:value={church} maxlength="60" required /></label>
    <label>{t('Your welcome, in your own words')}<textarea rows="3" bind:value={words} maxlength="300" placeholder={t('We are glad you are here. Tell us as much or as little as you like.')}></textarea></label>
    <button class="btn wide" disabled={busy || !church.trim()}>{t('Make the card')}</button>
  </form>
{/if}

<style>
  .name { font-size: clamp(1.9rem, 8vw, 2.8rem); } .top { margin: 10px 0; } article { margin: 10px 0; } article h3 { margin: 0; } article small { color: var(--muted); } .pray { font-family: var(--reading-font); font-size: 1.15rem; } .done { opacity: 0.7; } article .line { margin-top: 10px; }
</style>
