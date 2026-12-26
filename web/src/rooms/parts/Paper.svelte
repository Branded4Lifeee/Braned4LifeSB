<script lang="ts">
  // Makes a PDF of plain pages and hands it to the phone, to print or to send.
  import { host, t } from '../host';
  import { paper, printFonts, setPlain, type Block } from '../print/plain';
  import { writePdf } from '../print/pdf';
  let { blocks, name, label, foot = 'branded4life.net', soft = false }: { blocks: () => Block[] | Promise<Block[]>; name: string; label: string; foot?: string; soft?: boolean } = $props();
  let busy = $state(false);
  let failed = $state(false);
  async function make() {
    busy = true;
    failed = false;
    try {
      const fonts = await printFonts();
      if (!fonts) throw new Error('fonts');
      const size = paper();
      await host.shareFile(await writePdf(setPlain(await blocks(), size, fonts, foot), size, fonts, name), `${name}.pdf`);
    } catch { failed = true; }
    busy = false;
  }
</script>

<button class="btn wide" class:soft disabled={busy} onclick={make}>{busy ? t('Setting the pages…') : label}</button>
{#if failed}<p class="warn" role="alert">{t('The pages could not be made. Check the connection and try again.')}</p>{/if}
