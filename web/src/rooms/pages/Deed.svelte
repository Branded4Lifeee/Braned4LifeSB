<script lang="ts">
  // After a chapter, one small thing to do today, and in the evening a kind
  // question. No points, and nothing to catch up on.
  import { daysTo, host, isoDay, named, t, tongue, type Place } from '../host';
  import { keep } from '../keep.svelte';
  import { askAt, deedsFor, NO_DEEDS, type DeedState } from '../deeds';
  import Ref from '../parts/Ref.svelte';

  const s = keep<DeedState>('deed', NO_DEEDS);
  let from = $state(0);
  let own = $state('');
  let no = $state(false);
  let thanks = $state('');
  let place = $state<Place | null>(host.given?.place ?? null);
  if (!host.given?.place) void host.reading().then((r) => (place = r.chapters[0] ?? null));
  const today = isoDay();
  const ideas = $derived(place ? deedsFor(place).slice(from, from + 3) : []);
  const title = $derived(place ? `${host.books.find((b) => b.id === place!.book)?.name} ${place.chapter}` : '');
  const code = $derived(place ? `${host.books.find((b) => b.id === place!.book)?.code} ${place.chapter}:${place.verse ?? 1}` : '');
  const off = $derived(s.now ? daysTo(today, s.now.day) : 0);
  const asking = $derived(!!s.now && (off < 0 || (off === 0 && new Date().getHours() >= 17)));

  async function plan() { no = !(await askAt($state.snapshot(s) as DeedState)); }
  function choose(what: string, ref: string) {
    s.now = { what, ref, day: today };
    own = '';
    thanks = '';
    void plan();
    scrollTo({ top: 0, behavior: host.calm ? 'auto' : 'smooth' });
  }
  function done() {
    if (!s.now) return;
    s.done = [{ ...s.now, day: today }, ...s.done];
    s.now = null;
    thanks = t('Well done. God saw it, even if nobody else did.');
    void plan();
  }
  function tomorrow() {
    if (!s.now) return;
    s.now.day = isoDay(new Date(Date.now() + 864e5));
    thanks = t('Tomorrow, then.');
    void plan();
  }
  function letGo() {
    s.now = null;
    thanks = t('That is all right. There is another day coming.');
    void plan();
  }
  const date = (day: string) => new Date(`${day}T12:00`).toLocaleDateString(document.documentElement.lang, { day: 'numeric', month: 'long' });
</script>

{#if s.now}
  <div class="hero"><img src={host.art(75, true)} alt="" /><span class="eyebrow">{asking ? t('How did it go?') : off > 0 ? t('For tomorrow') : t('For today')}</span><h2 class="what">{s.now.what}</h2></div>
  <Ref at={s.now.ref} />
  {#if thanks}<p class="lead" role="status">{thanks}</p>{/if}
  <button class="btn wide" onclick={done}>{t('Done')} ✓</button>
  <div class="line even"><button class="btn soft" onclick={tomorrow}>{t('Tomorrow')}</button><button class="btn soft" onclick={letGo}>{t('Let it go')}</button></div>
{:else}
  <div class="hero"><img src={host.art(75, true)} alt="" /><h2>{t('One small thing to do today')}</h2>{#if title}<p>{t('From {chapter}', { chapter: title })}</p>{/if}</div>
  {#if thanks}<p class="lead" role="status">{thanks}</p>{/if}
  {#key from}<div class="cards">{#each ideas as d (d.what)}<button class="card" onclick={() => choose(d.what, d.ref)}><strong lang={tongue()}>{d.what}</strong><span>{named(d.ref)}</span></button>{/each}</div>{/key}
  <button class="btn soft wide" onclick={() => (from += 3)}>{t('Show me others')}</button>
  <form onsubmit={(e) => { e.preventDefault(); if (own.trim()) choose(own.trim(), code); }}><label>{t('Or write your own')}<input type="text" bind:value={own} maxlength="160" /></label>{#if own.trim()}<button class="btn wide">{t('I will do this')}</button>{/if}</form>
{/if}

<h2>{t('An evening question')}</h2>
<div class="line"><label class="tick" style="flex:1"><input type="checkbox" checked={!!s.at} onchange={(e) => { s.at = e.currentTarget.checked ? '20:00' : ''; void plan(); }} />{t('Ask me how it went')}</label>{#if s.at}<input type="time" style="width:auto" bind:value={s.at} onchange={plan} aria-label={t('At what time')} />{/if}</div>
{#if no && s.at}<p class="warn">{t('Notes are not allowed on this device, so no reminder will come. You can allow them in its settings.')}</p>{/if}
{#if !host.app}<p class="note">{t('On the website it comes only while this page is open. The app asks at any time.')}</p>{/if}

{#if s.done.length}
  <h2>{t('What you did')}</h2>
  <ol class="did">{#each s.done as d, n (n)}<li><time datetime={d.day}>{date(d.day)}</time><p>{d.what}</p><button class="link" onclick={() => (s.done = s.done.filter((x) => x !== d))} aria-label={t('Take “{what}” off the list', { what: d.what })}>✕</button></li>{/each}</ol>
  <p class="note">{t('Only this device knows. It is part of Your year.')}</p>
{/if}

<style>
  .what { font-size: clamp(1.9rem, 8vw, 3rem) !important; }
  .did { list-style: none; margin: 0; padding: 0; }
  .did li { display: grid; grid-template-columns: 92px 1fr 44px; gap: 10px; align-items: center; padding: 12px 0; border-bottom: 1px solid var(--line); }
  .did time { color: var(--accent); font-size: 0.86rem; } .did p { margin: 0; font-family: var(--reading-font); font-size: 1.08rem; line-height: 1.4; }
  .link { min-height: 44px; border: 0; background: none; color: var(--muted); font: inherit; cursor: pointer; }
</style>
