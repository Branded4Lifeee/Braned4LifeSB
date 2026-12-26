<script lang="ts">
  // Written on a clear day for a bad one: what to do in the next 24 hours.
  import { host, isoDay, t } from '../host';
  import { behind, inAll, sober } from '../sober';
  import HelpFirst from '../../lib/moments/HelpFirst.svelte';
  import Play from '../parts/Play.svelte';
  import Reach from '../parts/Reach.svelte';
  import Ref from '../parts/Ref.svelte';
  const s = sober();
  const p = s.plan;
  let now = $state(false);
  let done = $state<Record<string, boolean>>({});
  let moved = $state(false);
  const written = $derived(Object.values(p).some((x) => x.trim()));
  const ASK: { k: keyof typeof p; q: string; eg: string }[] = $derived([
    { k: 'call', q: t('Who I will call, and who is next if they do not answer'), eg: t('Mike. Then my sister.') },
    { k: 'go', q: t('Where I will go'), eg: t('My sister’s house. The late meeting. Anywhere with people.') },
    { k: 'rid', q: t('What I will get rid of, and who will help me do it'), eg: t('Whatever is left. The number. The card.') },
    { k: 'safe', q: t('What I will not do for 24 hours'), eg: t('Drive. Be alone. Carry money. Make big decisions.') },
    { k: 'say', q: t('What I want to hear, in my own words'), eg: t('You are not back at the start. Get up, wash your face, call him.') },
  ]);
  function again() {
    const today = isoDay();
    if (s.since && s.since < today) s.past = [...s.past, [s.since, today]];
    s.since = today;
    moved = true;
  }
</script>

{#if now}
  <HelpFirst country={host.country} open />
  <div class="warn"><h3>{t('First, stay alive')}</h3>
    <p>{t('After time away your body cannot take what it used to. The amount you were used to can kill you. Do not use any more, and do not be alone.')}</p>
    <p>{t('Blue lips, slow or no breathing, or someone you cannot wake: call an ambulance now, give naloxone if you have it, and stay with them.')}</p>
    <p>{t('Shaking, sweating or seeing things after alcohol, sleeping pills or benzodiazepines needs a doctor today.')}</p></div>
  <h2>{t('Then this. One thing at a time.')}</h2>
  <Reach {s} />
  <ol class="steps">
    {#each ASK.filter((a) => p[a.k].trim() && a.k !== 'say') as a (a.k)}
      <li class="card" class:done={done[a.k]}><label class="tick"><input type="checkbox" bind:checked={done[a.k]} /><span><small>{a.q}</small><strong>{p[a.k]}</strong></span></label></li>
    {/each}
    <li class="card" class:done={done.eat}><label class="tick"><input type="checkbox" bind:checked={done.eat} /><span><strong>{t('Drink water. Eat something. Wash. Sleep tonight.')}</strong></span></label></li>
    <li class="card" class:done={done.tell}><label class="tick"><input type="checkbox" bind:checked={done.tell} /><span><strong>{t('Tell the truth about it to one person before you sleep.')}</strong></span></label></li>
  </ol>
  {#if p.say.trim()}<div class="card own"><h3>{t('You wrote this to yourself')}</h3><p>{p.say}</p></div>{/if}
  {#if s.letter}<div class="card"><h3>{t('And you recorded this')}</h3><Play name={s.letter.id} label={t('Your own voice')} /></div>{/if}
  <div class="card"><Ref at="PRO 24:16" big /></div>
  {#if s.since}
    <div class="card"><h3>{t('Your days still count')}</h3><p>{t('{n} days happened, and nobody can take them back.', { n: inAll(s) })}</p>
      {#if moved}<p role="status">{t('Today is the first day of the next stretch.')}</p>{:else if behind(s)}<button class="btn soft" onclick={again}>{t('Start the next stretch today')}</button>{/if}</div>
  {/if}
  <button class="btn soft wide" onclick={() => { now = false; scrollTo(0, 0); }}>{t('Back to the plan')}</button>
{:else}
  <button class="fell" onclick={() => { now = true; scrollTo(0, 0); }}><strong>{t('It happened. Show me what to do.')}</strong><span>{t('No speech. Only the next step.')}</span></button>
  <p class="lead">{t('Write this on a clear day. If you ever slip, you will not have to think. You only have to read.')}</p>
  {#each ASK as a (a.k)}<label>{a.q}<textarea rows="2" placeholder={a.eg} bind:value={p[a.k]} maxlength="400"></textarea></label>{/each}
  {#if written}<p class="note">{t('Kept. Read it to the person you named, so that they know their part.')}</p>{/if}
  <p class="note">{t('Making a plan for a fall is not planning to fall. People keep a fire extinguisher and do not plan a fire.')}</p>
{/if}
<p class="note">{t('This stays on this device. It is not in your backup, and no one is told.')}</p>

<style>
  textarea { min-height: 84px; }
  .fell { display: grid; gap: 4px; width: 100%; min-height: 96px; padding: var(--space-4) var(--space-5); margin-bottom: var(--space-4); align-content: center; border: 0; border-radius: 22px; background: #a3341d; color: #fff3ee; font: inherit; text-align: start; cursor: pointer; transition: transform 140ms cubic-bezier(0.23, 1, 0.32, 1); }
  .fell:active { transform: scale(0.98); }
  .fell strong { font: 600 1.45rem/1.15 var(--reading-font); }
  .steps { list-style: none; margin: var(--space-4) 0; padding: 0; display: grid; gap: 12px; }
  .steps label { margin: 0; }
  .steps small { display: block; color: var(--muted); font-size: 0.88rem; margin-bottom: 4px; }
  .steps strong { font: 600 1.2rem/1.35 var(--reading-font); white-space: pre-line; }
  .steps li.done { opacity: 0.55; }
  .card { margin: 12px 0; gap: 10px; }
  .steps .card { margin: 0; }
  .own p { font: 1.25rem/1.5 var(--reading-font); white-space: pre-line; }
  .warn p { margin: 0 0 10px; }
</style>
