<script lang="ts">
  // A small code inside a shirt opens this: the story and the verse behind it.
  import { host, named, openRef, placeOf, t, tongue } from '../host';
  import give from '../content/wear.json';
  import Listen from '../parts/Ref.svelte';
  import Look from '../parts/Look.svelte';
  import Made from '../parts/Made.svelte';
  import { paper } from '../print/plain';
  import { card, sheetsPdf, tenUp } from '../print/poster';
  // lions, or DAN.6.22 for a verse someone chose.
  const asked = host.link ?? '';
  const own = /^([A-Z0-9]{3})\.(\d+)\.(\d+)$/.exec(asked);
  const free = own ? `${own[1]} ${own[2]}:${own[3]}` : '';
  let at = $state(give.findIndex((x) => x.k === asked));
  const p = $derived(give[at]);
  const size = paper();
  const tags = async (k: number) => { const x = give[Math.max(0, at)]; return tenUp([await card(252 * k, 144 * k, { big: x.t, verse: x.big, ref: named(x.ref), foot: t('Scan it for the story'), code: `${host.site}wear/story#${x.k}`, art: x.art })], size); };
  const draw = $derived.by(() => { void at; return () => tags(2); });
</script>

{#if free && placeOf(free) && at < 0}
  <div class="hero"><img src={host.art(63, true)} alt="" /><h2>{named(free)}</h2></div>
  <Listen at={free} big />
  <button class="btn wide" onclick={() => openRef(free)}>{t('Read the chapter')}</button>
{:else if at < 0}
  <p class="lead">{t('A shirt starts a question. Sew or pin a small tag inside it, and whoever asks can scan it and hear the whole story.')}</p>
  <div class="cards two">{#each give as x, i (x.k)}<button class="card pic" lang={tongue()} onclick={() => { at = i; scrollTo(0, 0); }}><img src={host.art(x.art)} alt="" loading="lazy" /><strong>{x.t}</strong><span>{named(x.ref)}</span></button>{/each}</div>
{:else}
  <article lang={tongue()}>
    <div class="hero"><img src={host.art(p.art, true)} alt="" /><h2>{p.t}</h2></div>
    <p class="tale">{p.x}</p>
    <Listen at={p.ref} big />
  </article>
  <div class="line even"><button class="btn" onclick={() => host.say(`${p.t}. ${p.x}`, 'en', 0.95)}>▶ {t('Hear it')}</button><button class="btn soft" onclick={() => openRef(p.ref)}>{t('Read the chapter')}</button></div>
  <h2>{t('Tags for the collar')}</h2>
  <Look {draw} label={t('Ten tags on a sheet')} />
  <Made name="tags-{p.k}.pdf" label={t('Make the tags')} make={async () => sheetsPdf([await tags(4)], size, p.t)} />
  <p class="note">{t('Print them on iron-on paper, or on card to pin inside.')}</p>
  <button class="btn soft wide" onclick={() => { host.hush(); at = -1; }}>{t('All the stories')}</button>
{/if}

<style>
  .tale { font: 400 clamp(1.25rem, 5vw, 1.5rem)/1.6 var(--reading-font); text-wrap: pretty; }
  .pic { overflow: hidden; padding: 0 0 14px; } .pic img { width: 100%; height: 150px; object-fit: cover; display: block; } .pic strong, .pic span { padding: 0 14px; } .pic strong { margin-top: 10px; }
</style>
