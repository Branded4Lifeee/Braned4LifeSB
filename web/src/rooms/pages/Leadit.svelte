<script lang="ts">
  // A study for whoever leads tonight, from one line.
  import { host, t } from '../host';
  import { keep } from '../keep.svelte';
  import type { Part } from '../siege';
  import Helper from '../parts/Helper.svelte';
  const s = keep<{ on: string; who: string; mins: string; title: string; parts: Part[] }>('leadit', { on: '', who: '', mins: '45', title: '', parts: [] });
</script>

<div class="hero"><img src={host.art(61, true)} alt="" /><h2>{t('You lead tonight')}</h2><p>{t('Say what it is about and who comes. You get an opening, points, questions, and where it may go wrong.')}</p></div>
<Helper which="lead" file="study" title={s.title || s.on} names={[['OPEN', t('Begin with this')], ['POINT', t('Worth seeing')], ['ASK', t('Questions')], ['WATCH', t('Watch out for')], ['STEP', t('Before you meet again')], ['PRAY', t('Pray')]]} lead={['OPEN']} ok={s.on.trim().length > 2} ask={() => { s.title = s.on.trim(); return { text: s.on, about: [s.who.trim(), `${s.mins} minutes`].filter(Boolean).join(', ') }; }} label={t('Get the study ready')} wait={t('Getting it ready…')} kept={s.parts} keepIt={(p) => (s.parts = p)}>
  <label>{t('A passage or a subject')}<input type="text" bind:value={s.on} maxlength="200" placeholder={t('Luke 15, or: when a friend relapses')} /></label>
  <label>{t('Who comes? (optional)')}<input type="text" bind:value={s.who} maxlength="160" placeholder={t('Six guys, two of them new to all of this')} /></label>
  <span class="lab">{t('How long?')}</span><div class="seg" role="group" aria-label={t('How long?')}>{#each ['20', '45', '60', '90'] as m (m)}<button aria-pressed={s.mins === m} onclick={() => (s.mins = m)}>{t('{n} minutes', { n: m })}</button>{/each}</div>
</Helper>

<style>.lab { display: block; margin-top: 14px; }</style>
