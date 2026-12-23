<script lang="ts">
  // Someone is calling: a banner over any page while the call rings
  // (found by the unread check every 15 seconds; the app also gets a push).
  import { t as tr } from './i18n/index.svelte';
  import { at } from './base';
  import { COLOURS } from './user/account.svelte';
  import { unread, declineCall, type Ringing } from './messages.svelte';

  let { open }: { open: () => void } = $props();
  let gone = $state(new Set<string>());
  const ring: Ringing | undefined = $derived(unread.calls.find((c) => !gone.has(`${c.convo}-${c.started}`)) as Ringing | undefined);
  const inCall = () => location.pathname.startsWith(at(`messages/${ring?.convo}`)) && document.querySelector('.call');

  function answer(r: Ringing) {
    gone = new Set([...gone, `${r.convo}-${r.started}`]);
    history.pushState(null, '', at(`messages/${r.convo}?call=${r.video ? 'video' : 'voice'}`));
    dispatchEvent(new PopStateEvent('popstate'));
    open();
  }
  function decline(r: Ringing) {
    gone = new Set([...gone, `${r.convo}-${r.started}`]);
    if (!r.group) void declineCall(r.convo).catch(() => {});
  }
</script>

{#if ring && !inCall()}
  {@const r = ring}
  <div class="ring" role="alertdialog" aria-live="assertive" aria-label={r.video ? tr('Incoming video call') : tr('Incoming voice call')}>
    <span class="av" style="--c: {COLOURS[r.from.colour] ?? 'var(--accent)'}" aria-hidden="true">{[...r.from.name][0]?.toUpperCase() ?? '?'}</span>
    <span class="who">
      <small>{r.pray ? tr('Asks you to pray with them now') : r.video ? tr('Incoming video call') : tr('Incoming voice call')}</small>
      <strong>{r.group ? `${r.from.name} · ${r.title}` : r.from.name}</strong>
    </span>
    <button class="no" onclick={() => decline(r)} aria-label={tr('Decline')}>✕</button>
    <button class="yes" onclick={() => answer(r)} aria-label={tr('Answer')}>{r.video ? '🎥' : '📞'}</button>
  </div>
{/if}

<style>
  .ring { position: fixed; z-index: 70; inset-inline: 10px; inset-block-start: max(env(safe-area-inset-top), 10px); margin-inline: auto; max-inline-size: 520px; display: flex; align-items: center; gap: 12px; padding: 12px 12px 12px 14px; border-radius: 24px; color: #fff; background: linear-gradient(120deg, color-mix(in srgb, var(--accent) 45%, #0b0a12), #0b0a12 70%); box-shadow: 0 24px 60px -18px #000, 0 0 0 1px color-mix(in srgb, var(--accent) 50%, transparent); animation: drop 420ms cubic-bezier(0.22, 1, 0.36, 1); }
  @keyframes drop { from { opacity: 0; transform: translateY(-30px) scale(0.96); } }
  .av { position: relative; flex: none; display: grid; place-items: center; inline-size: 46px; block-size: 46px; border-radius: 50%; background: var(--c); color: #000; font-weight: 800; font-size: 1.2rem; }
  .av::after { content: ''; position: absolute; inset: -6px; border-radius: 50%; border: 2px solid var(--c); animation: pulse 1.6s ease-out infinite; }
  @keyframes pulse { to { transform: scale(1.5); opacity: 0; } }
  .who { flex: 1; display: grid; min-inline-size: 0; }
  .who small { font-size: 0.72rem; letter-spacing: 0.14em; text-transform: uppercase; opacity: 0.8; }
  .who strong { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  button { flex: none; inline-size: 50px; block-size: 50px; border-radius: 50%; border: 0; font-size: 1.3rem; cursor: pointer; color: #fff; }
  .no { background: #e5484d; }
  .yes { background: #30a46c; animation: nudge 1.2s ease-in-out infinite; }
  @keyframes nudge { 50% { transform: rotate(-12deg) scale(1.06); } }
  @media (prefers-reduced-motion: reduce) { .ring, .av::after, .yes { animation: none; } }
</style>
