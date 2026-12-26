<script lang="ts">
  // What just played on the station, and saving it for later.
  import { onMount } from 'svelte';
  import { host, named, openRef, placeOf, t } from '../host';
  import { keep } from '../keep.svelte';
  import Ref from '../parts/Ref.svelte';
  interface Piece { start: number; secs: number; show: string; what: string; title: string; ref: string }
  const s = keep('heard.saved', { all: [] as { title: string; ref: string; at: number }[] });
  let was = $state<Piece[] | null>(null), lost = $state(false), now = $state(0);
  async function look() { const r = await host.api('GET', '/station?back=3').catch(() => null); lost = r?.status !== 200; if (!lost) { was = (r!.data.was as Piece[]).filter((p) => p.ref && placeOf(p.ref)).reverse(); now = r!.data.time; } }
  onMount(look);
  const top = $derived(was?.[0]);
  const live = $derived(!!top && top.start + top.secs > now);
  const time = (n: number) => new Date(n * 1000).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  const has = (p: { ref: string }) => s.all.some((x) => x.ref === p.ref);
  const toggle = (p: Piece) => { s.all = has(p) ? s.all.filter((x) => x.ref !== p.ref) : [{ title: p.title, ref: p.ref, at: p.start }, ...s.all].slice(0, 100); };
  const chapter = (r: string) => r.replace(/:.*/, '');
</script>

{#if lost}<p class="warn" role="alert">{t('The station could not be reached. Check the connection and try again.')}</p>{/if}
{#if top}
  <p class="when">{live ? t('Playing now') : t('It ended at {time}', { time: time(top.start + top.secs) })}</p>
  <h2 class="big">{named(chapter(top.ref))}</h2>
  <Ref at={top.ref.includes(':') ? top.ref : `${top.ref}:1`} big />
  <div class="line even"><button class="btn" onclick={() => openRef(chapter(top.ref))}>{t('Read it')}</button><button class="btn soft" aria-pressed={has(top)} onclick={() => toggle(top)}>{has(top) ? t('Saved') : t('Save it')}</button></div>
  <button class="btn soft wide" onclick={look}>{t('Look again')}</button>
  <h3 class="top">{t('Before that')}</h3>
  <ul>{#each was!.slice(1, 14) as p (p.start)}<li><span>{time(p.start)}</span><button class="link" onclick={() => openRef(chapter(p.ref))}>{named(chapter(p.ref))}</button><button class="btn soft" aria-pressed={has(p)} aria-label={t('Save {name}', { name: named(chapter(p.ref)) })} onclick={() => toggle(p)}>{has(p) ? t('Saved') : t('Save it')}</button></li>{/each}</ul>
{/if}
{#if s.all.length}<h3 class="top">{t('What you saved')}</h3><ul>{#each s.all as x (x.ref)}<li class="two"><button class="link" onclick={() => openRef(chapter(x.ref))}>{named(chapter(x.ref))}</button><button class="btn soft" aria-label={t('Remove {name}', { name: named(chapter(x.ref)) })} onclick={() => (s.all = s.all.filter((y) => y.ref !== x.ref))}>✕</button></li>{/each}</ul>{/if}

<style>
  .when { color: var(--accent); font-weight: 600; margin: 0; } h2.big.big { border: 0; padding: 0; margin: 4px 0 12px; font-size: clamp(2.6rem, 12vw, 4rem); line-height: 1.02; } .top { margin-top: 28px; } ul { list-style: none; margin: 0; padding: 0; } li { display: grid; grid-template-columns: 5.4rem 1fr auto; gap: 10px; align-items: center; min-height: 58px; border-bottom: 1px solid var(--line); } li.two { grid-template-columns: 1fr auto; } li > span { color: var(--muted); font-variant-numeric: tabular-nums; } .link { min-height: 48px; padding: 0; border: 0; background: none; color: var(--text); font: 600 1.15rem var(--reading-font); text-align: start; cursor: pointer; }
</style>
