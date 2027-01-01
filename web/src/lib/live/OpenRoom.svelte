<script lang="ts">
  // One open room, full screen: for a day, its chapter on top; then what
  // everyone wrote, and a line to write on.
  import { onMount, tick, untrack } from 'svelte';
  import { t, lang } from '../i18n/index.svelte';
  import { chapter as loadChapter, type Book, type Verse } from '../data';
  import type { Place } from '../settings.svelte';
  import { calm } from '../motion';
  import { needsUrgentHelp } from '../feelings';
  import { when } from '../messages.svelte';
  import { placeName } from '../refs';
  import { findRefs } from '../sermons';
  import Sheet from '../Sheet.svelte';
  import UrgentHelp from '../UrgentHelp.svelte';
  import { accountState, COLOURS } from '../user/account.svelte';
  import { linkTo, send as share } from './api';
  import { chapterOf, FIRST_DAY, isDay, isPrivate, localDay, LONGEST, shift } from './openrooms';
  import { NAMES, OpenTalk, PROMPTS, type Post } from './openroom.svelte';

  let { room, books, go, open, openAccount }: { room: string; books: Book[]; go: (p: Place) => void; open: (key: string | null) => void; openAccount: () => void } = $props();

  const still = calm();
  // The room does not change while this is open (Open.svelte makes a new one).
  const here = untrack(() => room);
  const daily = isDay(here);
  const names = (NAMES as Record<string, [string, string]>)[here];
  const today = localDay();
  const reading = (day: string) => {
    const c = chapterOf(day);
    const book = books.find((b) => b.code === c.code);
    return { book, chapter: c.chapter, name: book ? placeName({ book: book.id, chapter: c.chapter }, books) : '' };
  };
  const now = $derived(daily ? reading(here) : null);
  const title = $derived(now ? now.name : names ? t(names[0]) : t('Open rooms'));
  const prompt = daily ? PROMPTS[new Date(`${here}T12:00:00Z`).getUTCDate() % PROMPTS.length] : null;

  let dialog: HTMLDialogElement | undefined = $state();
  let list: HTMLDivElement | undefined = $state();
  let writer: HTMLTextAreaElement | undefined = $state();
  let talk: OpenTalk | null = $state(null);
  let verses: Verse[] | null = $state(null);
  let text = $state('');
  let re: Post | null = $state(null);
  let below = $state(0);
  let help = $state(false);
  let note = $state('');
  let picked: Post | null = $state(null);
  let pickOpen = $state(false);
  let reason = $state('');

  const signedIn = $derived(accountState.status === 'in');
  const DRAFT = `b4l.openDraft.${here}`;

  const nearEnd = () => !list || list.scrollHeight - list.scrollTop - list.clientHeight < 180;
  async function toEnd(smooth = true) {
    await tick();
    list?.scrollTo({ top: list.scrollHeight, behavior: smooth && !still ? 'smooth' : 'auto' });
    below = 0;
  }
  const firstNew = $derived.by(() => {
    const k = talk;
    return k?.before ? (k.posts.find((p) => p.n > k.before && !p.mine)?.n ?? 0) : 0;
  });

  async function arrived(many: number) {
    if (many === -1) {
      await tick();
      const line = list?.querySelector('.newline');
      if (line) line.scrollIntoView({ block: 'center' });
      // A day's room opens at its chapter; the others at the newest words.
      else if (!daily) void toEnd(false);
      return;
    }
    if (!many) return;
    if (nearEnd()) void toEnd();
    else below += many;
  }

  onMount(() => {
    dialog?.showModal();
    try {
      text = localStorage.getItem(DRAFT) ?? '';
    } catch {
      /* private mode */
    }
  });
  $effect(() => {
    // Read again once it is known who is reading.
    if (accountState.status === 'unknown') return;
    const made = untrack(() => new OpenTalk(here, (n) => void arrived(n)));
    talk = made;
    return () => made.close();
  });
  $effect(() => {
    const words = text;
    try {
      if (words) localStorage.setItem(DRAFT, words);
      else localStorage.removeItem(DRAFT);
    } catch {
      /* private mode */
    }
  });

  async function openChapter() {
    if (!now?.book) return;
    try {
      verses = verses ? null : (await loadChapter(now.book.id, now.chapter)).filter((v) => v.english.trim());
    } catch {
      note = t('This needs a connection. Try again when you are online.');
    }
  }

  function submit(e: SubmitEvent) {
    e.preventDefault();
    const words = text.trim();
    if (!words || !talk) return;
    if (isPrivate(words)) {
      note = t('To keep everyone safe, leave out links, email addresses and phone numbers here.');
      return;
    }
    help = needsUrgentHelp(words);
    talk.send(words, re);
    text = note = '';
    re = null;
    void toEnd();
    writer?.focus();
  }
  function keys(e: KeyboardEvent) {
    // Enter sends with a keyboard; on a phone it is a new line.
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer: fine)').matches) {
      e.preventDefault();
      writer?.form?.requestSubmit();
    }
  }
  async function answer(p: Post) {
    re = p;
    await tick();
    writer?.focus();
  }
  async function earlier() {
    const from = list ? list.scrollHeight - list.scrollTop : 0;
    await talk?.earlier();
    await tick();
    if (list) list.scrollTop = list.scrollHeight - from;
  }
  async function act(what: () => Promise<unknown>, done = '') {
    pickOpen = false;
    try {
      await what();
      note = done;
    } catch (e) {
      note = t((e as Error).message);
    }
  }
  const shareRoom = async () => {
    try {
      if (await share(linkTo(`open-${here}`), title)) note = t('Copied');
    } catch {
      /* closed */
    }
  };

  type Part = { text: string; place?: Place };
  /** Verses someone names can be tapped. A chapter alone counts only after a whole word: "is 3" is not Isaiah. */
  function parts(words: string): Part[] {
    const out: Part[] = [];
    let at = 0;
    for (const f of findRefs(words, books)) {
      if (f.at < at || (!f.first && !/[A-Za-z]{4,}/.test(f.text))) continue;
      if (f.at > at) out.push({ text: words.slice(at, f.at) });
      out.push({ text: f.text, place: { book: f.book, chapter: f.chapter, verse: f.first || undefined } });
      at = f.at + f.text.length;
    }
    if (at < words.length) out.push({ text: words.slice(at) });
    return out;
  }
  const initial = (name: string) => [...name.trim()][0]?.toUpperCase() ?? '?';
</script>

<dialog class="talk" class:still bind:this={dialog} aria-label={title} tabindex="-1" autofocus oncancel={(e) => { e.preventDefault(); open('open'); }}>
  <header>
    <button class="round" onclick={() => open('open')} aria-label={t('Back')}>←</button>
    <div>
      <p class="title" role="heading" aria-level="1">{title}</p>
      <p>{#if daily}{here === today ? t('Today’s reading') : new Date(`${here}T12:00:00`).toLocaleDateString(lang.code, { weekday: 'long', day: 'numeric', month: 'long' })}{:else}{t('Open to everyone, any time')}{/if}{#if (talk?.here ?? 1) > 1}<span class="now">{t('{n} here now', { n: talk!.here })}</span>{/if}</p>
    </div>
    <button class="round" onclick={shareRoom} aria-label={t('Share')}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3 M7.5 7.5L12 3l4.5 4.5 M5 12v8h14v-8" /></svg></button>
  </header>

  <div class="scroll" bind:this={list} onscroll={() => below && nearEnd() && (below = 0)}>
    <div class="col">
      {#if now}
        <nav class="days" aria-label={t('Other days')}>
          {#if here > FIRST_DAY}<button onclick={() => open(`open-${shift(here, -1)}`)}>← {reading(shift(here, -1)).name}</button>{/if}
          {#if here < today}<button class="next" onclick={() => open(`open-${shift(here, 1)}`)}>{reading(shift(here, 1)).name} →</button>{/if}
        </nav>
        <section class="chapter">
          {#if verses}
            <div class="words">{#each verses as v, i (i)}<p>{#if v.heading}<strong>{v.heading}</strong>{/if}<sup>{v.label}</sup>{v.english.replace(/\s+/g, ' ')}</p>{/each}</div>
          {/if}
          <div class="acts">
            <button class="go" onclick={openChapter} aria-expanded={!!verses}>{verses ? t('Close the chapter') : t('Read {name} here', { name: now.name })}</button>
            {#if talk?.iRead}<span class="ok">{t('You have read it')}</span>{:else}<button class="ghost" disabled={!talk?.loaded} onclick={() => talk?.readIt()}>{t('I have read it')}</button>{/if}
          </div>
          <div class="readline">
            {#if now.book}<button class="link" onclick={() => now?.book && go({ book: now.book.id, chapter: now.chapter })}>{t('Open it in my Bible')}</button>{/if}
            {#if (talk?.read ?? 0) > 1}<span>{t('{n} people have read it', { n: talk!.read })}</span>{/if}
          </div>
        </section>
        {#if prompt}<p class="prompt">{t(prompt)}</p>{/if}
      {:else if names}<p class="prompt">{t(names[1])}</p>{/if}

      {#if talk?.more}<button class="ghost small mid" onclick={earlier}>{t('Earlier messages')}</button>{/if}
      <ol aria-live="polite">
        {#each talk?.posts ?? [] as p, i (p.n)}
          {@const above = talk!.posts[i - 1]}
          {@const same = !!above && above.from.id === p.from.id && p.at - above.at < 300_000 && p.n !== firstNew && !p.re}
          {#if p.n === firstNew}<li class="newline"><span>{t('New since you were here')}</span></li>{/if}
          <li class="post" class:same class:fresh={talk!.fresh.has(p.n)}>
            {#if !same}<span class="av" style="--c: {COLOURS[p.from.colour] ?? COLOURS[0]}" aria-hidden="true">{initial(p.from.name)}</span>{/if}
            <div class="body">
              {#if !same}<p class="who"><strong>{p.mine ? t('You') : p.from.name}</strong> <time>{when(p.at)}</time></p>{/if}
              {#if p.re}<p class="re"><b>{p.re.name}</b> {p.re.text}</p>{/if}
              <p class="text">{#each parts(p.text) as part, k (k)}{#if part.place}<button class="ref" onclick={() => part.place && go(part.place)}>{part.text}</button>{:else}{part.text}{/if}{/each}</p>
              <p class="under">
                <button class:on={p.iAmen} aria-pressed={p.iAmen} onclick={() => (signedIn ? talk?.amen(p) : openAccount())}>{t('Amen')}{p.amens ? ` ${p.amens}` : ''}</button>
                {#if signedIn}
                  <button onclick={() => answer(p)}>{t('Answer')}</button>
                  <button onclick={() => { picked = p; reason = ''; pickOpen = true; }} aria-label={t('Message from {name}. Tap for more.', { name: p.mine ? t('You') : p.from.name })}>⋯</button>
                {/if}
              </p>
            </div>
          </li>
        {/each}
        {#each talk?.waiting ?? [] as w (w.key)}
          <li class="post wait">
            <span class="av" style="--c: {COLOURS[accountState.info?.account.colour ?? 0]}" aria-hidden="true">{initial(accountState.info?.account.name ?? '')}</span>
            <div class="body">
              <p class="who"><strong>{t('You')}</strong></p>
              {#if w.re}<p class="re"><b>{w.re.name}</b> {w.re.text}</p>{/if}
              <p class="text">{w.text}</p>
              {#if w.failed}<p class="bad" role="alert">{t(w.failed)}</p><p class="under"><button onclick={() => talk?.retryOne(w.key)}>{t('Try again')}</button><button onclick={() => { text = w.text; talk?.dropOne(w.key); }}>{t('Change it')}</button><button onclick={() => talk?.dropOne(w.key)}>{t('Remove')}</button></p>
              {:else}<p class="under"><span>{!talk?.online ? t('Goes as soon as you are online') : t('Sending…')}</span></p>{/if}
            </div>
          </li>
        {/each}
      </ol>
      {#if talk?.problem}<p class="bad" role="alert">{t(talk.problem)} <button class="ghost small" onclick={() => talk?.pull(true)}>{t('Try again')}</button></p>
      {:else if !talk?.loaded}<p class="quiet">{t('Loading…')}</p>
      {:else if !talk.posts.length && !talk.waiting.length}<p class="quiet">{t('Nobody has written here yet. Yours can be the first, and it will be here for the next person.')}</p>{/if}
      {#if help}<UrgentHelp />{/if}
    </div>
  </div>

  <footer>
    {#if below}<button class="jump" onclick={() => toEnd()}>{t('{n} new below', { n: below })} ↓</button>{/if}
    <div class="col">
      {#if note}<p class="note" role="status">{note}</p>{/if}
      {#if signedIn}
        {#if re}<p class="replying"><span><b>{re.from.name}</b> {re.text}</span><button onclick={() => (re = null)} aria-label={t('Cancel')}>✕</button></p>{/if}
        <form onsubmit={submit}>
          <textarea bind:this={writer} bind:value={text} rows="1" maxlength={LONGEST} placeholder={re ? t('Answer {name}', { name: re.from.name }) : here === 'prayer' ? t('What should they pray for?') : t('Write to everyone')} aria-label={t('Write to everyone')} onkeydown={keys}></textarea>
          <button class="go send" disabled={!text.trim() || !talk?.loaded} aria-label={t('Send')}>↑</button>
        </form>
        {#if talk?.loaded && !talk.posts.some((p) => p.mine)}<p class="small-print">{t('Anyone can read this room, without an account. Your name stands beside what you write.')}</p>{/if}
      {:else if accountState.status !== 'unknown'}
        <button class="go wide" onclick={openAccount}>{t('Sign in to write')}</button>
        <p class="small-print">{t('Reading needs no account.')}</p>
      {/if}
    </div>
  </footer>

  <Sheet bind:open={pickOpen} label={t('Message')}>
    {#if picked}
      {@const p = picked}
      <div class="pick">
        <p class="quote">{p.text}</p>
        {#if p.mine}
          <button class="ghost" onclick={() => confirm(t('Take this message back? No one will see it any more.')) && act(() => talk!.remove(p))}>{t('Take back')}</button>
        {:else}
          <form onsubmit={(e) => { e.preventDefault(); void act(() => talk!.report(p, reason), t('Thank you. The report was sent.')); }}>
            <label><span>{t('Report this message')}</span><input bind:value={reason} maxlength="300" placeholder={t('What is wrong with it?')} /></label>
            <button class="ghost">{t('Report')}</button>
          </form>
          <button class="ghost" onclick={() => confirm(t('Block {name}? You will not see each other’s messages any more.', { name: p.from.name })) && act(() => talk!.block(p))}>{t('Block {name}', { name: p.from.name })}</button>
          {#if talk?.admin}
            <button class="ghost" onclick={() => confirm(t('Remove this message for everyone?')) && act(() => talk!.remove(p))}>{t('Remove for everyone')}</button>
            <button class="ghost" onclick={() => confirm(t('Stop {name} from writing in the open rooms, and remove all they wrote there?', { name: p.from.name })) && act(() => talk!.stop(p))}>{t('Stop {name} from writing here', { name: p.from.name })}</button>
          {/if}
        {/if}
        <button class="ghost" onclick={() => (pickOpen = false)}>{t('Close')}</button>
      </div>
    {/if}
  </Sheet>
</dialog>

<style>
  .talk { position: fixed; inset: 0; width: 100%; height: 100dvh; max-width: none; max-height: none; margin: 0; padding: 0; border: 0; grid-template-rows: auto minmax(0, 1fr) auto; background: var(--base); color: var(--text); }
  .talk:focus-visible { outline: none; }
  .talk[open] { display: grid; animation: rise 300ms cubic-bezier(0.22, 1, 0.36, 1); }
  @keyframes rise { from { opacity: 0; transform: translateY(20px); } }
  header { display: flex; align-items: center; gap: 12px; padding: max(env(safe-area-inset-top), 10px) 14px 10px; border-bottom: 1px solid var(--line); }
  header div { flex: 1; min-width: 0; }
  header .title { margin: 0; color: var(--text); overflow: hidden; font-family: var(--reading-font); font-size: 1.35rem; font-weight: 600; line-height: 1.15; letter-spacing: 0; text-overflow: ellipsis; white-space: nowrap; }
  header p { margin: 2px 0 0; color: var(--muted); font-size: 0.86rem; }
  .now { margin-inline-start: 10px; color: var(--accent); font-weight: 700; }
  .round { flex: none; display: grid; place-items: center; width: 44px; height: 44px; border: 1px solid var(--line); border-radius: 50%; background: none; color: var(--text); font-size: 1.15rem; cursor: pointer; }
  .round svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
  .scroll { overflow-y: auto; overscroll-behavior: contain; }
  .col { width: 100%; max-width: 680px; margin: 0 auto; padding: 0 16px; }
  .scroll .col { padding-block: 14px 20px; }
  .days { display: flex; justify-content: space-between; gap: 12px; }
  .days button { min-height: 44px; padding: 0; border: 0; background: none; color: var(--accent); font: inherit; font-size: 0.92rem; cursor: pointer; }
  .next { margin-inline-start: auto; }
  .chapter { padding: 4px 0 18px; border-bottom: 1px solid var(--line); }
  .words p { margin: 0 0 8px; font-family: var(--reading-font); font-size: 1.16rem; line-height: 1.6; text-wrap: pretty; }
  .words strong { display: block; margin: 20px 0 6px; font-weight: 600; }
  sup { margin-inline-end: 5px; color: var(--accent); font-size: 0.68em; }
  .acts, .readline { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-top: 10px; }
  .readline { margin-top: 4px; color: var(--muted); font-size: 0.92rem; }
  .link { min-height: 40px; padding: 0; border: 0; background: none; color: var(--accent); font: inherit; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
  .prompt { margin: 20px 0 6px; font-family: var(--reading-font); font-size: 1.4rem; line-height: 1.3; text-wrap: balance; }
  .mid { display: flex; margin: 12px auto; }
  ol { margin: 0; padding: 0; list-style: none; }
  .post { display: grid; grid-template-columns: 36px minmax(0, 1fr); gap: 12px; padding-top: 18px; }
  .post.same { padding-top: 2px; }
  .post .body { grid-column: 2; }
  .av { display: grid; place-items: center; width: 36px; height: 36px; border-radius: 50%; background: var(--c); color: #1a1408; font-weight: 800; }
  .body p { margin: 0; }
  .who time { margin-inline-start: 6px; color: var(--muted); font-size: 0.82rem; }
  .text { line-height: 1.5; white-space: pre-wrap; overflow-wrap: anywhere; }
  .ref { display: inline; padding: 0; border: 0; background: none; color: var(--accent); font: inherit; font-weight: 600; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
  .re { margin: 4px 0 6px !important; padding: 6px 12px; overflow: hidden; border-radius: 12px; background: var(--surface); color: var(--muted); font-size: 0.88rem; text-overflow: ellipsis; white-space: nowrap; }
  .under { display: flex; align-items: center; gap: 4px; margin-inline-start: -10px !important; color: var(--muted); font-size: 0.86rem; }
  .under button, .under span { min-height: 40px; padding: 0 10px; border: 0; border-radius: 999px; background: none; color: var(--muted); font: inherit; cursor: pointer; }
  .under span { display: inline-flex; align-items: center; }
  .under button.on { color: var(--accent); font-weight: 700; }
  .wait .text { opacity: 0.65; }
  .fresh { animation: come 360ms cubic-bezier(0.22, 1, 0.36, 1); }
  @keyframes come { from { opacity: 0; transform: translateY(10px); } }
  .newline { display: flex; align-items: center; gap: 12px; margin-top: 20px; color: var(--accent); font-size: 0.86rem; font-weight: 700; }
  .newline::before, .newline::after { content: ''; flex: 1; height: 1px; background: color-mix(in srgb, var(--accent) 45%, transparent); }
  .quiet { color: var(--muted); line-height: 1.5; }
  .ok { color: var(--accent); font-weight: 700; }
  .bad { color: #ff9b8a; }
  footer { position: relative; padding: 10px 0 max(env(safe-area-inset-bottom), 10px); border-top: 1px solid var(--line); background: var(--base); }
  form { display: flex; align-items: flex-end; gap: 8px; }
  textarea { flex: 1; min-width: 0; min-height: 48px; max-height: 9rem; field-sizing: content; padding: 12px 16px; resize: none; border: 1px solid var(--line); border-radius: 24px; background: var(--surface); color: var(--text); font: inherit; font-size: 1rem; line-height: 1.4; }
  textarea::placeholder { color: var(--muted); }
  .go, .ghost { min-height: 46px; padding: 0 20px; border-radius: 999px; font: inherit; font-weight: 700; cursor: pointer; }
  .go { border: 0; background: var(--accent); color: var(--base); }
  .ghost { border: 1px solid color-mix(in srgb, var(--text) 28%, transparent); background: none; color: var(--text); }
  .small { min-height: 40px; align-items: center; padding: 0 16px; font-size: 0.92rem; }
  .go:disabled, .ghost:disabled { opacity: 0.45; cursor: default; }
  .send { flex: none; width: 48px; height: 48px; padding: 0; font-size: 1.3rem; }
  .wide { width: 100%; }
  .small-print { margin: 8px 0 0; color: var(--muted); font-size: 0.84rem; line-height: 1.4; text-align: center; }
  .note { margin: 0 0 8px; font-size: 0.92rem; }
  .replying { display: flex; align-items: center; gap: 8px; margin: 0 0 6px; color: var(--muted); font-size: 0.88rem; }
  .replying span { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .replying button { width: 40px; height: 40px; border: 0; background: none; color: var(--text); cursor: pointer; }
  .jump { position: absolute; inset-inline-start: 50%; bottom: calc(100% + 12px); transform: translateX(-50%); min-height: 42px; padding: 0 18px; border: 0; border-radius: 999px; background: var(--accent); color: var(--base); font: inherit; font-weight: 700; box-shadow: 0 8px 24px -8px #000; cursor: pointer; }
  .pick, .pick form { display: grid; gap: 12px; }
  .pick { padding: 4px 2px 8px; }
  .pick label { display: grid; gap: 6px; color: var(--muted); font-size: 0.9rem; }
  .pick input { min-height: 46px; padding: 10px 14px; border: 1px solid var(--line); border-radius: 14px; background: var(--surface); color: var(--text); font: inherit; }
  .quote { max-height: 30vh; margin: 0; padding: 12px 14px; overflow: auto; border-radius: 12px; background: var(--surface); white-space: pre-wrap; overflow-wrap: anywhere; }
  .still, .still .fresh { animation: none !important; }
</style>
