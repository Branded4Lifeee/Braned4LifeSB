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
  import { accountState, COLOURS } from './user/account.svelte';
  import {
    inbox, openConvo, send, takeBack, praying, report, change, newInvite, stopInvite, setRole, removeMember, makeGroup, peekInvite, joinGroup,
    directByCode, directTo, myLink, blockedList, block, unblock, inviteLink, messageLink, codeFrom, refreshUnread, when, MessagesError,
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
      if (got.convo) convo = got.convo;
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
      const { message } = await send(route.id, body, prayer);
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
    <p>{tr('Anyone with this link can send you a private message. No one can find you any other way.')}</p>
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
          <button class="bubble" onclick={() => { picked = m; pickOpen = true; }} aria-label={tr('Message from {name}. Tap for more.', { name: m.mine ? tr('You') : m.from.name })}>
            {#if m.prayer}<span class="tag">{tr('Prayer request')}</span>{/if}
            <span class="text">{m.voice === null || m.voice === undefined ? m.text : tr('Voice note')}</span>
          </button>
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

    {#if convo?.blocked}
      <p class="blockbar">{tr('You blocked {name}.', { name: convo.title })} <button class="link" onclick={() => convo?.with && toggleBlock(convo.with, false)}>{tr('Unblock')}</button></p>
    {:else if convo}
      <form class="compose" onsubmit={submit}>
        <button type="button" class="kind" class:on={prayer} aria-pressed={prayer} onclick={() => (prayer = !prayer)} title={tr('Ask for prayer')}>
          <span aria-hidden="true">🙏</span><span class="sr">{tr('Ask for prayer')}</span>
        </button>
        <textarea bind:value={text} rows="1" maxlength="1000" placeholder={prayer ? tr('What should they pray for?') : tr('Write a message')} aria-label={tr('Message')} onkeydown={keys}></textarea>
        {#if text.trim() || sending}<button class="go round" disabled={sending} aria-label={tr('Send')}>↑</button>
        {:else}<VoiceRecord convo={(route as { id: string }).id} {prayer} failed={(why) => (convoProblem = why)} sent={(message) => { prayer = false; convoProblem = ''; fresh = new Set([message.n]); messages = [...messages.filter((x) => x.n !== message.n), message].sort((a, b) => a.n - b.n); void scrollDown(true); }} />{/if}
      </form>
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
  .sr { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); }
</style>
