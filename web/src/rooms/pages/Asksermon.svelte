<script lang="ts">
  // The sermon from Sunday, asked on Wednesday.
  import { host, t } from '../host';
  import { chunks, nearest } from '../near';
  import Helper from '../parts/Helper.svelte';
  let all = $state<{ title: string; date: string; text: string }[] | null>(null), at = $state(0), q = $state(''), pasted = $state('');
  void host.sermons().then((s) => (all = s.filter((x) => x.text.trim().length > 40))).catch(() => (all = []));
  const one = $derived(all?.[at]);
  const text = $derived(one ? one.text : pasted);
  const day = (d: string) => (d ? new Date(`${d.slice(0, 10)}T12:00`).toLocaleDateString(undefined, { month: 'long', day: 'numeric' }) : '');
</script>

<div class="hero"><img src={host.art(63, true)} alt="" /><h2>{t('What did the preacher mean by that?')}</h2><p>{t('Ask about a sermon you recorded or took notes on. The answer comes from the sermon first.')}</p></div>
{#if all}
  <Helper which="sermon" file="sermon" title={q} names={[['SAID', t('In the sermon')], ['SAY', t('The answer')], ['READ', t('Read this')]]} lead={['SAID']} ok={text.trim().length > 39 && q.trim().length > 4} ask={() => ({ text: nearest(chunks(text), q, 13_500).join('\n'), about: q })} label={t('Ask')} wait={t('Going through the sermon…')} note={t('The sermon is sent once with your question, and not kept.')}>
    {#if all.length}<div class="list" role="group" aria-label={t('Which sermon?')}>{#each all.slice(0, 20) as s, i (i)}<button aria-pressed={at === i} onclick={() => (at = i)}><b>{s.title || t('What Siege heard last')}</b><span>{day(s.date)}</span></button>{/each}</div>
    {:else}<p class="lead">{t('No sermon is kept on this device yet. Next Sunday, let Siege listen and write it down. Or paste one here.')}</p><button class="btn soft wide" onclick={() => host.visit('sermons')}>{t('Open my sermons')}</button><label>{t('The words of a sermon')}<textarea rows="5" bind:value={pasted} maxlength="60000"></textarea></label>{/if}
    <label>{t('Your question')}<input type="text" bind:value={q} maxlength="280" placeholder={t('Why did he say the older brother was lost too?')} /></label>
  </Helper>
{/if}

<style>
  .list { display: grid; gap: 8px; margin-bottom: 14px; max-height: 40vh; overflow: auto; } .list button { display: flex; justify-content: space-between; gap: 12px; align-items: center; min-height: 56px; padding: 8px 18px; border: 1px solid var(--line); border-radius: 18px; background: var(--surface); color: var(--text); font: inherit; text-align: start; cursor: pointer; } .list b { font: 600 1.15rem var(--reading-font); } .list span { flex: none; opacity: 0.75; } .list [aria-pressed='true'] { background: var(--accent); color: #17110a; border-color: transparent; }
</style>
