<script lang="ts">
  // A photo, and what Siege says about it.
  import { onDestroy } from 'svelte';
  import { host, t } from '../host';
  import Helper from './Helper.svelte';
  let { art, title, under, about, ask, file }: { art: number; title: string; under: string; about: string; ask: string; file: string } = $props();
  let pic = $state<Blob | null>(null), url = $state(''), round = $state(0);
  async function photo(from: 'camera' | 'album') { const f = await host.photo(from).catch(() => null); if (!f) return; URL.revokeObjectURL(url); pic = f; url = URL.createObjectURL(f); round++; }
  onDestroy(() => URL.revokeObjectURL(url));
</script>

{#if !url}<div class="hero"><img src={host.art(art, true)} alt="" /><h2>{title}</h2><p>{under}</p></div>
  <button class="btn wide" onclick={() => photo('camera')}>{t('Open the camera')}</button><button class="btn soft wide gap" onclick={() => photo('album')}>{t('From my photos')}</button>
  <p class="note">{t('The picture is sent once to be read, and is not kept. Leave people out of it.')}</p>
{:else}
  <img class="seen" src={url} alt={t('Your picture')} />
  {#key round}<Helper which="see" {file} {title} names={[['WHAT', ''], ['SAY', t('In the Bible')], ['READ', t('Read this')]]} lead={['WHAT']} ok={!!pic} ask={() => ({ picture: pic!, about })} label={ask} wait={t('Looking…')}><span></span></Helper>{/key}
  <button class="btn soft wide gap" onclick={() => photo('camera')}>{t('Another one')}</button>
{/if}

<style>
  .gap { margin-top: 10px; } .seen { display: block; width: 100%; max-height: 62vh; object-fit: cover; border-radius: 24px; }
</style>
