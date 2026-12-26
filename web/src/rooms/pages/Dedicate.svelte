<script lang="ts">
  // A psalm for someone: a link that says when the station plays it next.
  import { host, named, t, wordsOf } from '../host';
  import { keep } from '../keep.svelte';
  import Ref from '../parts/Ref.svelte';
  const who = keep('myname', { name: '' });
  const from = (() => { try { const x = JSON.parse(decodeURIComponent(escape(atob((host.link ?? '').replace(/-/g, '+').replace(/_/g, '/'))))); return Array.isArray(x) && Number.isInteger(x[0]) && x[0] > 0 && x[0] < 151 ? { n: x[0] as number, to: String(x[1] ?? '').slice(0, 40), by: String(x[2] ?? '').slice(0, 40), words: String(x[3] ?? '').slice(0, 200) } : null; } catch { return null; } })();
  let making = $state(!from), n = $state(from?.n ?? 23), to = $state(''), words = $state(''), sent = $state(false), rung = $state(false);
  let on = $state(false);
  let next = $state<{ start: number; show: string }[] | null>(null), lost = $state(false);
  $effect(() => { const ask = making ? n : from!.n; let on = true; next = null; void host.api('GET', `/station/next?ref=PSA%20${ask}`).then((r) => { if (!on) return; lost = r.status !== 200; next = lost ? null : r.data.next; }).catch(() => { if (on) lost = true; }); return () => (on = false); });
  const GOOD: [number, () => string][] = [[23, () => t('for a hard road')], [34, () => t('for a broken heart')], [51, () => t('for a fresh start')], [91, () => t('for someone in danger')], [103, () => t('for thanks')], [121, () => t('for a trip')], [130, () => t('from the bottom')], [139, () => t('for someone who feels unseen')]];
  const when = (s: number) => new Date(s * 1000).toLocaleString(undefined, { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  const pack = () => btoa(unescape(encodeURIComponent(JSON.stringify([n, to.trim(), who.name.trim(), words.trim()])))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  async function send() { sent = await host.share(`${t('{name} sent you a psalm. This says when it plays on the radio:', { name: who.name.trim() || t('Someone') })}\n${host.site}onair/dedicate#${pack()}`); }
  async function ring() { if (next?.[0]) rung = await host.remind('dedicate', next[0].start * 1000 - 120_000, t('Your psalm is about to play'), named(`PSA ${from!.n}`)).catch(() => false); }
</script>

{#if from && !making}
  <p class="for">{from.to ? t('For {name}', { name: from.to }) : t('For you')}</p>
  <h2 class="big">{named(`PSA ${from.n}`)}</h2>
  {#if from.words}<p class="lead">{from.words}</p>{/if}{#if from.by}<p class="by">{from.by}</p>{/if}
  <Ref at={`PSA ${from.n}:1`} big />
  {#if next?.[0]}<div class="card"><h3>{t('On Radio Branded')}</h3><p class="when">{when(next[0].start)}</p><p class="note">{t('By the clock where you are, give or take a few minutes.')}</p></div>
    <button class="btn wide" disabled={rung} onclick={ring}>{rung ? t('You will be told just before') : t('Tell me just before it plays')}</button>{/if}
  <button class="btn soft wide" onclick={async () => { on = on ? (await host.ride('stop'), false) : await host.ride('radio').catch(() => false); }}>{on ? t('Stop the radio') : t('Hear the radio now')}</button>
  <button class="btn soft wide" onclick={() => (making = true)}>{t('Send one to someone')}</button>
{:else}
  <p class="lead">{t('Pick a psalm for them. They get a link that says when it plays, wherever they are.')}</p>
  <div class="cards two">{#each GOOD as [k, w] (k)}<button class="card" class:on={n === k} aria-pressed={n === k} onclick={() => (n = k)}><strong>{named(`PSA ${k}`)}</strong><span>{w()}</span></button>{/each}</div>
  <label>{t('Or any other')}<input type="number" min="1" max="150" value={n} onchange={(e) => (n = Math.min(150, Math.max(1, Math.round(Number(e.currentTarget.value)) || 23)))} /></label>
  <p class="card" role="status">{#if next?.[0]}{t('{psalm} plays next on {time}.', { psalm: named(`PSA ${n}`), time: when(next[0].start) })}{:else if lost}{t('The station could not be reached. Check the connection and try again.')}{:else if next}{t('That one is not on in the next two weeks. The link still opens the psalm.')}{:else}…{/if}</p>
  <label>{t('Who is it for?')}<input type="text" bind:value={to} maxlength="40" /></label>
  <label>{t('A line from you')}<input type="text" bind:value={words} maxlength="200" /></label>
  <label>{t('Your name')}<input type="text" bind:value={who.name} maxlength="40" /></label>
  {#await wordsOf(`PSA ${n}:1`) then w}<p class="note">{w}</p>{/await}
  <button class="btn wide" onclick={send}>{sent ? t('Copied or sent.') : t('Send it to them')}</button>
  <p class="note">{t('What you write travels inside the link. The site does not keep it.')}</p>
{/if}

<style>
  h2.big.big { border: 0; padding: 0; margin: 4px 0 12px; }
  .for { color: var(--accent); font-weight: 600; margin: 0; } h2.big.big { font-size: clamp(3rem, 15vw, 5rem); line-height: 1; } .by { color: var(--muted); margin-top: -8px; } .when { font: 600 1.35rem/1.3 var(--reading-font); } .btn.wide { margin-top: 10px; }
</style>
