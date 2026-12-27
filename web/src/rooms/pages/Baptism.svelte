<script lang="ts">
  // Six short lessons before a baptism, and the certificate.
  import { host, isoDay, t, tongue, wordsOf } from '../host';
  import { keep } from '../keep.svelte';
  import m from '../content/mentor.json';
  import Look from '../parts/Look.svelte';
  import Paper from '../parts/Paper.svelte';
  import Reading from '../parts/Reading.svelte';
  import { paper, type Block, GREY } from '../print/plain';
  import { press, sheetsPdf } from '../print/poster';
  import { passage } from '../passage';
  const s = keep<{ done: number[]; say: Record<number, string>; name: string; day: string; church: string; by: string }>('baptism', { done: [], say: {}, name: '', day: isoDay(), church: '', by: '' });
  let at = $state(Math.min(5, s.done.length)), busy = $state(false), bad = $state(''), pic = $state.raw<HTMLCanvasElement | null>(null);
  const l = $derived(m.baptism[at]);
  async function sheet() {
    const size = paper(), k = 3;
    const day = new Date(`${s.day}T12:00`).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' });
    return press(size.w * k, size.h * k, { top: t('Baptized in the name of the Father, and of the Son, and of the Holy Spirit'), big: s.name.trim(), facts: [day, s.church.trim()].filter(Boolean), line: s.by.trim() ? t('Baptized by {name}', { name: s.by.trim() }) : '', verse: await wordsOf('ROM 6:4'), ref: 'Romans 6:4', foot: ' ', art: 93, ink: '#1c4a6e' });
  }
  async function show() { busy = true; bad = ''; try { pic = await sheet(); } catch { bad = t('The pages could not be made. Check the connection and try again.'); } busy = false; }
  async function print() { if (pic) await host.shareFile(await sheetsPdf([pic], paper(), t('Baptism')), `${t('Baptism')}.pdf`); }
  async function book(): Promise<Block[]> { const out: Block[] = [{ k: 'h', t: t('Baptism class'), size: 34 }]; for (const [i, x] of m.baptism.entries()) out.push({ k: 'page' }, { k: 'p', t: t('Lesson {n}', { n: i + 1 }), size: 13, ink: GREY }, { k: 'h', t: x.t, size: 26 }, { k: 'p', t: x.x, size: 14 }, { k: 'p', t: await passage(x.ref, 30), size: 12 }, ...x.ask.flatMap((q): Block[] => [{ k: 'p', t: q, size: 13 }, { k: 'lines', n: 3 }]), { k: 'h', t: t('This week'), size: 14 }, { k: 'p', t: x.do, size: 13 }); return out; }
</script>

<div class="hero"><img src={host.art(93, true)} alt="" /><h2>{t('What stops you?')}</h2><p>{t('Six short lessons to read alone or with the one who will baptize you, and a certificate at the end.')}</p></div>
<div class="tabs" role="group" aria-label={t('Lessons')}>{#each m.baptism as x, i (i)}<button class="btn" class:soft={at !== i} aria-pressed={at === i} aria-label={x.t} onclick={() => (at = i)}>{s.done.includes(i) ? '✓' : i + 1}</button>{/each}</div>
<article lang={tongue()}>
  <h2>{l.t}</h2><p class="lead">{l.x}</p><Reading at={l.ref} />
  {#each l.ask as q, i (q)}<label class="q">{q}<textarea rows="2" value={s.say[at * 10 + i] ?? ''} oninput={(e) => (s.say = { ...s.say, [at * 10 + i]: e.currentTarget.value })} maxlength="1000"></textarea></label>{/each}
  <div class="card"><h3>{t('This week')}</h3><p>{l.do}</p></div>
</article>
<button class="btn wide gap" onclick={() => { if (!s.done.includes(at)) s.done = [...s.done, at]; if (at < 5) at++; scrollTo(0, 0); }}>{at < 5 ? t('Next lesson') : t('That was the last one')}</button>
<h2>{t('The certificate')}</h2>
<div class="card">
  <label>{t('Name')}<input type="text" bind:value={s.name} maxlength="50" /></label>
  <label>{t('The day')}<input type="date" bind:value={s.day} /></label>
  <label>{t('Church, or where it was')}<input type="text" bind:value={s.church} maxlength="70" /></label>
  <label>{t('Baptized by')}<input type="text" bind:value={s.by} maxlength="50" /></label>
  <button class="btn wide" disabled={busy || !s.name.trim()} onclick={show}>{busy ? t('Setting the pages…') : t('Make the certificate')}</button>
  {#if pic}<Look draw={async () => pic!} label={t('The certificate')} /><button class="btn wide" onclick={print}>{t('Print it')}</button>{/if}
  {#if bad}<p class="warn" role="alert">{bad}</p>{/if}
</div>
<Paper soft name="Baptism class" label={t('Print the six lessons')} blocks={book} />
<p class="note">{t('Churches differ on when and how to baptize. Yours has the last word, so go through this with your pastor. What you write stays on this device.')}</p>

<style>
  .tabs { display: grid; grid-template-columns: repeat(6, 1fr); gap: 8px; margin: 16px 0; } .tabs .btn { padding: 0; } .gap { margin: 10px 0; } .q { font-size: 1.12rem; line-height: 1.4; } .card { gap: 10px; }
</style>
