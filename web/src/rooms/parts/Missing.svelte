<script lang="ts">
  // Sends in a church that the list does not have. A person looks at it first.
  import { host, t } from '../host';
  import { KINDS, STATES } from '../churches';
  import type { Spot, Stop } from '../road';
  import Atlas from './Atlas.svelte';
  import Town from './Town.svelte';
  let { start, done }: { start: Stop | null; done: () => void } = $props();
  // svelte-ignore state_referenced_locally
  let town = $state<Stop | null>(start), spot = $state<Spot | null>(null), zoom = $state(0);
  // svelte-ignore state_referenced_locally
  const area = (s: Stop | null) => Object.entries(STATES).find(([k, n]) => s?.area && (s.area === k || s.area === n || s.area.startsWith(`${k},`)))?.[0] ?? '';
  // svelte-ignore state_referenced_locally
  let f = $state({ name: '', kind: '', street: '', town: start?.area ? start.name : '', state: area(start), zip: '', phone: '', site: '', times: '', note: '' });
  let busy = $state(false), bad = $state(''), sent = $state(false);
  const close = $derived(zoom >= 14);
  function at(s: Stop | null) { town = s; spot = null; if (s?.area) { f.town = s.name; f.state = area(s) || f.state; } }
  async function send(e: Event) {
    e.preventDefault(); busy = true; bad = '';
    const site = f.site.trim();
    const r = await host.api('POST', '/way/churches/add', { ...f, site: site && !/^https?:/i.test(site) ? `https://${site}` : site, ...spot }).catch(() => null);
    busy = false;
    if (r?.status === 201) sent = true; else bad = t(r?.data?.error ?? 'That did not work. Check the connection and try again.');
  }
</script>

{#if sent}
  <h2 class="name">{t('Thank you')}</h2><p class="lead">{t('A person looks at it. When it checks out, {name} is on the list for everyone.', { name: f.name })}</p><button class="btn wide" onclick={done}>{t('Back to the churches')}</button>
{:else}
  <form onsubmit={send}>
    <h2 class="name">{t('Add a missing church')}</h2>
    <p class="lead">{t('Know one that is not here? Tell us where it is. Anyone can send one in.')}</p>
    <label>{t('Name of the church')}<input type="text" bind:value={f.name} maxlength="120" required /></label>
    <Town label={t('Town')} {town} chosen={at} />
    {#if town}{#key town}<p class="lab">{t('Move the map until the cross is on the church.')}</p><div class="chart"><Atlas at={{ ...town, zoom: town.area ? 13 : 16 }} aim moved={(p, z) => { spot = p; zoom = z; }} /></div>{/key}
      {#if spot && !close}<p class="note">{t('Come a little closer, so that people find the door.')}</p>{/if}{/if}
    <div class="two"><label>{t('Street and number')}<input type="text" bind:value={f.street} maxlength="80" autocomplete="off" /></label><label>{t('ZIP code')}<input type="text" bind:value={f.zip} maxlength="5" inputmode="numeric" /></label></div>
    <label>{t('State')}<select bind:value={f.state} required><option value="">{t('Pick a state')}</option>{#each Object.entries(STATES) as [k, n] (k)}<option value={k}>{n}</option>{/each}</select></label>
    <label>{t('Denomination')}<select bind:value={f.kind}>{#each [...Object.entries(KINDS)].reverse() as [k, n] (k)}<option value={k}>{t(n)}</option>{/each}</select></label>
    <label>{t('Website')}<input type="text" bind:value={f.site} maxlength="200" inputmode="url" autocapitalize="off" /></label>
    <label>{t('Phone number of the church')}<input type="tel" bind:value={f.phone} maxlength="24" /></label>
    <label>{t('When do they meet?')}<input type="text" bind:value={f.times} maxlength="160" /></label>
    <label>{t('Anything that helps us check it')}<input type="text" bind:value={f.note} maxlength="300" /></label><p class="note">{t('Only the people who look at it see this line.')}</p>
    {#if bad}<p class="warn" role="alert">{bad}</p>{/if}
    <button class="btn wide" disabled={busy || f.name.trim().length < 3 || !f.state || !spot}>{t('Send it in')}</button>
    <button type="button" class="btn soft wide gap" onclick={done}>{t('Back to the churches')}</button>
  </form>
{/if}

<style>
  .chart { height: 340px; border-radius: 22px; overflow: hidden; border: 1px solid color-mix(in srgb, var(--accent) 25%, transparent); } .lab { font-weight: 600; margin: 14px 0 6px; } .two { display: grid; grid-template-columns: 2fr 1fr; gap: 0 12px; } .two input { min-width: 0; } .gap { margin-top: 10px; }
</style>
