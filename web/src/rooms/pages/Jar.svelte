<script lang="ts">
  // A child drops a hard question in. A parent gets a first answer in words for
  // that age, changes it, and is the one who says it.
  import { host, isoDay, named, t, tongue } from '../host';
  import { dad, JAR } from '../dads';
  import { siegeProblem } from '../siege';
  import Ref from '../parts/Ref.svelte';
  const s = dad();
  let q = $state('');
  let dropped = $state(false);
  let on = $state(-1);
  let age = $state(7);
  let busy = $state(false);
  let bad = $state('');
  let danger = $state(false);
  let seek = $state('');
  let ready = $state(-1);
  const lang = document.documentElement.lang.slice(0, 2) || 'en';
  const waiting = $derived(s.jar.filter((x) => !x.told).length);
  const found = $derived(JAR.map((x, i) => ({ x, i })).filter(({ x }) => x.q.toLowerCase().includes(seek.trim().toLowerCase())));
  function drop(e: Event) {
    e.preventDefault();
    if (!q.trim()) return;
    s.jar = [{ q: q.trim(), day: isoDay(), a: '', ref: '' }, ...s.jar];
    q = '';
    dropped = true;
    setTimeout(() => (dropped = false), 2600);
  }
  async function help() {
    busy = true; bad = ''; danger = false;
    const r = await host.api('POST', '/siege/child', { q: s.jar[on].q, age, lang }).catch(() => ({ status: 0, data: null }));
    busy = false;
    if (r.status === 200 && r.data?.a) { s.jar[on].a = r.data.a; s.jar[on].ref = r.data.ref.replace(/^(\w+)\.(\d+)\.(\d+)$/, '$1 $2:$3'); }
    else if (r.data?.error === 'danger') danger = true;
    else bad = siegeProblem(r);
  }
</script>

{#if on >= 0 && s.jar[on]}
  {@const x = s.jar[on]}
  <h2>{x.q}</h2>
  {#if !x.a}
    <label>{t('How old are they? {n}', { n: age })}<input type="range" min="3" max="17" bind:value={age} /></label>
    <button class="btn wide" disabled={busy} onclick={help}>{busy ? t('Siege is thinking…') : t('Help me with a first answer')}</button>
  {/if}
  {#if danger}<p class="warn" role="alert">{t('Put the phone down for this one, and listen. Ask gently what made them think of it. If a child may be in danger or hurt, call your local emergency number. In the US and Canada, Childhelp answers day and night at 1-800-422-4453.')}</p>{/if}
  {#if bad}<p class="warn" role="alert">{bad}</p>{/if}
  <label>{t('What you will say. Change it until it sounds like you.')}<textarea bind:value={x.a} maxlength="900" style="min-height:190px"></textarea></label>
  {#if x.ref}<p><Ref at={x.ref} /></p>{/if}
  <button class="btn wide" class:soft={!x.a} onclick={() => { s.jar[on].told = 1; on = -1; scrollTo(0, 0); }}>{t('We talked about it')}</button>
  <div class="line even"><button class="btn soft" onclick={() => (on = -1)}>{t('Back')}</button><button class="btn soft" onclick={() => { s.jar = s.jar.filter((_, i) => i !== on); on = -1; }}>{t('Delete')}</button></div>
  <p class="note">{t('Siege sees the question and the age, never a name. Nothing is kept there. Siege is an AI trained on the Bible, and it can be wrong, so read it first.')}</p>
{:else}
  <form class="jar" onsubmit={drop}>
    <svg viewBox="0 0 120 130" width="120" height="130" aria-hidden="true"><path class="glass" d="M30 22h60v10c14 6 18 16 18 30v44c0 12-8 18-20 18H32c-12 0-20-6-20-18V62c0-14 4-24 18-30z" /><path class="lid" d="M28 8h64v14H28z" />{#each s.jar.filter((x) => !x.told).slice(0, 9) as _, i (i)}<rect class="slip" x={24 + (i % 3) * 25} y={96 - Math.floor(i / 3) * 20} width="21" height="14" rx="3" transform="rotate({((i * 37) % 30) - 15} {34 + (i % 3) * 25} {103 - Math.floor(i / 3) * 20})" />{/each}</svg>
    <label>{t('Ask anything you want to know')}<input type="text" bind:value={q} maxlength="300" placeholder={t('Why is the sky so big?')} /></label>
    <button class="btn wide" disabled={!q.trim()}>{t('Drop it in the jar')}</button>
    <p class="note" role="status">{dropped ? t('It is in the jar. Dad will find it.') : ''}</p>
  </form>
  {#if !host.kids}
    <h2>{waiting === 1 ? t('1 question is waiting') : t('{n} questions are waiting', { n: waiting })}</h2>
    {#each s.jar as x, i (i)}<button class="q" class:told={x.told} onclick={() => { on = i; bad = ''; danger = false; scrollTo(0, 0); }}><strong>{x.q}</strong>{#if x.told}<span>{t('Talked about')}</span>{/if}</button>{/each}
    <h2>{t('Hard ones, with a first answer ready')}</h2>
    <input type="search" bind:value={seek} aria-label={t('Search the questions')} placeholder={t('Search the questions')} />
    <div lang={tongue()}>{#each found as { x, i } (i)}<div class="ans"><button class="q" aria-expanded={ready === i} onclick={() => (ready = ready === i ? -1 : i)}><strong>{x.q}</strong></button>{#if ready === i}<p class="lead">{x.a}</p><p><Ref at={x.ref} /></p><button class="btn soft" onclick={() => { s.jar = [{ q: x.q, day: isoDay(), a: x.a, ref: x.ref }, ...s.jar]; ready = -1; on = 0; scrollTo(0, 0); }}>{t('Make it mine')}</button>{/if}</div>{/each}</div>
  {/if}
{/if}

<style>
  .jar { display: grid; justify-items: center; gap: 8px; } .jar > label, .jar > .btn { width: 100%; margin: 0; } .jar label { color: var(--text); font-size: 1.05rem; } .jar .note { min-height: 1.4em; margin: 0; }
  .glass { fill: color-mix(in srgb, var(--accent) 10%, transparent); stroke: var(--accent); stroke-width: 3; } .lid { fill: var(--accent); } .slip { fill: var(--text); opacity: 0.85; }
  .q { display: flex; justify-content: space-between; align-items: center; gap: 12px; width: 100%; min-height: 60px; padding: 10px 0; border: 0; border-top: 1px solid var(--line); background: none; color: inherit; text-align: start; cursor: pointer; } .q strong { font: 600 1.18rem/1.3 var(--reading-font); } .q span { color: var(--muted); font-size: 0.92rem; flex: none; } .told strong { color: var(--muted); }
  .ans { padding-bottom: 2px; } .ans .btn { margin-bottom: 16px; }
</style>
