<script lang="ts">
  // Opens a file of recordings that came from another phone in the family.
  import { t } from '../host';
  import { take, type Dad } from '../dads';
  let { s, done }: { s: Dad; done: (kind: 'shelf' | 'nights', at: number) => void } = $props();
  let said = $state('');
  let bad = $state('');
  async function open(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    said = bad = '';
    const got = await take(file, s);
    if (got === 'full') bad = t('There was no room to keep that recording on this device.');
    else if (got === 'not one') bad = t('That is not a file from Dad’s shelf, or part of it is missing. Ask them to send it again.');
    else { said = t('{n} recordings from {name} are on this phone now.', { n: got.n, name: got.by || t('Someone who loves you') }); done(got.kind, got.at); }
  }
</script>

<label class="btn soft wide pack">{t('Open a file from another phone')}<input type="file" onchange={open} /></label>
{#if said}<p class="note" role="status">{said}</p>{/if}
{#if bad}<p class="warn" role="alert">{bad}</p>{/if}

<style>
  .pack { position: relative; color: var(--accent); font-size: 1rem; margin: var(--space-3) 0; cursor: pointer; }
  .pack:focus-within { outline: 3px solid var(--accent); outline-offset: 3px; }
  input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
</style>
