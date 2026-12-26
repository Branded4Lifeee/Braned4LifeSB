<script lang="ts">
  // A recording for the radio: make it, hear it, say it may be used, send it in.
  import { onDestroy } from 'svelte';
  import { t } from '../host';
  import { keep } from '../keep.svelte';
  import { sentIn } from '../give.svelte';
  import Recorder from './Recorder.svelte';
  let { kind, most, agree, thanks }: { kind: 'prayer' | 'story' | 'hello'; most: number; agree: string; thanks: string } = $props();
  // svelte-ignore state_referenced_locally
  const box = sentIn(kind);
  const who = keep('myname', { name: '' });
  let take = $state<Blob | null>(null), url = $state(''), secs = $state(0), ok = $state(false), busy = $state(false), bad = $state(''), done = $state(false), sure = $state(false);
  onDestroy(() => URL.revokeObjectURL(url));
  function kept(f: Blob, n: number) { take = f; secs = n; URL.revokeObjectURL(url); url = URL.createObjectURL(f); done = false; bad = n > most ? t('That is too long for the radio. Try again, a little shorter.') : ''; }
  async function send() { busy = true; bad = ''; try { await box.send({ name: who.name, adult: ok }, take!); take = null; ok = false; done = true; } catch (e) { bad = (e as Error).message; } busy = false; }
  async function back() { if (!sure) { sure = true; return; } for (const x of box.mine) if (!(await box.drop(x.id))) bad = t('That did not work. Check the connection and try again.'); sure = false; }
</script>

{#if bad}<p class="warn" role="alert">{bad}</p>{/if}
{#if take}
  <audio controls src={url}></audio>
  <label>{t('First name or road name')}<input type="text" bind:value={who.name} maxlength="40" /></label>
  <label class="tick"><input type="checkbox" bind:checked={ok} />{agree}</label>
  <button class="btn wide" disabled={busy || !ok || !who.name.trim() || secs > most} onclick={send}>{busy ? t('Sending…') : t('Send it in')}</button>
  <button class="btn soft wide" onclick={() => { take = null; bad = ''; }}>{t('Record it again')}</button>
{:else}
  {#if done}<div class="card" role="status"><h3>{t('Thank you. We have it.')}</h3><p>{thanks}</p></div>{/if}
  <Recorder done={kept} />
{/if}
{#if box.mine.length && !take}<button class="btn soft wide" onclick={back}>{sure ? t('Tap again to erase') : t('Take back what I sent')}</button><p class="note">{t('It is off the radio by the next evening.')}</p>{/if}

<style>
  audio { width: 100%; margin: 10px 0; } .btn.wide { margin-top: 10px; }
</style>
