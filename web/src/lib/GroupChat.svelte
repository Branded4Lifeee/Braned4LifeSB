<script lang="ts">
  // A reading group's chat, full screen over the plan: talk about the day's
  // reading, ask the group to pray, and see who is praying. New messages are
  // fetched every few seconds while it is open and the page is in view.
  import { onMount, tick } from 'svelte';
  import { t } from './i18n/index.svelte';
  import { calm } from './motion';
  import { chatMessages, postChat, takeBack, praying, setChatSeen, groupName, setGroupName, type ChatMessage } from './groups';

  let { id, title, day = null, onclose }: { id: string; title: string; day?: number | null; onclose: () => void } = $props();

  const still = calm();
  let dialog: HTMLDialogElement | undefined = $state();
  let list: HTMLOListElement | undefined = $state();
  let messages: ChatMessage[] = $state([]);
  let loaded = $state(false);
  let problem = $state('');
  let text = $state('');
  let prayer = $state(false);
  let sending = $state(false);
  let name = $state('');
  let nameDraft = $state('');
  let fresh = $state(new Set<number>());

  const last = () => messages.at(-1)?.n ?? 0;

  async function scrollDown(smooth: boolean) {
    await tick();
    list?.lastElementChild?.scrollIntoView({ block: 'end', behavior: smooth && !still ? 'smooth' : 'auto' });
  }

  async function pull(first = false) {
    try {
      const got = await chatMessages(id, first ? 0 : last());
      problem = '';
      if (got.length) {
        const near = !list || list.scrollHeight - list.scrollTop - list.clientHeight < 160;
        if (!first) fresh = new Set(got.map((m) => m.n));
        messages = first ? got : [...messages, ...got.filter((m) => m.n > last())];
        void setChatSeen(id, last());
        if (first || near) await scrollDown(!first);
      }
    } catch (e) {
      if (first) problem = e instanceof Error ? t(e.message) : t('Could not reach the group. Check the connection and try again.');
    } finally {
      loaded = true;
    }
  }

  onMount(() => {
    dialog?.showModal();
    void groupName(id).then((n) => (name = nameDraft = n));
    void pull(true);
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') void pull();
    }, 4000);
    return () => {
      clearInterval(timer);
      dialog?.close();
    };
  });

  async function saveName(e: SubmitEvent) {
    e.preventDefault();
    const clean = nameDraft.trim();
    if (!clean) return;
    try {
      await setGroupName(id, clean);
      name = clean;
    } catch {
      problem = t('Could not save the name. Check the connection and try again.');
    }
  }

  async function send(e: SubmitEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body || sending) return;
    sending = true;
    problem = '';
    try {
      const m = await postChat(id, name, body, prayer);
      text = '';
      prayer = false;
      fresh = new Set([m.n]);
      messages = [...messages.filter((x) => x.n !== m.n), m].sort((a, b) => a.n - b.n);
      void setChatSeen(id, last());
      await scrollDown(true);
    } catch (err) {
      problem = err instanceof Error ? t(err.message) : t('Could not reach the group. Check the connection and try again.');
    } finally {
      sending = false;
    }
  }

  async function remove(m: ChatMessage) {
    if (!confirm(t('Take this message back? The group will not see it any more.'))) return;
    try {
      await takeBack(id, m.n);
      messages = messages.filter((x) => x.n !== m.n);
    } catch (err) {
      problem = err instanceof Error ? t(err.message) : t('Could not reach the group. Check the connection and try again.');
    }
  }

  async function pray(m: ChatMessage) {
    const was = { praying: m.praying, iPray: m.iPray };
    m.iPray = !m.iPray;
    m.praying += m.iPray ? 1 : -1;
    try {
      Object.assign(m, await praying(id, m.n));
    } catch {
      Object.assign(m, was);
    }
  }

  function keys(e: KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      (e.currentTarget as HTMLTextAreaElement).form?.requestSubmit();
    }
  }

  const time = (at: number) => {
    const d = new Date(at);
    const today = new Date().toDateString() === d.toDateString();
    return today ? d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  };
</script>

<dialog class="chat" class:still bind:this={dialog} aria-label={t('Group chat')} oncancel={(e) => { e.preventDefault(); onclose(); }}>
  <header>
    <button class="close" onclick={onclose} aria-label={t('Close')}>←</button>
    <div class="heading">
      <p class="kicker">{t('Group chat')}</p>
      <h2>{title}</h2>
    </div>
    {#if day !== null}<span class="day">{t('Day {n}', { n: day + 1 })}</span>{/if}
  </header>

  <ol class="messages" bind:this={list} aria-live="polite">
    {#if loaded && !messages.length && !problem}
      <li class="empty">
        <span class="flame" aria-hidden="true"></span>
        <p>{t('Say what struck you in today’s reading, or ask the group to pray.')}</p>
      </li>
    {/if}
    {#each messages as m, i (m.n)}
      {@const sameAsAbove = i > 0 && messages[i - 1].name === m.name && messages[i - 1].mine === m.mine && m.at - messages[i - 1].at < 300_000}
      <li class="m" class:mine={m.mine} class:prayer={m.prayer} class:fresh={fresh.has(m.n)} class:tight={sameAsAbove}>
        {#if !sameAsAbove}<p class="who">{m.mine ? t('You') : m.name} <time>{time(m.at)}</time></p>{/if}
        <div class="bubble">
          {#if m.prayer}<p class="tag">{t('Prayer request')}</p>{/if}
          <p class="text">{m.text}</p>
          {#if m.prayer}
            <button class="pray" class:on={m.iPray} aria-pressed={m.iPray} onclick={() => pray(m)}>
              <span class="dot" aria-hidden="true"></span>
              {m.iPray ? t('Praying') : t('I’m praying')}{m.praying ? ` · ${m.praying}` : ''}
            </button>
          {/if}
        </div>
        {#if m.mine}<button class="back" onclick={() => remove(m)}>{t('Take back')}</button>{/if}
      </li>
    {/each}
  </ol>

  {#if problem}<p class="problem" role="alert">{problem}</p>{/if}

  {#if name}
    <form class="compose" onsubmit={send}>
      <button type="button" class="kind" class:on={prayer} aria-pressed={prayer} onclick={() => (prayer = !prayer)} title={t('Ask the group to pray')}>
        <span aria-hidden="true">🙏</span><span class="sr">{t('Ask the group to pray')}</span>
      </button>
      <textarea bind:value={text} rows="1" maxlength="1000" placeholder={prayer ? t('What should the group pray for?') : t('Write to the group')} aria-label={t('Message')} onkeydown={keys}></textarea>
      <button class="go" disabled={sending || !text.trim()} aria-label={t('Send')}>↑</button>
    </form>
  {:else}
    <form class="compose name" onsubmit={saveName}>
      <label>
        <span>{t('Your first name shows beside your messages and the days you finish.')}</span>
        <input bind:value={nameDraft} maxlength="30" autocomplete="given-name" placeholder={t('First name')} />
      </label>
      <button class="go wide" disabled={!nameDraft.trim()}>{t('Join the chat')}</button>
    </form>
  {/if}
</dialog>

<style>
  .chat {
    position: fixed; inset: 0; inline-size: 100%; block-size: 100dvh; max-inline-size: none; max-block-size: none; margin: 0; padding: 0; border: 0;
    display: grid; grid-template-rows: auto 1fr auto auto; color: var(--text);
    background:
      radial-gradient(120% 50% at 50% 0%, color-mix(in srgb, var(--accent) 24%, transparent), transparent 70%),
      linear-gradient(180deg, color-mix(in srgb, var(--base) 85%, #000), var(--base));
  }
  .chat:not([open]) { display: none; }
  .chat[open] { animation: rise 420ms cubic-bezier(0.22, 1, 0.36, 1); }
  .chat::backdrop { background: rgb(0 0 0 / 0.6); }
  @keyframes rise { from { opacity: 0; transform: translateY(32px); } to { opacity: 1; transform: none; } }
  header { display: flex; align-items: center; gap: 12px; padding: max(env(safe-area-inset-top), 12px) 16px 12px; border-bottom: 1px solid color-mix(in srgb, var(--accent) 25%, transparent); }
  .close { min-inline-size: 44px; min-block-size: 44px; border-radius: 999px; border: 1px solid var(--line); background: transparent; color: var(--text); font-size: 1.2rem; cursor: pointer; }
  .heading { flex: 1; min-inline-size: 0; }
  .kicker { margin: 0; font-size: 0.7rem; letter-spacing: 0.2em; text-transform: uppercase; color: var(--accent); }
  h2 { margin: 2px 0 0; font-family: var(--heading-font, Spectral, serif); font-size: 1.35rem; line-height: 1.1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .day { font-size: 0.8rem; padding: 4px 12px; border-radius: 999px; border: 1px solid color-mix(in srgb, var(--accent) 50%, transparent); color: var(--accent); white-space: nowrap; }

  .messages { list-style: none; margin: 0; padding: 16px 14px 8px; overflow-y: auto; overscroll-behavior: contain; display: flex; flex-direction: column; gap: 4px; }
  .empty { margin: auto; text-align: center; max-inline-size: 22em; color: var(--muted); display: grid; justify-items: center; gap: 14px; }
  .flame { inline-size: 18px; block-size: 28px; border-radius: 50% 50% 45% 45% / 65% 65% 35% 35%; background: radial-gradient(circle at 50% 70%, #fff6d8, var(--accent) 55%, transparent 72%); filter: blur(0.5px); box-shadow: 0 0 40px 12px color-mix(in srgb, var(--accent) 35%, transparent); animation: flicker 2.6s ease-in-out infinite; }
  @keyframes flicker { 50% { transform: scale(0.92, 1.06) translateY(-1px); opacity: 0.85; } }
  .still .flame, .still.chat[open], .still .m.fresh { animation: none; }

  .m { display: grid; justify-items: start; max-inline-size: 85%; margin-top: 10px; }
  .m.tight { margin-top: 0; }
  .m.mine { align-self: flex-end; justify-items: end; }
  .m.fresh { animation: pop 380ms cubic-bezier(0.22, 1, 0.36, 1); }
  @keyframes pop { from { opacity: 0; transform: translateY(12px) scale(0.96); } to { opacity: 1; transform: none; } }
  .who { margin: 0 6px 4px; font-size: 0.8rem; font-weight: 700; color: var(--accent); }
  .who time { font-weight: 400; color: var(--muted); margin-inline-start: 6px; }
  .bubble { padding: 10px 14px; border-radius: 18px 18px 18px 6px; background: color-mix(in srgb, var(--surface) 90%, var(--accent)); border: 1px solid var(--line); }
  .mine .bubble { border-radius: 18px 18px 6px 18px; background: linear-gradient(140deg, color-mix(in srgb, var(--accent) 85%, #fff), var(--accent)); color: var(--base); border-color: transparent; }
  .text { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.45; }
  .prayer .bubble { position: relative; background: radial-gradient(120% 120% at 0% 0%, color-mix(in srgb, var(--accent) 30%, transparent), transparent 60%), var(--surface); border-color: color-mix(in srgb, var(--accent) 55%, transparent); box-shadow: 0 10px 40px -18px var(--accent); color: var(--text); }
  .tag { margin: 0 0 4px; font-size: 0.68rem; letter-spacing: 0.18em; text-transform: uppercase; color: var(--accent); }
  .pray { margin-top: 10px; display: inline-flex; align-items: center; gap: 8px; min-block-size: 40px; padding: 0 14px; border-radius: 999px; border: 1px solid color-mix(in srgb, var(--accent) 50%, transparent); background: transparent; color: var(--text); font: inherit; font-size: 0.88rem; cursor: pointer; transition: background 0.2s, color 0.2s, transform 0.15s; }
  .pray:active { transform: scale(0.96); }
  .pray .dot { inline-size: 8px; block-size: 8px; border-radius: 50%; background: var(--accent); box-shadow: 0 0 0 0 var(--accent); transition: box-shadow 0.4s; }
  .pray.on { background: var(--accent); color: var(--base); }
  .pray.on .dot { background: var(--base); box-shadow: 0 0 10px 3px color-mix(in srgb, #fff 60%, transparent); }
  .back { margin: 2px 6px 0; min-block-size: 32px; border: 0; background: none; color: var(--muted); font: inherit; font-size: 0.78rem; cursor: pointer; }

  .problem { margin: 0; padding: 8px 16px; color: var(--danger, #e57373); }
  .compose { display: flex; align-items: flex-end; gap: 8px; padding: 10px 12px max(env(safe-area-inset-bottom), 12px); border-top: 1px solid var(--line); background: color-mix(in srgb, var(--base) 92%, transparent); }
  .compose textarea { flex: 1; min-block-size: 48px; max-block-size: 9rem; field-sizing: content; resize: none; padding: 12px 16px; border-radius: 24px; border: 1px solid var(--line); background: var(--surface); color: var(--text); font: inherit; }
  .compose textarea:focus-visible, .compose input:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
  .kind { flex: none; inline-size: 48px; block-size: 48px; border-radius: 50%; border: 1px solid var(--line); background: transparent; font-size: 1.2rem; cursor: pointer; filter: grayscale(1); opacity: 0.7; transition: filter 0.2s, opacity 0.2s, border-color 0.2s, background 0.2s; }
  .kind.on { filter: none; opacity: 1; border-color: var(--accent); background: color-mix(in srgb, var(--accent) 20%, transparent); }
  .go { flex: none; inline-size: 48px; block-size: 48px; border-radius: 50%; border: 0; background: var(--accent); color: var(--base); font-size: 1.3rem; font-weight: 800; cursor: pointer; transition: transform 0.15s, opacity 0.2s; }
  .go:active { transform: scale(0.92); }
  .go:disabled { opacity: 0.4; cursor: default; }
  .go.wide { inline-size: auto; border-radius: 999px; padding: 0 20px; font-size: 1rem; }
  .compose.name { align-items: flex-end; }
  .compose.name label { flex: 1; display: grid; gap: 6px; }
  .compose.name span { font-size: 0.85rem; color: var(--muted); }
  .compose input { min-block-size: 48px; padding: 0 16px; border-radius: 24px; border: 1px solid var(--line); background: var(--surface); color: var(--text); font: inherit; }
  .sr { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); }
</style>
