<script lang="ts">
  // Three people in order, the next one tap away; a call button for the home
  // screen; and who in the group can be reached tonight.
  import { host, isoDay, t } from '../host';
  import { keep } from '../keep.svelte';
  import { dial, sober, TELL } from '../sober';
  import { sheetPage } from '../sheets.svelte';
  import HelpFirst from '../../lib/moments/HelpFirst.svelte';
  import Ending from '../parts/Ending.svelte';
  import Mine from '../parts/Mine.svelte';
  import Sent from '../parts/Sent.svelte';
  const s = sober();
  const c = keep<{ list: { name: string; phone: string }[] }>('calllist', { list: [{ name: s.name, phone: s.phone }, { name: '', phone: '' }, { name: '', phone: '' }] });
  const x = sheetPage('watch', 'sober/calls');
  const ready = $derived(c.list.filter((p) => dial(p.phone).length > 2));
  let changing = $state(!c.list.some((p) => dial(p.phone).length > 2));
  let at = $state(0), rang = $state(false), added = $state('');
  const who = (p: { name: string }, i: number) => p.name.trim() || t('Person {n}', { n: i + 1 });
  function saved() { changing = false; at = 0; rang = false; if (ready[0]) void host.callButton(who(ready[0], 0), dial(ready[0].phone), false); }
  async function button() { added = (await host.callButton(who(ready[0], 0), dial(ready[0].phone), true)) ? t('Your phone asks where to put it.') : t('Hold your finger on an empty place on the home screen, choose Widgets, and look for “Call my person”.'); }

  // Night watch.
  const NIGHTS = Array.from({ length: 14 }, (_, i) => { const d = new Date(Date.now() + i * 864e5); return isoDay(d); });
  const night = (iso: string) => (iso === isoDay() ? t('Tonight') : new Date(`${iso}T12:00`).toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' }));
  let title = $state(''), phone = $state(s.phone && !c.list.length ? '' : '');
  const by = $derived(new Map((x.p.sheet?.lines ?? []).map((l) => [String(l.night), l])));
  const tonight = $derived(by.get(isoDay()));
</script>

{#if x.p.id}
  {#if x.p.bad}<p class="warn" role="alert">{x.p.bad}</p>{/if}
  {#if x.p.sheet}
    {@const w = x.p.sheet}
    <h2 class="name">{w.title}</h2>
    {#if tonight}<div class="card now"><span class="eyebrow">{t('Tonight')}</span><h3>{t('{name} is up', { name: String(tonight.name) })}</h3><a class="btn wide big" href="tel:{dial(String(tonight.tel))}">{t('Call {name}', { name: String(tonight.name) })}</a><a class="btn soft wide" href="sms:{dial(String(tonight.tel))}?body={encodeURIComponent(t(TELL.need))}">{t('Text {name} “I need you”', { name: String(tonight.name) })}</a></div>
    {:else}<p class="lead">{t('Nobody has tonight yet. Could it be you?')}</p>{/if}
    <Sent {x} words={t('Could you be reachable for one night? Pick it here:')} />
    <h2>{t('Take a night')}</h2>
    <div class="pair"><label>{t('Your name')}<input type="text" bind:value={x.who.name} maxlength="40" /></label><label>{t('Your phone number')}<input type="tel" bind:value={phone} maxlength="24" /></label></div>
    <ul>{#each NIGHTS as n (n)}{@const l = by.get(n)}<li><div><strong>{night(n)}</strong>{#if l}<span>{l.name}</span>{/if}</div>
      {#if !l}<button class="btn soft" disabled={x.p.busy || !x.who.name.trim() || dial(phone).length < 3} onclick={() => x.act(() => x.box.write(x.p.id, w.title, { name: x.who.name, tel: dial(phone), night: n }))}>{t('I am up')}</button>
      {:else if l.me || w.mine}<button class="btn soft" onclick={() => x.act(() => x.box.wipe(x.p.id, l.n))}>{t('Take it out')}</button>{/if}</li>{/each}</ul>
    <Ending sheet={w} end={x.end} back={x.back} note={t('Everyone with the link sees the names and the numbers. Send it only to your group.')} />
  {/if}
{:else}
  <HelpFirst country={host.country} />
  {#if changing}
    <p class="lead">{t('Three people, in the order you would call them. If one does not pick up, the next is one tap away.')}</p>
    {#each c.list as p, i (i)}<div class="card who"><span class="eyebrow">{i === 0 ? t('First') : i === 1 ? t('Then') : t('And then')}</span><div class="pair"><label>{t('Name')}<input type="text" bind:value={p.name} maxlength="40" autocomplete="off" /></label><label>{t('Phone number')}<input type="tel" bind:value={p.phone} maxlength="24" autocomplete="off" /></label></div></div>{/each}
    <button class="btn wide" disabled={!ready.length} onclick={saved}>{t('That is my list')}</button>
    <p class="note">{t('Ask each of them first. The names and numbers stay on this device.')}</p>
  {:else}
    <div class="calls">
      {#if at < ready.length}
        <a class="call" href="tel:{dial(ready[at].phone)}" onclick={() => (rang = true)}><small>{at === 0 ? t('Call') : t('Call next')}</small><strong>{who(ready[at], at)}</strong></a>
        {#if rang}<p role="status">{t('Did they pick up?')}</p><div class="line even"><button class="btn" onclick={() => { rang = false; at = 0; }}>{t('Yes')}</button><button class="btn soft" onclick={() => { rang = false; at++; }}>{t('No. Next one.')}</button></div>{/if}
        <a class="btn soft wide" href="sms:{ready.map((p) => dial(p.phone)).join(',')}?body={encodeURIComponent(t(TELL.need))}">{t('Text all of them “I need you”')}</a>
      {:else}
        <div class="card"><h3>{t('Nobody picked up. That happens. You are not done.')}</h3><p>{t('Call the line. A person answers day and night, and they have heard worse.')}</p></div>
        <HelpFirst country={host.country} open />
        <button class="btn wide" onclick={() => (at = 0)}>{t('Start again from the top')}</button>
        <button class="btn soft wide" onclick={() => host.visit('sober/ride')}>{t('Ride out the next ten minutes')}</button>
      {/if}
    </div>
    {#if host.app && ready.length}<h2>{t('On your home screen')}</h2><p>{t('One button that opens the call to {name}, without opening the app.', { name: who(ready[0], 0) })}</p><button class="btn soft wide" onclick={button}>{t('Put the button there')}</button>{#if added}<p class="note" role="status">{added}</p>{/if}{/if}
    <button class="btn soft wide gap" onclick={() => (changing = true)}>{t('Change the list')}</button>
  {/if}
  <h2>{t('Night watch')}</h2>
  <p>{t('Someone in your group agrees to be reachable tonight. Someone else takes tomorrow. Nobody has to wonder who is awake.')}</p>
  <Mine list={x.box.mine} pick={(k) => (x.p.id = k)} />
  <form class="card" onsubmit={(e) => { e.preventDefault(); void x.make(title.trim(), {}, Date.now() + 90 * 864e5); }}><label>{t('Name of your group')}<input type="text" bind:value={title} maxlength="60" required /></label><button class="btn wide" disabled={x.p.busy || !title.trim()}>{t('Start a night watch')}</button></form>
  {#if x.p.bad}<p class="warn" role="alert">{x.p.bad}</p>{/if}
{/if}

<style>
  .pair { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; } .who { margin-bottom: 12px; } .big { min-height: 64px; font-size: 1.15rem; } .gap { margin-top: 12px; }
  .calls { display: grid; gap: 12px; margin-top: var(--space-4); } .calls p { margin: 0; text-align: center; }
  .call { display: grid; place-content: center; justify-items: center; gap: 4px; min-height: 230px; border-radius: 26px; color: #fff4dc; text-decoration: none; text-align: center; background: radial-gradient(120% 90% at 50% 100%, #e2562f, #7c1f12 60%, #35100a); box-shadow: inset 0 0 0 1px rgb(255 220 160 / 0.25), var(--elev-1); transition: transform 140ms var(--ease-out); } .call:active { transform: scale(0.98); }
  .call strong { font: 600 clamp(2.4rem, 12vw, 4rem)/1.05 var(--reading-font); overflow-wrap: anywhere; padding: 0 16px; } .call small { font-size: 1.15rem; }
  .now { gap: 10px; border-color: var(--accent); }
  ul { list-style: none; margin: 0; padding: 0; } li { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 64px; border-bottom: 1px solid var(--line); } li div { display: grid; } li span { color: var(--accent); }
</style>
