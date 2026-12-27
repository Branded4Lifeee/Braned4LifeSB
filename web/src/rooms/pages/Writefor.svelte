<script lang="ts">
  // A letter for whoever does not know how to begin.
  import { host, msg, t } from '../host';
  import { help, type Part } from '../siege';
  import { passage, ranged } from '../passage';
  import HelpFirst from '../../lib/moments/HelpFirst.svelte';
  import Paper from '../parts/Paper.svelte';
  import type { Block } from '../print/plain';
  const TO: [string, string, string][] = [['a letter to someone in prison', msg('Someone inside'), msg('What is new at home? What do you miss about them?')], ['a letter to someone whose loved one died', msg('Someone grieving'), msg('Who died? What do you remember about them?')], ['an apology to someone the writer hurt', msg('Someone I hurt'), msg('What did you do? What have you changed since?')], ['a letter to someone in the hospital', msg('Someone sick'), msg('How do you know them? What would make them laugh?')], ['a letter to their child', msg('My kid'), msg('How old are they? What are you proud of?')], ['a thank-you letter', msg('Someone I owe thanks'), msg('What did they do for you, and when?')]];
  let to = $state(0), text = $state(''), parts = $state<Part[]>([]), letter = $state(''), busy = $state(false), bad = $state(''), danger = $state(false), sent = $state(false), verse = $state(true);
  const of = (k: string) => parts.filter((p) => p.k === k);
  const ref = $derived(of('READ').flatMap((p) => p.refs)[0] ?? '');
  async function go() { busy = true; bad = ''; danger = false; const r = await help('write', { text, about: TO[to][0] }); busy = false; parts = r.parts; bad = r.bad; danger = r.danger; letter = r.parts.filter((p) => p.k === 'TEXT').map((p) => p.t).join('\n\n'); }
  const whole = async () => letter + (verse && ref ? `\n\n“${await passage(ref, 4)}”\n${ranged(ref)}` : '');
  const page = async (): Promise<Block[]> => (await whole()).split(/\n{2,}/).map((x) => ({ k: 'p', t: x, size: 13, gap: 12 }));
</script>

<div class="hero"><img src={host.art(46, true)} alt="" /><h2>{t('You know what you want to say')}</h2><p>{t('You just do not know how to begin. Say it badly here, and get a first page to make your own.')}</p></div>
{#if danger}<HelpFirst country={host.country} open />{/if}
{#if !letter}
  <div class="grid" role="group" aria-label={t('Who is it for?')}>{#each TO as [k, n], i (k)}<button aria-pressed={to === i} onclick={() => (to = i)}>{t(n)}</button>{/each}</div>
  <label>{t(TO[to][2])}<textarea rows="6" bind:value={text} maxlength="3000"></textarea></label>
  <button class="btn wide" disabled={busy || text.trim().length < 12} onclick={go}>{busy ? t('Writing…') : t('Help me write it')}</button>
  <p class="note">{t('It uses only what you tell it, and makes nothing up. What you write is sent once and not kept.')}</p>
{:else}
  <textarea class="letter" rows="14" aria-label={t('Your letter')} bind:value={letter}></textarea>
  {#each of('CHANGE') as p, i (i)}<p class="card"><b>{t('Make it yours:')}</b> {p.t}</p>{/each}
  {#if ref}<label class="tick"><input type="checkbox" bind:checked={verse} /><span>{t('Put {place} under it', { place: ranged(ref) })}</span></label>{/if}
  <p class="lead">{t('Write it out by hand if you can. People keep those.')}</p>
  <Paper blocks={page} name="letter" label={t('Print it')} />
  <button class="btn soft wide gap" onclick={async () => (sent = await host.share(await whole()))}>{sent ? t('Copied or sent.') : t('Send the words')}</button>
  <button class="btn soft wide gap" onclick={() => { letter = ''; parts = []; sent = false; }}>{t('Begin again')}</button>
{/if}
{#if bad}<p class="warn" role="alert">{bad}</p>{/if}

<style>
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; } .grid button { min-height: 72px; padding: 10px 14px; border: 1px solid var(--line); border-radius: 18px; background: var(--surface); color: var(--text); font: 600 1.15rem/1.15 var(--reading-font); cursor: pointer; } .grid [aria-pressed='true'] { background: var(--accent); color: #17110a; border-color: transparent; } .letter { padding: 24px 22px; border: 0; border-radius: 6px; background: #f3ead6; color: #241a0e; font: 500 1.2rem/1.6 var(--reading-font); } .tick { display: flex; gap: 12px; align-items: center; min-height: 48px; } .gap { margin-top: 10px; }
</style>
