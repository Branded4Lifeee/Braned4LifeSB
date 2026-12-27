<script lang="ts">
  // Your story in five parts: written, then recorded, then sent if you want.
  import { host, msg, t } from '../host';
  import { keep } from '../keep.svelte';
  import Paper from '../parts/Paper.svelte';
  import Play from '../parts/Play.svelte';
  import Recorder from '../parts/Recorder.svelte';
  import Ref from '../parts/Ref.svelte';
  const s = keep<{ x: string[]; voice: string }>('fiveparts', { x: ['', '', '', '', ''], voice: '' });
  const PARTS: [string, string, string][] = [
    [msg('Before'), msg('What was a normal day like? One room, one smell, one thing you always said.'), msg('Leave out what makes it sound exciting.')],
    [msg('The bottom'), msg('When did you know it could not go on?'), msg('One moment. You do not owe anyone the worst part.')],
    [msg('The turn'), msg('Who was there? What did God use: a person, a verse, a song, a cell?'), msg('Say what happened, not what it means.')],
    [msg('Now'), msg('What is different on an ordinary Tuesday?'), msg('Be honest about what is still hard.')],
    [msg('For you'), msg('Look at the one listening. What do you want to say to them?'), msg('One sentence is enough. No pressure in it.')],
  ];
  let at = $state(Math.max(0, s.x.findIndex((v) => !v.trim()))), sent = $state(false), reading = $state(false);
  const full = $derived(s.x.map((v) => v.trim()).filter(Boolean).join('\n\n'));
  const count = $derived(full.split(/\s+/).filter(Boolean).length);
  // People speak about 130 words a minute.
  const mins = $derived(Math.max(1, Math.round(count / 130)));
  async function voice(f: Blob) { if (s.voice) void host.drop(s.voice); const name = `story-${Date.now()}`; await host.keep(name, f); s.voice = name; }
  async function send() { const f = await host.kept(s.voice); if (f) await host.shareFile(f, `${t('My story')}.${/mp4/.test(f.type) ? 'm4a' : 'webm'}`); }
</script>

<Ref at="REV 12:11" />
<div class="tabs" role="group" aria-label={t('The five parts')}>{#each PARTS as [n], i (n)}<button class:on={at === i} class:done={s.x[i].trim()} aria-pressed={at === i} onclick={() => (at = i)}>{t(n)}</button>{/each}</div>
<div class="card"><h2>{t(PARTS[at][0])}</h2><p class="lead">{t(PARTS[at][1])}</p><textarea rows="6" value={s.x[at]} oninput={(e) => (s.x = s.x.map((v, i) => (i === at ? e.currentTarget.value : v)))} maxlength="2000" aria-label={t(PARTS[at][0])}></textarea><p class="note">{t(PARTS[at][2])}</p>
  {#if at < 4}<button class="btn wide" onclick={() => at++}>{t('Next part')}</button>{/if}</div>
{#if count > 20}
  <p class="lead" role="status">{mins === 1 ? t('{n} words, about a minute out loud.', { n: count }) : t('{n} words, about {m} minutes out loud.', { n: count, m: mins })} {count > 450 ? t('Three minutes is what people remember. What could you leave out?') : ''}</p>
  <h2>{t('Now say it')}</h2>
  {#if reading}<div class="card read">{#each s.x.filter((v) => v.trim()) as v, i (i)}<p>{v}</p>{/each}</div>{/if}
  <button class="btn soft wide" onclick={() => (reading = !reading)}>{reading ? t('Put the words away') : t('Show me the words, large')}</button>
  {#if s.voice}<Play name={s.voice} label={t('My story')} /><button class="btn wide" onclick={send}>{t('Send the recording')}</button><button class="btn soft wide gap" onclick={() => { void host.drop(s.voice); s.voice = ''; }}>{t('Record again')}</button>{:else}<Recorder done={voice} />{/if}
  <button class="btn soft wide gap" onclick={async () => (sent = await host.share(full))}>{sent ? t('Copied or sent.') : t('Send the words')}</button>
  <div class="gap"><Paper soft name="My story" label={t('Print it')} blocks={() => s.x.flatMap((v, i) => (v.trim() ? [{ k: 'h' as const, t: t(PARTS[i][0]), size: 15 }, { k: 'p' as const, t: v.trim(), size: 14 }] : []))} /></div>
{/if}
<p class="note">{t('Leave out the names of people who did not say yes. The words and the recording stay on this device until you send them.')}</p>

<style>
  .tabs { display: flex; gap: 6px; margin: 16px 0; overflow-x: auto; } .tabs button { flex: 1 0 auto; min-height: 48px; padding: 0 14px; border: 1px solid var(--line); border-radius: 14px; background: var(--surface); color: var(--muted); font: 600 0.98rem var(--ui-font); cursor: pointer; } .tabs .done { color: var(--text); } .tabs .on { border-color: var(--accent); color: var(--accent); } .card { gap: 10px; } .gap { margin-top: 10px; } .read p { font: 1.5rem/1.5 var(--reading-font); }
</style>
