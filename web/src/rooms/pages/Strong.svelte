<script lang="ts">
  // Recorded on a strong day, played on a weak one.
  import { host, isoDay, t } from '../host';
  import { dayNow, sober } from '../sober';
  import Play from '../parts/Play.svelte';
  import Recorder from '../parts/Recorder.svelte';
  const s = sober();
  let making = $state(false);
  let sure = $state(false);
  let failed = $state(false);
  const PROMPTS = $derived([
    t('Say your name, and what day this is.'),
    t('Say what is good right now. Small things count.'),
    t('Say what it really cost you. You will have forgotten.'),
    t('Say who is counting on you, by name.'),
    t('Say one thing you know about God today.'),
    t('Tell yourself what to do next: who to call, where to go.'),
  ]);
  async function done(file: Blob, secs: number) {
    const id = `sober-${Date.now()}`;
    try { await host.keep(id, file); } catch { failed = true; return; }
    const old = s.letter?.id;
    s.letter = { id, secs, day: isoDay() };
    if (old) await host.drop(old).catch(() => {});
    making = failed = false;
    scrollTo(0, 0);
  }
  async function remove() {
    if (!sure) return void (sure = true);
    if (s.letter) await host.drop(s.letter.id).catch(() => {});
    s.letter = null;
    sure = false;
  }
  const when = (iso: string) => new Date(`${iso}T12:00`).toLocaleDateString([], { day: 'numeric', month: 'long', year: 'numeric' });
</script>

{#if s.letter && !making}
  <div class="hero"><img src={host.art(84, true)} alt="" /><h2>{t('Listen to the one who knows you best')}</h2><p>{t('You, on {day}.', { day: when(s.letter.day) })}</p></div>
  {#key s.letter.id}<Play name={s.letter.id} label={t('Your own voice')} />{/key}
  <p class="note">{t('It is also there when you ride out a craving, and in your slip plan.')}</p>
  <div class="line even"><button class="btn soft" onclick={() => (making = true)}>{t('Record a new one')}</button><button class="btn soft" onclick={remove}>{sure ? t('Tap again to delete') : t('Delete')}</button></div>
{:else}
  <p class="lead">{t('Do this on a good day. On a bad one you will not believe other people, but you may believe yourself.')}</p>
  {#if dayNow(s)}<p class="note">{t('Today is day {n}.', { n: dayNow(s) })}</p>{/if}
  <ul>{#each PROMPTS as x}<li>{x}</li>{/each}</ul>
  <div class="card mic"><Recorder {done} /></div>
  {#if failed}<p class="warn" role="alert">{t('There was no room to keep that recording on this device.')}</p>{/if}
  {#if making}<button class="btn soft wide" onclick={() => (making = false)}>{t('Keep the one I have')}</button>{/if}
{/if}
<p class="note">{t('The recording stays on this device. It is not in your backup, and it is sent to no one.')}</p>

<style>
  ul { margin: 0 0 var(--space-4); padding-inline-start: 1.2em; font: 1.15rem/1.45 var(--reading-font); display: grid; gap: 10px; }
</style>
