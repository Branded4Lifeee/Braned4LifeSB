<script lang="ts">
  // Siege, the Bible teacher: a full screen on phones, a panel on the right on
  // wide screens. Answers come from worker/siege; every verse it cites is a chip
  // that opens the real text from this site's own Bible.
  import { t, lang } from '../i18n/index.svelte';
  import { tick } from 'svelte';
  import type { Book } from '../data';
  import type { Place } from '../settings.svelte';
  import UrgentHelp from '../UrgentHelp.svelte';
  import { siege, ask, retry, newConversation, deleteConversation, deleteAll, saveSettings, loadMemories, forgetMemory, forgetAllMemories, answerProposal, TRADITION_NAMES, type Said } from './siege.svelte';
  import { blocks, plainText, parseToken, tokenName } from './answer';
  import Answer from './Answer.svelte';
  import SermonPlanner from './SermonPlanner.svelte';
  import SiegeTools, { TOOLS, type Tool } from './SiegeTools.svelte';
  import Brain from './Brain.svelte';
  import { stageOf, type Stage } from './brain';
  import Weigh from './studio/Weigh.svelte';
  import Spar from './studio/Spar.svelte';
  import Courses from './studio/Courses.svelte';
  import Listen from './sermon/Listen.svelte';
  import See from './more/See.svelte';
  import Study from './more/Study.svelte';
  import Other from './more/Other.svelte';
  import SendTo from './SendTo.svelte';
  import { askKey, asked, loadAsks } from './person.svelte';
  import { RE_NAMES } from '../messages.svelte';
  import Map_ from './map/Map.svelte';
  import { dueNow } from './more/study';
  import { fromOutside } from './more/library';
  import { settings as appSettings } from '../settings.svelte';
  import Talk from './voice/Talk.svelte';
  import { canVoice, hushSiege, lookForVoice, removeVoice, sayPieces, unlockSound, voice, voiceMB } from './voice/voice.svelte';
  import { canHear } from './voice/ear';
  import { lookups } from './voice/lookups';
  import { howTo } from '../guide/howto';
  import { g, helpFor } from '../guide/guide.svelte';
  import { PAGES } from '../menu';
  import { pieces } from './voice/spoken';

  let { books, country = null, go, openAccount, openSermon, pinIt, handOn, showPage }: { showPage?: (view: string) => void; books: Book[]; country?: string | null; go: (p: Place) => void; openAccount: () => void; openSermon: (id: string) => void; pinIt?: (pin: { k: 'siege'; t: string; s: string }) => void; /** An answer's words, to record or to print. */ handOn?: (text: string) => void } = $props();

  let view: 'chat' | 'history' | 'settings' | 'sermon' | 'tool' | 'talk' | 'weigh' | 'spar' | 'course' | 'listen' | 'see' | 'study' | 'map' = $state('chat');
  /** The answer whose second language is open. */
  let other: number | null = $state(null);
  const due = $derived(siege.open && siege.settings.study ? dueNow(siege.conversations, Date.now()).length : 0);
  /** Kids mode keeps to asking and talking. */
  const kids = $derived(appSettings.kids);
  function show(id: string) {
    siege.current = id;
    siege.from = null;
    view = 'chat';
  }
  /** The answer being sent to someone. */
  let sending: number | null = $state(null);
  $effect(() => {
    if (siege.open && siege.signedIn) void loadAsks();
  });
  let tool: Tool = $state('four');
  let draft = $state('');
  /** A question about the app itself, and the page that answers it. */
  let how = $state<{ view: string; asked: string } | null>(null);
  let list: HTMLElement | undefined = $state();
  let input: HTMLTextAreaElement | undefined = $state();
  let copied: number | null = $state(null);

  const byCode = $derived(new Map(books.map((b) => [b.code, b])));
  const conversation = $derived(siege.conversations.find((c) => c.id === siege.current) ?? null);

  // The brain lights by what Siege is doing, and glows all over for a moment
  // when an answer is finished.
  let flash = $state(false);
  let wasBusy = false;
  $effect(() => {
    const busy = siege.busy;
    if (wasBusy && !busy && !siege.error) {
      flash = true;
      setTimeout(() => (flash = false), 1400);
    }
    wasBusy = busy;
  });
  const stage: Stage = $derived(siege.busy ? stageOf(siege.status?.text, !!siege.partial) : flash ? 'done' : 'idle');
  const brainSize = $derived(siege.busy && !siege.partial ? 'full' : !conversation ? 'large' : siege.busy ? 'medium' : 'small');

  const nameOf = (tok: string) => tokenName(tok, byCode, t('Psalm'));

  function openInReader(tok: string) {
    const p = parseToken(tok);
    const b = p && byCode.get(p.code);
    if (!p || !b) return;
    go(p.v1 ? { book: b.id, chapter: p.c1, verse: p.v1 } : { book: b.id, chapter: p.c1 });
    if (!matchMedia('(min-width: 1000px)').matches) siege.open = false;
  }

  async function send(text = draft, mode: 'ask' | 'deeper' = 'ask') {
    if (!text.trim() || siege.busy) return;
    const page = mode === 'ask' && !kids && showPage && how?.asked !== text ? howTo(text, t) : null;
    how = page ? { view: page, asked: text } : null;
    draft = '';
    if (how) return;
    view = 'chat';
    const going = ask(text, mode);
    await tick();
    list?.scrollTo({ top: list.scrollHeight, behavior: 'smooth' });
    await going;
    await tick();
    list?.scrollTo({ top: list.scrollHeight, behavior: 'smooth' });
  }

  async function copy(s: Said, i: number) {
    try {
      await navigator.clipboard.writeText(plainText(s.content, nameOf));
      copied = i;
      setTimeout(() => (copied = null), 1500);
    } catch {}
  }

  // Siege's own voice: fetched once, after the person says yes to its size.
  let wanted: { kind: 'say'; s: Said } | { kind: 'talk' } | null = $state(null);
  let mute = $state('');
  $effect(() => {
    if (siege.open) void lookForVoice();
    else {
      hushSiege();
      if (view === 'talk') view = 'chat';
    }
  });

  function wantVoice(w: NonNullable<typeof wanted>) {
    mute = '';
    unlockSound();
    if (!voice.kept) wanted = w;
    else useVoice(w);
  }
  function useVoice(w: NonNullable<typeof wanted>) {
    wanted = null;
    unlockSound();
    if (w.kind === 'talk') {
      hushSiege();
      view = 'talk';
    } else if (voice.saying === w.s.at) hushSiege();
    else
      sayPieces(w.s.at, pieces(w.s.content, lookups(byCode, nameOf))).catch(() => {
        mute = navigator.onLine ? t('Siege’s voice could not start on this device.') : t('Siege’s voice needs a connection the first time.');
      });
  }

  $effect(() => {
    if (!siege.open || !siege.talk) return;
    siege.talk = false;
    void lookForVoice().then(() => wantVoice({ kind: 'talk' }));
  });

  const starters = $derived(
    siege.from
      ? [t('Explain {ref}', { ref: siege.from.name }), t('What are the original words in {ref}?', { ref: siege.from.name }), t('How do different traditions read {ref}?', { ref: siege.from.name })]
      : [t('What does it mean that God is love?'), t('Who wrote the book of Hebrews?'), t('How can I pray when I feel far from God?')],
  );

  const errorText = $derived(
    siege.error === 'limit'
      ? siege.signedIn
        ? t('That is all the questions for today. Siege is back tomorrow.')
        : t('That is all the questions for today without an account. Sign in for more, or come back tomorrow.')
      : siege.error === 'locked'
        ? t('Sermon plans and Go deeper are for supporters. Everyone can still ask Siege questions.')
        : siege.error === 'resting'
        ? t('Siege is resting until tomorrow; everyone has used today’s free questions. The rest of the app works as usual.')
        : siege.error === 'offline'
          ? t('Siege needs a connection. Your saved answers still open, and the Bible works offline.')
          : siege.error === 'empty'
            ? t('Siege could not put an answer together. Try asking another way.')
            : siege.error
              ? t('Something went wrong. Try again in a moment.')
              : '',
  );

  $effect(() => {
    if (siege.open && view === 'chat') void tick().then(() => input?.focus({ preventScroll: true }));
  });

  const when = (ms: number) => new Date(ms).toLocaleDateString(lang.code, { day: 'numeric', month: 'short' });
  let online = $state(typeof navigator === 'undefined' ? true : navigator.onLine);
  $effect(() => {
    const on = () => (online = true);
    const off = () => (online = false);
    addEventListener('online', on);
    addEventListener('offline', off);
    return () => {
      removeEventListener('online', on);
      removeEventListener('offline', off);
    };
  });
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && siege.open && (siege.open = false)} />

{#if siege.open}
  <section class="siege" aria-label={t('Siege')}>
    <header>
      <svg class="mark" viewBox="0 0 32 32" aria-hidden="true"><path d="M4 22c4-2 8-2 12 1 4-3 8-3 12-1v4c-4-2-8-2-12 1-4-3-8-3-12-1z" fill="var(--accent)" /><path d="M16 4c3 4 5 6 5 9a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3-1-3 0-6 1-8z" fill="var(--glow, var(--accent))" /></svg>
      <h2>{t('Siege')}</h2>
      <button class="tool" class:on={view === 'history'} onclick={() => (view = view === 'history' ? 'chat' : 'history')} aria-pressed={view === 'history'}>{t('History')}</button>
      <button class="tool" class:on={view === 'settings'} onclick={() => (view = view === 'settings' ? 'chat' : 'settings')} aria-pressed={view === 'settings'} aria-label={t('Siege settings')}>
        <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true"><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" /></svg>
      </button>
      <button class="tool" onclick={() => (siege.open = false)} aria-label={t('Close')}>×</button>
    </header>

    {#if view === 'sermon'}
      <SermonPlanner {nameOf} {byCode} open={openInReader} {openAccount} {openSermon} close={() => (siege.open = false)} />
    {:else if view === 'talk'}
      <Talk {byCode} {nameOf} {country} {errorText} close={() => (view = 'chat')} />
    {:else if view === 'weigh'}
      <Weigh {byCode} {nameOf} {country} argue={() => (view = 'spar')} open={openInReader} back={() => (view = 'chat')} talkOver={(q) => { newConversation(); void send(q); }} />
    {:else if view === 'spar'}
      <Spar {byCode} {nameOf} {country} open={openInReader} back={() => (view = 'chat')} />
    {:else if view === 'course'}
      <Courses {byCode} {nameOf} {country} open={openInReader} back={() => (view = 'chat')} />
    {:else if view === 'listen'}
      <Listen {byCode} {nameOf} open={openInReader} openSermon={(id) => { siege.open = false; openSermon(id); }} back={() => (view = 'chat')} />
    {:else if view === 'see'}
      <See {byCode} {nameOf} open={openInReader} back={() => (view = 'chat')} talkOver={(q) => { newConversation(); void send(q); }} />
    {:else if view === 'study'}
      <Study {byCode} {nameOf} open={openInReader} back={() => (view = 'chat')} {show} />
    {:else if view === 'map'}
      <Map_ {nameOf} back={() => (view = 'chat')} {show} begin={() => { newConversation(); view = 'chat'; }} />
    {:else if view === 'tool'}
      <SiegeTools {tool} about={siege.from?.name ?? ''} busy={siege.busy} send={(text) => { newConversation(); void send(text); }} back={() => (view = 'chat')} />
    {:else if view === 'history'}
      <div class="scroll">
        <button class="newchat" onclick={() => { newConversation(); view = 'chat'; }}>{t('New conversation')}</button>
        {#if !kids}<button class="newchat" onclick={() => (view = 'sermon')}>{t('Plan a sermon')}</button>{/if}
        {#if siege.conversations.length}<button class="newchat" onclick={() => (view = 'map')}>{t('Your map')}</button>{/if}
        {#if siege.conversations.length}
          <ul class="history">
            {#each siege.conversations as c (c.id)}
              <li>
                <button class="open" onclick={() => { siege.current = c.id; siege.from = null; view = 'chat'; }}>
                  <span>{c.title}</span><small>{#if c.said.some((s) => asked.byKey[askKey(c.id, s.at)]?.some((a) => a.replies.length))}<b class="kind">{t('Someone replied')}</b> · {/if}{#if c.said[0]?.sermon}<b class="kind">{t('Plan a sermon')}</b> · {/if}{when(c.at)}</small>
                </button>
                <button class="del" onclick={() => deleteConversation(c.id)} aria-label={t('Delete “{title}”', { title: c.title })}>×</button>
              </li>
            {/each}
          </ul>
          <button class="link" onclick={deleteAll}>{t('Delete all conversations')}</button>
        {:else}
          <p class="quiet">{t('No conversations yet.')}</p>
        {/if}
        <p class="quiet small">{siege.signedIn ? t('Conversations are kept in your account, so they open on every device where you sign in.') : t('Conversations are kept on this device only.')}</p>
      </div>
    {:else if view === 'settings'}
      <div class="scroll">
        <label class="field">
          <span>{t('Your church tradition')}</span>
          <select bind:value={siege.settings.tradition} onchange={saveSettings}>
            <option value={null}>{t('Not set: show every view')}</option>
            {#each TRADITION_NAMES as [k, name]}<option value={k}>{t(name)}</option>{/each}
          </select>
          <small>{t('Siege still shows where other Christians read things differently.')}</small>
        </label>
        <label class="field">
          <span>{t('Answer length')}</span>
          <select bind:value={siege.settings.length} onchange={saveSettings}>
            <option value="short">{t('Short')}</option>
            <option value="normal">{t('Normal')}</option>
            <option value="long">{t('Long')}</option>
          </select>
        </label>
        <label class="field">
          <span>{t('Books Siege may use')}</span>
          <select bind:value={siege.settings.library} onchange={saveSettings}>
            <option value="bible">{t('The 66 books')}</option>
            <option value="apocrypha">{t('The 66 books and the Apocrypha')}</option>
            <option value="all">{t('The whole library, 232 books')}</option>
          </select>
          <small>{t('The whole library adds old writings such as Enoch, Josephus and the early church. Siege says what kind of book each one is.')}</small>
        </label>
        <label class="toggle">
          <input type="checkbox" bind:checked={siege.settings.study} onchange={saveSettings} />
          <span>{t('Ask me again about what I studied')}<small>{t('Some answers leave one question. It comes back the next day, then less and less often.')}</small></span>
        </label>
        {#if siege.signedIn}
          <label class="toggle">
            <input type="checkbox" bind:checked={siege.settings.memory} onchange={saveSettings} />
            <span>{t('Let Siege remember things')}<small>{t('Siege may ask to keep short facts, like your church role or what you are studying. Nothing is kept unless you tap Keep.')}</small></span>
          </label>
          <section class="memories" aria-label={t('What Siege remembers')}>
            <h3>{t('What Siege remembers')}</h3>
            {#await siege.memories ?? loadMemories()}
              <p class="quiet small">{t('Loading…')}</p>
            {:then}
              {#if siege.memories?.length}
                <ul>
                  {#each siege.memories as m (m.id)}
                    <li><span>{m.text}</span><button class="del" onclick={() => forgetMemory(m.id)} aria-label={t('Forget “{title}”', { title: m.text })}>×</button></li>
                  {/each}
                </ul>
                <button class="link" onclick={forgetAllMemories}>{t('Forget everything')}</button>
              {:else}
                <p class="quiet small">{t('Nothing yet.')}</p>
              {/if}
            {/await}
          </section>
        {/if}
        {#if voice.kept}
          <p class="quiet small">{t('Siege’s voice is kept on this device ({mb} MB).', { mb: voiceMB() })} <button class="link" onclick={removeVoice}>{t('Remove it')}</button></p>
        {/if}
        <p class="quiet small">{t('Siege is an AI trained on the Bible, made only for this app. It can still make mistakes, so check the verses and talk with your pastor.')}</p>
        <p class="quiet small">{siege.signedIn ? t('Your conversations and the facts you keep are stored in your account until you delete them. Deleting your account removes them.') : t('What you ask is sent to answer it and is not stored on the server. Only a count of questions is kept, for fair use.')}</p>
      </div>
    {:else}
      <Brain {stage} fired={siege.fired} size={brainSize} />
      <div class="scroll" bind:this={list} aria-live="polite">
        {#if !conversation}
          <div class="welcome">
            <p class="tag">{t('An AI trained on the Bible, made only for Branded 4 Life.')}</p>
            <p class="lede">{t('I’m Siege. I can open any passage with you, explain the original words, compare what different Christians believe, or help you think something through.')}</p>
            {#if siege.from}<p class="quiet">{t('About {ref}', { ref: siege.from.name })}</p>{/if}
            {#if !online}<p class="litebar"><i aria-hidden="true"></i>{t('Offline. Siege lite answers from the Bible and study notes on this device.')}</p>{/if}
            {#if online && canVoice() && canHear()}
              <button class="plan speak" onclick={() => wantVoice({ kind: 'talk' })}>
                <strong>{t('Talk with Siege')}</strong>
                <span>{t('Ask out loud and hear Siege answer in its own voice.')}</span>
              </button>
            {/if}
            {#if due && !kids}
              <button class="plan again" onclick={() => (view = 'study')}>
                <strong>{due === 1 ? t('1 thing to remember today') : t('{n} things to remember today', { n: due })}</strong>
                <span>{t('From what you studied with Siege')}</span>
              </button>
            {/if}
            <div class="starters">
              {#each starters as s}<button onclick={() => send(s)}>{s}</button>{/each}
            </div>
            {#if !kids}
            <button class="plan" onclick={() => (view = 'sermon')}>
              <strong>{t('Plan a sermon')}</strong>
              <span>{t('Siege studies the passage and drafts a full plan you can save to your sermon notes.')}</span>
            </button>
            {#if online}
              <div class="studios">
                <button class="course" onclick={() => (view = 'course')}><strong>{t('Build me a course')}</strong><span>{t('A lesson a day, and a test at the end')}</span></button>
                <button class="weigh" onclick={() => (view = 'weigh')}><strong>{t('Weigh it in Scripture')}</strong><span>{t('Both views, with their verses')}</span></button>
                <button class="spar" onclick={() => (view = 'spar')}><strong>{t('Argue with me')}</strong><span>{t('Practice against a skeptic')}</span></button>
                <button class="see" onclick={() => (view = 'see')}><strong>{t('Which verse is this?')}</strong><span>{t('Show Siege a sign, a tattoo or a page')}</span></button>
                <button class="listen" onclick={() => (view = 'listen')}><strong>{t('Listen to a sermon with me')}</strong><span>{t('Your notes, made as it is preached')}</span></button>
                <button class="map" onclick={() => (view = 'map')}><strong>{t('Your map')}</strong><span>{t('Everything you have asked, grown into a mind')}</span></button>
              </div>
            {/if}
            <div class="tools">
              {#each TOOLS as x (x.id)}<button class="plan" onclick={() => ((tool = x.id), (view = 'tool'))}><strong>{t(x.title)}</strong><span>{t(x.under)}</span></button>{/each}
            </div>
            {/if}
          </div>
        {:else}
          {#each conversation.said as s, i (s.at + s.role)}
            {#if s.role === 'user'}
              <p class="me">{#if s.sermon}<b class="kind">{t('Plan a sermon')}</b><br />{/if}{s.content}</p>
            {:else}
              {#if s.crisis}<UrgentHelp {country} />{/if}
              <article class="answer" class:lite={s.lite}>
                {#if s.lite}<p class="litetag"><i aria-hidden="true"></i>{t('Siege lite, offline')}</p>{/if}
                <Answer text={s.content} {nameOf} {byCode} open={openInReader} />
                {#each s.proposals ?? [] as p (p.id)}
                  <div class="keep" role="group" aria-label={t('Siege would like to remember')}>
                    <span>{t('Siege would like to remember:')} <em>{p.text}</em></span>
                    {#if p.state === 'kept'}<small>{t('Kept. You can see it in Siege settings.')}</small>
                    {:else if p.state === 'dropped'}<small>{t('Not kept.')}</small>
                    {:else}
                      <div><button class="yes" onclick={() => answerProposal(s, p.id, true)}>{t('Keep')}</button><button onclick={() => answerProposal(s, p.id, false)}>{t('No thanks')}</button></div>
                    {/if}
                  </div>
                {/each}
                {#each fromOutside(s.refs ?? [], byCode) as x (x.kind)}
                  <p class="outside"><b>{x.names.join(', ')}</b> {t(x.kind)}</p>
                {/each}
                {#if s.credits?.length}<p class="credits">{s.credits.join(' · ')}</p>{/if}
                {#if s.next?.length && i === conversation.said.length - 1 && !siege.busy}
                  <div class="next" role="group" aria-label={t('Ask next')}>
                    {#each s.next as q, k (q)}
                      <button style="--k:{k}" onclick={() => send(q)}><span>{q}</span><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6" /></svg></button>
                    {/each}
                  </div>
                {/if}
                {#if other === s.at}<Other {s} {nameOf} {byCode} open={openInReader} close={() => (other = null)} />{/if}
                {#each asked.byKey[askKey(conversation.id, s.at)] ?? [] as a (a.convo + a.at)}
                  {#each a.replies as r (r.at)}<blockquote class="person"><p>{#if r.kind}<b>{t(RE_NAMES[r.kind])}</b>{/if}{#if !r.kind || r.kind !== 'agree'} {r.text}{/if}</p><cite>{r.from} · {when(r.at)}</cite></blockquote>
                  {:else}<p class="quiet small">{t('Sent. What they say will be pinned here.')}</p>{/each}
                {/each}
                {#if sending === s.at}<SendTo {s} {nameOf} question={conversation.said[i - 1]?.content ?? conversation.title} key={askKey(conversation.id, s.at)} {openAccount} close={() => (sending = null)} />{/if}
                <div class="after">
                  {#if canVoice()}<button onclick={() => wantVoice({ kind: 'say', s })} aria-pressed={voice.saying === s.at}>{voice.saying !== s.at ? t('Listen') : voice.heard ? t('Stop') : voice.state === 'fetching' ? t('Getting the voice, {n}%', { n: Math.round(voice.got * 100) }) : t('Getting ready…')}</button>{/if}
                  <button onclick={() => copy(s, i)}>{copied === i ? t('Copied') : t('Copy')}</button>
                  {#if !kids && pinIt}<button onclick={() => { const from = conversation; siege.open = false; pinIt({ k: 'siege', t: from.said[i - 1]?.content ?? from.title, s: plainText(s.content, nameOf) }); }}>{t('Pin to wall')}</button>{/if}
                  {#if !kids && handOn}<button onclick={() => { siege.open = false; handOn(plainText(s.content, nameOf)); }}>{t('Record or print it')}</button>{/if}
                  {#if !kids && sending !== s.at}<button onclick={() => (sending = s.at)}>{t('Ask a real person')}</button>{/if}
                  {#if !s.lite && other !== s.at}<button onclick={() => (other = s.at)}>{t('Another language')}</button>{/if}
                  {#if i === conversation.said.length - 1 && !siege.busy && siege.unlocked}<button onclick={() => send(t('Please go deeper.'), 'deeper')}>{t('Go deeper')}</button>{/if}
                </div>
              </article>
            {/if}
          {/each}
          {#if siege.busy}
            {#if siege.crisis}<UrgentHelp {country} />{/if}
            {#if siege.partial}
              <article class="answer partial">
                {#each blocks(siege.partial) as b}
                  {#if b.kind === 'quote'}<p class="chipline"><span class="chip">{nameOf(b.ref)}</span></p>{:else}<p>{#each b.parts as p}{#if p.t === 'text'}{p.s}{:else if p.t === 'ref'}<span class="chip">{nameOf(p.ref)}</span>{:else}<span class="chip">{p.strong}</span>{/if}{/each}</p>{/if}
                {/each}
              </article>
            {:else}
              <p class="status"><i></i>{siege.status ? t(siege.status.text, siege.status.values) : t('Thinking…')}</p>
            {/if}
          {/if}
          {#if siege.error}
            <p class="error" role="alert">{errorText}
              {#if siege.error === 'server' || siege.error === 'empty' || siege.error === 'offline'}<button class="link" onclick={retry}>{t('Try again')}</button>{/if}
            </p>
          {/if}
          {#if conversation.said.length <= 2}<p class="quiet small">{t('Siege is an AI trained on the Bible, made only for this app. It can still make mistakes, so check the verses and talk with your pastor.')}</p>{/if}
        {/if}
        {#if !conversation && siege.error}<p class="error" role="alert">{errorText}</p>{/if}
      </div>
      {#if wanted}
        <div class="getvoice" role="group" aria-label={t('Siege’s voice')}>
          <p><strong>{t('Get Siege’s voice?')}</strong> {t('A one-time download of {mb} MB. After that Siege speaks on this device.', { mb: voiceMB() })}</p>
          <div><button class="yes" onclick={() => useVoice(wanted!)}>{t('Get the voice')}</button><button onclick={() => (wanted = null)}>{t('Not now')}</button></div>
        </div>
      {/if}
      {#if mute}<p class="quiet small mute" role="alert">{mute}</p>{/if}
      {#if how}
        {@const lines = helpFor(how.view)}
        <div class="getvoice" role="status">
          <p><strong>{t(PAGES.find((p) => p.view === how?.view)?.title ?? '')}</strong> {lines ? g(lines[1]) : ''}</p>
          <div><button class="yes" onclick={() => { const v = how!.view; how = null; if (!matchMedia('(min-width: 1000px)').matches) siege.open = false; showPage?.(v); }}>{t('Show me')}</button><button onclick={() => send(how!.asked)}>{t('Ask Siege instead')}</button></div>
        </div>
      {/if}
      <form class="ask" onsubmit={(e) => { e.preventDefault(); void send(); }}>
        <textarea
          bind:this={input}
          bind:value={draft}
          rows="1"
          maxlength="4000"
          placeholder={t('Ask Siege…')}
          aria-label={t('Ask Siege')}
          onkeydown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(); } }}
        ></textarea>
        <button type="submit" disabled={!draft.trim() || siege.busy} aria-label={t('Send')}>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6" /></svg>
        </button>
        {#if conversation && online && canVoice() && canHear()}
          <button type="button" class="mic" disabled={siege.busy} onclick={() => wantVoice({ kind: 'talk' })} aria-label={t('Talk with Siege')}>
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v4" /></svg>
          </button>
        {/if}
      </form>
      {#if siege.left}<p class="left">{siege.left.unlimited ? t('No daily limit') : t('{n} questions left today', { n: siege.left.asks })}{#if conversation}<button class="link" onclick={newConversation}>{t('New conversation')}</button>{/if}</p>{/if}
    {/if}
  </section>
{/if}

<style>
  .siege {
    position: fixed;
    inset: 0;
    z-index: 60;
    display: flex;
    flex-direction: column;
    background: var(--base, var(--bg));
    color: var(--text);
    padding-bottom: env(safe-area-inset-bottom, 0px);
    animation: rise var(--dur-calm) var(--ease-out) both;
  }
  @media (min-width: 1000px) {
    .siege {
      inset: 0 0 0 auto;
      width: 440px;
      border-left: 1px solid var(--line);
      box-shadow: -20px 0 60px -30px rgba(0, 0, 0, 0.5);
    }
  }
  @keyframes rise { from { opacity: 0; transform: translateY(12px); } }
  @media (prefers-reduced-motion: reduce) { .siege { animation: none; } }
  header { display: flex; align-items: center; gap: var(--space-2); padding: var(--space-3) var(--space-4); border-bottom: 1px solid color-mix(in srgb, var(--line) 60%, transparent); }
  header h2 { flex: 1; margin: 0; font-family: var(--heading-font, var(--reading-font)); font-weight: 500; font-size: 1.35rem; color: var(--accent); }
  .mark { width: 28px; height: 28px; }
  .tool { min-width: 44px; min-height: 44px; padding: 0 var(--space-3); border-radius: 999px; border: 1px solid transparent; background: none; color: var(--muted); font: inherit; font-size: 0.92rem; cursor: pointer; }
  .tool:hover, .tool.on { color: var(--text); border-color: var(--line); }
  .tool svg { fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; }
  .scroll { flex: 1; overflow-y: auto; padding: var(--space-4); display: flex; flex-direction: column; gap: var(--space-3); }
  .welcome .tag { margin: 0 0 var(--space-2); font-family: var(--ui-font); font-size: 0.72rem; letter-spacing: 0.16em; text-transform: uppercase; color: var(--accent); }
  .welcome .lede { font-family: var(--reading-font); font-size: 1.15rem; line-height: 1.6; }
  .tools { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-2); margin-top: var(--space-2); }
  .tools .plan { width: 100%; margin: 0; align-content: start; }
  .starters { display: flex; flex-direction: column; gap: var(--space-2); margin-top: var(--space-3); }
  .starters button { text-align: left; min-height: 44px; padding: var(--space-2) var(--space-4); border-radius: var(--radius); border: 1px solid var(--line); background: color-mix(in srgb, var(--surface) 60%, transparent); color: var(--text); font: inherit; cursor: pointer; }
  .starters button:hover { border-color: var(--accent); }
  .plan { display: grid; gap: 4px; margin-top: var(--space-4); padding: var(--space-3) var(--space-4); text-align: left; border-radius: var(--radius); border: 1px solid color-mix(in srgb, var(--accent) 50%, transparent); background: color-mix(in srgb, var(--accent) 10%, transparent); color: var(--text); font: inherit; cursor: pointer; }
  .plan.speak { width: 100%; }
  .studios { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-2); margin-top: var(--space-4); }
  .studios button { --c: var(--accent); display: grid; align-content: end; gap: 4px; min-height: 124px; padding: var(--space-4); text-align: left; border: 0; border-radius: 22px; background: radial-gradient(120% 130% at 100% 0%, color-mix(in srgb, var(--c) 52%, transparent), color-mix(in srgb, var(--c) 10%, var(--surface)) 62%); color: var(--text); font: inherit; cursor: pointer; transition: transform 160ms var(--ease-out); }
  .studios button:active { transform: scale(0.98); }
  .studios .course { grid-column: 1 / -1; }
  .studios .weigh { --c: #7fb8e6; }
  .studios .spar { --c: #e0705c; }
  .studios .see { --c: #5fc9a8; }
  .studios .listen { --c: #c98cf0; }
  .studios .map { --c: #ffd750; grid-column: 1 / -1; }
  .plan.again { width: 100%; }
  .studios strong { font: 500 1.35rem / 1.15 var(--reading-font); }
  .studios span { color: color-mix(in srgb, var(--text) 78%, transparent); font-size: 0.9rem; }
  .plan strong { color: var(--accent); }
  .plan span { color: var(--muted); font-size: 0.9rem; }
  .me { align-self: flex-end; max-width: 85%; margin: 0; padding: var(--space-2) var(--space-3); border-radius: 16px 16px 4px 16px; background: color-mix(in srgb, var(--accent) 22%, var(--surface)); white-space: pre-wrap; }
  .answer { font-family: var(--reading-font); font-size: 1.02rem; line-height: 1.65; }
  .partial { opacity: 0.85; }
  .partial p { margin: 0 0 0.7em; }
  .chip { display: inline; padding: 0 0.45em; margin: 0 0.05em; border-radius: 999px; border: 1px solid color-mix(in srgb, var(--accent) 45%, transparent); background: color-mix(in srgb, var(--accent) 12%, transparent); color: var(--accent); font-family: var(--ui-font); font-size: 0.85em; line-height: 1.5; white-space: nowrap; cursor: pointer; }
  .credits { font-family: var(--ui-font); font-size: 0.78rem; color: var(--muted); }
  .next { display: flex; flex-direction: column; align-items: flex-start; gap: var(--space-2); margin: var(--space-2) 0 var(--space-3); }
  .next button { display: inline-flex; align-items: center; gap: 0.6em; max-width: 100%; min-height: 44px; padding: 0.5em 0.9em 0.5em 1.05em; border-radius: 22px; border: 1px solid color-mix(in srgb, var(--accent) 55%, transparent); background: linear-gradient(100deg, color-mix(in srgb, var(--accent) 16%, transparent), color-mix(in srgb, var(--accent) 4%, transparent)); color: var(--text); font: inherit; font-family: var(--ui-font); font-size: 0.92rem; line-height: 1.3; text-align: left; cursor: pointer; box-shadow: 0 0 0 0 color-mix(in srgb, var(--accent) 0%, transparent); transition: transform 160ms cubic-bezier(0.23, 1, 0.32, 1), border-color 160ms, box-shadow 220ms; animation: nextIn 420ms cubic-bezier(0.23, 1, 0.32, 1) both; animation-delay: calc(var(--k) * 70ms - var(--k) * var(--k) * 10ms); }
  .next button:first-child { border-color: var(--accent); }
  .next button svg { flex: none; fill: none; stroke: var(--accent); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; transition: transform 200ms cubic-bezier(0.23, 1, 0.32, 1); }
  @media (hover: hover) { .next button:hover { border-color: var(--accent); box-shadow: 0 6px 24px -10px color-mix(in srgb, var(--accent) 70%, transparent); } .next button:hover svg { transform: translateX(3px); } }
  .next button:active { transform: scale(0.97); }
  .next button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .litebar, .litetag { display: flex; align-items: center; gap: 8px; font-family: var(--ui-font); color: var(--accent); }
  .litebar { margin: 10px 0; padding: 10px 14px; border-radius: 14px; font-size: 0.88rem; border: 1px solid color-mix(in srgb, var(--accent) 35%, transparent); background: color-mix(in srgb, var(--accent) 8%, transparent); }
  .litetag { margin: 0 0 8px; font-size: 0.72rem; letter-spacing: 0.16em; text-transform: uppercase; }
  .litebar i, .litetag i { width: 7px; height: 7px; border-radius: 50%; background: var(--accent); box-shadow: 0 0 10px var(--accent); flex: none; animation: litePulse 2.4s ease-in-out infinite; }
  .answer.lite { border-left: 2px solid color-mix(in srgb, var(--accent) 50%, transparent); padding-left: 14px; }
  @keyframes litePulse { 50% { opacity: 0.35; } }
  @media (prefers-reduced-motion: reduce) { .litebar i, .litetag i { animation: none; } }
  @keyframes nextIn { from { opacity: 0; transform: translateY(10px) scale(0.96); } }
  @media (prefers-reduced-motion: reduce) { .next button { animation: none; transition: none; } }
  .outside { margin: 0 0 8px; padding: 10px 14px; border-radius: 14px; background: color-mix(in srgb, #c98cf0 14%, transparent); font-family: var(--ui-font); font-size: 0.86rem; line-height: 1.45; }
  .outside b { display: block; }
  .person { margin: 0 0 var(--space-3); padding: var(--space-3) var(--space-4); border-radius: 18px; background: color-mix(in srgb, var(--accent) 14%, var(--surface)); }
  .person p { margin: 0 0 4px; }
  .person b { color: var(--accent); }
  .person cite { font-style: normal; font-family: var(--ui-font); font-size: 0.82rem; color: var(--muted); }
  .after { display: flex; flex-wrap: wrap; gap: var(--space-2); }
  .after button { min-height: 36px; padding: 0 var(--space-3); border-radius: 999px; border: 1px solid var(--line); background: none; color: var(--muted); font: inherit; font-family: var(--ui-font); font-size: 0.85rem; cursor: pointer; }
  .after button:hover { color: var(--text); }
  .status { color: var(--muted); font-style: italic; font-size: 0.92rem; }
  .status i { display: inline-block; width: 7px; height: 7px; border-radius: 50%; background: var(--accent); margin-right: 0.6em; vertical-align: middle; animation: pulse 1.2s infinite; }
  @keyframes pulse { 50% { opacity: 0.25; } }
  @media (prefers-reduced-motion: reduce) { .status i { animation: none; } }
  .error { color: var(--text); padding: var(--space-3); border-radius: var(--radius); border: 1px solid color-mix(in srgb, var(--accent) 40%, transparent); }
  .quiet { color: var(--muted); }
  .small { font-size: 0.82rem; }
  .ask { display: flex; gap: var(--space-2); padding: var(--space-3) var(--space-4) var(--space-2); border-top: 1px solid color-mix(in srgb, var(--line) 60%, transparent); }
  textarea { flex: 1; min-height: 46px; max-height: 160px; resize: none; field-sizing: content; padding: 11px var(--space-4); border-radius: 23px; border: 1px solid var(--line); background: color-mix(in srgb, var(--surface) 70%, transparent); color: var(--text); font: inherit; font-size: 16px; }
  textarea:focus { outline: none; border-color: var(--accent); }
  .ask button { width: 46px; height: 46px; border-radius: 50%; border: none; background: var(--accent); color: var(--base, #000); cursor: pointer; }
  .ask button:disabled { opacity: 0.4; cursor: default; }
  .ask svg { fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
  .ask .mic { background: none; border: 1px solid var(--accent); color: var(--accent); }
  .getvoice { display: grid; gap: var(--space-2); margin: 0 var(--space-4); padding: var(--space-3) var(--space-4); border-radius: var(--radius); border: 1px solid color-mix(in srgb, var(--accent) 55%, transparent); background: color-mix(in srgb, var(--accent) 10%, var(--surface)); font-size: 0.92rem; }
  .getvoice p { margin: 0; line-height: 1.45; }
  .getvoice div { display: flex; gap: var(--space-2); }
  .getvoice button { min-height: 44px; padding: 0 var(--space-4); border-radius: 999px; border: 1px solid var(--line); background: none; color: var(--text); font: inherit; cursor: pointer; }
  .getvoice .yes { background: var(--accent); border-color: var(--accent); color: var(--base, #000); font-weight: 600; }
  .mute { margin: 0; padding: 0 var(--space-4) var(--space-2); }
  .left { display: flex; justify-content: space-between; margin: 0; padding: 0 var(--space-4) var(--space-2); font-size: 0.8rem; color: var(--muted); }
  .link { padding: 0; border: none; background: none; color: var(--accent); font: inherit; cursor: pointer; text-decoration: underline; text-underline-offset: 3px; }
  .newchat { min-height: 44px; border-radius: 999px; border: 1px solid var(--accent); background: none; color: var(--accent); font: inherit; cursor: pointer; }
  .history { list-style: none; margin: 0; padding: 0; }
  .history li { display: flex; border-bottom: 1px solid color-mix(in srgb, var(--line) 55%, transparent); }
  .history .open { flex: 1; display: grid; gap: 2px; min-height: 52px; padding: var(--space-2) 0; border: none; background: none; color: var(--text); font: inherit; text-align: left; cursor: pointer; }
  .history .open span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .history small { color: var(--muted); }
  .kind { color: var(--accent); font-weight: 600; }
  .history .del { width: 44px; border: none; background: none; color: var(--muted); font-size: 1.2rem; cursor: pointer; }
  .keep { display: grid; gap: var(--space-2); margin: 0 0 0.8em; padding: var(--space-3); border-radius: var(--radius); border: 1px dashed color-mix(in srgb, var(--accent) 50%, transparent); font-family: var(--ui-font); font-size: 0.9rem; }
  .keep div { display: flex; gap: var(--space-2); }
  .keep button { min-height: 36px; padding: 0 var(--space-4); border-radius: 999px; border: 1px solid var(--line); background: none; color: var(--text); font: inherit; cursor: pointer; }
  .keep .yes { background: var(--accent); border-color: var(--accent); color: var(--base, #000); font-weight: 600; }
  .keep small { color: var(--muted); }
  .toggle { display: flex; gap: var(--space-3); align-items: flex-start; cursor: pointer; }
  .toggle input { width: 22px; height: 22px; margin-top: 2px; accent-color: var(--accent); }
  .toggle span { display: grid; gap: 2px; font-weight: 600; }
  .toggle small { font-weight: 400; color: var(--muted); }
  .memories h3 { margin: 0 0 var(--space-2); font-size: 0.95rem; }
  .memories ul { list-style: none; margin: 0 0 var(--space-2); padding: 0; }
  .memories li { display: flex; align-items: center; justify-content: space-between; gap: var(--space-2); min-height: 44px; border-bottom: 1px solid color-mix(in srgb, var(--line) 55%, transparent); }
  .memories .del { width: 44px; height: 44px; border: none; background: none; color: var(--muted); font-size: 1.2rem; cursor: pointer; }
  .field { display: grid; gap: var(--space-1); }
  .field span { font-weight: 600; }
  .field small { color: var(--muted); }
  select { min-height: 44px; padding: 0 var(--space-3); border-radius: 10px; border: 1px solid var(--line); background: var(--surface); color: var(--text); font: inherit; font-size: 16px; }
</style>
