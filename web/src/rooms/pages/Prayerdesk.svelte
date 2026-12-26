<script lang="ts">
  // Requests come to one desk. Each goes to one person, who follows up.
  import { host, t } from '../host';
  import { sheetIn, sheets, type Sheet, type SheetLine } from '../sheets.svelte';
  import HelpFirst from '../../lib/moments/HelpFirst.svelte';
  import Ending from '../parts/Ending.svelte';
  import Mine from '../parts/Mine.svelte';
  const box = sheets('desk');
  let id = $state(sheetIn(host.link));
  let sheet = $state<Sheet | null>(null);
  let bad = $state('');
  let busy = $state(false);
  let title = $state('');
  let name = $state('');
  let text = $state('');
  let reach = $state('');
  let quiet = $state(true);
  let thanks = $state(false);
  let who = $state<Record<number, string>>({});
  let all = $state(false);
  const url = $derived(`${host.site}parish/prayerdesk#${id}`);
  async function run(f: () => Promise<unknown>) { busy = true; bad = ''; try { await f(); } catch (e) { bad = (e as Error).message || t('That did not work. Check the connection and try again.'); } busy = false; }
  const look = async () => { sheet = await box.look(id); };
  $effect(() => { if (id) void run(look); });
  const make = (e: Event) => { e.preventDefault(); void run(async () => { id = await box.make(title, {}, Date.now() + 180 * 864e5); }); };
  const ask = (e: Event) => { e.preventDefault(); void run(async () => { await box.write(id, sheet!.title, { name, text, reach, quiet: quiet ? '1' : '' }); thanks = true; text = ''; scrollTo(0, 0); await look(); }); };
  const old = (l: SheetLine) => Math.floor((Date.now() - Number(l.at)) / 864e5);
  const open = $derived((sheet?.lines ?? []).filter((l) => !l.done));
  const names = $derived([...new Set((sheet?.lines ?? []).map((l) => String(l.who ?? '')).filter(Boolean))]);
  const note = (l: SheetLine, x: Record<string, string>) => run(async () => { await box.note(id, l.n, { who: l.who, done: l.done, told: l.told, ...x }); await look(); });
  async function hand(l: SheetLine) {
    const to = (who[l.n] ?? '').trim();
    if (!to) return;
    await note(l, { who: to });
    await host.share([t('{name}, will you take this one?', { name: to }), '', l.name ? t('From {name}', { name: l.name }) : '', String(l.text), l.reach ? String(l.reach) : '', '', l.quiet ? t('Please keep it between us. Pray today, and check in within three days.') : t('Pray today, and check in within three days.')].filter((x, i) => x || i === 1).join('\n'));
  }
</script>

{#if bad}<p class="warn" role="alert">{bad}</p>{/if}
{#if id && sheet?.mine}
  <h2 class="name">{sheet.title}</h2>
  <button class="btn wide" onclick={() => host.share(`${t('How can we pray for you?')}\n${url}`)}>{t('Send the link')}</button>
  <h2>{t('Waiting')}</h2>
  {#each all ? [...sheet.lines].reverse() : open as l (l.n)}
    <article class="card" class:done={l.done}>
      <p class="text">{l.text}</p>
      <small>{[l.name || t('No name given'), old(l) === 0 ? t('today') : old(l) === 1 ? t('yesterday') : t('{n} days ago', { n: old(l) })].join(', ')}</small>
      {#if l.reach}<p><b>{l.reach}</b></p>{/if}
      {#if l.quiet}<p class="note">{t('They asked for this to stay private.')}</p>{/if}
      {#if l.who}<p class="with">{t('{name} has this one', { name: String(l.who) })}{#if !l.done && old(l) >= 3}<br /><b>{t('Has anyone checked in?')}</b>{/if}</p>
        <div class="line"><button class="btn" onclick={() => note(l, { done: l.done ? '' : '1' })}>{l.done ? t('Open it again') : t('Followed up')}</button><button class="btn soft" onclick={() => note(l, { who: '' })}>{t('Give it to someone else')}</button></div>
      {:else}<form class="line" onsubmit={(e) => { e.preventDefault(); void hand(l); }}><input type="text" list="helpers" bind:value={who[l.n]} maxlength="40" aria-label={t('Who will take it?')} placeholder={t('Who will take it?')} /><button class="btn" disabled={busy || !(who[l.n] ?? '').trim()}>{t('Give it to them')}</button></form>{/if}
      <button class="link" onclick={() => run(async () => { await box.wipe(id, l.n); await look(); })}>{t('Erase')}</button>
    </article>
  {:else}<p class="lead">{t('Nothing is waiting.')}</p>{/each}
  <datalist id="helpers">{#each names as n (n)}<option value={n}></option>{/each}</datalist>
  {#if sheet.lines.length > open.length}<button class="btn soft wide" onclick={() => (all = !all)}>{all ? t('Only the ones waiting') : t('Show the finished ones too')}</button>{/if}
  <Ending {sheet} end={() => run(async () => { await box.end(id); id = ''; sheet = null; })} back={() => { id = ''; sheet = null; }} note={t('Only this device can read the requests. Erase each one when it is finished.')} />
{:else if id && sheet}
  {#if thanks}<div class="hero"><img src={host.art(84, true)} alt="" /><h2>{t('Someone will pray for this today')}</h2></div>{:else}<h2 class="name">{t('How can we pray for you?')}</h2>{/if}
  <HelpFirst country={host.country} />
  <form onsubmit={ask}>
    <label>{thanks ? t('Something else?') : t('Say it the way it is')}<textarea rows="5" bind:value={text} maxlength="400" required></textarea></label>
    <label>{t('Your name, if you want')}<input type="text" bind:value={name} maxlength="40" /></label>
    <label>{t('How to reach you, if you want someone to call')}<input type="text" bind:value={reach} maxlength="80" /></label>
    <label class="tick"><input type="checkbox" bind:checked={quiet} />{t('Keep this between me and the person who prays')}</label>
    <button class="btn wide" disabled={busy || !text.trim()}>{t('Send it to {church}', { church: sheet.title })}</button>
  </form>
  <p class="note">{t('It goes to one person at {church}, who gives it to one other person to pray and check in. In an emergency, call for help right now and do not wait for this.', { church: sheet.title })}</p>
{:else if !id}
  <p class="lead">{t('Requests get lost on slips of paper. Here each one goes to one person, and you can see who has checked in.')}</p>
  <Mine list={box.mine} pick={(k) => (id = k)} />
  <form onsubmit={make}><h2>{t('Open a desk')}</h2><label>{t('Your church or group')}<input type="text" bind:value={title} maxlength="60" required /></label><button class="btn wide" disabled={busy || !title.trim()}>{t('Open it')}</button></form>
{/if}

<style>
  .name { font-size: clamp(1.9rem, 8vw, 2.8rem); } article { margin: 12px 0; } .text { margin: 0 0 6px; font: 400 1.25rem/1.5 var(--reading-font); } small { color: var(--muted); } .with { margin: 10px 0; } .with b { color: var(--accent); } .done { opacity: 0.7; } .link { min-height: 44px; padding: 0; border: 0; background: none; color: var(--muted); font: 600 0.92rem var(--ui-font); text-decoration: underline; cursor: pointer; } form.line input { flex: 1; min-width: 0; } form.line { margin-top: 10px; }
</style>
