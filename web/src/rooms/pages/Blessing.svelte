<script lang="ts">
  // The oldest bedtime words there are, over one child, by name.
  import { host, named, placeOf, t, tongue } from '../host';
  import { dad } from '../dads';
  import Child from '../parts/Child.svelte';
  import Listen from '../parts/Listen.svelte';
  import Recorder from '../parts/Recorder.svelte';
  const s = dad();
  const WORDS: [string, number][] = [['NUM 6:24', 26], ['PSA 121:7', 8], ['PSA 4:8', 8], ['ZEP 3:17', 17]];
  let child = $state('');
  let pick = $state(0);
  let words = $state('');
  let failed = $state(false);
  let again = $state(false);
  let playing = $state('');
  $effect(() => {
    const [ref, to] = WORDS[pick];
    const p = placeOf(ref)!;
    void host.verses(p.book, p.chapter).then((v) => (words = v.filter((x) => x.n >= p.verse! && x.n <= to).map((x) => x.text).join(' ')));
  });
  const label = (i: number) => named(WORDS[i][0]) + (WORDS[i][1] > placeOf(WORDS[i][0])!.verse! ? `-${WORDS[i][1]}` : '');
  async function done(file: Blob, secs: number) {
    const id = `dad-${Date.now()}`;
    try { await host.keep(id, file); } catch { failed = true; return; }
    const old = s.bless[child]?.id;
    s.bless[child] = { id, secs, ref: WORDS[pick][0] };
    if (old) await host.drop(old).catch(() => {});
    failed = again = false;
  }
  const kids = $derived(Object.keys(s.bless));
</script>

{#if playing}<Listen id={s.bless[playing].id} title={t('Goodnight, {name}', { name: playing })} by="" pic={host.art(82, true)} close={() => (playing = '')} />{/if}

{#if host.kids}
  {#each kids as k (k)}<button class="btn wide big" onclick={() => (playing = k)}>{t('Goodnight, {name}', { name: k })}</button>{:else}<p class="gone">{t('Nothing here yet. Ask your dad.')}</p>{/each}
{:else}
  <div class="hero"><img src={host.art(82, true)} alt="" /><h2>{t('Say it over them every night')}</h2><p>{t('Twenty seconds, with a hand on their head. Record it too, for the nights you are not there.')}</p></div>
  <Child {s} bind:name={child} />
  {#if child}
    <blockquote lang={tongue()}><b>{child}.</b> {words}</blockquote>
    <div class="seg">{#each WORDS as _, i (i)}<button aria-pressed={pick === i} onclick={() => (pick = i)} lang={tongue()}>{label(i)}</button>{/each}</div>
    <p class="lead">{t('Then add one line of your own: something they did today that you are proud of.')}</p>
    {#if s.bless[child] && !again}
      <button class="btn wide" onclick={() => (playing = child)}>{t('Play it for {name}', { name: child })}</button>
      <button class="btn soft wide top" onclick={() => (again = true)}>{t('Record again')}</button>
    {:else}<div class="card"><Recorder {done} /></div>{/if}
    {#if failed}<p class="warn" role="alert">{t('There was no room to keep that recording on this device.')}</p>{/if}
  {/if}
  <p class="note">{t('The recording stays on this device. It is not in your backup, and it is sent to no one.')}</p>
{/if}

<style>
  blockquote { margin: 0 0 var(--space-3); font: clamp(1.45rem, 6.4vw, 2rem)/1.4 var(--reading-font); text-wrap: pretty; }
  b { color: var(--accent); }
  .top { margin-top: 10px; } .big { min-height: 84px; font-size: 1.35rem; margin-bottom: 12px; }
</style>
