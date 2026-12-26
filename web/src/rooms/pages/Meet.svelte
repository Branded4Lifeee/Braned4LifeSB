<script lang="ts">
  // Doors to real rooms: each group's own finder, on its own site.
  import { host, t } from '../host';
  import HelpFirst from '../../lib/moments/HelpFirst.svelte';
  const LIST = $derived([
    { h: t('Christian'), items: [
      { n: 'Celebrate Recovery', x: t('Hurts, habits and hang-ups of every kind, in local churches'), u: 'https://crlocator.com/' },
    ] },
    { h: t('Alcohol and drugs'), items: [
      { n: 'Alcoholics Anonymous (AA)', x: t('For alcohol, almost everywhere in the world'), u: 'https://www.aa.org/find-aa' },
      { n: 'Narcotics Anonymous (NA)', x: t('For any drug, in person and online'), u: 'https://na.org/meetingsearch/' },
      { n: 'Crystal Meth Anonymous', x: t('For meth, in person and online'), u: 'https://www.crystalmeth.org/cma-meeting-directory/' },
      { n: 'SMART Recovery', x: t('Not a twelve step group. Practical tools, not religious'), u: 'https://support.smartrecovery.org/find-a-smart-meeting' },
    ] },
    { h: t('For the people who love them'), items: [
      { n: 'Al-Anon', x: t('When someone you love drinks'), u: 'https://al-anon.org/al-anon-meetings/find-an-al-anon-meeting/' },
      { n: 'Nar-Anon', x: t('When someone you love uses drugs'), u: 'https://www.nar-anon.org/find-a-meeting' },
    ] },
  ]);
  const us = $derived(!host.country || host.country === 'US');
</script>

<HelpFirst country={host.country} />
<p class="lead gap">{t('Every one of these opens the group’s own finder. Pick a day, pick a place, and go once.')}</p>
{#if us}
  <div class="card help"><h3 aria-level="2">{t('Need treatment, not a meeting?')}</h3><p>{t('In the United States this line is free, private and open day and night. They find places near you, with or without insurance.')}</p>
    <a class="btn" href="tel:18006624357">{t('Call {number}', { number: '1-800-662-4357' })}</a><a class="btn soft" href="https://findtreatment.gov/" target="_blank" rel="noopener">{t('Search for treatment')}</a></div>
{/if}
{#each LIST as g}
  <h2>{g.h}</h2>
  <div class="cards">{#each g.items as m}<a class="card" href={m.u} target="_blank" rel="noopener"><strong>{m.n}</strong><span>{m.x}</span><em>{t('Find a meeting')}</em></a>{/each}</div>
{/each}
<h2>{t('Your first time')}</h2>
<ul>
  <li>{t('You can sit at the back and say nothing. “I’m just listening” is enough.')}</li>
  <li>{t('First names only. Nobody writes yours down.')}</li>
  <li>{t('It costs nothing. A basket may go round; let it pass.')}</li>
  <li>{t('“Open” means anyone may come. “Closed” means it is for people who want to stop.')}</li>
  <li>{t('Not your kind of room? Try another one. They are all different.')}</li>
</ul>
<button class="btn soft wide" onclick={() => host.visit('sober/log')}>{t('Write down the meetings you go to')}</button>
<p class="note">{t('These groups run themselves, and so do their sites. We are not part of any of them, and being listed here is not a promise about any one meeting.')}</p>

<style>
  .gap { margin-top: var(--space-4); }
  a.card { text-decoration: none; transition: border-color var(--dur-2); }
  a.card:hover { border-color: var(--accent); }
  a.card strong { font: 600 1.2rem/1.25 var(--reading-font); }
  a.card span { color: var(--muted); }
  a.card em { font-style: normal; font-weight: 600; color: var(--accent); margin-top: 6px; }
  .help { gap: 12px; margin-bottom: var(--space-4); }
  ul { display: grid; gap: 10px; padding-inline-start: 1.2em; line-height: 1.5; }
</style>
