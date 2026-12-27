<script lang="ts">
  // The porch light: a lamp left on for someone who is not home. It can sit
  // on the phone's home screen, and a link can show them that it is still on.
  import { onMount } from 'svelte';
  import { host, isoDay, daysTo, t } from '../host';
  import { keep } from '../keep.svelte';
  import { dial } from '../sober';
  import { sheetPage } from '../sheets.svelte';
  import Ending from '../parts/Ending.svelte';
  import Lamp from '../parts/Lamp.svelte';
  import Ref from '../parts/Ref.svelte';
  const s = keep<{ on: boolean; since: string; name: string; prayed: string[]; tell: boolean }>('porch', { on: false, since: '', name: '', prayed: [], tell: false });
  const x = sheetPage('porch', 'giveout/porch');
  const mine = $derived(x.box.mine[0]);
  let words = $state(''), tel = $state(''), note = $state(''), said = $state(''), back = $state(false);
  const days = $derived(s.since ? daysTo(s.since, isoDay()) + 1 : 0);
  const them = $derived(s.name.trim() || t('them'));
  onMount(() => { if (!x.p.id && mine?.[1].key) void x.box.look(mine[0]).then((k) => { words = String(k.about.words ?? ''); tel = String(k.about.tel ?? ''); }).catch(() => {}); });
  function flip() { s.on = !s.on; if (s.on && !s.since) s.since = isoDay(); void host.porch(s.on, s.name.trim(), false); if (mine?.[1].key) void x.box.change(mine[0], mine[1].title, { on: s.on ? '1' : '0', words, since: s.since, tel: dial(tel) }).catch(() => {}); }
  async function pin() { said = (await host.porch(s.on, s.name.trim(), true)) ? t('Your phone asks where to put it.') : t('Hold your finger on an empty place on the home screen, choose Widgets, and look for “Porch light”.'); }
  async function remind() { const d = new Date(); d.setHours(20, 0, 0, 0); if (+d < Date.now()) d.setDate(d.getDate() + 1); const ok = await host.remind('porch', s.tell ? +d : 0, s.tell ? t('The light is on') : '', s.tell ? t('Pray for {name} tonight.', { name: them }) : '', 1); if (s.tell && !ok) { s.tell = false; said = t('Reminders are not allowed on this device.'); } }
  const pray = () => { if (!s.prayed.includes(isoDay())) s.prayed = [...s.prayed, isoDay()].slice(-400); };
  const link = async () => { if (mine) x.p.id = mine[0]; else await x.make(t('The porch light'), { on: s.on ? '1' : '0', words, since: s.since, tel: dial(tel) }, undefined, true); };
</script>

{#if x.p.bad}<p class="warn" role="alert">{x.p.bad}</p>{/if}
{#if x.p.id && x.p.sheet && !x.p.sheet.mine}
  {@const k = x.p.sheet}
  <!-- What they see who are not home. -->
  <Lamp on={k.about.on === '1'} />
  <h2 class="big">{k.about.on === '1' ? t('The light is still on.') : t('The light is off right now.')}</h2>
  {#if k.about.words}<p class="words">{k.about.words}</p>{/if}
  {#if k.about.tel}<a class="btn wide" href="tel:{dial(String(k.about.tel))}">{t('Call home')}</a><a class="btn soft wide gap" href="sms:{dial(String(k.about.tel))}">{t('Or send one word')}</a>{/if}
  {#if x.mine}<p class="state" role="status">{t('They know you saw it.')}</p>
  {:else}<div class="card gap"><p>{t('You do not have to call. You can let them know you saw it, and nothing else.')}</p><label>{t('Your name')}<input type="text" bind:value={x.who.name} maxlength="40" /></label><label>{t('A few words, if you want')}<input type="text" bind:value={note} maxlength="200" /></label><button class="btn wide" disabled={x.p.busy || !x.who.name.trim()} onclick={() => x.act(() => x.box.sign(x.p.id, k.title, { name: x.who.name, words: note }))}>{t('I saw the light')}</button></div>{/if}
  <Ref at="LUK 15:20" big />
{:else if x.p.id && x.p.sheet}
  {@const k = x.p.sheet}
  <h2>{t('The link for {name}', { name: them })}</h2>
  <p>{t('Whoever opens it sees the lamp, on or off, and your words. Send it once. Then leave it alone; the light does the talking.')}</p>
  <button class="btn wide" onclick={() => x.send(t('The light is still on.'))}>{x.p.sent ? t('Copied or sent.') : t('Send the link')}</button>
  <h3 class="gap">{k.lines.length ? t('They saw it') : t('Nobody has answered yet')}</h3>
  {#each k.lines as l (l.n)}<div class="card"><strong>{l.name}</strong>{#if l.words}<p>{l.words}</p>{/if}<span class="note">{new Date(Number(l.at)).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</span></div>{/each}
  <Ending sheet={k} end={x.end} back={x.back} note={t('If they ask you to stop, stop. Erase it here.')} />
{:else}
  <button class="flip" aria-pressed={s.on} onclick={flip} aria-label={s.on ? t('Turn the light off') : t('Turn the light on')}><Lamp on={s.on} /></button>
  {#if s.on}<h2 class="big">{days > 1 ? t('On for {n} days', { n: days }) : t('The light is on')}</h2><p class="mid">{t('Their place at the table is kept.')}</p>
  {:else}<h2 class="big">{t('Leave the light on for someone')}</h2><p class="mid">{t('For a son, a daughter, a brother, a wife who is not home. Touch the lamp.')}</p>{/if}
  <label>{t('Who is it on for?')}<input type="text" bind:value={s.name} maxlength="40" onchange={() => host.porch(s.on, s.name.trim(), false)} /></label>
  {#if s.on}
    <button class="btn wide" onclick={pray} disabled={s.prayed.includes(isoDay())}>{s.prayed.includes(isoDay()) ? t('Prayed today. {n} days so far.', { n: s.prayed.length }) : t('I prayed for {name} today', { name: them })}</button>
    <label class="tick"><input type="checkbox" bind:checked={s.tell} onchange={remind} />{t('Remind me every evening at eight')}</label>
    {#if host.app}<button class="btn soft wide" onclick={pin}>{t('Put the lamp on my home screen')}</button>{/if}
    {#if said}<p class="note" role="status">{said}</p>{/if}
    <h2>{t('Let them see it')}</h2>
    <p>{t('If you want, there is a link that shows the lamp and a few words from you. No questions, no “where are you”.')}</p>
    <label>{t('What should stand under it?')}<textarea rows="2" bind:value={words} maxlength="300" placeholder={t('No matter what time it is. No matter what happened.')}></textarea></label>
    <label>{t('A number they can call, if you want')}<input type="tel" bind:value={tel} maxlength="24" /></label>
    <button class="btn wide" disabled={x.p.busy} onclick={link}>{mine ? t('Open the link') : t('Make the link')}</button>
    <button class="btn soft wide gap" onclick={() => (back = true)}>{t('They came home')}</button>
    {#if back}<div class="card gap home"><h3>{t('Bring the best robe')}</h3><Ref at="LUK 15:24" big /><button class="btn wide" onclick={() => { back = false; flip(); s.since = ''; s.tell = false; void remind(); }}>{t('Turn off the lamp')}</button></div>{/if}
  {/if}
  <p class="note">{t('A light is not a leash. If they are in danger, call for help. If they asked for no contact, keep the lamp and leave out the link.')}</p>
{/if}

<style>
  .flip { display: block; width: 100%; padding: 0; border: 0; background: none; cursor: pointer; } .big { text-align: center; } .mid { text-align: center; } .words { text-align: center; font: 1.4rem/1.45 var(--reading-font); white-space: pre-wrap; } .gap { margin-top: 12px; } .state { color: var(--accent); font-weight: 600; text-align: center; } .home { border-color: var(--accent); }
  :global(.pg.rm) h2.big { border: 0; padding: 0; margin: 6px 0; font: 600 clamp(1.8rem, 8vw, 2.8rem)/1.1 var(--reading-font); text-transform: none; letter-spacing: 0; }
</style>
