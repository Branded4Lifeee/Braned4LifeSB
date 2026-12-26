<script lang="ts">
  // Riders and friends who have died. The names are shared by link; a photo
  // stays on the phone that put it there.
  import { host, named, t } from '../host';
  import { keep } from '../keep.svelte';
  import { sheetPage, type SheetLine } from '../sheets.svelte';
  import Ending from '../parts/Ending.svelte';
  import Mine from '../parts/Mine.svelte';
  import Photo from '../parts/Photo.svelte';
  import Ref from '../parts/Ref.svelte';
  import Sent from '../parts/Sent.svelte';
  const x = sheetPage('wall', 'riders/remembered');
  const rung = keep('wall.days', {} as Record<string, number>);
  const photos = keep('wall.photos', {} as Record<string, string>);
  const VERSES = ['JHN 11:25', 'PSA 34:18', 'ROM 8:38', '2TI 4:7', 'REV 21:4', 'JHN 14:2', '1TH 4:14', 'PSA 116:15', 'PSA 23:4'];
  let title = $state(''), adding = $state(false);
  let f = $state({ name: '', born: '', died: '', ref: VERSES[0], words: '' });
  const key = (l: SheetLine) => `${x.p.id}-${l.n}`;
  /** The next time a day comes round, at nine in the morning. */
  function comes(day: string) { const d = new Date(`${day}T09:00`); const now = new Date(); d.setFullYear(now.getFullYear()); if (d <= now) d.setFullYear(now.getFullYear() + 1); return d.getTime(); }
  const says = (d: unknown) => (d ? new Date(`${d}T12:00`).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }) : '');
  async function ring(l: SheetLine) { const k = key(l); if (rung[k] > Date.now()) { await host.remind(`wall.${k}`, 0, '', '').catch(() => {}); rung[k] = 0; return; } const at = comes(String(l.died)); if (await host.remind(`wall.${k}`, at, t('Remembering {name}', { name: l.name }), t('This is a hard day. Call someone who loved them too.')).catch(() => false)) rung[k] = at; }
  async function photo(l: SheetLine) { const p = await host.photo('album'); if (!p) return; const id = `wall-${key(l)}`; await host.keep(id, p); photos[key(l)] = `${id}#${Date.now()}`; }
  const add = (e: Event) => { e.preventDefault(); void x.act(async () => { await x.box.write(x.p.id, x.p.sheet!.title, { ...f, by: x.who.name }); f = { name: '', born: '', died: '', ref: VERSES[0], words: '' }; adding = false; }); };
</script>

{#if x.p.bad}<p class="warn" role="alert">{x.p.bad}</p>{/if}
{#if x.p.id && x.p.sheet}
  {@const s = x.p.sheet}
  <h2 class="name">{s.title}</h2>
  {#each s.lines as l (l.n)}{@const k = key(l)}<article>
    {#if photos[k]}{#key photos[k]}<Photo id={photos[k].split('#')[0]} alt={l.name} />{/key}{/if}
    <h3>{l.name}</h3>
    {#if l.born || l.died}<p class="days">{[says(l.born), says(l.died)].filter(Boolean).join(' – ')}</p>{/if}
    {#if l.words}<p class="words">{l.words}</p>{/if}
    {#if l.ref}<Ref at={String(l.ref)} />{/if}
    <div class="line">{#if l.died}<button class="btn soft" aria-pressed={rung[k] > Date.now()} onclick={() => ring(l)}>{rung[k] > Date.now() ? t('You will be reminded on {day}', { day: new Date(rung[k]).toLocaleDateString(undefined, { month: 'long', day: 'numeric' }) }) : t('Remind me on the hard day')}</button>{/if}<button class="btn soft" onclick={() => photo(l)}>{photos[k] ? t('Another photo') : t('Add a photo')}</button>{#if l.me || s.mine}<button class="btn soft" onclick={() => x.act(() => x.box.wipe(x.p.id, l.n))}>{t('Take it out')}</button>{/if}</div>
  </article>{/each}
  {#if !s.lines.length}<p class="gone">{t('No names yet. Add the first.')}</p>{/if}
  {#if adding}<form class="card" onsubmit={add}>
    <label>{t('Their name')}<input type="text" bind:value={f.name} maxlength="60" required /></label>
    <div class="pair"><label>{t('Born')}<input type="date" bind:value={f.born} /></label><label>{t('Died')}<input type="date" bind:value={f.died} /></label></div>
    <label>{t('What should people know about them?')}<textarea rows="3" bind:value={f.words} maxlength="400"></textarea></label>
    <label>{t('A verse')}<select bind:value={f.ref}>{#each VERSES as r (r)}<option value={r}>{named(r)}</option>{/each}</select></label><Ref at={f.ref} />
    <button class="btn wide" disabled={!f.name.trim() || x.p.busy}>{t('Put the name up')}</button>
  </form>{:else}<button class="btn wide" onclick={() => (adding = true)}>{t('Add a name')}</button>{/if}
  <div class="top"><Sent {x} /></div>
  <button class="btn soft wide top" onclick={() => host.visit('life/grief')}>{t('A road through grief')}</button>
  <Ending sheet={s} end={x.end} back={x.back} note={t('Everyone with the link can read and add names. Ask the family first. Photos stay on this device.')} />
{:else if !x.p.id}
  <div class="hero"><img src={host.art(88, true)} alt="" /><h2>{t('Say their names')}</h2><p>{t('A wall for the riders and friends you have lost. Their days, a verse, and a word on the hard dates.')}</p></div>
  <Mine list={x.box.mine} pick={(k) => (x.p.id = k)} />
  <form onsubmit={(e) => { e.preventDefault(); void x.make(title, {}); }}><label>{t('Whose wall is it?')}<input type="text" bind:value={title} maxlength="60" placeholder={t('Our riders, gone ahead')} required /></label><button class="btn wide" disabled={x.p.busy || !title.trim()}>{t('Start the wall')}</button></form>
{/if}

<style>
  .name { font-size: clamp(1.9rem, 8vw, 2.8rem); } .top { margin-top: 10px; } article { padding: 26px 0; border-bottom: 1px solid var(--line); } article h3 { font-size: clamp(1.7rem, 7.5vw, 2.4rem); } article :global(img) { width: 100%; max-height: 420px; object-fit: cover; border-radius: 18px; filter: grayscale(1) contrast(1.05); margin-bottom: 14px; } .days { color: var(--accent); margin: 0 0 10px; } .words { font: 1.15rem/1.6 var(--reading-font); white-space: pre-line; } .pair { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
</style>
