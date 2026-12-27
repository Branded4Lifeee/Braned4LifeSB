<script lang="ts">
  // A ride to the meeting or to church: who needs one, and who picks them up.
  import { host, isoDay, t } from '../host';
  import { dial } from '../sober';
  import { sheetPage } from '../sheets.svelte';
  import Ending from '../parts/Ending.svelte';
  import Mine from '../parts/Mine.svelte';
  import Sent from '../parts/Sent.svelte';
  const x = sheetPage('lift', 'giveout/lift');
  let form = $state({ title: '', day: isoDay(), time: '19:00', place: '' });
  let tel = $state(''), area = $state(''), tell = $state(true);
  const lines = $derived(x.p.sheet?.lines ?? []);
  const need = $derived(lines.filter((l) => l.side === 'need'));
  const takes = (n: number) => lines.find((l) => l.side === 'give' && Number(l.for) === n);
  const nice = (day: unknown, time: unknown) => new Date(`${day}T${time || '12:00'}`).toLocaleString([], { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  const make = (e: Event) => { e.preventDefault(); const { title, ...about } = form; void x.make(title, about, +new Date(`${form.day}T23:59`), tell); };
  const ready = $derived(!!x.who.name.trim() && dial(tel).length > 2);
  const mine = $derived(lines.some((l) => l.me && l.side === 'need'));
</script>

{#if x.p.bad}<p class="warn" role="alert">{x.p.bad}</p>{/if}
{#if x.p.id && x.p.sheet}
  {@const s = x.p.sheet}
  <div class="hero"><img src={host.art(29, true)} alt="" /><span class="eyebrow">{nice(s.about.day, s.about.time)}</span><h2>{s.title}</h2>{#if s.about.place}<p>{s.about.place}</p>{/if}</div>
  <div class="pair"><label>{t('Your name')}<input type="text" bind:value={x.who.name} maxlength="40" /></label><label>{t('Your phone number')}<input type="tel" bind:value={tel} maxlength="24" /></label></div>
  {#if !mine}<label>{t('Roughly where are you? A street corner is enough')}<input type="text" bind:value={area} maxlength="80" /></label>
    <button class="btn wide" disabled={x.p.busy || !ready || !area.trim()} onclick={() => x.act(() => x.box.write(x.p.id, s.title, { name: x.who.name, tel: dial(tel), side: 'need', area }))}>{t('I need a ride')}</button>{/if}
  <h2>{need.length ? t('Who needs a ride') : t('Nobody has asked yet')}</h2>
  <ul>{#each need as l (l.n)}{@const d = takes(l.n)}<li class:ok={d}><div><strong>{l.name}</strong><span>{l.area}</span>{#if d}<b>{t('{name} is driving', { name: String(d.name) })}</b>{/if}</div>
    <div class="acts">{#if d && (l.me || d.me)}<a class="btn" href="tel:{dial(String(l.me ? d.tel : l.tel))}">{t('Call')}</a>{/if}
      {#if d?.me}<button class="btn soft" onclick={() => x.act(() => x.box.wipe(x.p.id, d.n))}>{t('I can’t after all')}</button>
      {:else if l.me || s.mine}<button class="btn soft" onclick={() => x.act(() => x.box.wipe(x.p.id, l.n))}>{t('Take it out')}</button>
      {:else if !d}<button class="btn" disabled={x.p.busy || !ready} onclick={() => x.act(() => x.box.write(x.p.id, s.title, { name: x.who.name, tel: dial(tel), side: 'give', for: String(l.n) }))}>{t('I’ll get them')}</button>{/if}</div></li>{/each}</ul>
  <Sent {x} words={t('Need a ride, or have an empty seat? Put your name here:')} />
  <p class="note">{t('Everyone with this link sees the names and the numbers, so send it only to your group. Tell someone who you are riding with. A child rides only with a parent’s yes.')}</p>
  <Ending sheet={s} end={x.end} back={x.back} note="" />
{:else if !x.p.id}
  <div class="hero"><img src={host.art(29, true)} alt="" /><h2>{t('Nobody misses it for want of a ride')}</h2><p>{t('Send one link to the group. Someone asks, someone answers.')}</p></div>
  <form onsubmit={make}>
    <label>{t('Where are you all going?')}<input type="text" bind:value={form.title} maxlength="70" placeholder={t('Thursday meeting')} required /></label>
    <div class="pair"><label>{t('Day')}<input type="date" bind:value={form.day} min={isoDay()} required /></label><label>{t('Be there at')}<input type="time" bind:value={form.time} required /></label></div>
    <label>{t('Address')}<input type="text" bind:value={form.place} maxlength="140" /></label>
    <label class="tick"><input type="checkbox" bind:checked={tell} />{t('Tell my phone when someone answers. This part works when you are signed in and notifications are on.')}</label>
    <button class="btn wide" disabled={x.p.busy || !form.title.trim()}>{t('Make the list')}</button>
  </form>
  <Mine list={x.box.mine} pick={(k) => (x.p.id = k)} />
{/if}

<style>
  .pair { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 0 12px; }
  ul { list-style: none; margin: 0 0 var(--space-4); padding: 0; } li { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; padding: 14px 0; border-bottom: 1px solid var(--line); } li div:first-child { display: grid; gap: 2px; } li strong { font: 600 1.2rem var(--reading-font); } li span { color: var(--muted); } li b { color: var(--accent); } .acts { display: flex; gap: 8px; }
</style>
