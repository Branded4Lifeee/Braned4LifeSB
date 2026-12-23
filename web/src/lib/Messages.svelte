<script lang="ts">
  // Messages: groups that stand on their own and private conversations
  // between accounts (notes/MESSAGING.md). The list of conversations, one open
  // conversation full screen, and the sheets to make or join a group, share
  // your message link, and run a group. Addresses:
  //   /messages                 the list
  //   /messages/<id>            a conversation
  //   /messages/join/<code>     a group's invite
  //   /messages/u/<code>        someone's message link
  import { onMount, tick, untrack } from 'svelte';
  import { t as tr } from './i18n/index.svelte';
  import { at } from './base';
  import { calm } from './motion';
  import Sheet from './Sheet.svelte';
  import VoicePlay from './live/VoicePlay.svelte';
  import VoiceRecord from './live/VoiceRecord.svelte';
  import Call from './Call.svelte';
  import AskCard from './siege/AskCard.svelte';
  import { accountState, COLOURS } from './user/account.svelte';
  import {
    inbox, openConvo, send, takeBack, praying, report, change, newInvite, stopInvite, setRole, removeMember, makeGroup, peekInvite, joinGroup,
    directByCode, directTo, myLink, blockedList, block, unblock, inviteLink, messageLink, codeFrom, refreshUnread, when, MessagesError,
    sendMedia, preparePhoto, RE_NAMES, type ReKind, videoSize, mediaUrl, linkImageUrl, linkify, declineCall,
    type Summary, type Message, type Member, type Opened, type Person,
  } from './messages.svelte';

  let { openAccount, openLive }: { openAccount: () => void; openLive: (key: string) => void } = $props();

  type Route = { kind: 'list' } | { kind: 'convo'; id: string } | { kind: 'join'; code: string } | { kind: 'user'; code: string };
  function routeAt(path: string): Route {
    const rest = path.slice(at('messages').length).replace(/^\/|\/$/g, '');
    const parts = rest.split('/').filter(Boolean);
    if (parts[0] === 'join' && parts[1]) return { kind: 'join', code: parts[1] };
    if (parts[0] === 'u' && parts[1]) return { kind: 'user', code: parts[1] };
    if (/^[a-z0-9]{12}$/.test(parts[0] ?? '')) return { kind: 'convo', id: parts[0] };
    return { kind: 'list' };
  }
  let route: Route = $state(routeAt(location.pathname));
  function go(next: Route) {
    route = next;
    const path = next.kind === 'convo' ? `messages/${next.id}` : next.kind === 'join' ? `messages/join/${next.code}` : next.kind === 'user' ? `messages/u/${next.code}` : 'messages';
    history.pushState(null, '', at(path));
  }

  const still = calm();
  const err = (e: unknown) => (e instanceof MessagesError || e instanceof Error ? tr(e.message) : tr('That did not work. Try again.'));
  const signedIn = $derived(accountState.status === 'in');

  // The list.
  let convos: Summary[] = $state([]);
  let loaded = $state(false);
  let problem = $state('');

  async function pullList() {
    if (!signedIn) return;
    try {
      const got = await inbox();
      convos = got.convos;
      problem = '';
    } catch (e) {
      if (!loaded) problem = err(e);
    } finally {
      loaded = true;
    }
  }

  // Sheets.
  let making = $state(false);
  let joining = $state(false);
  let linkOpen = $state(false);
  let toSomeone = $state(false);
  let blockedOpen = $state(false);
  let title = $state('');
  let about = $state('');
  let pasted = $state('');
  let busy = $state(false);
  let sheetProblem = $state('');
  let myCode = $state('');
  let blocked: Person[] = $state([]);
  let copied = $state('');

  async function share(url: string, label: string) {
    if (navigator.share) {
      try {
        await navigator.share({ title: label, url });
        return;
      } catch {
        /* Closed, or not allowed: copy instead. */
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      copied = url;
      setTimeout(() => (copied = ''), 2500);
    } catch {
      prompt(tr('Copy this link'), url);
    }
  }

  async function create(e: SubmitEvent) {
    e.preventDefault();
    busy = true;
    sheetProblem = '';
    try {
      const made = await makeGroup(title, about);
      making = false;
      title = about = '';
      await pullList();
      openId(made.convo.id, true);
    } catch (x) {
      sheetProblem = err(x);
    } finally {
      busy = false;
    }
  }

  async function joinPasted(e: SubmitEvent) {
    e.preventDefault();
    const code = codeFrom(pasted);
    if (!code) {
      sheetProblem = tr('Paste the whole link, or the code at its end.');
      return;
    }
    joining = toSomeone = false;
    pasted = '';
    go(toSomeoneMode ? { kind: 'user', code } : { kind: 'join', code });
  }
  let toSomeoneMode = $state(false);

  async function showLink(fresh = false) {
    sheetProblem = '';
    linkOpen = true;
    try {
      myCode = (await myLink(fresh)).code;
    } catch (x) {
      sheetProblem = err(x);
    }
  }

  async function showBlocked() {
    blockedOpen = true;
    try {
      blocked = (await blockedList()).blocked;
    } catch (x) {
      sheetProblem = err(x);
    }
  }

  // An invite or a message link.
  let invite: { id: string; title: string; about: string; members: number; member: boolean } | null = $state(null);
  let landing = $state('');

  async function land(r: Route) {
    landing = '';
    invite = null;
    if (r.kind === 'join') {
      try {
        invite = await peekInvite(r.code);
        if (invite.member && signedIn) go({ kind: 'convo', id: invite.id });
      } catch (x) {
        landing = err(x);
      }
    } else if (r.kind === 'user' && signedIn) {
      try {
        const { convo } = await directByCode(r.code);
        openId(convo.id, true);
      } catch (x) {
        landing = err(x);
      }
    }
  }

  async function acceptInvite() {
    if (route.kind !== 'join') return;
    busy = true;
    try {
      const { convo } = await joinGroup(route.code);
      openId(convo!.id, true);
    } catch (x) {
      landing = err(x);
    } finally {
      busy = false;
    }
  }

  // One conversation.
  let dialog: HTMLDialogElement | undefined = $state();
  let list: HTMLOListElement | undefined = $state();
  let messages: Message[] = $state([]);
  let members: Member[] = $state([]);
  let convo = $state<NonNullable<Opened['convo']> | null>(null);
  let convoProblem = $state('');
  let text = $state('');
  let prayer = $state(false);
  /** The Siege answer being replied to. */
  let replying: { n: number; kind: ReKind | null } | null = $state(null);
  let writer: HTMLTextAreaElement | undefined = $state();
  let sending = $state(false);
  let fresh = $state(new Set<number>());
  let details = $state(false);
  let picked: Message | null = $state(null);
  let pickOpen = $state(false);
  let reason = $state('');
  let renaming = $state(false);

  const last = () => messages.at(-1)?.n ?? 0;
  const lead = $derived(convo?.role === 'owner' || convo?.role === 'admin');

  function openId(id: string, replace = false) {
    route = { kind: 'convo', id };
    if (replace) history.replaceState(null, '', at(`messages/${id}`));
    else history.pushState(null, '', at(`messages/${id}`));
  }

  async function scrollDown(smooth: boolean) {
    await tick();
    list?.lastElementChild?.scrollIntoView({ block: 'end', behavior: smooth && !still ? 'smooth' : 'auto' });
  }

  async function pull(id: string, first = false) {
    try {
      const got = await openConvo(id, first ? 0 : last());
      if (route.kind !== 'convo' || route.id !== id) return;
      convoProblem = '';
      if (got.convo) {
        convo = got.convo;
        if (first && new URLSearchParams(location.search).get('call')) {
          const video = new URLSearchParams(location.search).get('call') === 'video';
          history.replaceState(null, '', at(`messages/${id}`));
          calling = { video };
        }
      }
      if (got.members) members = got.members;
      if (got.messages.length) {
        const near = !list || list.scrollHeight - list.scrollTop - list.clientHeight < 160;
        if (!first) fresh = new Set(got.messages.map((m) => m.n));
        messages = first ? got.messages : [...messages, ...got.messages.filter((m) => m.n > last())];
        if (first || near) await scrollDown(!first);
      }
      if (first || got.messages.length) void refreshUnread();
    } catch (e) {
      if (first) convoProblem = err(e);
    }
  }

  function closeConvo() {
    if (history.length > 1 && route.kind === 'convo') history.back();
    else go({ kind: 'list' });
  }

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    if (route.kind !== 'convo') return;
    const body = text.trim();
    if (!body || sending) return;
    sending = true;
    convoProblem = '';
    try {
      const { message } = await send(route.id, body, prayer, replying ? { re: replying.n, kind: replying.kind ?? undefined } : {});
      replying = null;
      text = '';
      prayer = false;
      fresh = new Set([message.n]);
      messages = [...messages.filter((x) => x.n !== message.n), message].sort((a, b) => a.n - b.n);
      await scrollDown(true);
    } catch (x) {
      convoProblem = err(x);
    } finally {
      sending = false;
    }
  }

  /** Agree goes at once; the other two open the writing box first. */
  async function quick(m: Message, kind: ReKind) {
    if (route.kind !== 'convo') return;
    if (kind !== 'agree') {
      replying = { n: m.n, kind };
      await tick();
      writer?.focus();
      return;
    }
    convoProblem = '';
    try {
      const { message } = await send(route.id, tr(RE_NAMES.agree), false, { re: m.n, kind });
      fresh = new Set([message.n]);
      messages = [...messages.filter((x) => x.n !== message.n), message].sort((a, b) => a.n - b.n);
      await scrollDown(true);
    } catch (x) {
      convoProblem = err(x);
    }
  }

  async function pray(m: Message) {
    if (route.kind !== 'convo') return;
    const was = { praying: m.praying, iPray: m.iPray };
    m.iPray = !m.iPray;
    m.praying += m.iPray ? 1 : -1;
    try {
      Object.assign(m, await praying(route.id, m.n));
    } catch {
      Object.assign(m, was);
    }
  }

  async function removeMessage(m: Message) {
    if (route.kind !== 'convo') return;
    if (!confirm(m.mine ? tr('Take this message back? No one will see it any more.') : tr('Remove this message for everyone?'))) return;
    pickOpen = false;
    try {
      await takeBack(route.id, m.n);
      messages = messages.filter((x) => x.n !== m.n);
    } catch (x) {
      convoProblem = err(x);
    }
  }

  async function sendReport(e: SubmitEvent) {
    e.preventDefault();
    if (route.kind !== 'convo' || !picked) return;
    try {
      await report(route.id, picked.n, reason);
      pickOpen = false;
      reason = '';
      convoProblem = tr('Thank you. The report was sent.');
    } catch (x) {
      convoProblem = err(x);
    }
  }

  async function messagePerson(p: Person) {
    details = false;
    pickOpen = false;
    try {
      const { convo: c } = await directTo(p.id);
      messages = [];
      members = [];
      convo = null;
      openId(c.id);
    } catch (x) {
      convoProblem = err(x);
    }
  }

  async function toggleMute() {
    if (route.kind !== 'convo' || !convo) return;
    const muted = !convo.muted;
    convo.muted = muted;
    try {
      await change(route.id, { muted });
      void refreshUnread();
    } catch (x) {
      convo.muted = !muted;
      convoProblem = err(x);
    }
  }

  async function saveGroup(e: SubmitEvent) {
    e.preventDefault();
    if (route.kind !== 'convo' || !convo) return;
    try {
      const { convo: c } = await change(route.id, { title, about });
      convo.title = c.title;
      convo.about = c.about;
      renaming = false;
    } catch (x) {
      sheetProblem = err(x);
    }
  }

  async function invites(on: boolean) {
    if (route.kind !== 'convo' || !convo) return;
    if (!on && !confirm(tr('Turn the invite link off? No one new can join until you make a new one.'))) return;
    try {
      convo.invite = on ? (await newInvite(route.id)).invite : (await stopInvite(route.id)).invite;
    } catch (x) {
      sheetProblem = err(x);
    }
  }

  async function role(m: Member, next: 'admin' | 'member' | 'owner') {
    if (route.kind !== 'convo' || !convo) return;
    if (next === 'owner' && !confirm(tr('Hand the group to {name}? You will be an admin.', { name: m.name }))) return;
    try {
      members = (await setRole(route.id, m.id, next)).members;
      if (next === 'owner') convo.role = 'admin';
    } catch (x) {
      sheetProblem = err(x);
    }
  }

  async function remove(m: Member) {
    if (route.kind !== 'convo') return;
    if (!confirm(tr('Remove {name} from the group?', { name: m.name }))) return;
    try {
      await removeMember(route.id, m.id);
      members = members.filter((x) => x.id !== m.id);
    } catch (x) {
      sheetProblem = err(x);
    }
  }

  async function leaveConvo() {
    if (route.kind !== 'convo' || !convo) return;
    const me = members.find((m) => m.you);
    const ask = convo.kind === 'group' ? tr('Leave this group? You can come back with its invite link.') : tr('Delete this conversation? It comes back if they write again.');
    if (!me || !confirm(ask)) return;
    try {
      await removeMember(route.id, me.id);
      details = false;
      convos = convos.filter((c) => c.id !== (route as { id: string }).id);
      go({ kind: 'list' });
    } catch (x) {
      sheetProblem = err(x);
    }
  }

  async function toggleBlock(p: Person, now: boolean) {
    if (now && !confirm(tr('Block {name}? They cannot message you, and you will not see their messages in groups.', { name: p.name }))) return;
    try {
      if (now) await block(p.id);
      else await unblock(p.id);
      if (convo && convo.with?.id === p.id) convo.blocked = now;
      blocked = now ? blocked : blocked.filter((b) => b.id !== p.id);
      if (route.kind === 'convo') void pull(route.id, true);
    } catch (x) {
      sheetProblem = err(x);
    }
  }

  // Photos, GIFs and videos.
  let picker: HTMLInputElement | undefined = $state();
  let uploading = $state<{ name: string; done: number } | null>(null);
  let viewing: Message | null = $state(null);

  async function attach(file: File | null | undefined) {
    if (!file || route.kind !== 'convo' || uploading) return;
    const id = route.id;
    convoProblem = '';
    const kind = file.type === 'image/gif' ? 'gif' : file.type.startsWith('video/') ? 'video' : file.type.startsWith('image/') ? 'image' : null;
    if (!kind) {
      convoProblem = tr('That kind of file cannot be sent. Send a photo, a GIF or a video.');
      return;
    }
    if (file.size > (kind === 'video' ? 60_000_000 : 12_000_000)) {
      convoProblem = kind === 'video' ? tr('That video is too big. Send one under 60 MB.') : tr('That picture is too big. Send one under 12 MB.');
      return;
    }
    uploading = { name: file.name, done: 0 };
    try {
      let blob: Blob = file;
      let size = { w: 0, h: 0 };
      if (kind === 'image') ({ blob, ...size } = await preparePhoto(file));
      else if (kind === 'video') size = await videoSize(file);
      else {
        const b = await createImageBitmap(file).catch(() => null);
        if (b) size = { w: b.width, h: b.height };
      }
      const caption = text.trim();
      const { message } = await sendMedia(id, blob, { ...size, text: caption, prayer }, (done) => uploading && (uploading.done = done));
      text = '';
      prayer = false;
      fresh = new Set([message.n]);
      messages = [...messages.filter((x) => x.n !== message.n), message].sort((a, b) => a.n - b.n);
      await scrollDown(true);
    } catch (x) {
      convoProblem = err(x);
    } finally {
      uploading = null;
      if (picker) picker.value = '';
    }
  }

  function pasteFile(e: ClipboardEvent) {
    const file = [...(e.clipboardData?.files ?? [])].find((f) => /^(image|video)\//.test(f.type));
    if (file) {
      e.preventDefault();
      void attach(file);
    }
  }

  // The words a message shows under its picture: the caption, without the "📷 Photo: " label.
  function caption(m: Message) {
    if (!m.media) return m.text;
    const i = m.text.indexOf(': ');
    return i >= 0 && i < 12 ? m.text.slice(i + 2) : '';
  }

  const shortTime = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  // Calls.
  let calling = $state<{ video: boolean } | null>(null);
  function call(video: boolean) {
    if (!convo || convo.blocked) return;
    details = false;
    calling = { video };
  }

  function keys(e: KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      (e.currentTarget as HTMLTextAreaElement).form?.requestSubmit();
    }
  }

  const initial = (name: string) => [...name.trim()][0]?.toUpperCase() ?? '?';
  const roleName = (r: string) => (r === 'owner' ? tr('Owner') : r === 'admin' ? tr('Admin') : '');

  // Following the route: open the conversation and ask for news while it is open.
  $effect(() => {
    const r = route;
    if (!signedIn) return;
    return untrack(() => follow(r));
  });

  function follow(r: Route) {
    if (r.kind === 'convo') {
      messages = [];
      members = [];
      convo = null;
      convoProblem = '';
      void tick().then(() => dialog?.open || dialog?.showModal());
      void pull(r.id, true);
      const timer = setInterval(() => {
        if (document.visibilityState === 'visible') void pull(r.id);
      }, 4000);
      return () => clearInterval(timer);
    }
    dialog?.close();
    if (r.kind === 'join' || r.kind === 'user') void land(r);
    void pullList();
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') void pullList();
    }, 20_000);
    return () => clearInterval(timer);
  }

  $effect(() => {
    const r = route;
    if (!signedIn && r.kind === 'join') untrack(() => void land(r));
  });

  onMount(() => {
    const back = () => (route = routeAt(location.pathname));
    addEventListener('popstate', back);
    return () => removeEventListener('popstate', back);
  });
</script>

<div class="pg msgs">
  <header class="hero">
    <p class="kicker">{tr('Together')}</p>
    <h1>{tr('Messages')}</h1>
    <p class="lede">{tr('Talk with your groups, and privately with friends. Pray for each other as you go.')}</p>
  </header>

  {#if accountState.status === 'unknown'}
    <p class="quiet">{tr('Loading…')}</p>
  {:else if !signedIn}
    {#if route.kind === 'join' && invite}
      <section class="card invite">
        <p class="kicker">{tr('You are invited')}</p>
        <h2>{invite.title}</h2>
        {#if invite.about}<p>{invite.about}</p>{/if}
        <p class="quiet">{tr('{n} members', { n: invite.members })}</p>
      </section>
    {/if}
    <section class="card gate">
      <span class="flame" aria-hidden="true"></span>
      <h2>{tr('Messages need an account')}</h2>
      <p>{tr('So a message reaches a person, not a device. Your notes stay yours: an account only shows your name to people you talk with.')}</p>
      <button class="go" onclick={() => { try { sessionStorage.setItem('b4l.messagesNext', location.pathname); } catch { /* No storage. */ } openAccount(); }}>{tr('Sign in or make an account')}</button>
    </section>
  {:else}
    {#if route.kind === 'join' || route.kind === 'user'}
      <section class="card invite">
        {#if landing}
          <p class="problem" role="alert">{landing}</p>
          <button class="ghost" onclick={() => go({ kind: 'list' })}>{tr('Back to messages')}</button>
        {:else if route.kind === 'join' && invite}
          <p class="kicker">{tr('You are invited')}</p>
          <h2>{invite.title}</h2>
          {#if invite.about}<p>{invite.about}</p>{/if}
          <p class="quiet">{tr('{n} members', { n: invite.members })}</p>
          <div class="two">
            <button class="go" disabled={busy} onclick={acceptInvite}>{tr('Join the group')}</button>
            <button class="ghost" onclick={() => go({ kind: 'list' })}>{tr('Not now')}</button>
          </div>
        {:else}
          <p class="quiet">{tr('Opening…')}</p>
        {/if}
      </section>
    {/if}

    <div class="actions">
      <button class="act" onclick={() => { sheetProblem = ''; making = true; }}>
        <span class="ic" aria-hidden="true">＋</span><strong>{tr('New group')}</strong><small>{tr('Make one and invite people by link')}</small>
      </button>
      <button class="act" onclick={() => { sheetProblem = ''; toSomeoneMode = false; joining = true; }}>
        <span class="ic" aria-hidden="true">⇢</span><strong>{tr('Join a group')}</strong><small>{tr('Paste an invite link')}</small>
      </button>
      <button class="act" onclick={() => { sheetProblem = ''; toSomeoneMode = true; toSomeone = true; }}>
        <span class="ic" aria-hidden="true">✉</span><strong>{tr('Message someone')}</strong><small>{tr('Paste their message link')}</small>
      </button>
      <button class="act" onclick={() => showLink()}>
        <span class="ic" aria-hidden="true">🔗</span><strong>{tr('Your message link')}</strong><small>{tr('Give it to friends so they can write to you')}</small>
      </button>
    </div>

    {#if problem}<p class="problem" role="alert">{problem}</p>{/if}

    {#if loaded && !convos.length && !problem}
      <p class="quiet empty">{tr('No conversations yet. Start a group for your church or small group, or send a friend your message link.')}</p>
    {:else}
      <ol class="convos" aria-label={tr('Conversations')}>
        {#each convos as c, i (c.id)}
          <li style="--i: {i}">
            <button class="convo" class:unread={c.unread && !c.muted} onclick={() => openId(c.id)}>
              {#if c.kind === 'group'}
                <span class="av group" aria-hidden="true">{initial(c.title)}</span>
              {:else}
                <span class="av" style="--c: {COLOURS[c.with?.colour ?? 0]}" aria-hidden="true">{initial(c.title)}</span>
              {/if}
              <span class="mid">
                <strong>{c.title}{#if c.muted}<span class="muted" title={tr('Muted')}> · {tr('Muted')}</span>{/if}</strong>
                <span class="preview">
                  {#if c.blocked}{tr('Blocked')}
                  {:else if c.last}{c.last.mine ? tr('You') : c.kind === 'group' ? c.last.from : ''}{c.last.mine || c.kind === 'group' ? ': ' : ''}{c.last.prayer ? '🙏 ' : ''}{c.last.text}
                  {:else if c.kind === 'group'}{tr('{n} members', { n: c.members })}
                  {:else}{tr('Say hello')}{/if}
                </span>
              </span>
              <span class="end">
                {#if c.last}<time>{when(c.last.at)}</time>{/if}
                {#if c.unread}<span class="badge" class:quiet={c.muted}>{c.unread > 99 ? '99+' : c.unread}</span>{/if}
              </span>
            </button>
          </li>
        {/each}
      </ol>
    {/if}
    <button class="link" onclick={() => openLive('notify')}>{tr('Notifications')}</button>
    <button class="link" onclick={showBlocked}>{tr('Blocked people')}</button>
  {/if}
</div>

<Sheet bind:open={making} label={tr('New group')}>
  <form class="form" onsubmit={create}>
    <h2>{tr('New group')}</h2>
    <label><span>{tr('Name')}</span><input bind:value={title} maxlength="60" placeholder={tr('Tuesday Bible study')} required /></label>
    <label><span>{tr('About the group (if you like)')}</span><textarea bind:value={about} maxlength="300" rows="3"></textarea></label>
    {#if sheetProblem}<p class="problem" role="alert">{sheetProblem}</p>{/if}
    <button class="go" disabled={busy || !title.trim()}>{tr('Make the group')}</button>
    <p class="quiet">{tr('You get an invite link to share. Anyone with it can join, and you can make a new one at any time.')}</p>
  </form>
</Sheet>

<Sheet bind:open={joining} label={tr('Join a group')}>
  <form class="form" onsubmit={joinPasted}>
    <h2>{tr('Join a group')}</h2>
    <label><span>{tr('Invite link')}</span><input bind:value={pasted} autocomplete="off" placeholder="branded4life.net/StudyBible/messages/join/…" /></label>
    {#if sheetProblem}<p class="problem" role="alert">{sheetProblem}</p>{/if}
    <button class="go" disabled={!pasted.trim()}>{tr('Open')}</button>
  </form>
</Sheet>

<Sheet bind:open={toSomeone} label={tr('Message someone')}>
  <form class="form" onsubmit={joinPasted}>
    <h2>{tr('Message someone')}</h2>
    <label><span>{tr('Their message link')}</span><input bind:value={pasted} autocomplete="off" placeholder="branded4life.net/StudyBible/messages/u/…" /></label>
    <p class="quiet">{tr('Ask them for the link under Your message link. People in your groups can be messaged from the group’s member list.')}</p>
    {#if sheetProblem}<p class="problem" role="alert">{sheetProblem}</p>{/if}
    <button class="go" disabled={!pasted.trim()}>{tr('Open')}</button>
  </form>
</Sheet>

<Sheet bind:open={linkOpen} label={tr('Your message link')}>
  <div class="form">
    <h2>{tr('Your message link')}</h2>
    <p>{tr('Anyone with this link can send you a private message. So can people in your groups. No one else can find you.')}</p>
    {#if myCode}
      <p class="code">{messageLink(myCode)}</p>
      <div class="two">
        <button class="go" onclick={() => share(messageLink(myCode), tr('Message me'))}>{copied === messageLink(myCode) ? tr('Copied') : tr('Share the link')}</button>
        <button class="ghost" onclick={() => confirm(tr('Make a new link? The old one stops working.')) && showLink(true)}>{tr('New link')}</button>
      </div>
    {/if}
    {#if sheetProblem}<p class="problem" role="alert">{sheetProblem}</p>{/if}
  </div>
</Sheet>

<Sheet bind:open={blockedOpen} label={tr('Blocked people')}>
  <div class="form">
    <h2>{tr('Blocked people')}</h2>
    {#if blocked.length}
      <ul class="people">
        {#each blocked as p (p.id)}
          <li><span class="av small" style="--c: {COLOURS[p.colour]}" aria-hidden="true">{initial(p.name)}</span><strong>{p.name}</strong><button class="ghost" onclick={() => toggleBlock(p, false)}>{tr('Unblock')}</button></li>
        {/each}
      </ul>
    {:else}
      <p class="quiet">{tr('You have not blocked anyone.')}</p>
    {/if}
  </div>
</Sheet>

{#if signedIn && route.kind === 'convo'}
  <dialog class="chat" class:still bind:this={dialog} aria-label={convo?.title ?? tr('Messages')} oncancel={(e) => { e.preventDefault(); closeConvo(); }}>
    <header>
      <button class="close" onclick={closeConvo} aria-label={tr('Back')}>←</button>
      <button class="heading" onclick={() => { sheetProblem = ''; renaming = false; details = true; }}>
        <p class="kicker">{convo?.kind === 'direct' ? tr('Private') : tr('{n} members', { n: members.length })}</p>
        <h2>{convo?.title ?? ''}</h2>
      </button>
      {#if convo && !convo.blocked}
        <button class="more" onclick={() => call(false)} aria-label={tr('Voice call')} title={tr('Voice call')}>📞</button>
        <button class="more" onclick={() => call(true)} aria-label={tr('Video call')} title={tr('Video call')}>🎥</button>
      {/if}
      <button class="more" onclick={() => { sheetProblem = ''; renaming = false; details = true; }} aria-label={tr('About this conversation')}>⋯</button>
    </header>

    <ol class="messages" bind:this={list} aria-live="polite">
      {#if convo && !messages.length && !convoProblem}
        <li class="empty">
          <span class="flame" aria-hidden="true"></span>
          <p>{convo.kind === 'group' ? tr('Say hello to the group, share what struck you in your reading, or ask them to pray.') : tr('Say hello. Only the two of you see this.')}</p>
        </li>
      {/if}
      {#each messages as m, i (m.n)}
        {@const sameAsAbove = i > 0 && messages[i - 1].from.id === m.from.id && m.at - messages[i - 1].at < 300_000}
        <li class="m" class:mine={m.mine} class:prayer={m.prayer} class:fresh={fresh.has(m.n)} class:tight={sameAsAbove}>
          {#if !sameAsAbove}<p class="who" style="--c: {COLOURS[m.from.colour]}">{m.mine ? tr('You') : m.from.name} <time>{when(m.at)}</time></p>{/if}
          {#if m.call}
            <p class="callnote" class:missed={m.call.missed}>
              <span aria-hidden="true">{m.call.video ? '🎥' : '📞'}</span>
              {m.call.missed ? (m.call.video ? tr('Missed video call') : tr('Missed voice call')) : (m.call.video ? tr('Video call') : tr('Voice call'))}{m.call.seconds ? ` · ${shortTime(m.call.seconds)}` : ''}
              {#if convo && !convo.blocked}<button class="link" onclick={() => call(!!m.call?.video)}>{tr('Call back')}</button>{/if}
            </p>
          {:else}
          {#if m.media}
            {@const src = mediaUrl((route as { id: string }).id, m.n)}
            <div class="media" style={m.media.w && m.media.h ? `aspect-ratio: ${m.media.w} / ${m.media.h}` : ''}>
              {#if m.media.kind === 'video'}
                <!-- svelte-ignore a11y_media_has_caption -->
                <video {src} controls playsinline preload="metadata"></video>
              {:else}
                <button class="pic" onclick={() => (viewing = m)} aria-label={tr('Open the picture')}>
                  <img {src} alt={m.media.kind === 'gif' ? 'GIF' : tr('Photo from {name}', { name: m.mine ? tr('You') : m.from.name })} loading="lazy" decoding="async" />
                  {#if m.media.kind === 'gif'}<span class="gifmark">GIF</span>{/if}
                </button>
              {/if}
            </div>
          {/if}
          {#if m.re}<p class="reto">{tr('About Siege’s answer')}{#if m.re.kind} · <b>{tr(RE_NAMES[m.re.kind])}</b>{/if}</p>{/if}
          {#if m.ask}<AskCard ask={m.ask} mine={m.mine} reply={(k) => quick(m, k)} more={() => { picked = m; pickOpen = true; }} />
          {:else if !m.media || caption(m) || m.prayer}
          <button class="bubble" onclick={() => { picked = m; pickOpen = true; }} aria-label={tr('Message from {name}. Tap for more.', { name: m.mine ? tr('You') : m.from.name })}>
            {#if m.prayer}<span class="tag">{tr('Prayer request')}</span>{/if}
            <span class="text">{#if m.voice !== null && m.voice !== undefined}{tr('Voice note')}{:else}{#each linkify(caption(m)) as part, k (k)}{#if part.href}<a href={part.href} target="_blank" rel="noopener noreferrer nofollow" onclick={(e) => e.stopPropagation()}>{part.text}</a>{:else}{part.text}{/if}{/each}{/if}</span>
          </button>
          {:else}
            <button class="more-dot" onclick={() => { picked = m; pickOpen = true; }} aria-label={tr('Message from {name}. Tap for more.', { name: m.mine ? tr('You') : m.from.name })}>⋯</button>
          {/if}
          {#if m.link}
            <a class="card-link" href={m.link.url} target="_blank" rel="noopener noreferrer nofollow">
              {#if m.link.image}<img src={linkImageUrl((route as { id: string }).id, m.n)} alt="" loading="lazy" />{/if}
              <span><small>{m.link.site}</small><strong>{m.link.title}</strong>{#if m.link.about}<em>{m.link.about}</em>{/if}</span>
            </a>
          {/if}
          {/if}
          {#if m.voice}<VoicePlay convo={(route as { id: string }).id} n={m.n} seconds={m.voice} />{/if}
          {#if m.prayer}
            <button class="pray" class:on={m.iPray} aria-pressed={m.iPray} onclick={() => pray(m)}>
              <span class="dot" aria-hidden="true"></span>
              {m.iPray ? tr('Praying') : tr('I’m praying')}{m.praying ? ` · ${m.praying}` : ''}
            </button>
          {/if}
        </li>
      {/each}
    </ol>

    {#if convoProblem}<p class="problem" role="alert">{convoProblem}</p>{/if}
    {#if uploading}
      <p class="sending" role="status"><span class="track"><span style="inline-size: {Math.round(uploading.done * 100)}%"></span></span>{tr('Sending… {n}%', { n: Math.round(uploading.done * 100) })}</p>
    {/if}

    {#if convo?.blocked}
      <p class="blockbar">{tr('You blocked {name}.', { name: convo.title })} <button class="link" onclick={() => convo?.with && toggleBlock(convo.with, false)}>{tr('Unblock')}</button></p>
    {:else if convo}
      {#if replying}<p class="replybar">{tr('About Siege’s answer')}{#if replying.kind} · <b>{tr(RE_NAMES[replying.kind])}</b>{/if} <button class="link" onclick={() => (replying = null)}>{tr('Cancel')}</button></p>{/if}
      <form class="compose" onsubmit={submit}>
        <button type="button" class="kind" class:on={prayer} aria-pressed={prayer} onclick={() => (prayer = !prayer)} title={tr('Ask for prayer')}>
          <span aria-hidden="true">🙏</span><span class="sr">{tr('Ask for prayer')}</span>
        </button>
        <button type="button" class="kind attach" disabled={!!uploading} onclick={() => picker?.click()} title={tr('Send a photo, GIF or video')}>
          <span aria-hidden="true">＋</span><span class="sr">{tr('Send a photo, GIF or video')}</span>
        </button>
        <input type="file" class="sr" accept="image/*,video/*" bind:this={picker} onchange={(e) => attach((e.currentTarget as HTMLInputElement).files?.[0])} tabindex="-1" aria-hidden="true" />
        <textarea bind:this={writer} onpaste={pasteFile} bind:value={text} rows="1" maxlength="1000" placeholder={prayer ? tr('What should they pray for?') : tr('Write a message')} aria-label={tr('Message')} onkeydown={keys}></textarea>
        {#if text.trim() || sending}<button class="go round" disabled={sending} aria-label={tr('Send')}>↑</button>
        {:else}<VoiceRecord convo={(route as { id: string }).id} {prayer} failed={(why) => (convoProblem = why)} sent={(message) => { prayer = false; convoProblem = ''; fresh = new Set([message.n]); messages = [...messages.filter((x) => x.n !== message.n), message].sort((a, b) => a.n - b.n); void scrollDown(true); }} />{/if}
      </form>
    {/if}

    {#if viewing?.media}
      <div class="lightbox" role="dialog" aria-modal="true" aria-label={tr('Picture')} tabindex="-1" onclick={() => (viewing = null)} onkeydown={(e) => e.key === 'Escape' && (viewing = null)}>
        <img src={mediaUrl((route as { id: string }).id, viewing.n)} alt="" />
        {#if caption(viewing)}<p>{caption(viewing)}</p>{/if}
        <button class="close" onclick={() => (viewing = null)} aria-label={tr('Close')}>✕</button>
      </div>
    {/if}

    {#if calling && convo}
      <Call convo={convo.id} title={convo.title} video={calling.video} done={() => { calling = null; if (convo?.circle) { messages = []; openId(convo.circle, true); } else if (route.kind === 'convo') void pull(route.id); }} />
    {/if}

    <Sheet bind:open={pickOpen} label={tr('Message')}>
      {#if picked}
        {@const m = picked}
        <div class="form">
          <p class="quote">{m.text}</p>
          {#if m.mine}
            <button class="ghost" onclick={() => removeMessage(m)}>{tr('Take back')}</button>
          {:else}
            {#if convo?.kind === 'group'}<button class="ghost" onclick={() => messagePerson(m.from)}>{tr('Message {name}', { name: m.from.name })}</button>{/if}
            {#if lead && convo?.kind === 'group'}<button class="ghost" onclick={() => removeMessage(m)}>{tr('Remove for everyone')}</button>{/if}
            <form class="form flat" onsubmit={sendReport}>
              <label><span>{tr('Report this message')}</span><input bind:value={reason} maxlength="300" placeholder={tr('What is wrong with it?')} /></label>
              <button class="ghost">{tr('Report')}</button>
            </form>
            <button class="ghost danger" onclick={() => { const p = m.from; pickOpen = false; void toggleBlock(p, true); }}>{tr('Block {name}', { name: m.from.name })}</button>
          {/if}
          <button class="link" onclick={() => (pickOpen = false)}>{tr('Close')}</button>
        </div>
      {/if}
    </Sheet>

    <Sheet bind:open={details} label={tr('About this conversation')}>
      {#if convo}
        <div class="form">
          {#if convo.kind === 'group'}<button class="ghost" onclick={() => { details = false; openLive('pairs'); }}>{tr('Prayer pairs')}</button>{/if}
          <button class="go" onclick={() => { const id = convo!.id; details = false; openLive(`group-${id}`); }}>{convo.kind === 'group' ? tr('Wall of lights, relay, serve board') : tr('Our Bible, quiet check-in')}</button>
          {#if convo.kind === 'group'}
            {#if renaming}
              <form class="form flat" onsubmit={saveGroup}>
                <label><span>{tr('Name')}</span><input bind:value={title} maxlength="60" required /></label>
                <label><span>{tr('About the group (if you like)')}</span><textarea bind:value={about} maxlength="300" rows="3"></textarea></label>
                <button class="go" disabled={!title.trim()}>{tr('Save')}</button>
              </form>
            {:else}
              <h2>{convo.title}</h2>
              {#if convo.about}<p>{convo.about}</p>{/if}
              {#if lead}<button class="link" onclick={() => { title = convo?.title ?? ''; about = convo?.about ?? ''; renaming = true; }}>{tr('Change name and about')}</button>{/if}
            {/if}

            {#if lead}
              <h3>{tr('Invite link')}</h3>
              {#if convo.invite}
                <p class="code">{inviteLink(convo.invite)}</p>
                <div class="two">
                  <button class="go" onclick={() => share(inviteLink(convo!.invite!), convo!.title)}>{copied === inviteLink(convo.invite) ? tr('Copied') : tr('Share the link')}</button>
                  <button class="ghost" onclick={() => invites(true)}>{tr('New link')}</button>
                  <button class="ghost" onclick={() => invites(false)}>{tr('Turn off')}</button>
                </div>
              {:else}
                <p class="quiet">{tr('The invite link is off, so no one new can join.')}</p>
                <button class="go" onclick={() => invites(true)}>{tr('Make an invite link')}</button>
              {/if}
            {/if}

            <h3>{tr('{n} members', { n: members.length })}</h3>
            <ul class="people">
              {#each members as p (p.id)}
                <li>
                  <span class="av small" style="--c: {COLOURS[p.colour]}" aria-hidden="true">{initial(p.name)}</span>
                  <strong>{p.you ? tr('You') : p.name}{#if roleName(p.role)}<small> · {roleName(p.role)}</small>{/if}</strong>
                  {#if !p.you}
                    <span class="row-actions">
                      <button class="ghost" onclick={() => messagePerson(p)}>{tr('Message')}</button>
                      {#if convo.role === 'owner'}
                        {#if p.role === 'member'}<button class="ghost" onclick={() => role(p, 'admin')}>{tr('Make admin')}</button>{/if}
                        {#if p.role === 'admin'}<button class="ghost" onclick={() => role(p, 'member')}>{tr('Not admin')}</button>{/if}
                        <button class="ghost" onclick={() => role(p, 'owner')}>{tr('Make owner')}</button>
                      {/if}
                      {#if lead && p.role !== 'owner' && !(p.role === 'admin' && convo.role !== 'owner')}
                        <button class="ghost danger" onclick={() => remove(p)}>{tr('Remove')}</button>
                      {/if}
                    </span>
                  {/if}
                </li>
              {/each}
            </ul>
          {:else}
            <h2>{convo.title}</h2>
            <p class="quiet">{tr('A private conversation. Only the two of you see it.')}</p>
            {#if convo.with}
              <button class="ghost danger" onclick={() => convo?.with && toggleBlock(convo.with, !convo.blocked)}>{convo.blocked ? tr('Unblock') : tr('Block {name}', { name: convo.title })}</button>
            {/if}
          {/if}

          <label class="switch"><input type="checkbox" checked={convo.muted} onchange={toggleMute} /> <span>{tr('Mute (no count on Together)')}</span></label>
          {#if sheetProblem}<p class="problem" role="alert">{sheetProblem}</p>{/if}
          <button class="ghost danger" onclick={leaveConvo}>{convo.kind === 'group' ? tr('Leave the group') : tr('Delete the conversation')}</button>
        </div>
      {/if}
    </Sheet>
  </dialog>
{/if}

<style>
  .msgs { --glow: color-mix(in srgb, var(--accent) 30%, transparent); }
  .hero { position: relative; padding: 18px 0 8px; }
  .hero::before { content: ''; position: absolute; inset: -40px -20px auto; block-size: 220px; z-index: -1; background: radial-gradient(60% 70% at 30% 30%, var(--glow), transparent 70%); pointer-events: none; }
  .kicker { margin: 0; font-size: 0.7rem; letter-spacing: 0.2em; text-transform: uppercase; color: var(--accent); }
  .hero h1 { margin: 4px 0 6px; font-family: var(--heading-font, Spectral, serif); font-size: clamp(2.4rem, 8vw, 3.6rem); line-height: 1; letter-spacing: -0.02em; }
  .lede { margin: 0; color: var(--muted); max-inline-size: 34em; }
  .quiet { color: var(--muted); }
  .reto, .replybar { margin: 0 4px 4px; font-size: 0.8rem; color: var(--muted); }
  .reto b, .replybar b { color: var(--accent); }
  .replybar { padding: 6px 14px; }
  .empty { text-align: center; padding: 24px 8px; }
  .problem { color: var(--danger, #e57373); }

  .card { margin: 16px 0; padding: 20px; border-radius: 22px; border: 1px solid color-mix(in srgb, var(--accent) 35%, var(--line)); background: radial-gradient(120% 100% at 0% 0%, var(--glow), transparent 60%), var(--surface); display: grid; gap: 10px; }
  .card h2 { margin: 0; font-family: var(--heading-font, Spectral, serif); font-size: 1.6rem; }
  .card p { margin: 0; }
  .gate { justify-items: start; }

  .actions { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; margin: 18px 0; }
  .act { display: grid; gap: 4px; justify-items: start; text-align: start; padding: 14px; border-radius: 18px; border: 1px solid var(--line); background: var(--surface); color: var(--text); font: inherit; cursor: pointer; transition: transform 0.15s, border-color 0.2s; }
  .act:hover { border-color: var(--accent); }
  .act:active { transform: scale(0.97); }
  .act .ic { inline-size: 36px; block-size: 36px; display: grid; place-items: center; border-radius: 12px; background: color-mix(in srgb, var(--accent) 22%, transparent); color: var(--accent); font-size: 1.1rem; }
  .act small { color: var(--muted); font-size: 0.8rem; line-height: 1.3; }

  .convos { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
  .convos li { animation: in 360ms cubic-bezier(0.22, 1, 0.36, 1) both; animation-delay: calc(var(--i) * 30ms); }
  @keyframes in { from { opacity: 0; transform: translateY(8px); } }
  .convo { inline-size: 100%; display: flex; align-items: center; gap: 12px; padding: 12px; border-radius: 18px; border: 1px solid transparent; background: color-mix(in srgb, var(--surface) 70%, transparent); color: var(--text); font: inherit; text-align: start; cursor: pointer; }
  .convo:hover { border-color: var(--line); }
  .convo.unread { border-color: color-mix(in srgb, var(--accent) 45%, transparent); background: radial-gradient(100% 100% at 0% 50%, var(--glow), transparent 60%), var(--surface); }
  .convo.unread strong { color: var(--accent); }
  .av { flex: none; inline-size: 48px; block-size: 48px; border-radius: 50%; display: grid; place-items: center; font-weight: 800; font-size: 1.15rem; color: #1a1408; background: var(--c, var(--accent)); }
  .av.group { border-radius: 16px; background: linear-gradient(140deg, color-mix(in srgb, var(--accent) 80%, #fff), var(--accent)); }
  .av.small { inline-size: 34px; block-size: 34px; font-size: 0.9rem; }
  .mid { flex: 1; min-inline-size: 0; display: grid; gap: 2px; }
  .mid strong, .preview { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .preview { color: var(--muted); font-size: 0.9rem; }
  .muted { color: var(--muted); font-weight: 400; font-size: 0.8rem; }
  .end { display: grid; justify-items: end; gap: 4px; }
  .end time { font-size: 0.75rem; color: var(--muted); }
  .badge { min-inline-size: 22px; block-size: 22px; padding: 0 6px; border-radius: 999px; display: grid; place-items: center; background: var(--accent); color: var(--base); font-size: 0.75rem; font-weight: 800; box-shadow: 0 0 16px -2px var(--accent); }
  .badge.quiet { background: var(--line); color: var(--text); box-shadow: none; }

  .go { min-block-size: 46px; padding: 0 20px; border-radius: 999px; border: 0; background: var(--accent); color: var(--base); font: inherit; font-weight: 700; cursor: pointer; }
  .go:disabled { opacity: 0.45; cursor: default; }
  .ghost { min-block-size: 44px; padding: 0 16px; border-radius: 999px; border: 1px solid var(--line); background: transparent; color: var(--text); font: inherit; cursor: pointer; }
  .danger { color: var(--danger, #e57373); border-color: color-mix(in srgb, var(--danger, #e57373) 40%, transparent); }
  .link { border: 0; background: none; color: var(--accent); font: inherit; padding: 10px 0; cursor: pointer; text-decoration: underline; text-underline-offset: 3px; }
  .two { display: flex; flex-wrap: wrap; gap: 8px; }

  .form { display: grid; gap: 12px; padding: 4px 2px 8px; }
  .form.flat { padding: 0; }
  .form h2 { margin: 0; font-family: var(--heading-font, Spectral, serif); }
  .form h3 { margin: 10px 0 0; font-size: 0.8rem; letter-spacing: 0.16em; text-transform: uppercase; color: var(--accent); }
  .form p { margin: 0; }
  .form label { display: grid; gap: 6px; }
  .form label span { font-size: 0.85rem; color: var(--muted); }
  .form input:not([type='checkbox']), .form textarea { min-block-size: 46px; padding: 10px 14px; border-radius: 14px; border: 1px solid var(--line); background: var(--surface); color: var(--text); font: inherit; }
  .switch { display: flex !important; align-items: center; gap: 10px; }
  .switch input { inline-size: 20px; block-size: 20px; accent-color: var(--accent); }
  .code { padding: 12px 14px; border-radius: 14px; background: color-mix(in srgb, var(--accent) 12%, var(--surface)); font-family: ui-monospace, monospace; font-size: 0.85rem; overflow-wrap: anywhere; }
  .quote { padding: 12px 14px; border-inline-start: 3px solid var(--accent); background: var(--surface); border-radius: 8px; white-space: pre-wrap; max-block-size: 30vh; overflow: auto; }
  .people { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
  .people li { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
  .people strong { flex: 1; }
  .people small { color: var(--accent); font-weight: 400; }
  .row-actions { display: flex; flex-wrap: wrap; gap: 6px; inline-size: 100%; padding-inline-start: 44px; }
  .row-actions .ghost { min-block-size: 36px; padding: 0 12px; font-size: 0.85rem; }

  .flame { inline-size: 18px; block-size: 28px; border-radius: 50% 50% 45% 45% / 65% 65% 35% 35%; background: radial-gradient(circle at 50% 70%, #fff6d8, var(--accent) 55%, transparent 72%); box-shadow: 0 0 40px 12px color-mix(in srgb, var(--accent) 35%, transparent); animation: flicker 2.6s ease-in-out infinite; }
  @keyframes flicker { 50% { transform: scale(0.92, 1.06) translateY(-1px); opacity: 0.85; } }

  /* The open conversation, full screen, as the plan chat. */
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
  .chat header { display: flex; align-items: center; gap: 12px; padding: max(env(safe-area-inset-top), 12px) 16px 12px; border-bottom: 1px solid color-mix(in srgb, var(--accent) 25%, transparent); }
  .close, .more { flex: none; min-inline-size: 44px; min-block-size: 44px; border-radius: 999px; border: 1px solid var(--line); background: transparent; color: var(--text); font-size: 1.2rem; cursor: pointer; }
  .heading { flex: 1; min-inline-size: 0; border: 0; background: none; color: inherit; text-align: start; padding: 0; cursor: pointer; }
  .heading h2 { margin: 2px 0 0; font-family: var(--heading-font, Spectral, serif); font-size: 1.35rem; line-height: 1.1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .messages { list-style: none; margin: 0; padding: 16px 14px 8px; overflow-y: auto; overscroll-behavior: contain; display: flex; flex-direction: column; gap: 4px; }
  .messages .empty { margin: auto; text-align: center; max-inline-size: 22em; color: var(--muted); display: grid; justify-items: center; gap: 14px; }
  .still .flame, .still.chat[open], .still .m.fresh { animation: none; }
  @media (prefers-reduced-motion: reduce) { .convos li { animation: none; } }
  .m { display: grid; justify-items: start; max-inline-size: 85%; margin-top: 10px; }
  .m.tight { margin-top: 0; }
  .m.mine { align-self: flex-end; justify-items: end; }
  .m.fresh { animation: pop 380ms cubic-bezier(0.22, 1, 0.36, 1); }
  @keyframes pop { from { opacity: 0; transform: translateY(12px) scale(0.96); } to { opacity: 1; transform: none; } }
  .who { margin: 0 6px 4px; font-size: 0.8rem; font-weight: 700; color: var(--c, var(--accent)); }
  .who time { font-weight: 400; color: var(--muted); margin-inline-start: 6px; }
  .bubble { display: grid; text-align: start; font: inherit; cursor: pointer; padding: 10px 14px; border-radius: 18px 18px 18px 6px; background: color-mix(in srgb, var(--surface) 90%, var(--accent)); border: 1px solid var(--line); color: var(--text); }
  .mine .bubble { border-radius: 18px 18px 6px 18px; background: linear-gradient(140deg, color-mix(in srgb, var(--accent) 85%, #fff), var(--accent)); color: var(--base); border-color: transparent; }
  .text { white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.45; }
  .prayer .bubble { background: radial-gradient(120% 120% at 0% 0%, color-mix(in srgb, var(--accent) 30%, transparent), transparent 60%), var(--surface); border-color: color-mix(in srgb, var(--accent) 55%, transparent); box-shadow: 0 10px 40px -18px var(--accent); color: var(--text); }
  .tag { margin: 0 0 4px; font-size: 0.68rem; letter-spacing: 0.18em; text-transform: uppercase; color: var(--accent); }
  .pray { margin-top: 6px; display: inline-flex; align-items: center; gap: 8px; min-block-size: 40px; padding: 0 14px; border-radius: 999px; border: 1px solid color-mix(in srgb, var(--accent) 50%, transparent); background: transparent; color: var(--text); font: inherit; font-size: 0.88rem; cursor: pointer; transition: background 0.2s, color 0.2s, transform 0.15s; }
  .pray:active { transform: scale(0.96); }
  .pray .dot { inline-size: 8px; block-size: 8px; border-radius: 50%; background: var(--accent); }
  .pray.on { background: var(--accent); color: var(--base); }
  .pray.on .dot { background: var(--base); box-shadow: 0 0 10px 3px color-mix(in srgb, #fff 60%, transparent); }
  .chat > .problem { margin: 0; padding: 8px 16px; }
  .blockbar { margin: 0; padding: 14px 16px max(env(safe-area-inset-bottom), 14px); border-top: 1px solid var(--line); color: var(--muted); }
  .compose { display: flex; align-items: flex-end; gap: 8px; padding: 10px 12px max(env(safe-area-inset-bottom), 12px); border-top: 1px solid var(--line); background: color-mix(in srgb, var(--base) 92%, transparent); }
  .compose textarea { flex: 1; min-block-size: 48px; max-block-size: 9rem; field-sizing: content; resize: none; padding: 12px 16px; border-radius: 24px; border: 1px solid var(--line); background: var(--surface); color: var(--text); font: inherit; }
  .compose textarea:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
  .kind { flex: none; inline-size: 48px; block-size: 48px; border-radius: 50%; border: 1px solid var(--line); background: transparent; font-size: 1.2rem; cursor: pointer; filter: grayscale(1); opacity: 0.7; transition: filter 0.2s, opacity 0.2s, border-color 0.2s, background 0.2s; }
  .kind.on { filter: none; opacity: 1; border-color: var(--accent); background: color-mix(in srgb, var(--accent) 20%, transparent); }
  .go.round { flex: none; inline-size: 48px; block-size: 48px; padding: 0; border-radius: 50%; font-size: 1.3rem; font-weight: 800; }
  .media { inline-size: min(300px, 70vw); max-block-size: 380px; border-radius: 18px; overflow: hidden; background: color-mix(in srgb, var(--surface) 80%, #000); box-shadow: 0 18px 50px -24px #000; margin-bottom: 4px; }
  .media video, .media img { display: block; inline-size: 100%; block-size: 100%; object-fit: cover; }
  .pic { position: relative; display: block; inline-size: 100%; block-size: 100%; padding: 0; border: 0; background: none; cursor: zoom-in; }
  .gifmark { position: absolute; inset-inline-start: 8px; inset-block-end: 8px; padding: 2px 8px; border-radius: 6px; background: rgb(0 0 0 / 0.6); color: #fff; font-size: 0.7rem; font-weight: 800; letter-spacing: 0.1em; }
  .more-dot { min-block-size: 28px; padding: 0 10px; border: 0; background: none; color: var(--muted); cursor: pointer; }
  .text a { color: inherit; text-decoration: underline; text-underline-offset: 2px; }
  .card-link { display: grid; grid-template-columns: auto 1fr; margin-top: 6px; inline-size: min(320px, 75vw); border-radius: 16px; overflow: hidden; border: 1px solid var(--line); background: var(--surface); color: var(--text); text-decoration: none; }
  .card-link img { inline-size: 88px; block-size: 100%; min-block-size: 88px; object-fit: cover; }
  .card-link span { display: grid; gap: 2px; padding: 10px 12px; min-inline-size: 0; }
  .card-link small { font-size: 0.7rem; letter-spacing: 0.14em; text-transform: uppercase; color: var(--accent); }
  .card-link strong { font-size: 0.92rem; line-height: 1.25; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; }
  .card-link em { font-style: normal; font-size: 0.8rem; color: var(--muted); overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  .callnote { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 0; padding: 10px 14px; border-radius: 16px; border: 1px solid color-mix(in srgb, var(--accent) 40%, transparent); background: color-mix(in srgb, var(--accent) 10%, var(--surface)); }
  .callnote.missed { border-color: color-mix(in srgb, #e5484d 60%, transparent); }
  .sending { display: flex; align-items: center; gap: 10px; margin: 0; padding: 6px 16px; color: var(--muted); font-size: 0.85rem; }
  .track { flex: 1; block-size: 4px; border-radius: 2px; background: var(--line); overflow: hidden; }
  .track span { display: block; block-size: 100%; background: var(--accent); transition: inline-size 0.2s; }
  .lightbox { position: fixed; inset: 0; z-index: 50; display: grid; place-items: center; align-content: center; gap: 12px; padding: 16px; background: rgb(0 0 0 / 0.92); animation: rise 260ms cubic-bezier(0.22, 1, 0.36, 1); }
  .lightbox img { max-inline-size: 100%; max-block-size: 82dvh; object-fit: contain; border-radius: 8px; }
  .lightbox p { margin: 0; color: #fff; text-align: center; max-inline-size: 40em; }
  .lightbox .close { position: absolute; inset-inline-end: 16px; inset-block-start: max(env(safe-area-inset-top), 16px); color: #fff; }
  .attach { filter: none; opacity: 1; font-size: 1.4rem; }
  .sr { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); }
</style>
