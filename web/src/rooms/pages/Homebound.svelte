<script lang="ts">
  // Members who cannot come. Whoever has waited longest stands first.
  import { host, isoDay, daysTo, t } from '../host';
  import { keep } from '../keep.svelte';
  interface Person { id: number; name: string; tel: string; note: string; every: number; last: string; who: string; log: { d: string; how: string; who: string }[] }
  const s = keep('homebound', { people: [] as Person[], helpers: '' });
  let open = $state(0);
  let adding = $state(false);
  let sent = $state('');
  let name = $state('');
  let tel = $state('');
  let note = $state('');
  let every = $state(14);
  let sure = $state(0);
  const today = isoDay();
  const since = (p: Person) => (p.last ? daysTo(p.last, today) : 999);
  const late = (p: Person) => since(p) - p.every;
  const list = $derived([...s.people].sort((a, b) => late(b) - late(a)));
  const helpers = $derived(s.helpers.split(/[,\n]/).map((x) => x.trim()).filter(Boolean));
  const waiting = $derived(list.filter((p) => late(p) >= 0).length);
  function add(e: Event) { e.preventDefault(); if (!name.trim()) return; s.people = [...s.people, { id: Date.now(), name: name.trim(), tel: tel.trim(), note: note.trim(), every, last: '', who: '', log: [] }]; name = tel = note = ''; adding = false; }
  function went(p: Person, how: string) { p.log = [{ d: today, how, who: p.who }, ...p.log].slice(0, 30); p.last = today; p.who = ''; }
  /** Gives everyone who waits to the helpers in turn. */
  function share() { let i = 0; for (const p of list) if (late(p) >= 0 && !p.who && helpers.length) p.who = helpers[i++ % helpers.length]; }
  const words = (w: string) => [t('{name}, these are yours this week:', { name: w }), '', ...s.people.filter((p) => p.who === w).map((p) => [p.name, p.tel, p.note].filter(Boolean).join(', ')), '', t('A call is enough. A visit is better. Tell me when you have been.')].join('\n');
  const HOW: [string, () => string][] = [['visit', () => t('Visited')], ['call', () => t('Called')], ['card', () => t('Sent a card')]];
  const dial = (n: string) => n.replace(/[^\d+*#]/g, '');
</script>

{#if s.people.length}
  <div class="total"><strong>{waiting}</strong><span>{waiting === 1 ? t('person is waiting for someone') : t('people are waiting for someone')}</span></div>
  <label>{t('Who can visit or call? Names with commas between them')}<input type="text" bind:value={s.helpers} maxlength="300" placeholder="Lou, Ann, Pastor Ray" /></label>
  {#if helpers.length && waiting}<button class="btn wide" onclick={share}>{t('Share them out')}</button>{/if}
  {#each helpers.filter((h) => s.people.some((p) => p.who === h)) as h (h)}<button class="btn soft wide top" onclick={async () => { if (await host.share(words(h))) sent = h; }}>{sent === h ? t('Copied or sent.') : t('Send {name} their list', { name: h })}</button>{/each}
  {#each list as p (p.id)}
    <article class="card" class:late={late(p) >= 0}>
      <button class="head" aria-expanded={open === p.id} onclick={() => (open = open === p.id ? 0 : p.id)}><strong>{p.name}</strong><span>{!p.last ? t('nobody yet') : since(p) === 0 ? t('today') : t('{n} days ago', { n: since(p) })}{p.who ? `, ${p.who}` : ''}</span></button>
      {#if open === p.id}
        {#if p.note}<p>{p.note}</p>{/if}
        {#if p.tel}<a class="btn wide" href="tel:{dial(p.tel)}">{t('Call {name}', { name: p.name })}</a>{/if}
        <div class="line">{#each HOW as [k, x] (k)}<button class="btn soft" onclick={() => went(p, k)}>{x()}</button>{/each}</div>
        <label>{t('Whose turn is it?')}<input type="text" bind:value={p.who} maxlength="40" /></label>
        <label>{t('How often?')}<select bind:value={p.every}><option value={7}>{t('Every week')}</option><option value={14}>{t('Every two weeks')}</option><option value={30}>{t('Every month')}</option></select></label>
        <label>{t('Good to know')}<textarea rows="2" bind:value={p.note} maxlength="300"></textarea></label>
        {#if p.log.length}<ul>{#each p.log.slice(0, 5) as l, i (i)}<li>{new Date(`${l.d}T12:00`).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}: {HOW.find((x) => x[0] === l.how)?.[1]()}{l.who ? `, ${l.who}` : ''}</li>{/each}</ul>{/if}
        <button class="btn soft wide" onclick={() => { if (sure === p.id) s.people = s.people.filter((x) => x.id !== p.id); else sure = p.id; }}>{sure === p.id ? t('Tap again to erase') : t('Take off the list')}</button>
      {/if}
    </article>
  {/each}
{:else}
  <div class="hero"><img src={host.art(57, true)} alt="" /><h2>{t('Nobody is forgotten')}</h2><p>{t('Put down everyone who cannot come: the sick, the old, the ones in care. The one who has waited longest is always first.')}</p></div>
{/if}
{#if adding || !s.people.length}
  <form class="card" onsubmit={add}><label>{t('Name')}<input type="text" bind:value={name} maxlength="50" required /></label><label>{t('Phone')}<input type="tel" bind:value={tel} maxlength="24" /></label><label>{t('Good to know')}<textarea rows="2" bind:value={note} maxlength="300" placeholder={t('Room 12. Likes the old hymns. Mornings are best.')}></textarea></label><label>{t('How often?')}<select bind:value={every}><option value={7}>{t('Every week')}</option><option value={14}>{t('Every two weeks')}</option><option value={30}>{t('Every month')}</option></select></label><button class="btn wide" disabled={!name.trim()}>{t('Add them')}</button></form>
{:else}<button class="btn soft wide top" onclick={() => (adding = true)}>{t('Add someone')}</button>{/if}
<p class="note">{t('This list stays on this device. Ask people before you write down anything about their health.')}</p>

<style>
  .total { display: flex; align-items: baseline; gap: 12px; } .total strong { font: 600 clamp(4rem, 22vw, 6rem)/1 var(--reading-font); } .top { margin-top: 10px; } article { margin: 10px 0; padding: 6px 16px; } .late { border-color: var(--accent); } .head { display: flex; justify-content: space-between; align-items: center; gap: 12px; width: 100%; min-height: 56px; padding: 0; border: 0; background: none; color: var(--text); text-align: left; cursor: pointer; } .head strong { font: 600 1.25rem var(--reading-font); } .head span { color: var(--muted); font-size: 0.95rem; } .late .head span { color: var(--accent); } article > :global(.line) { margin: 10px 0; } article ul { padding-left: 1.1em; color: var(--muted); }
</style>
