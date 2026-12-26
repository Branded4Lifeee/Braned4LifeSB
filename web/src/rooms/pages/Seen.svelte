<script lang="ts">
  // Photographs from the road: shirts, stickers, open Bibles. Each waits until
  // a person has looked at it.
  import { onMount } from 'svelte';
  import { host, t } from '../host';
  import { keep } from '../keep.svelte';
  import { sentIn, smaller, type Sent } from '../give.svelte';
  import Fetched from '../parts/Fetched.svelte';
  const box = sentIn('photo');
  const who = keep('myname', { name: '' });
  let all = $state<Sent[] | null>(null);
  let photo = $state<Blob | null>(null), look = $state(''), words = $state(''), ok = $state(false), busy = $state(false), bad = $state(''), done = $state(false);
  onMount(() => { void box.all().then((x) => (all = x ?? [])); return () => URL.revokeObjectURL(look); });
  async function pick(from: 'camera' | 'album') { const p = await host.photo(from); if (!p) return; try { photo = await smaller(p); URL.revokeObjectURL(look); look = URL.createObjectURL(photo); done = false; bad = ''; } catch { bad = t('That picture could not be used. Try another.'); } }
  async function send() { busy = true; bad = ''; try { await box.send({ name: who.name, words, adult: ok }, photo!); photo = null; words = ''; ok = false; done = true; } catch (e) { bad = (e as Error).message; } busy = false; }
  async function drop(id: string) { if (await box.drop(id)) all = (all ?? []).filter((x) => x.id !== id); }
</script>

{#if photo}
  <img class="mine" src={look} alt={t('Your photo')} />
  <label>{t('Where were you, and what is the story?')}<textarea rows="2" bind:value={words} maxlength="200"></textarea></label>
  <label>{t('First name or road name')}<input type="text" bind:value={who.name} maxlength="40" /></label>
  <label class="tick"><input type="checkbox" bind:checked={ok} />{t('I took it, I am an adult, everyone in it said yes, and there is no child, plate number or address in it.')}</label>
  {#if bad}<p class="warn" role="alert">{bad}</p>{/if}
  <button class="btn wide" disabled={busy || !ok || !words.trim()} onclick={send}>{busy ? t('Sending…') : t('Send it in')}</button>
  <button class="btn soft wide top" onclick={() => (photo = null)}>{t('Never mind')}</button>
{:else}
  <p class="lead">{t('A shirt at a truck stop. A sticker on a tank. A Bible open on a tailgate. Show where the Word has been.')}</p>
  {#if done}<div class="card" role="status"><h3>{t('Thank you. We have it.')}</h3><p>{t('A person looks at every photo before it goes up, so it can take a few days.')}</p></div>{/if}
  {#if bad}<p class="warn" role="alert">{bad}</p>{/if}
  <div class="line even"><button class="btn" onclick={() => pick('camera')}>{t('Take a photo')}</button><button class="btn soft" onclick={() => pick('album')}>{t('Pick one you have')}</button></div>
  {#if all && !all.length}<p class="gone">{t('The wall is empty. Yours could be the first.')}</p>{/if}
  {#each all ?? [] as x (x.id)}<figure><Fetched path={`/give/sent/${x.id}/file`} alt={x.data.words} /><figcaption><p>{x.data.words}</p><span>{x.data.name}</span>{#if box.has(x.id)}<button class="btn soft" onclick={() => drop(x.id)}>{t('Take mine down')}</button>{/if}</figcaption></figure>{/each}
  {@const waits = box.mine.filter((m) => !(all ?? []).some((x) => x.id === m.id))}
  {#if waits.length}<p class="note">{waits.length === 1 ? t('One of yours is waiting to be looked at.') : t('{n} of yours are waiting to be looked at.', { n: waits.length })} <button class="link" onclick={() => waits.forEach((w) => void drop(w.id))}>{t('Take them back')}</button></p>{/if}
  <p class="note">{t('The place a phone writes into a photo is taken out before it is sent.')}</p>
{/if}

<style>
  .mine { width: 100%; max-height: 60vh; object-fit: contain; border-radius: 18px; background: #0b0908; } .top { margin-top: 10px; } figure { margin: 26px 0; } figcaption p { margin: 10px 0 2px; font: 1.12rem/1.5 var(--reading-font); } figcaption span { display: block; color: var(--muted); } figcaption .btn { margin-top: 8px; } .link { min-height: 44px; padding: 0; border: 0; background: none; color: var(--accent); font: inherit; text-decoration: underline; cursor: pointer; }
</style>
