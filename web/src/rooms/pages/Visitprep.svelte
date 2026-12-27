<script lang="ts">
  // In the car, before the hospital, the jail or the house of a widow.
  import { host, msg, t } from '../host';
  import Helper from '../parts/Helper.svelte';
  const WHERE: [string, string][] = [['a hospital', msg('Hospital')], ['a jail or prison', msg('Jail')], ['a home where someone just died', msg('A home in grief')], ['hospice, where someone is dying', msg('Hospice')], ['someone in detox or rehab', msg('Rehab')], ['someone old and alone', msg('Old and alone')]];
  let where = $state(0), who = $state('');
</script>

<div class="hero"><img src={host.art(73, true)} alt="" /><h2>{t('Before you go in')}</h2><p>{t('What to say, what not to say, and one thing to read. Two minutes in the parking lot.')}</p></div>
<Helper which="visit" file="visit" title={t('Before you go in')} names={[['BRING', t('Bring')], ['SAY', t('Say')], ['NOT', t('Do not say')], ['READ', t('Read')], ['PRAY', t('Pray')], ['AFTER', t('The week after')]]} lead={['SAY']} ok ask={() => ({ text: `They are visiting ${WHERE[where][0]}. ${who.trim()}` })} label={t('Get me ready')} wait={t('Thinking it through…')} note={t('Leave names out. What you write is sent once and not kept.')}>
  <div class="grid" role="group" aria-label={t('Where are you going?')}>{#each WHERE as [k, n], i (k)}<button aria-pressed={where === i} onclick={() => (where = i)}>{t(n)}</button>{/each}</div>
  <label>{t('Who is it, and how are they? (optional)')}<textarea rows="3" bind:value={who} maxlength="800" placeholder={t('An old riding friend. Stroke on Tuesday. He can hear but not talk.')}></textarea></label>
</Helper>

<style>
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; } .grid button { min-height: 72px; padding: 10px 14px; border: 1px solid var(--line); border-radius: 18px; background: var(--surface); color: var(--text); font: 600 1.15rem/1.15 var(--reading-font); cursor: pointer; } .grid [aria-pressed='true'] { background: var(--accent); color: #17110a; border-color: transparent; }
</style>
