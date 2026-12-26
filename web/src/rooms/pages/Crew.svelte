<script lang="ts">
  // One link for a group order: everyone picks a size, and one person orders.
  import { host, t } from '../host';
  import { sheetIn, sheets, type Sheet } from '../sheets.svelte';
  const box = sheets('crew');
  let id = $state(sheetIn(host.link));
  let sheet = $state<Sheet | null>(null);
  let problem = $state('');
  let title = $state('');
  let item = $state('');
  let price = $state('');
  let note = $state('');
  let last = $state('');
  let sizes = $state(['S', 'M', 'L', 'XL', '2XL', '3XL']);
  let name = $state('');
  let size = $state('');
  let count = $state(1);
  let more = $state('');
  let saved = $state(false);
  let sent = $state(false);
  let busy = $state(false);
  let sure = $state(false);
  const ALL = ['Kids S', 'Kids M', 'Kids L', 'XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL'];
  const own = $derived(sheet?.lines.find((l) => l.me));
  const say = (e: unknown) => (problem = (e as Error).message || t('That did not work. Check the connection and try again.'));
  async function look() {
    if (!id) return;
    problem = '';
    try {
      sheet = await box.look(id);
      const l = sheet.lines.find((x) => x.me);
      if (l) { name = l.name; size = String(l.size); count = Number(l.count) || 1; more = String(l.note ?? ''); }
    } catch (e) { sheet = null; say(e); }
  }
  $effect(() => { void id; void look(); });
  async function run(f: () => Promise<unknown>) { busy = true; problem = ''; try { await f(); } catch (e) { say(e); } busy = false; }
  const make = (e: Event) => { e.preventDefault(); void run(async () => { id = await box.make(title, { item, price, note, sizes: ALL.filter((x) => sizes.includes(x)) }, last ? new Date(`${last}T23:59`).getTime() : undefined); }); };
  const sign = (e: Event) => { e.preventDefault(); void run(async () => { await box.sign(id, sheet!.title, { name, size, count: String(count), note: more }); saved = true; await look(); }); };
  const url = $derived(`${host.site}wear/crew#${id}`);
  const totals = $derived.by(() => { const n: Record<string, number> = {}; for (const l of sheet?.lines ?? []) n[String(l.size)] = (n[String(l.size)] ?? 0) + (Number(l.count) || 1); return Object.entries(n).sort((a, b) => ALL.indexOf(a[0]) - ALL.indexOf(b[0])); });
  const all = $derived(totals.reduce((n, x) => n + x[1], 0));
  const summary = () => [sheet!.title, String(sheet!.about.item ?? ''), '', ...totals.map(([s, n]) => `${s}: ${n}`), t('{n} in all', { n: all }), '', ...sheet!.lines.map((l) => `${l.name}: ${l.count} × ${l.size}${l.note ? ` (${l.note})` : ''}`)].join('\n');
  const day = (n: number) => new Date(n).toLocaleDateString(undefined, { month: 'long', day: 'numeric' });
</script>

{#if problem}<p class="warn" role="alert">{problem}</p>{/if}
{#if id && sheet}
  <h2 class="name">{sheet.title}</h2>
  {#if sheet.about.item || sheet.about.price}<p class="lead">{[sheet.about.item, sheet.about.price].filter(Boolean).join(', ')}</p>{/if}
  {#if sheet.about.note}<p>{sheet.about.note}</p>{/if}
  {#if sheet.mine}
    <div class="total"><strong>{all}</strong><span>{t('to order')}</span></div>
    {#if totals.length}<ul class="sizes">{#each totals as [s, n] (s)}<li><b>{s}</b>{n}</li>{/each}</ul>{/if}
    <button class="btn wide" onclick={async () => (sent = await host.share(`${sheet!.title}\n${url}`))}>{t('Send the link to your group')}</button>
    {#if sheet.lines.length}<button class="btn soft wide top" onclick={() => host.share(summary())}>{t('Copy the whole order')}</button>{/if}
    {#if sent}<p class="note" role="status">{t('Copied or sent.')}</p>{/if}
    <ul class="people">{#each sheet.lines as l (l.n)}<li><span><b>{l.name}</b>{l.count} × {l.size}{l.note ? `, ${l.note}` : ''}</span><button class="btn soft" aria-label={t('Remove {name}', { name: l.name })} onclick={() => run(async () => { await box.unsign(id, l.n); await look(); })}>✕</button></li>{/each}</ul>
  {/if}
  <form class="card" onsubmit={sign}>
    <h3>{own ? t('Your order') : t('Pick your size')}</h3>
    <label>{t('Your name')}<input type="text" bind:value={name} maxlength="40" required /></label>
    <div class="chips" role="group" aria-label={t('Size')}>{#each sheet.about.sizes ?? [] as s (s)}<button type="button" aria-pressed={size === s} onclick={() => (size = s)}>{s}</button>{/each}</div>
    <label>{t('How many')}<input type="number" min="1" max="50" bind:value={count} /></label>
    <label>{t('Note')}<input type="text" bind:value={more} maxlength="100" /></label>
    <button class="btn wide" disabled={busy || !name.trim() || !size}>{own ? t('Change my order') : t('Add me')}</button>
    {#if saved && own}<p class="note" role="status">{t('You are on the list. You can change it here until {day}.', { day: day(sheet.ends) })}</p>{/if}
  </form>
  <p class="note">{t('Only the person who made this list sees the names. The list erases itself thirty days after it closes on {day}. No money goes through this page.', { day: day(sheet.ends) })}</p>
  {#if sheet.mine}<button class="btn soft wide" onclick={() => { if (!sure) { sure = true; return; } void run(async () => { await box.end(id); id = ''; sheet = null; sure = false; }); }}>{sure ? t('Tap again to erase it for everyone') : t('Erase this list')}</button>{/if}
  <button class="btn soft wide top" onclick={() => { id = ''; sheet = null; }}>{t('All my lists')}</button>
{:else}
  <p class="lead">{t('Nobody has to chase sizes in a group chat. Send one link, everyone picks, and you order once from any shop.')}</p>
  {#if box.mine.length}<h2>{t('Your lists')}</h2>{#each box.mine as [k, x] (k)}<button class="card open" onclick={() => (id = k)}><strong>{x.title}</strong><span>{x.key ? t('You made this one') : t('You are on this one')}</span></button>{/each}{/if}
  <form onsubmit={make}>
    <h2>{t('Start a list')}</h2>
    <label>{t('Name of the list')}<input type="text" bind:value={title} maxlength="80" placeholder={t('Saturday crew shirts')} required /></label>
    <label>{t('What are you ordering?')}<input type="text" bind:value={item} maxlength="120" placeholder={t('Black shirt, print on the back')} /></label>
    <label>{t('What each one costs')}<input type="text" bind:value={price} maxlength="40" /></label>
    <div class="chips" role="group" aria-label={t('Sizes')}>{#each ALL as s (s)}<button type="button" aria-pressed={sizes.includes(s)} onclick={() => (sizes = sizes.includes(s) ? sizes.filter((x) => x !== s) : [...sizes, s])}>{s}</button>{/each}</div>
    <label>{t('Last day to pick')}<input type="date" bind:value={last} /></label>
    <label>{t('Note')}<input type="text" bind:value={note} maxlength="200" placeholder={t('Pay me when they come in.')} /></label>
    <button class="btn wide" disabled={busy || !title.trim() || !sizes.length}>{t('Make the list')}</button>
  </form>
{/if}

<style>
  .name { font-size: clamp(1.9rem, 8vw, 2.8rem); } .total { display: flex; align-items: baseline; gap: 12px; } .total strong { font: 600 clamp(4rem, 22vw, 6rem)/1 var(--reading-font); } .top { margin-top: 10px; }
  .sizes { list-style: none; padding: 0; display: flex; flex-wrap: wrap; gap: 8px 22px; font-size: 1.3rem; } .sizes b { margin-right: 8px; color: var(--accent); }
  .people { list-style: none; padding: 0; margin: 18px 0; } .people li { display: flex; justify-content: space-between; align-items: center; gap: 12px; min-height: 60px; border-bottom: 1px solid var(--line); } .people b { display: block; } .people .btn { min-width: 48px; }
  .chips { display: flex; flex-wrap: wrap; gap: 8px; margin: 10px 0 14px; } .chips button { min-width: 56px; min-height: 48px; padding: 0 14px; border-radius: 14px; border: 1.5px solid var(--line); background: var(--surface); color: var(--text); font: 600 1rem var(--ui-font); cursor: pointer; transition: transform 160ms cubic-bezier(0.23, 1, 0.32, 1); } .chips button:active { transform: scale(0.98); } .chips [aria-pressed='true'] { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 20%, var(--surface)); }
  .open { width: 100%; margin: 8px 0; text-align: left; } .card { margin-top: 18px; }
</style>
