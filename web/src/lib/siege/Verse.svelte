<script lang="ts">
  // A passage Siege cites, in the site's own text: in the reader's language
  // where this site has it, or else the main English text.
  import { t, lang } from '../i18n/index.svelte';
  import { chapter, translated, TRANSLATION_LANG, type Book } from '../data';
  import { parseToken } from './answer';

  let { ref, name, byCode, quote = false, most = 12, words = '', open }: { ref: string; name: string; byCode: Map<string, Book>; quote?: boolean; most?: number; words?: string; open: () => void } = $props();

  async function load(): Promise<{ n: number; text: string }[]> {
    const p = parseToken(ref);
    const b = p && byCode.get(p.code);
    if (!p || !b) return [];
    const out: { n: number; text: string }[] = [];
    const code = lang.code === 'en' ? null : Object.keys(TRANSLATION_LANG).find((k) => TRANSLATION_LANG[k] === lang.code) ?? null;
    for (let c = p.c1; c <= p.c2 && out.length < most; c++) {
      const [verses, tr] = await Promise.all([chapter(b.id, c), code ? translated(code, b.id, c).catch(() => new Map<number, string>()) : Promise.resolve(new Map<number, string>())]);
      for (const v of verses) {
        const n = parseInt(v.label, 10);
        if (Number.isNaN(n)) continue;
        if (c === p.c1 && p.v1 !== null && n < p.v1) continue;
        if (c === p.c2 && (p.v2 ?? p.v1) !== null && n > (p.v2 ?? p.v1)!) continue;
        out.push({ n, text: tr.get(n) ?? v.english });
        if (out.length >= most) break;
      }
    }
    return out;
  }

  const verses = $derived(words ? Promise.resolve([]) : load());
</script>

<figure class:quote>
  {#if words}<blockquote>{words}</blockquote>{:else}
  {#await verses}
    <p class="quiet">{t('Opening {ref}…', { ref: name })}</p>
  {:then vs}
    <blockquote>
      {#each vs as v}<sup>{v.n}</sup>{v.text} {/each}
    </blockquote>
  {:catch}
    <p class="quiet">{t('This passage needs a connection the first time.')}</p>
  {/await}
  {/if}
  <figcaption><span>{name}</span><button onclick={open}>{t('Open in reader')}</button></figcaption>
</figure>

<style>
  figure { margin: 0 0 0.8em; padding: var(--space-3) var(--space-4); border-radius: var(--radius); border-left: 3px solid var(--accent); background: color-mix(in srgb, var(--surface) 65%, transparent); }
  blockquote { margin: 0; font-family: var(--reading-font); line-height: 1.65; }
  sup { color: var(--accent); font-family: var(--ui-font); font-size: 0.68em; margin: 0 0.2em 0 0.1em; }
  figcaption { display: flex; justify-content: space-between; align-items: center; gap: var(--space-2); margin-top: var(--space-2); font-family: var(--ui-font); font-size: 0.82rem; color: var(--muted); }
  figcaption button { min-height: 36px; padding: 0 var(--space-3); border-radius: 999px; border: 1px solid var(--line); background: none; color: var(--accent); font: inherit; cursor: pointer; }
  .quiet { margin: 0; color: var(--muted); font-size: 0.9rem; }
</style>
