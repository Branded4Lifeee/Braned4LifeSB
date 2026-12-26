<script lang="ts">
  // A group takes on one shelter or recovery house: what it needs, who brings it.
  import { host, t } from '../host';
  import { parts, plain, sheetPage } from '../sheets.svelte';
  import Ending from '../parts/Ending.svelte';
  import Mine from '../parts/Mine.svelte';
  import Sent from '../parts/Sent.svelte';
  const x = sheetPage('place', 'riders/adopt');
  let title = $state(''), who = $state(''), note = $state('');
  let needs = $state([{ t: t('Socks'), n: 20 }, { t: t('Blankets'), n: 10 }, { t: t('Bibles'), n: 10 }]);
  let more = $state({ t: '', n: 10 }), bring = $state<Record<string, number>>({}), adding = $state(false);
  const list = $derived(((x.p.sheet?.about.needs ?? []) as string[]).map((one) => { const [what, n] = parts(one); const lines = x.p.sheet!.lines.filter((l) => l.thing === what); const sum = (y: typeof lines) => y.reduce((a, l) => a + (Number(l.count) || 1), 0); return { what, want: Number(n) || 1, lines, got: sum(lines), there: sum(lines.filter((l) => l.brought)) }; }));
  const make = (e: Event) => { e.preventDefault(); void x.make(title, { who, note, needs: needs.filter((n) => n.t.trim()).map((n) => `${plain(n.t)}|${n.n}`) }); };
  const change = (all: string[]) => x.act(() => x.box.change(x.p.id, x.p.sheet!.title, { ...x.p.sheet!.about, needs: all }));
</script>

{#if x.p.bad}<p class="warn" role="alert">{x.p.bad}</p>{/if}
{#if x.p.id && x.p.sheet}
  {@const s = x.p.sheet}
  <h2 class="name">{s.title}</h2>
  {#if s.about.who}<p class="lead">{t('Looked after by {name}', { name: String(s.about.who) })}</p>{/if}
  {#if s.about.note}<p>{s.about.note}</p>{/if}
  <Sent {x} />
  <label>{t('Your name')}<input type="text" bind:value={x.who.name} maxlength="40" /></label>
  {#each list as n (n.what)}<article class="card">
    <h3>{n.what}</h3><p class="count">{n.got >= n.want ? t('All {n} are promised', { n: n.want }) : t('{got} of {want} promised', { got: n.got, want: n.want })}{n.there ? `, ${t('{n} delivered', { n: n.there })}` : ''}</p>
    <div class="bar"><i style="width:{Math.min(100, (100 * n.got) / n.want)}%"></i></div>
    {#each n.lines as l (l.n)}<div class="who"><span>{l.name}, {l.count || 1}{l.brought ? ` ✓` : ''}</span>{#if l.me}<button class="btn soft" onclick={() => x.act(() => x.box.write(x.p.id, s.title, { name: l.name, thing: n.what, count: l.count, brought: l.brought ? '' : '1' }, l.n))}>{l.brought ? t('Not yet') : t('I brought it')}</button>{/if}{#if (l.me || s.mine) && !l.brought}<button class="btn soft" aria-label={t('Remove {name}', { name: l.name })} onclick={() => x.act(() => x.box.wipe(x.p.id, l.n))}>✕</button>{/if}</div>{/each}
    {#if n.got < n.want}<div class="give"><input type="number" min="1" max={n.want - n.got} aria-label={t('How many?')} value={bring[n.what] ?? 1} oninput={(e) => (bring[n.what] = Number(e.currentTarget.value))} /><button class="btn" disabled={!x.who.name.trim() || x.p.busy} onclick={() => x.act(() => x.box.write(x.p.id, s.title, { name: x.who.name, thing: n.what, count: String(bring[n.what] ?? 1) }))}>{t('I will bring these')}</button></div>{/if}
    {#if s.mine}<button class="link" onclick={() => change((s.about.needs as string[]).filter((o) => parts(o)[0] !== n.what))}>{t('No longer needed')}</button>{/if}
  </article>{/each}
  {#if s.mine}{#if adding}<div class="job"><input type="text" aria-label={t('What is needed')} bind:value={more.t} maxlength="40" /><input type="number" aria-label={t('How many?')} min="1" max="999" bind:value={more.n} /><button class="btn" disabled={!more.t.trim() || list.some((n) => n.what === plain(more.t))} onclick={() => { void change([...((s.about.needs as string[]) ?? []), `${plain(more.t)}|${more.n}`]); more = { t: '', n: 10 }; adding = false; }}>{t('Add')}</button></div>{:else}<button class="btn soft wide" onclick={() => (adding = true)}>{t('They need something else')}</button>{/if}{/if}
  <Ending sheet={s} end={x.end} back={x.back} note={t('Everyone with the link sees the names.')} />
{:else if !x.p.id}
  <div class="hero"><img src={host.art(83)} alt="" /><h2>{t('Take one place and stay')}</h2><p>{t('One shelter, one recovery house, one nursing home. The same faces, month after month.')}</p></div>
  <Mine list={x.box.mine} pick={(k) => (x.p.id = k)} />
  <div class="card"><h3>{t('Call them before you make a list')}</h3><p>{t('Ask who is in charge, what they run out of first, what they cannot take, and when to bring it. Never put the address of a women’s shelter on a list.')}</p></div>
  <form onsubmit={make}>
    <label>{t('Which place?')}<input type="text" bind:value={title} maxlength="60" placeholder={t('Hope House')} required /></label>
    <label>{t('Which group is taking it on?')}<input type="text" bind:value={who} maxlength="60" /></label>
    <label>{t('When and where to bring things')}<input type="text" bind:value={note} maxlength="300" /></label>
    <h3>{t('What they need')}</h3>
    {#each needs as n, i (i)}<div class="job"><input type="text" aria-label={t('What is needed')} bind:value={n.t} maxlength="40" /><input type="number" aria-label={t('How many?')} min="1" max="999" bind:value={n.n} /><button type="button" class="btn soft" aria-label={t('Remove {name}', { name: n.t })} onclick={() => (needs = needs.filter((_, k) => k !== i))}>✕</button></div>{/each}
    <button type="button" class="btn soft wide" onclick={() => (needs = [...needs, { t: '', n: 10 }])}>{t('Add something')}</button>
    <button class="btn wide top" disabled={x.p.busy || !title.trim()}>{t('Take it on')}</button>
  </form>
{/if}

<style>
  .name { font-size: clamp(1.9rem, 8vw, 2.8rem); } .top { margin-top: 12px; } article { margin: 12px 0; } .count { color: var(--accent); font-weight: 600; } .who { display: flex; align-items: center; gap: 8px; min-height: 48px; } .who span { flex: 1; } .give, .job { display: grid; grid-template-columns: 76px 1fr; gap: 8px; margin-top: 8px; } .job { grid-template-columns: 1fr 80px auto; margin: 8px 0; } .job .btn { padding: 0 16px; } .link { justify-self: start; min-height: 44px; padding: 0; border: 0; background: none; color: var(--muted); font: inherit; text-decoration: underline; cursor: pointer; }
</style>
