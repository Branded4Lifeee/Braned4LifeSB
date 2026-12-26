<script lang="ts">
  // One tap says you are home. Whoever has not tapped by the hour is asked,
  // and the others are told to call.
  import { host, t } from '../host';
  import { keep } from '../keep.svelte';
  import { sheetPage, type SheetLine } from '../sheets.svelte';
  import Ending from '../parts/Ending.svelte';
  import Mine from '../parts/Mine.svelte';
  import Sent from '../parts/Sent.svelte';
  const x = sheetPage('home', 'riders/gothome');
  const next = keep('gothome.next', { title: '', at: 0 });
  const pad = (n: number) => String(n).padStart(2, '0');
  const local = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  let title = $state(next.title), note = $state('');
  let due = $state(local(new Date(Math.max(next.at + 8 * 36e5, Date.now() + 3 * 36e5))));
  let tell = $state(true);
  let clock = $state(Date.now());
  $effect(() => { const every = setInterval(() => (clock = Date.now()), 20_000); return () => clearInterval(every); });
  const by = $derived(Number(x.p.sheet?.about.due) || 0);
  const time = (n: number) => new Date(n).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  const riders = $derived((x.p.sheet?.lines ?? []).filter((l) => !l.watch));
  const out = $derived(riders.filter((l) => !l.home));
  const late = $derived(!!by && clock > by && out.length > 0);
  const make = (e: Event) => { e.preventDefault(); const at = new Date(due).getTime(); next.title = ''; next.at = 0; void x.make(title, { due: String(at), note }, at + 864e5); };
  const join = (watch: boolean) => x.act(async () => {
    await x.box.sign(x.p.id, x.p.sheet!.title, { name: x.who.name, ...(watch ? { watch: '1' } : {}) }, tell);
    if (!watch && by > Date.now()) await host.remind(`home.${x.p.id}`, by, x.p.sheet!.title, t('Did you make it home? Tap to tell them.')).catch(() => false);
  });
  const home = (l: SheetLine) => x.act(async () => {
    await x.box.sign(x.p.id, x.p.sheet!.title, { name: l.name, ...(l.home ? {} : { home: String(Date.now()) }) }, tell);
    if (!l.home) void host.remind(`home.${x.p.id}`, 0, '', '').catch(() => {});
  });
</script>

{#if x.p.bad}<p class="warn" role="alert">{x.p.bad}</p>{/if}
{#if x.p.id && x.p.sheet}
  {@const s = x.p.sheet}
  <h2 class="name">{s.title}</h2>
  <p class="lead">{t('Everyone home by {time}', { time: new Date(by).toLocaleString(undefined, { weekday: 'long', hour: 'numeric', minute: '2-digit' }) })}{s.about.note ? `. ${s.about.note}` : ''}</p>
  {#if x.mine && !x.mine.watch}
    <button class="big" class:done={x.mine.home} disabled={x.p.busy} onclick={() => home(x.mine!)}>{x.mine.home ? t('You are home') : t('I am home')}<small>{x.mine.home ? t('Tap again if that was a mistake') : t('One tap tells everyone')}</small></button>
  {/if}
  {#if late}<div class="warn" role="status"><h3>{t('Not home yet: {names}', { names: out.map((l) => l.name).join(', ') })}</h3>{t('The time has passed. Call them. If you cannot reach them and something feels wrong, call emergency services and say which road they took.')}</div>
  {:else if riders.length && !out.length}<p class="all" role="status">{t('Everyone made it home. Thank God.')}</p>{/if}
  <ul>{#each riders as l (l.n)}<li class:in={l.home}><span class="dot" aria-hidden="true">{l.home ? '✓' : ''}</span><b>{l.name}</b><span>{l.home ? t('home at {time}', { time: time(Number(l.home)) }) : t('on the road')}</span></li>{/each}</ul>
  {#if s.lines.some((l) => l.watch)}<p class="note">{t('Waiting up')}: {s.lines.filter((l) => l.watch).map((l) => l.name).join(', ')}</p>{/if}
  {#if !x.mine}
    <h3 class="top">{t('Put yourself on it')}</h3>
    <label>{t('Your name')}<input type="text" bind:value={x.who.name} maxlength="40" autocomplete="nickname" /></label>
    <label class="tick"><input type="checkbox" bind:checked={tell} />{t('Tell my phone if someone is not home in time. This part works when you are signed in and notifications are on.')}</label>
    <div class="line even"><button class="btn" disabled={!x.who.name.trim() || x.p.busy} onclick={() => join(false)}>{t('I am riding')}</button><button class="btn soft" disabled={!x.who.name.trim() || x.p.busy} onclick={() => join(true)}>{t('I am waiting at home')}</button></div>
  {/if}
  <Sent {x} words={t('{ride}. Put yourself on this, and tap it when you are home.', { ride: s.title })} />
  <Ending sheet={s} end={x.end} back={x.back} note={t('It knows only names and one tap. It never sees where anyone is.')} />
{:else if !x.p.id}
  <div class="hero"><img src={host.art(37, true)} alt="" /><h2>{t('Nobody goes to bed wondering')}</h2><p>{t('Set the hour. Each one taps when they are home. If someone does not, the rest are told to call.')}</p></div>
  <Mine list={x.box.mine} pick={(k) => (x.p.id = k)} />
  <form onsubmit={make}>
    <label>{t('What is it?')}<input type="text" bind:value={title} maxlength="60" placeholder={t('Sunday ride, or Mom’s drive home')} required /></label>
    <label>{t('Everyone should be home by')}<input type="datetime-local" bind:value={due} required /></label>
    <label>{t('Which road? Who to call?')}<input type="text" bind:value={note} maxlength="200" /></label>
    <button class="btn wide" disabled={x.p.busy || !title.trim() || !(new Date(due).getTime() > Date.now())}>{t('Make the list')}</button>
  </form>
{/if}

<style>
  .name { font-size: clamp(1.9rem, 8vw, 2.8rem); } .top { margin-top: 26px; }
  .big { display: grid; place-content: center; gap: 6px; width: min(72vw, 300px); aspect-ratio: 1; margin: 10px auto 24px; border: 0; border-radius: 50%; background: radial-gradient(circle at 50% 35%, var(--glow), var(--accent) 70%); color: #171009; font: 600 2.1rem/1.1 var(--reading-font); cursor: pointer; transition: transform 160ms var(--ease-out); } .big:active { transform: scale(0.97); } .big small { font: 500 0.92rem var(--ui-font); } .big.done { background: none; border: 2px solid var(--accent); color: var(--accent); }
  ul { list-style: none; margin: 0 0 12px; padding: 0; } li { display: grid; grid-template-columns: 34px 1fr auto; align-items: center; min-height: 54px; border-bottom: 1px solid var(--line); } li span:last-child { color: var(--muted); } .dot { display: grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; border: 2px solid var(--muted); font-size: 0.8rem; font-weight: 700; } .in .dot { background: var(--accent); border-color: var(--accent); color: var(--base); } .all { font: 600 1.4rem var(--reading-font); color: var(--accent); }
</style>
