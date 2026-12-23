<script lang="ts">
  // The fifteen looks, in two groups, and the way back to the classic look.
  import Mini from './Mini.svelte';
  import { ROOM_LOOKS } from './looks';
  import { settings } from '../settings.svelte';
  import { t } from '../i18n/index.svelte';
  import { calm } from '../motion';

  let { leave }: { leave?: () => void } = $props();
  function pick(key: string) {
    const swap = () => (settings.room = key);
    if (document.startViewTransition && !calm()) {
      document.documentElement.dataset.move = 'look';
      document.startViewTransition(swap);
    } else swap();
  }
</script>

<h3 class="rm-group">{t('Color themes')}</h3>
<div class="rm-minis">{#each ROOM_LOOKS.filter((l) => !l.scenic) as look (look.key)}<Mini {look} on={settings.room === look.key} onclick={() => pick(look.key)} />{/each}</div>
<h3 class="rm-group">{t('Themes with scenery')}</h3>
<div class="rm-minis">{#each ROOM_LOOKS.filter((l) => l.scenic) as look (look.key)}<Mini {look} on={settings.room === look.key} onclick={() => pick(look.key)} />{/each}</div>
{#if leave}<button class="rm-btn quiet rm-leave" onclick={leave}>{t('Back to the classic look')}</button>{/if}
