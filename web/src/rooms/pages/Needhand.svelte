<script lang="ts">
  // Broken down: one link to your own people, with what is wrong and where.
  import { host, t } from '../host';
  import { sheetPage } from '../sheets.svelte';
  import Ending from '../parts/Ending.svelte';
  import Mine from '../parts/Mine.svelte';
  import Sent from '../parts/Sent.svelte';
  const x = sheetPage('hand', 'riders/needhand');
  const NEED = $derived([t('Flat tire'), t('Out of gas'), t('It will not start'), t('I need a trailer'), t('I need a ride'), t('Stay with me')]);
  const CAN = $derived([t('I am on my way'), t('I can bring a trailer'), t('I can bring gas'), t('I will call around'), t('I am praying')]);
  let need = $state(''), spot = $state(''), note = $state(''), tel = $state('');
  let tell = $state(true), finding = $state(false), lost = $state(false), copied = $state(false);
  let word = $state('');
  const dial = (n: string) => n.replace(/[^\d+]/g, '');
  async function here() { finding = true; const p = await host.here().catch(() => null); finding = false; lost = !p; if (p) spot = `${spot ? `${spot} ` : ''}(${p.lat.toFixed(5)}, ${p.lon.toFixed(5)})`; }
  const make = (e: Event) => { e.preventDefault(); void x.make(need, { need, spot, note, tel, name: x.who.name }, Date.now() + 864e5, tell); };
  const change = (more: object) => x.act(() => x.box.change(x.p.id, x.p.sheet!.title, { ...x.p.sheet!.about, ...more }));
</script>

{#if x.p.bad}<p class="warn" role="alert">{x.p.bad}</p>{/if}
{#if !x.p.sheet?.about.done}<div class="warn"><h3>{t('Is someone hurt? Call emergency services first.')}</h3>{t('Get off the road and away from traffic. Come back here after.')}</div>{/if}
{#if x.p.id && x.p.sheet}
  {@const s = x.p.sheet}
  <h2 class="name">{s.about.done ? t('Sorted. Thank you.') : s.title}</h2>
  {#if s.about.name}<p class="lead">{s.about.name}{s.about.note ? `: ${s.about.note}` : ''}</p>{/if}
  {#if !s.about.done}
    {#if s.about.spot}<div class="card"><p class="where">{s.about.spot}</p><button class="btn soft" onclick={async () => (copied = await host.share(String(s.about.spot)))}>{copied ? t('Copied or sent.') : t('Copy the place for your map')}</button></div>{/if}
    {#if s.about.tel}<a class="btn wide top" href="tel:{dial(String(s.about.tel))}">{t('Call {name}', { name: String(s.about.name || s.about.tel) })}</a>{/if}
    {#if s.mine}<div class="top"><Sent {x} label={t('Send it to your group')} words={`${s.title}. ${s.about.name ?? ''} ${s.about.spot ?? ''}`} /></div><button class="btn soft wide top" onclick={() => change({ done: '1' })}>{t('I am sorted. Tell them to stand down.')}</button>{/if}
  {/if}
  <h3 class="top">{s.lines.length ? t('Who answered') : t('Nobody has answered yet')}</h3>
  <ul>{#each s.lines as l (l.n)}<li><b>{l.name}</b><span>{l.can}{l.note ? `. ${l.note}` : ''}</span></li>{/each}</ul>
  {#if !s.mine && !s.about.done}
    <label>{t('Your name')}<input type="text" bind:value={x.who.name} maxlength="40" autocomplete="nickname" /></label>
    <label>{t('Anything they should know')}<input type="text" bind:value={word} maxlength="120" placeholder={t('Twenty minutes out, white van')} /></label>
    <div class="can">{#each CAN as c (c)}<button class="btn" class:soft={x.mine?.can !== c} disabled={!x.who.name.trim() || x.p.busy} onclick={() => x.act(() => x.box.sign(x.p.id, s.title, { name: x.who.name, can: c, note: word }))}>{c}</button>{/each}</div>
  {/if}
  <Ending sheet={s} end={x.end} back={x.back} note={t('Everyone with the link sees your number and where you are.')} />
{:else if !x.p.id}
  <Mine list={x.box.mine} pick={(k) => (x.p.id = k)} />
  <form onsubmit={make}>
    <h2>{t('What do you need?')}</h2>
    <div class="need">{#each NEED as n (n)}<button type="button" class="card" class:on={need === n} aria-pressed={need === n} onclick={() => (need = n)}><strong>{n}</strong></button>{/each}</div>
    <label>{t('Where are you? The road, the exit, what you can see')}<input type="text" bind:value={spot} maxlength="160" /></label>
    <button type="button" class="btn soft wide" disabled={finding} onclick={here}>{finding ? t('Finding you…') : t('Add where I am')}</button>
    {#if lost}<p class="note" role="alert">{t('Your place could not be read. Write it instead.')}</p>{/if}
    <label>{t('Your name')}<input type="text" bind:value={x.who.name} maxlength="40" autocomplete="nickname" /></label>
    <label>{t('Your phone')}<input type="tel" bind:value={tel} maxlength="24" autocomplete="tel" /></label>
    <label>{t('Anything else')}<input type="text" bind:value={note} maxlength="200" placeholder={t('Black Softail, two of us, battery at 20%')} /></label>
    <label class="tick"><input type="checkbox" bind:checked={tell} />{t('Tell my phone when someone answers. This part works when you are signed in and notifications are on.')}</label>
    <button class="btn wide" disabled={x.p.busy || !need || !x.who.name.trim()}>{t('Make the link to send')}</button>
    <p class="note">{t('It goes only to the people you send it to. Your place is read once, when you tap, and all of it is erased within two days.')}</p>
  </form>
{/if}

<style>
  .name { font-size: clamp(2rem, 9vw, 3rem); } .top { margin-top: 14px; } .where { font: 600 1.25rem/1.4 var(--reading-font); overflow-wrap: anywhere; } .need { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; } .need .card { min-height: 72px; align-content: center; } .can { display: grid; gap: 10px; }
  ul { list-style: none; margin: 0 0 12px; padding: 0; } li { display: grid; gap: 2px; padding: 12px 0; border-bottom: 1px solid var(--line); } li span { color: var(--muted); }
</style>
