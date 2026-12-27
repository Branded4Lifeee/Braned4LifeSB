<script lang="ts">
  // A group draws names and does good in secret all week. Over breakfast
  // everyone finds out who it was.
  import { daysTo, host, isoDay, msg, t } from '../host';
  import { keep } from '../keep.svelte';
  import { shake } from '../aloud';
  import { sheetPage } from '../sheets.svelte';
  import Ending from '../parts/Ending.svelte';
  import Mine from '../parts/Mine.svelte';
  import Ref from '../parts/Ref.svelte';
  import Sent from '../parts/Sent.svelte';
  const x = sheetPage('good', 'parish/secretgood');
  const mind = keep<{ [id: string]: string }>('secretgood', {});
  const soon = () => { const d = new Date(); d.setDate(d.getDate() + 7); return isoDay(d); };
  let form = $state({ title: '', day: soon(), note: '' }), like = $state(''), look = $state(false), sure = $state(false), at = $state(-1);
  const s = $derived(x.p.sheet);
  const lines = $derived(s?.lines ?? []);
  const me = $derived(x.mine);
  const open = $derived(s?.about.open === '1');
  const drawn = $derived(!!me?.got || open);
  const gets = $derived(lines.find((l) => l.name === me?.got));
  const left = $derived(s ? daysTo(isoDay(), String(s.about.day)) : 0);
  const DEEDS = [msg('Leave a full tank, or five dollars for one, and no name.'), msg('Take their worst chore before they get to it.'), msg('A note in a pocket or on a windshield. Print the letters so your hand does not give you away.'), msg('Pay for their coffee ahead of time.'), msg('Ask somebody else to hand it over for you.'), msg('Pray for them by name at noon, every day.'), msg('Tell their boss, or their kid, one true good thing about them.')];
  const sign = (more: Record<string, string> = {}) => x.act(() => x.box.sign(x.p.id, s!.title, { name: x.who.name, like: String(me?.like ?? like), did: String(me?.did ?? ''), ...more }, false));
  // The ring, from whoever is first, one at a time.
  const ring = $derived.by(() => { const out: typeof lines = []; let l = lines[0]; while (l && !out.includes(l)) { out.push(l); l = lines.find((y) => y.name === l!.got)!; } return [...out, ...lines.filter((y) => !out.includes(y))]; });
</script>

{#if x.p.bad}<p class="warn" role="alert">{x.p.bad}</p>{/if}
{#if x.p.id && s}
  <span class="eyebrow">{open ? t('Everyone knows now') : left > 0 ? t('{n} days left', { n: left }) : t('Today is the day')}</span><h2 class="name">{s.title}</h2>
  {#if s.about.note}<p>{s.about.note}</p>{/if}
  {#if !me}
    {#if lines.some((l) => l.got) }<p class="lead">{t('Names have been drawn already. Next time, get there early.')}</p>
    {:else}<label>{t('Your name')}<input type="text" bind:value={x.who.name} maxlength="30" /></label><label>{t('What would make your week lighter?')}<input type="text" bind:value={like} maxlength="160" placeholder={t('Black coffee. Someone to look at my brakes.')} /></label>
      <button class="btn wide" disabled={x.p.busy || !x.who.name.trim() || lines.some((l) => l.name.trim().toLowerCase() === x.who.name.trim().toLowerCase())} onclick={() => sign()}>{t('I am in')}</button>{#if lines.some((l) => l.name.trim().toLowerCase() === x.who.name.trim().toLowerCase())}<p class="note">{t('That name is taken. Add a letter to yours.')}</p>{/if}{/if}
  {:else if open}
    <button class="btn wide go" onclick={() => { at++; shake(60); }} disabled={at >= ring.length - 1}>{at < 0 ? t('Start with {name}', { name: ring[0].name }) : at >= ring.length - 1 ? t('That was everyone') : t('Next')}</button>
    {#each ring.slice(0, at + 1).reverse() as l (l.n)}<div class="card who"><strong>{t('{a} had {b}', { a: l.name, b: String(l.got ?? '') })}</strong>{#if l.did}<p>{l.did}</p>{/if}</div>{/each}
    <Ref at="MAT 6:4" />
  {:else if drawn}
    <button class="slip" class:up={look} onclick={() => (look = !look)} aria-expanded={look}>{#if look}<span>{t('You have')}</span><strong>{me.got}</strong>{#if gets?.like}<em>{gets.like}</em>{/if}{:else}<span>{t('Hold it close, then tap')}</span>{/if}</button>
    <h2>{t('What did you do?')}</h2>
    <label>{t('Nobody sees it until the breakfast')}<textarea rows="3" value={mind[x.p.id] ?? String(me.did ?? '')} oninput={(e) => (mind[x.p.id] = e.currentTarget.value)} maxlength="400"></textarea></label>
    <button class="btn wide" disabled={x.p.busy || !(mind[x.p.id] ?? '').trim() || mind[x.p.id] === me.did} onclick={() => sign({ did: mind[x.p.id] })}>{mind[x.p.id] && mind[x.p.id] === me.did ? t('Kept') : t('Keep it')}</button>
    <h2>{t('If you cannot think of anything')}</h2><ul>{#each DEEDS as d (d)}<li>{t(d)}</li>{/each}</ul>
  {:else}<p class="lead">{t('You are in. When everyone is, whoever started it draws the names.')}</p>{/if}
  {#if !open}<h2>{t('{n} are in', { n: lines.length })}</h2><p>{lines.map((l) => l.name).join(', ')}</p>{/if}
  {#if !drawn}<Sent {x} words={t('{title}: draw a name, do good in secret for a week, and find out over breakfast. Put your name in here.', { title: s.title })} />{/if}
  {#if s.mine && !open}
    {#if !drawn || !me}<button class="btn wide gap" disabled={x.p.busy || lines.length < 3 || lines.some((l) => l.got)} onclick={() => x.act(() => x.box.draw(x.p.id))}>{lines.length < 3 ? t('It takes at least three') : t('Draw the names')}</button>
    {:else}<button class="btn wide gap" disabled={x.p.busy} onclick={() => { if (!sure) sure = true; else void x.act(() => x.box.change(x.p.id, s.title, { ...s.about, open: '1' })); }}>{sure ? t('Tap again. Everyone sees who had whom') : t('We are at breakfast. Show it')}</button>{/if}
  {/if}
  <Ending sheet={s} end={x.end} back={x.back} note={t('Whoever started it cannot see who has whom either.')} />
{:else if !x.p.id}
  <div class="hero"><img src={host.art(29, true)} alt="" /><h2>{t('A week of good nobody can thank you for')}</h2><p>{t('Everyone draws a name. For a week you do good to that one and get away with it. Then you eat together and find out.')}</p></div>
  <Ref at="MAT 6:3" />
  <form onsubmit={(e) => { e.preventDefault(); void x.make(form.title, { day: form.day, note: form.note, open: '' }, +new Date(`${form.day}T23:59`)); }}>
    <label>{t('Which group?')}<input type="text" bind:value={form.title} maxlength="50" placeholder={t('Tuesday night')} required /></label>
    <label>{t('When do you eat together?')}<input type="date" bind:value={form.day} min={isoDay()} required /></label>
    <label>{t('Where? Any rule, such as nothing over five dollars?')}<input type="text" bind:value={form.note} maxlength="160" /></label>
    <button class="btn wide" disabled={x.p.busy || !form.title.trim()}>{t('Start it')}</button>
  </form>
  <Mine list={x.box.mine} pick={(k) => (x.p.id = k)} />
{/if}

<style>
  .name { border: 0; padding: 0; margin: 0 0 8px; font-size: clamp(2rem, 9vw, 3rem); } .go { min-height: 64px; } .gap { margin: 12px 0; } .who { margin: 12px 0; } .who strong { font: 600 1.5rem var(--reading-font); } li { margin: 10px 0; line-height: 1.45; }
  .slip { display: grid; place-content: center; gap: 8px; width: 100%; min-height: 220px; margin: 12px 0 20px; padding: 20px; border: 0; border-radius: 10px; background: repeating-linear-gradient(0deg, #efe2c8 0 27px, #dfcfae 27px 28px); color: #2a1b0c; font: 1.1rem var(--ui-font); cursor: pointer; transform: rotate(-1.2deg); transition: transform 240ms var(--ease-out); } .slip.up { transform: rotate(0.6deg) scale(1.01); } .slip strong { font: 600 clamp(2.4rem, 12vw, 4rem)/1 var(--reading-font); } .slip em { font: italic 1.15rem var(--reading-font); }
</style>
