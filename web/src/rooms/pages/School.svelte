<script lang="ts">
  import { host, t, tongue } from '../host';
  import lessons from '../content/lessons.json';
  import Ref from '../parts/Ref.svelte';
  let open = $state<string | null>(null);
  let typed = $state('');
  let stories = $state<{ id: string; title: string; from: string }[]>([]);
  host.stories().then((x) => (stories = x)).catch(() => {});
  const name = (id: string) => stories.find((x) => x.id === id)?.title ?? '';
  const l = $derived(lessons.find((x) => x.id === open));
  const shown = $derived(lessons.filter((x) => (name(x.id) + x.one).toLowerCase().includes(typed.trim().toLowerCase())));
  const share = () => l && host.share([name(l.id), l.one, '', `${t('Start')}: ${l.small}`, `${t('Ages 6 to 11')}: ${l.middle}`, `${t('Ages 12 and over')}: ${l.teen}`, '', `${t('Craft')}: ${l.craft}`, '', `${t('Game')}: ${l.game}`, '', `${t('Take home')}: ${l.home}`].join('\n'));
</script>

{#if l}
  <button class="btn soft noprint" onclick={() => (open = null)}>{t('All the lessons')}</button>
  <div lang={tongue()}>
    <div class="hero"><img src={host.storyArt(l.id)} alt="" /><h2>{name(l.id)}</h2><p>{l.one}</p></div>
    <Ref at={l.ref} big /><button class="btn soft wide noprint" onclick={() => host.visit(`stories/s${Number(l.id)}`)}>{t('Show the picture story')}</button>
    <h2>{t('The lesson')}</h2>
    <div class="cards">{#each [[t('Under 6'), l.small], [t('Ages 6 to 11'), l.middle], [t('Ages 12 and over'), l.teen]] as [a, q]}<div class="card"><span class="eyebrow">{a}</span><h3>{q}</h3></div>{/each}</div>
    <h2>{t('Craft')}</h2><p class="lead">{l.craft}</p>
    <h2>{t('Game')}</h2><p class="lead">{l.game}</p>
    <h2>{t('Take home')}</h2><div class="card slip"><strong>{name(l.id)}</strong><p>{l.one}</p><p>{l.home}</p></div>
  </div>
  <div class="line even noprint"><button class="btn" onclick={share}>{t('Send the lesson')}</button>{#if !host.app}<button class="btn soft" onclick={() => print()}>{t('Print')}</button>{/if}</div>
{:else}
  <p class="lead">{t('Fifty stories. Each one is a whole class: pictures, questions for three ages, a craft, a game and a slip to take home.')}</p>
  <input type="search" bind:value={typed} placeholder={t('Find a story')} aria-label={t('Find a story')} />
  <div class="cards two" lang={tongue()}>{#each shown as x (x.id)}<button class="card" onclick={() => { open = x.id; scrollTo(0, 0); }}><img class="thumb" src={host.storyArt(x.id)} alt="" loading="lazy" /><strong>{name(x.id)}</strong></button>{/each}</div>
{/if}
<style>.slip { border-style: dashed !important; border-width: 2px !important; } .slip strong { font-family: var(--reading-font); font-size: 1.2rem; }</style>
