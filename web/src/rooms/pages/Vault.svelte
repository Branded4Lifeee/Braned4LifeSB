<script lang="ts">
  // Every book outside the usual Bible as an artifact on a shelf.
  import { host, t, tongue } from '../host';
  import vault from '../content/vault.json';
  const sections = vault.sections as unknown as Record<string, [string, string]>;
  const own = vault.books as unknown as Record<string, [string, string]>;
  const all = host.books.filter((b) => sections[b.section]) as (typeof host.books[number] & { date?: string; from?: number | null })[];
  const SECT = Object.keys(sections).filter((s) => all.some((b) => b.section === s));
  let shelf = $state(SECT[0]);
  let typed = $state('');
  let open = $state<number | null>(null);
  const books = $derived(typed.trim() ? all.filter((b) => b.name.toLowerCase().includes(typed.trim().toLowerCase())) : all.filter((b) => b.section === shelf));
  const b = $derived(all.find((x) => x.id === open));
  const facts = $derived(b ? (own[b.id] ?? sections[b.section]) : null);
  const HUE = [28, 14, 40, 200, 350, 90, 260, 180, 20, 310, 220, 60];
  const tint = (x: { section: string; id: number }) => `hsl(${HUE[SECT.indexOf(x.section) % HUE.length]} 34% ${24 + (x.id % 5) * 4}%)`;
</script>

{#if b && facts}
  <div class="case" lang={tongue()}>
    <div class="glass" class:calm={host.calm}><div class="book" style="--c:{tint(b)}"><span>{b.name}</span></div></div>
    <span class="eyebrow">{b.section}</span><h2>{b.name}</h2>
    <dl>{#if b.date}<dt>{t('Written')}</dt><dd>{b.date}</dd>{/if}<dt>{t('How it came to us')}</dt><dd>{facts[0]}</dd><dt>{t('Who kept it')}</dt><dd>{facts[1]}</dd><dt>{t('Length')}</dt><dd>{b.chapters === 1 ? t('1 chapter') : t('{n} chapters', { n: b.chapters })}</dd></dl>
  </div>
  <button class="btn wide" onclick={() => host.open({ book: b.id, chapter: 1 })}>{t('Open it and read')}</button>
  <button class="btn soft wide back2" onclick={() => (open = null)}>{t('Back to the shelves')}</button>
{:else}
  <p class="lead">{t('{n} books outside the usual Bible. Each has a story of its own: how old it is, where it turned up, and who kept it.', { n: all.length })}</p>
  <input type="search" bind:value={typed} placeholder={t('Find a book')} aria-label={t('Find a book')} />
  {#if !typed.trim()}<div class="seg" lang={tongue()}>{#each SECT as s}<button aria-pressed={s === shelf} onclick={() => (shelf = s)}>{s}</button>{/each}</div><p class="note" lang={tongue()}>{sections[shelf][1]}</p>{/if}
  <div class="shelf" lang={tongue()}>{#each books as x (x.id)}<button style="--c:{tint(x)}" onclick={() => { open = x.id; scrollTo(0, 0); }}><span>{x.name}</span></button>{/each}</div>
  {#if !books.length}<p class="gone">{t('No book by that name here.')}</p>{/if}
{/if}

<style>
  .shelf { display: grid; grid-template-columns: repeat(auto-fill, minmax(104px, 1fr)); gap: 22px 14px; }
  .shelf button, .book { position: relative; aspect-ratio: 0.72; padding: 16px 10px 10px 18px; border: 0; border-radius: 4px 9px 9px 4px; background: linear-gradient(100deg, rgb(0 0 0 / 0.45) 5%, transparent 9%, transparent 11%, rgb(0 0 0 / 0.28) 12%, transparent 16%), radial-gradient(120% 90% at 70% 10%, rgb(255 255 255 / 0.14), transparent), var(--c); box-shadow: 4px 9px 18px -6px rgb(0 0 0 / 0.7), inset 0 0 0 1px rgb(255 255 255 / 0.07); color: #f4e3bf; font: 600 0.92rem/1.22 var(--reading-font); text-align: start; cursor: pointer; display: grid; align-content: start; overflow-wrap: anywhere; }
  .shelf button::after { content: ''; position: absolute; left: -7px; right: -7px; bottom: -9px; height: 6px; border-radius: 2px; background: #3a2a1a; }
  .case { text-align: center; }
  .glass { display: grid; place-items: center; min-height: 330px; margin: 0 calc(-1 * var(--space-5)); background: radial-gradient(50% 60% at 50% 42%, rgb(255 214 140 / 0.3), transparent 70%), linear-gradient(#0b0908, #17110b); perspective: 900px; }
  .book { width: 170px; font-size: 1.2rem; animation: turn 9s ease-in-out infinite alternate; }
  .calm .book { animation: none; }
  @keyframes turn { from { transform: rotateY(-26deg) rotateX(5deg); } to { transform: rotateY(22deg) rotateX(-3deg); } }
  .case .eyebrow { margin-top: 18px; }
  .case h2 { margin: 2px 0 14px !important; border: 0 !important; font-size: clamp(1.8rem, 8vw, 2.8rem) !important; }
  dl { text-align: start; } dt { color: var(--accent); font-size: 0.86rem; font-weight: 600; } dd { margin: 2px 0 14px; font-family: var(--reading-font); font-size: 1.08rem; line-height: 1.5; }
  .back2 { margin-top: 10px; }
</style>
