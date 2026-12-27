<script lang="ts">
  // Only after a yes, Siege reads what was written in this Bible.
  import { host, msg, t } from '../host';
  import { nearest } from '../near';
  import Helper from '../parts/Helper.svelte';
  interface Note { ref: string; note: string }
  const ASK = [msg('What do I keep coming back to?'), msg('What have I asked and never answered?'), msg('What changed in what I write over time?'), msg('What should I read next?')];
  let all = $state<Note[] | null>(null), locked = $state(false), out = $state<number[]>([]), q = $state(t(ASK[0])), busy = $state(false);
  async function open() {
    busy = true; locked = false;
    const got: Note[] = [];
    for (const b of host.books) {
      const m = await host.marks(b.id).catch(() => null);
      if (!m) { locked = true; break; }
      for (const x of m) if (x.note.trim()) got.push({ ref: `${b.code} ${x.chapter}:${x.verse}`, note: x.note.trim().slice(0, 600) });
    }
    busy = false; if (!locked) all = got;
  }
  const use = $derived((all ?? []).filter((_, i) => !out.includes(i)));
</script>

{#if !all}
  <div class="hero"><img src={host.art(46, true)} alt="" /><h2>{t('Let Siege read your notes?')}</h2><p>{t('It finds what you keep coming back to. You pick which notes it may see, every time.')}</p></div>
  <ul><li>{t('Nothing is sent until you tap Ask.')}</li><li>{t('You can take out any note first.')}</li><li>{t('They are sent once, read, and not kept.')}</li></ul>
  <button class="btn wide" disabled={busy} onclick={open}>{busy ? t('Finding your notes…') : t('Show me my notes')}</button>
  {#if locked}<p class="warn" role="alert">{t('Your notes stayed locked.')}</p>{/if}
{:else if all.length < 3}<p class="lead">{t('There are not enough notes yet. Write a few in your Bible: press a verse, then Note.')}</p><button class="btn wide" onclick={() => host.visit('read')}>{t('Open the Bible')}</button>
{:else}
  <Helper which="notes" file="notes" title={t('What my notes say')} names={[['SAY', ''], ['NOTE', t('You wrote')], ['READ', t('Where to go next')]]} lead={['SAY']} ok={use.length > 1 && q.trim().length > 3} ask={() => ({ text: nearest(use.map((n) => `[[${n.ref.replace(' ', '.').replace(':', '.')}]] ${n.note}`), q, 13_500).join('\n'), about: q })} label={t('Ask about {n} notes', { n: use.length })} wait={t('Reading your notes…')} note={t('They are sent once, read, and not kept.')}>
    <div class="seg" role="group" aria-label={t('What do you want to know?')}>{#each ASK as a (a)}<button aria-pressed={q === t(a)} onclick={() => (q = t(a))}>{t(a)}</button>{/each}</div>
    <label>{t('What do you want to know?')}<input type="text" bind:value={q} maxlength="240" /></label>
    <details><summary>{t('Choose which notes it may see')}</summary>{#each all as n, i (i)}<label class="one"><input type="checkbox" checked={!out.includes(i)} onchange={() => (out = out.includes(i) ? out.filter((x) => x !== i) : [...out, i])} /><span>{n.note.length > 120 ? `${n.note.slice(0, 118)}…` : n.note}<small>{n.ref}</small></span></label>{/each}</details>
  </Helper>
{/if}

<style>
  ul { font: 500 1.15rem/1.5 var(--reading-font); padding-inline-start: 1.2em; } .one { display: grid; grid-template-columns: auto 1fr; gap: 12px; align-items: start; min-height: 48px; padding: 8px 0; } .one small { display: block; color: var(--accent); } summary { min-height: 44px; }
</style>
