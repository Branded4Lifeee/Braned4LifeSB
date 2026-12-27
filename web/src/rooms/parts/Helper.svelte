<script lang="ts">
  // One of Siege's helps on a page of its own: what is asked, the answer, and
  // the ways to take it along (paper, a voice message, plain words).
  import type { Snippet } from 'svelte';
  import { host, put, t } from '../host';
  import { help, type Part } from '../siege';
  import { passage, ranged } from '../passage';
  import type { Block } from '../print/plain';
  import HelpFirst from '../../lib/moments/HelpFirst.svelte';
  import Answer from './Answer.svelte';
  import Paper from './Paper.svelte';
  interface Props { which: string; /** What each mark is called, in the page's order. */ names: [string, string][]; lead?: string[]; title: string; ask: () => { text?: string; about?: string; picture?: Blob }; ok: boolean; label: string; wait: string; file: string; note?: string; full?: boolean; /** The answer kept from last time, and where to keep it. */ kept?: Part[]; keepIt?: (p: Part[]) => void; children: Snippet; more?: Snippet<[Part[]]> }
  let { which, names, lead = [], title, ask, ok, label, wait, file, note = '', full = false, kept = [], keepIt, children, more }: Props = $props();
  let parts = $state<Part[]>([]), busy = $state(false), bad = $state(''), danger = $state(false), sent = $state(false), el = $state<HTMLElement>();
  const shown = $derived(parts.length ? parts : kept);
  async function go() {
    busy = true; bad = ''; danger = false; sent = false;
    const r = await help(which, ask());
    busy = false; parts = r.parts; bad = r.bad; danger = r.danger;
    if (r.parts.length) { keepIt?.(r.parts); requestAnimationFrame(() => el?.scrollIntoView({ block: 'start', behavior: host.calm ? 'auto' : 'smooth' })); }
  }
  const words = $derived(names.flatMap(([k, n]) => { const mine = shown.filter((p) => p.k === k); return mine.length ? [`${n ? `${n}\n` : ''}${mine.map((p) => [p.t, p.refs.map(ranged).join(', ')].filter(Boolean).join(' (') + (p.t && p.refs.length ? ')' : '')).join('\n')}`] : []; }).join('\n\n'));
  const page = async (): Promise<Block[]> => {
    const out: Block[] = [{ k: 'h', t: title, size: 24 }, { k: 'space', h: 6 }];
    for (const [k, n] of names) {
      const mine = shown.filter((p) => p.k === k);
      if (!mine.length) continue;
      if (n) out.push({ k: 'h', t: n, size: 14 });
      for (const p of mine) {
        if (p.t) out.push({ k: 'p', t: p.t, size: 11.5, gap: p.refs.length ? 2 : 7 });
        for (const r of p.refs) out.push({ k: 'p', t: `${ranged(r)}${full ? `  ${await passage(r, 8)}` : ''}`, size: 10, f: full ? undefined : 'bold', ink: [0.36, 0.31, 0.25], gap: 7 });
      }
    }
    out.push({ k: 'p', t: t('Siege is an AI trained on the Bible, and it can be wrong. Read the passages yourself.'), size: 8.5, ink: [0.42, 0.38, 0.33] });
    return out;
  };
</script>

{@render children()}
<button class="btn wide go" disabled={busy || !ok} onclick={go}>{busy ? wait : label}</button>
{#if busy}<div class="bar slow"><i></i></div>{/if}
{#if bad}<p class="warn" role="alert">{bad}</p>{/if}
{#if danger}<HelpFirst country={host.country} open />{/if}
{#if note}<p class="note">{note}</p>{/if}
{#if shown.length}
  <div bind:this={el} class="got"><Answer parts={shown} {names} {lead} /></div>
  {@render more?.(shown)}
  <Paper blocks={page} name={file} label={t('Print it')} />
  <button class="btn soft wide gap" onclick={() => { put('handed', words); host.visit('daily/voicemsg'); }}>{t('Send it as a voice message')}</button>
  <button class="btn soft wide gap" onclick={async () => (sent = await host.share(`${title}\n\n${words}`))}>{sent ? t('Copied or sent.') : t('Send the words')}</button>
{/if}

<style>
  .go { margin-top: 14px; } .gap { margin-top: 10px; } .got { scroll-margin-top: 76px; }
  .slow { margin-top: 14px; } .slow i { width: 40%; animation: go 1.6s ease-in-out infinite alternate; } @keyframes go { from { transform: translateX(-20%); } to { transform: translateX(170%); } } @media (prefers-reduced-motion: reduce) { .slow i { animation: none; width: 100%; opacity: 0.6; } }
</style>
