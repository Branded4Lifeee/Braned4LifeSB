<script lang="ts">
  // One tap a day, to one person. Nobody else sees it.
  import { onMount } from 'svelte';
  import { host, isoDay, t } from '../host';
  import { TELL, dial, sober, type Mood } from '../sober';
  import HelpFirst from '../../lib/moments/HelpFirst.svelte';
  interface Convo { id: string; kind: string; title: string }
  const s = sober();
  const today = isoDay();
  const MOODS: Mood[] = ['good', 'shaky', 'need'];
  const label = (m: Mood) => (m === 'good' ? t('Good') : m === 'shaky' ? t('Shaky') : t('I need you'));
  let convos = $state<Convo[] | null>(null);
  let signedIn = $state(true);
  /** Choosing the person, until they press the button: not while they type. */
  let changing = $state(false);
  let busy = $state(false);
  let said = $state('');
  const ready = () => !!(s.name.trim() && (dial(s.phone).length > 2 || s.convo));
  const week = $derived(Array.from({ length: 14 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 13 + i); return isoDay(d); }));
  onMount(async () => {
    changing = !ready();
    const r = await host.api('GET', '/messages').catch(() => ({ status: 0, data: null }));
    signedIn = r.status === 200;
    convos = ((r.data?.convos ?? []) as Convo[]).filter((c) => c.kind === 'direct');
  });
  function pick(id: string) { s.convo = id; const c = convos?.find((x) => x.id === id); if (c && !s.name.trim()) s.name = c.title; }
  async function tell(m: Mood) {
    said = '';
    if (s.convo) {
      busy = true;
      const r = await host.api('POST', `/messages/c/${s.convo}`, { text: t(TELL[m]) }).catch(() => ({ status: 0 }));
      busy = false;
      if (r.status !== 201) { said = t('That did not go out. Check your connection, or call instead.'); return; }
      said = t('{name} has it.', { name: s.name });
    }
    s.days = { ...s.days, [today]: m };
    void again();
  }
  /** Tomorrow's reminder. It never says what it is about: anyone may see the screen. */
  async function again() {
    const at = new Date();
    at.setDate(at.getDate() + (s.days[today] || at.getHours() >= s.hour ? 1 : 0));
    at.setHours(s.hour, 0, 0, 0);
    const ok = await host.remind('sober', s.hour ? +at : 0, s.hour ? t('Your check-in') : '', s.hour ? t('One tap, and it is done.') : '');
    if (s.hour && !ok) { s.hour = 0; said = t('Reminders are not allowed on this device.'); }
  }
</script>

{#if changing}
  <p class="lead">{t('Choose one person. Someone who picks up, tells you the truth and will not use it against you. A sponsor, a friend, a pastor.')}</p>
  <label>{t('Their name')}<input type="text" bind:value={s.name} maxlength="40" autocomplete="off" /></label>
  <label>{t('Their phone number')}<input type="tel" bind:value={s.phone} maxlength="24" autocomplete="off" /></label>
  {#if convos?.length}
    <label>{t('Or send it inside Messages')}<select value={s.convo} onchange={(e) => pick(e.currentTarget.value)}><option value="">{t('No, I will text or call')}</option>{#each convos as c}<option value={c.id}>{c.title}</option>{/each}</select></label>
  {:else if convos && signedIn}<p class="note">{t('When you have a private conversation with them in Messages, you can pick it here, and one tap sends it.')}</p>{/if}
  <button class="btn wide" disabled={!ready()} onclick={() => (changing = false, (s.name = s.name.trim()))}>{t('This is my person')}</button>
  <p class="note">{t('Ask them first. Tell them what the three answers mean, and what you want them to do when you say you need them.')}</p>
{:else}
  <p class="lead">{s.days[today] ? t('You checked in today. That is the whole job.') : t('How is it today? {name} will know.', { name: s.name })}</p>
  <div class="moods">
    {#each MOODS as m}
      {#if s.convo}<button class="mood {m}" aria-pressed={s.days[today] === m} disabled={busy} onclick={() => tell(m)}>{label(m)}</button>
      {:else}<a class="mood {m}" aria-current={s.days[today] === m || undefined} href={m === 'need' ? `tel:${dial(s.phone)}` : `sms:${dial(s.phone)}?body=${encodeURIComponent(t(TELL[m]))}`} onclick={() => tell(m)}>{label(m)}</a>{/if}
    {/each}
  </div>
  {#if said}<p role="status" class="said">{said}</p>{/if}
  {#if s.days[today] === 'need'}
    <div class="card"><h3>{t('Do not wait alone')}</h3><p>{t('If they do not answer, call the next person. Go where people are while you wait.')}</p>
      {#if s.phone}<a class="btn" href="tel:{dial(s.phone)}">{t('Call {name}', { name: s.name })}</a>{/if}
      <button class="btn soft" onclick={() => host.visit('sober/ride')}>{t('Ride out the next ten minutes')}</button></div>
    <HelpFirst country={host.country} />
  {/if}
  <h2>{t('The last two weeks')}</h2>
  <div class="weeks">{#each week as d}<i class={s.days[d] ?? ''} title={d}><span>{Number(d.slice(8))}</span></i>{/each}</div>
  <p class="note">{t('An empty day is only an empty day. Start again with this one.')}</p>
  <label>{t('Remind me each day')}<select value={s.hour} onchange={(e) => { s.hour = Number(e.currentTarget.value); void again(); }}><option value={0}>{t('No reminder')}</option>{#each [7, 9, 12, 17, 19, 21, 22] as h}<option value={h}>{new Date(2026, 0, 1, h).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</option>{/each}</select></label>
  <button class="btn soft wide" onclick={() => (changing = true)}>{t('Change my person')}</button>
{/if}
<p class="note">{t('Your answers and their number are kept on this device only. A check-in goes to that one person, by your own text message or in Messages, and to nobody else.')}</p>

<style>
  .moods { display: grid; gap: 12px; margin: var(--space-4) 0; }
  .mood { display: grid; place-items: center; min-height: 92px; padding: 0 var(--space-5); border-radius: 22px; border: 2px solid transparent; font: 600 1.7rem/1.1 var(--reading-font); text-decoration: none; cursor: pointer; transition: transform 140ms cubic-bezier(0.23, 1, 0.32, 1); }
  .mood:active { transform: scale(0.98); }
  .good { background: #2f6b4a; color: #effaf2; }
  .shaky { background: #b57518; color: #1b1002; }
  .need { background: #a3341d; color: #fff3ee; }
  .mood[aria-pressed='true'], .mood[aria-current] { border-color: var(--text); }
  .mood:disabled { opacity: 0.6; }
  .said { text-align: center; }
  .card { gap: 12px; margin-bottom: 12px; }
  .weeks { display: grid; grid-template-columns: repeat(7, 1fr); gap: 8px; margin: var(--space-3) 0; }
  .weeks i { display: grid; place-items: center; aspect-ratio: 1; border-radius: 12px; border: 1px solid var(--line); font-style: normal; font-size: 0.9rem; color: var(--muted); font-variant-numeric: tabular-nums; }
  .weeks i.good, .weeks i.shaky, .weeks i.need { border-color: transparent; }
  .weeks i.good { color: #effaf2; } .weeks i.shaky { color: #1b1002; } .weeks i.need { color: #fff3ee; }
  input[type='tel'] { width: 100%; min-height: 48px; padding: 10px 14px; border-radius: 14px; border: 1px solid var(--line); background: var(--raised); color: var(--text); font: inherit; font-size: 1rem; }
</style>
