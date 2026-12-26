<script lang="ts">
  // The chosen person, one tap away.
  import { host, t } from '../host';
  import { TELL, dial, type Sober } from '../sober';
  let { s }: { s: Sober } = $props();
  let said = $state('');
  let busy = $state(false);
  const who = $derived(s.name.trim() || t('your person'));
  const words = $derived(t(TELL.need));
  async function send() {
    busy = true;
    const r = await host.api('POST', `/messages/c/${s.convo}`, { text: words }).catch(() => ({ status: 0 }));
    busy = false;
    said = r.status === 201 ? t('Sent. Stay by your phone.') : t('That did not go out. Call instead.');
  }
</script>

{#if s.phone || s.convo}
  <div class="reach">
    {#if s.phone}
      <a class="btn wide" href="tel:{dial(s.phone)}">{t('Call {name}', { name: who })}</a>
      <a class="btn soft wide" href="sms:{dial(s.phone)}?body={encodeURIComponent(words)}">{t('Text {name} “I need you”', { name: who })}</a>
    {:else}
      <button class="btn wide" disabled={busy} onclick={send}>{t('Tell {name} “I need you”', { name: who })}</button>
    {/if}
    {#if said}<p role="status">{said}</p>{/if}
  </div>
{:else}
  <button class="btn soft wide" onclick={() => host.visit('sober/partner')}>{t('Choose the person you would call')}</button>
{/if}

<style>
  .reach { display: grid; gap: 10px; }
  p { margin: 0; text-align: center; }
</style>
