<script lang="ts">
  // Write, press the wax, and choose the day it opens. Until then even its
  // writer cannot read it here.
  import { daysTo, host, isoDay, t, tongue } from '../host';
  import { keep } from '../keep.svelte';
  import prompts from '../content/letters.json';
  interface Letter { id: string; text: string; made: string; opens: string; read: boolean; reply: string }
  const s = keep<{ all: Letter[]; draft: string }>('letters', { all: [], draft: '' });
  const later = (n: number) => { const d = new Date(); d.setMonth(d.getMonth() + n); return isoDay(d); };
  let opens = $state(later(6));
  let sealing = $state(false);
  let open = $state<string | null>(null);
  const today = isoDay();
  const l = $derived(s.all.find((x) => x.id === open));
  const list = $derived([...s.all].sort((a, b) => a.opens.localeCompare(b.opens)));
  const day = (d: string) => new Date(`${d}T12:00`).toLocaleDateString([], { day: 'numeric', month: 'long', year: 'numeric' });
  async function seal() {
    sealing = true;
    const letter = { id: `${Date.now()}`, text: s.draft.trim(), made: today, opens, read: false, reply: '' };
    await new Promise((r) => setTimeout(r, host.calm ? 0 : 1700));
    s.all = [...s.all, letter];
    s.draft = '';
    sealing = false;
    void host.remind(`letter-${letter.id}`, +new Date(`${opens}T09:00`), t('A letter opens today'), t('You wrote it to God on {day}.', { day: day(today) }));
  }
</script>

{#if l}
  <article class="paper"><span>{day(l.made)}</span><p>{l.text}</p></article>
  <label>{t('Looking back: what happened since?')}<textarea bind:value={l.reply}></textarea></label>
  <button class="btn soft wide" onclick={() => (open = null)}>{t('Back to the letters')}</button>
{:else}
  {#if !s.draft}<p class="lead">{t('Say it as it is. When you press the seal, the letter closes until the day you choose.')}</p>{/if}
  <div class="paper write" class:sealing><textarea bind:value={s.draft} placeholder={t('Dear God…')} aria-label={t('Your letter')} disabled={sealing}></textarea><i class="wax" aria-hidden="true">✝</i></div>
  {#if !s.draft}<div class="chips" lang={tongue()}>{#each prompts as p}<button onclick={() => (s.draft = p.replace('…', ' '))}>{p}</button>{/each}</div>{/if}
  <label>{t('Open it on')}<input type="date" bind:value={opens} min={today} /></label>
  <div class="chips">{#each [[1, t('In a month')], [6, t('In six months')], [12, t('In a year')]] as [n, w]}<button aria-pressed={opens === later(n as number)} onclick={() => (opens = later(n as number))}>{w}</button>{/each}</div>
  <button class="btn wide" disabled={!s.draft.trim() || !opens || opens <= today || sealing} onclick={seal}>{t('Press the seal')}</button>
  {#if list.length}<h2>{t('Your letters')}</h2>{/if}
  <div class="cards two">
    {#each list as x (x.id)}
      {@const ready = x.opens <= today}
      <button class="card env" class:ready disabled={!ready} onclick={() => { x.read = true; open = x.id; scrollTo(0, 0); }}><i class="wax" aria-hidden="true">✝</i><strong>{ready ? (x.read ? day(x.made) : t('Open it')) : day(x.opens)}</strong><span>{ready ? t('Written {day}', { day: day(x.made) }) : t('Opens in {n} days', { n: daysTo(today, x.opens) })}</span></button>
    {/each}
  </div>
  <p class="note">{t('Letters stay on this device only. Clearing the browser or removing the app removes them.')}</p>
{/if}

<style>
  .paper { position: relative; padding: 22px; border-radius: 6px; background: #f6ecd3; color: #2b2216; box-shadow: var(--elev-2); }
  .paper p { font-family: var(--reading-font); font-size: 1.2rem; line-height: 1.7; white-space: pre-wrap; margin: 10px 0 0; }
  .paper span { color: #8a5a1e; font-size: 0.9rem; }
  .paper textarea { background: none !important; border: 0 !important; color: #2b2216 !important; min-height: 240px !important; padding: 0 !important; font-size: 1.2rem !important; }
  .write { transition: transform 900ms var(--ease-out), clip-path 900ms; }
  .wax { display: grid; place-items: center; width: 62px; height: 62px; border-radius: 47% 53% 50% 50% / 52% 48% 52% 48%; background: radial-gradient(circle at 35% 30%, #d9583f, #8c1f14); color: #f6c9b8; font-style: normal; font-size: 1.5rem; box-shadow: 0 5px 14px rgb(0 0 0 / 0.45), inset 0 0 0 6px rgb(90 10 6 / 0.35); }
  .write .wax { position: absolute; left: 50%; top: 50%; opacity: 0; transform: translate(-50%, -50%) scale(2.6); }
  .sealing { transform: scaleY(0.62); }
  .sealing textarea { opacity: 0.15; }
  .sealing .wax { opacity: 1; transform: translate(-50%, -50%) scale(1.2, 1.9); transition: all 380ms cubic-bezier(0.5, 0, 0.9, 0.4) 950ms; }
  .env { justify-items: center; text-align: center !important; gap: 8px !important; opacity: 1; }
  .env:not(.ready) { cursor: default; }
  .env.ready { border-color: var(--accent); box-shadow: 0 0 30px -8px var(--glow); }
</style>
