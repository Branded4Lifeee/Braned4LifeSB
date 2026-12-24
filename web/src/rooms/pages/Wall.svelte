<script lang="ts">
  // The study wall: a dark board to pin things to and tie them with thread.
  // One finger moves the wall or a pin, two pinch it, a tap opens a pin.
  import { onDestroy, onMount } from 'svelte';
  import { host, named, placeOf, refAt, t, typed, wordsOf } from '../host';
  import { keep } from '../keep.svelte';
  import Kept from '../parts/Kept.svelte';
  import { bounds, freeSpot, hang, lean, MOST_PINS, readWall, suggested, TALL, tied, toSend, WIDE, type KeptWall, type Pin, type PinKind, type Wall } from '../wall';
  import { wallPicture } from '../wallpicture';

  const last = keep<{ id: string }>('wall', { id: '' });
  const id = () => Math.random().toString(36).slice(2, 12);
  let all = $state.raw<KeptWall[]>([]);
  let now = $state<{ id: string; title: string; at: number }>({ id: '', title: '', at: 0 });
  let wall = $state<Wall>({ pins: [], threads: [] });
  /** Someone else's wall, to look at until a copy is kept. */
  let seen = $state(false);
  let ready = $state(false);
  let said = $state('');
  let saidFor: ReturnType<typeof setTimeout>;
  const say = (words: string) => { said = words; clearTimeout(saidFor); saidFor = setTimeout(() => (said = ''), 3500); };

  // Where the wall is looked at from.
  let box = $state({ w: 360, h: 640 });
  let view = $state({ x: 180, y: 300, k: 0.9 });
  let gliding = $state(false);
  const fit = (glide = true) => {
    const b = bounds(wall.pins);
    const k = Math.max(0.12, Math.min(1.15, Math.min(box.w / b.w, (box.h - 150) / b.h)));
    gliding = glide && !host.calm;
    view = { k, x: box.w / 2 - (b.x + b.w / 2) * k, y: (box.h - 50) / 2 - (b.y + b.h / 2) * k };
  };
  const heart = () => ({ x: (box.w / 2 - view.x) / view.k, y: (box.h / 2 - view.y) / view.k });

  let sheet = $state<'' | 'add' | 'pin' | 'thread' | 'walls' | 'share'>('');
  let picked = $state('');
  let tying = $state('');
  let thread = $state(-1);
  const pin = $derived(wall.pins.find((p) => p.id === picked));
  const byId = $derived(new Map(wall.pins.map((p) => [p.id, p])));

  // Saving, a moment after the last change.
  let timer: ReturnType<typeof setTimeout> | null = null;
  const write = () => {
    if (timer) clearTimeout(timer);
    timer = null;
    if (seen || !now.id) return;
    const one = { ...$state.snapshot(now), data: JSON.stringify($state.snapshot(wall)) };
    all = [one, ...all.filter((w) => w.id !== one.id)];
    void host.saveWall(one);
  };
  const changed = () => { if (seen) return; now.at = Date.now(); if (timer) clearTimeout(timer); timer = setTimeout(write, 500); };
  const leave = () => { if (timer) write(); };

  function show(w: KeptWall | null) {
    leave();
    let read: Wall | null = null;
    try { read = w && readWall(JSON.parse(w.data)); } catch { /* Kept, but nothing in it can be read. */ }
    now = { id: w?.id ?? id(), title: w?.title ?? '', at: w?.at ?? 0 };
    wall = read ?? { pins: [], threads: [] };
    last.id = now.id;
    seen = false;
    sheet = picked = tying = '';
    void look();
    fit(false);
  }
  onMount(async () => {
    all = await host.walls().catch(() => []);
    const shared = host.given?.wall;
    if (shared) {
      const read = readWall(shared.wall);
      if (read) { wall = read; now = { id: '', title: shared.title, at: 0 }; seen = true; void look(); }
    } else show(all.find((w) => w.id === last.id) ?? all[0] ?? null);
    ready = true;
    const g = host.given?.pin;
    if (g && !seen) {
      const same = g.ref && wall.pins.find((p) => p.ref === g.ref);
      if (same) say(t('It is on this wall already.'));
      else add(g.k, g.t || (g.ref ? named(g.ref) : ''), g.s || (g.ref ? await wordsOf(g.ref) : ''), { ref: g.ref });
    }
    fit(false);
  });
  addEventListener('pagehide', leave);
  onDestroy(() => { removeEventListener('pagehide', leave); leave(); clearTimeout(saidFor); });

  // The Bible's own links between the verses on the wall.
  const links = new Map<string, Set<string>>();
  let linked = $state(0);
  let hints = $state(true);
  async function look() {
    for (const p of wall.pins) {
      if (p.k !== 'verse' || !p.ref || links.has(p.ref)) continue;
      const at = placeOf(p.ref);
      if (!at?.verse) continue;
      links.set(p.ref, new Set());
      links.set(p.ref, new Set(await host.links(at).catch(() => [])));
      linked++;
    }
  }
  const faint = $derived(linked >= 0 && hints && !seen ? suggested(wall, links) : []);

  function add(k: PinKind, title: string, words: string, more: Partial<Pin> = {}) {
    if (wall.pins.length >= MOST_PINS) return say(t('This wall is full. Start another one.'));
    const at = wall.pins.length ? heart() : { x: 0, y: 0 };
    const one: Pin = { id: id(), k, t: title.slice(0, 140), s: words.slice(0, 3000), ...freeSpot(wall.pins, k, at), ...(more.ref ? { ref: more.ref } : {}), ...(more.pic ? { pic: more.pic } : {}) };
    wall.pins.push(one);
    sheet = '';
    picked = '';
    fresh = one.id;
    changed();
    void look();
    // Brought into sight when it had to hang outside of it.
    const [x, y] = [one.x * view.k + view.x, one.y * view.k + view.y];
    if (x < 0 || y < 0 || x + WIDE * view.k > box.w || y + TALL[k] * view.k > box.h - 110) fit();
  }
  let fresh = $state('');
  function drop(one: Pin) {
    wall.pins = wall.pins.filter((p) => p.id !== one.id);
    wall.threads = wall.threads.filter((x) => x.a !== one.id && x.b !== one.id);
    if (one.k === 'photo' && one.pic) void host.drop(one.pic);
    sheet = picked = '';
    changed();
  }
  function tie(a: string, b: string) {
    if (a === b || tied(wall.threads, a, b)) return;
    wall.threads.push({ a, b, s: '' });
    thread = wall.threads.length - 1;
    sheet = 'thread';
    changed();
  }
  function tap(one: Pin) {
    if (tying) {
      const from = tying;
      tying = '';
      return tie(from, one.id);
    }
    picked = one.id;
    sheet = 'pin';
  }

  // Fingers. Each is followed by its id; with two, the wall is pinched.
  const down = new Map<number, { x: number; y: number }>();
  let held: { pin: Pin | null; x: number; y: number; moved: boolean } | null = null;
  let held2 = $state('');
  const at = (e: PointerEvent) => { const r = board.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  let board: HTMLElement;
  function press(e: PointerEvent) {
    if ((e.target as Element).closest('.tools, .sheet, .banner, .head')) return;
    gliding = false;
    down.set(e.pointerId, at(e));
    board.setPointerCapture(e.pointerId);
    // A pin is easier to want than the thread that runs across it.
    const on = document.elementsFromPoint(e.clientX, e.clientY).map((x) => x.closest<HTMLElement>('[data-pin]')).find(Boolean)?.dataset.pin;
    if (down.size === 1) held = { pin: (on && wall.pins.find((p) => p.id === on)) || null, ...at(e), moved: false };
  }
  function move(e: PointerEvent) {
    const from = down.get(e.pointerId);
    if (!from || !held) return;
    const to = at(e);
    if (down.size === 2) {
      const other = [...down].find(([k]) => k !== e.pointerId)![1];
      const [was, is] = [Math.hypot(from.x - other.x, from.y - other.y), Math.hypot(to.x - other.x, to.y - other.y)];
      zoom(is / Math.max(1, was), { x: (to.x + other.x) / 2, y: (to.y + other.y) / 2 }, { x: (to.x - from.x) / 2, y: (to.y - from.y) / 2 });
      held.moved = true;
    } else {
      if (!held.moved && Math.hypot(to.x - held.x, to.y - held.y) < 7) return;
      if (!held.moved) { from.x = held.x; from.y = held.y; }
      held.moved = true;
      if (held.pin && !seen) { held2 = held.pin.id; held.pin.x += (to.x - from.x) / view.k; held.pin.y += (to.y - from.y) / view.k; }
      else { view.x += to.x - from.x; view.y += to.y - from.y; }
    }
    down.set(e.pointerId, to);
  }
  function lift(e: PointerEvent) {
    if (!down.delete(e.pointerId) || down.size) return;
    const h = held;
    held = null;
    held2 = '';
    if (!h) return;
    if (h.moved) { if (h.pin && !seen) { h.pin.x = Math.round(h.pin.x); h.pin.y = Math.round(h.pin.y); changed(); } return; }
    if (e.type !== 'pointerup') return;
    if (h.pin) return tap(h.pin);
    const line = document.elementsFromPoint(e.clientX, e.clientY).find((x) => x instanceof SVGElement && x.hasAttribute('data-line')) as SVGElement | undefined;
    if (!line) { if (sheet) sheet = ''; tying = ''; return; }
    const [kind, i] = line.dataset.line!.split('.');
    if (kind === 'tied') { thread = Number(i); sheet = 'thread'; } else { const f = faint[Number(i)]; if (f) tie(f.a, f.b); }
  }
  function zoom(by: number, about: { x: number; y: number }, shift = { x: 0, y: 0 }) {
    const k = Math.max(0.12, Math.min(3, view.k * by));
    view = { k, x: about.x - ((about.x - view.x) * k) / view.k + shift.x, y: about.y - ((about.y - view.y) * k) / view.k + shift.y };
  }
  function wheel(e: WheelEvent) {
    if ((e.target as Element).closest('.sheet')) return;
    e.preventDefault();
    gliding = false;
    if (e.ctrlKey || !e.shiftKey) zoom(Math.exp(-e.deltaY / 500), at(e as unknown as PointerEvent));
  }
  function keys(e: KeyboardEvent, one: Pin) {
    const step = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[e.key];
    if (step && !seen) { e.preventDefault(); one.x += step[0]; one.y += step[1]; changed(); }
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(one); }
  }

  // Adding.
  let kind = $state<PinKind>('verse');
  let words = $state('');
  let wrong = $state(false);
  let found = $state<{ name: string; about: string }[]>([]);
  let arts = $state<{ n: number; title: string }[]>([]);
  const KINDS: [PinKind, () => string][] = [['verse', () => t('Verse')], ['note', () => t('Thought')], ['name', () => t('Person or place')], ['art', () => t('Engraving')], ['photo', () => t('Photo')]];
  const kindName = (k: PinKind) => (k === 'siege' ? t('Siege said') : KINDS.find((x) => x[0] === k)![1]());
  function choose(k: PinKind) {
    kind = k;
    words = '';
    wrong = false;
    found = [];
    if (k === 'art' && !arts.length) void host.engravings().then((a) => (arts = a));
  }
  async function verse() {
    const p = typed(words);
    const text = p?.verse ? await wordsOf(refAt(p)) : '';
    if (!p?.verse || !text) return void (wrong = true);
    // A few verses together hang as one card, under the first.
    const more = p.to && p.to > p.verse ? (await host.verses(p.book, p.chapter)).filter((v) => v.n >= p.verse! && v.n <= p.to!).map((v) => v.text).join(' ') : text;
    add('verse', `${named(refAt(p))}${p.to && p.to > p.verse ? `–${p.to}` : ''}`, more, { ref: refAt({ book: p.book, chapter: p.chapter, verse: p.verse }) });
  }
  $effect(() => { if (kind === 'name' && sheet === 'add') { const w = words; void host.names(w).then((f) => { if (w === words) found = f; }); } });
  async function photo(from: 'camera' | 'album') {
    const file = await host.photo(from).catch(() => null);
    if (!file) return;
    const name = `wall-${id()}`;
    try { await host.keep(name, file); add('photo', '', '', { pic: name }); } catch { say(t('This picture could not be opened. Try another one.')); }
  }

  // Keeping and sharing.
  const title = $derived(now.title || t('My wall'));
  let link = $state<{ id: string; at: number; url: string } | null>(null);
  let busy = $state(false);
  async function send() {
    const body = toSend($state.snapshot(wall));
    if (!body) return say(t('Photos stay on this device. Pin something else to share it as a link.'));
    busy = true;
    if (!link || link.id !== now.id || link.at !== now.at) {
      const r = await host.api('POST', '/shares', { kind: 'wall', title, body });
      if (r.status !== 201) { busy = false; return say(t('Could not make the link. Check the connection and try again.')); }
      link = { id: now.id, at: now.at, url: r.data.url };
    }
    busy = false;
    if (await host.share(link.url)) say(t('Link copied'));
  }
  async function picture() {
    busy = true;
    try { const b = await wallPicture($state.snapshot(wall), title); if (b) await host.shareFile(b, `${title}.jpg`); } catch { say(t('The picture could not be made.')); }
    busy = false;
  }
  function copy() {
    const w = { ...$state.snapshot(now), id: id(), at: Date.now(), data: JSON.stringify($state.snapshot(wall)) };
    all = [w, ...all];
    void host.saveWall(w);
    show(w);
    say(t('It is yours now. Change it as you like.'));
  }
  function away(w: KeptWall) {
    try { for (const p of readWall(JSON.parse(w.data))?.pins ?? []) if (p.k === 'photo' && p.pic) void host.drop(p.pic); } catch { /* Nothing in it to take away. */ }
    if (timer && now.id === w.id) { clearTimeout(timer); timer = null; }
    all = all.filter((x) => x.id !== w.id);
    void host.dropWall(w.id);
    if (now.id === w.id) show(all[0] ?? null);
    sheet = 'walls';
  }
  let sure = $state('');
  const pinsOf = (w: KeptWall) => { try { return readWall(JSON.parse(w.data))?.pins.length ?? 0; } catch { return 0; } };
  const path = (a: Pin, b: Pin) => { const h = hang(a, b); return `M${h.from.x} ${h.from.y}Q${h.mid.x} ${h.mid.y} ${h.to.x} ${h.to.y}`; };
  const onLine = (a: Pin, b: Pin) => { const h = hang(a, b); return { x: (h.from.x + 2 * h.mid.x + h.to.x) / 4, y: (h.from.y + 2 * h.mid.y + h.to.y) / 4 }; };
</script>

<div class="board" bind:this={board} bind:clientWidth={box.w} bind:clientHeight={box.h} role="application" aria-label={title} onpointerdown={press} onpointermove={move} onpointerup={lift} onpointercancel={lift} onwheel={wheel}>
  <div class="plane" class:gliding style="transform: translate({view.x}px, {view.y}px) scale({view.k})">
    {#each wall.pins as p (p.id)}
      <div class="pin {p.k}" class:held={held2 === p.id} class:on={picked === p.id && sheet === 'pin'} class:from={tying === p.id} class:fresh={fresh === p.id} data-pin={p.id} role="button" tabindex="0" aria-label="{kindName(p.k)}: {p.t || p.s.slice(0, 80)}" onkeydown={(e) => keys(e, p)} style="left: {p.x}px; top: {p.y}px; width: {WIDE}px; height: {TALL[p.k]}px; --lean: {lean(p.id)}deg">
        {#if p.k === 'art' && p.pic}<img src={host.art(Number(p.pic), true)} alt="" draggable="false" />
        {:else if p.k === 'photo' && p.pic}<span class="photo"><Kept name={p.pic} /></span>{/if}
        {#if p.t}<strong>{p.t}</strong>{/if}
        {#if p.s && p.k !== 'art' && p.k !== 'photo'}<span class="words">{p.s}</span>{/if}
      </div>
    {/each}
    <svg class="lines" aria-hidden="true">
      {#each faint as f, i (`${f.a}.${f.b}`)}{@const d = path(byId.get(f.a)!, byId.get(f.b)!)}<path class="faint" {d} /><path class="touch" data-line="faint.{i}" {d} />{/each}
      {#each wall.threads as x, i (`${x.a}.${x.b}`)}
        {@const d = path(byId.get(x.a)!, byId.get(x.b)!)}
        <path class="shade" {d} /><path class="red" {d} pathLength="1" /><path class="touch" data-line="tied.{i}" {d} />
        {#if x.s}{@const m = onLine(byId.get(x.a)!, byId.get(x.b)!)}{@const w = x.s.length > 30 ? `${x.s.slice(0, 29)}…` : x.s}<g transform="translate({m.x} {m.y})"><rect x={-w.length * 3.7 - 9} y="-13" width={w.length * 7.4 + 18} height="25" rx="3" /><text y="4.5" textLength={w.length > 8 ? w.length * 7.4 : undefined}>{w}</text></g>{/if}
      {/each}
      {#each wall.pins as p (p.id)}<circle cx={p.x + WIDE / 2} cy={p.y + 6} r="6.5" /><circle class="shine" cx={p.x + WIDE / 2 - 2} cy={p.y + 4} r="1.8" />{/each}
    </svg>
  </div>

  <div class="head"><button onclick={() => (sheet = sheet === 'walls' ? '' : 'walls')} disabled={seen}><b>{title}</b>{#if !seen}<svg class="ln" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>{/if}</button></div>
  {#if ready && !wall.pins.length && !sheet}<div class="empty"><h2>{t('Start with one verse')}</h2><p>{t('Pin what belongs together. Then pull a thread from one to the other, and write on it why.')}</p></div>{/if}
  {#if said}<p class="banner" role="status">{said}</p>
  {:else if tying}<p class="banner" role="status">{t('Now tap the pin it is tied to.')} <button onclick={() => (tying = '')}>{t('Cancel')}</button></p>
  {:else if faint.length && !sheet}<p class="banner gold">{t('The faint threads are links the Bible itself makes. Tap one to tie it.')} <button onclick={() => (hints = false)}>{t('Hide')}</button></p>{/if}

  {#if !sheet}<div class="tools">
    {#if seen}<button class="big" onclick={copy}>{t('Keep a copy')}</button>
    {:else}<button class="big" onclick={() => { choose('verse'); sheet = 'add'; }}><svg class="ln" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>{t('Pin something')}</button>{/if}
    <button onclick={() => fit()} disabled={!wall.pins.length} aria-label={t('See the whole wall')}><svg class="ln" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></svg></button>
    {#if !seen}<button onclick={() => (sheet = 'share')} disabled={!wall.pins.length} aria-label={t('Share')}><svg class="ln" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 15V4M8 8l4-4 4 4M5 13v7h14v-7" /></svg></button>{/if}
  </div>
  {:else}<div class="sheet" role="dialog" aria-label={title}>
    <button class="x" onclick={() => (sheet = '')} aria-label={t('Close')}>×</button>
    {#if sheet === 'add'}
      <h3>{t('What goes on the wall?')}</h3>
      <div class="seg">{#each KINDS as [k, name] (k)}<button aria-pressed={kind === k} onclick={() => choose(k)}>{name()}</button>{/each}</div>
      {#if kind === 'verse'}
        <form onsubmit={(e) => { e.preventDefault(); void verse(); }}><input type="text" bind:value={words} oninput={() => (wrong = false)} placeholder={t('John 3:16')} aria-label={t('Verse')} autocomplete="off" /><button class="btn" disabled={!words.trim()}>{t('Pin it')}</button></form>
        {#if wrong}<p class="note" role="alert">{t('No verse like that was found. Write it as John 3:16.')}</p>{/if}
      {:else if kind === 'note'}
        <textarea bind:value={words} maxlength="600" placeholder={t('A question, a hunch, a thing you noticed')} aria-label={t('Thought')}></textarea>
        <button class="btn wide" disabled={!words.trim()} onclick={() => add('note', '', words.trim())}>{t('Pin it')}</button>
      {:else if kind === 'name'}
        <input type="text" bind:value={words} placeholder={t('Moses, or Jericho')} aria-label={t('Person or place')} autocomplete="off" />
        <div class="cards">{#each found as f (f.name + f.about)}<button class="card" onclick={() => add('name', f.name, f.about)}><strong>{f.name}</strong><span>{f.about}</span></button>{/each}</div>
      {:else if kind === 'art'}
        <div class="arts">{#each arts as a (a.n)}<button onclick={() => add('art', t(a.title), '', { pic: String(a.n) })}><img src={host.art(a.n, true)} alt={t(a.title)} loading="lazy" /></button>{/each}</div>
      {:else}
        <div class="line even"><button class="btn" onclick={() => photo('camera')}>{t('Take a photo')}</button><button class="btn soft" onclick={() => photo('album')}>{t('Choose a photo')}</button></div>
        <p class="note">{t('Photos stay on this device. They are in the picture you share, but not in a link, and not on your other devices.')}</p>
      {/if}
    {:else if sheet === 'pin' && pin}
      <span class="eyebrow">{kindName(pin.k)}</span>
      {#if pin.t}<h3>{pin.t}</h3>{/if}
      {#if pin.k === 'note' && !seen}<textarea bind:value={pin.s} maxlength="600" oninput={changed} aria-label={t('Thought')}></textarea>
      {:else if pin.s}<p class="long">{pin.s}</p>{/if}
      <div class="line even">
        {#if pin.ref}{@const to = placeOf(pin.ref)}<button class="btn soft" onclick={() => { leave(); if (to) host.open(to); }}>{t('Open it')}</button>{/if}
        {#if !seen}<button class="btn" disabled={wall.pins.length < 2} onclick={() => { tying = pin.id; sheet = ''; }}>{t('Tie a thread')}</button>{/if}
      </div>
      {#if !seen}<button class="quiet" onclick={() => drop(pin)}>{t('Take it down')}</button>{/if}
    {:else if sheet === 'thread' && wall.threads[thread]}
      {@const x = wall.threads[thread]}
      <span class="eyebrow">{t('Thread')}</span>
      <h3>{byId.get(x.a)?.t || byId.get(x.a)?.s.slice(0, 40)} · {byId.get(x.b)?.t || byId.get(x.b)?.s.slice(0, 40)}</h3>
      {#if seen}<p class="long">{x.s}</p>{:else}
        <input type="text" bind:value={x.s} oninput={changed} maxlength="200" placeholder={t('What ties them together?')} aria-label={t('What ties them together?')} />
        <div class="line even"><button class="btn soft" onclick={() => { wall.threads.splice(thread, 1); sheet = ''; changed(); }}>{t('Cut it')}</button><button class="btn" onclick={() => (sheet = '')}>{t('Done')}</button></div>
      {/if}
    {:else if sheet === 'share'}
      <h3>{t('Share this wall')}</h3>
      <button class="btn wide" disabled={busy} onclick={send}>{busy ? t('One moment…') : t('As a link')}</button>
      <p class="note">{t('Anyone with the link sees the wall as it is now, and can keep a copy of their own.')}</p>
      <button class="btn soft wide" disabled={busy} onclick={picture}>{t('As a picture')}</button>
    {:else if sheet === 'walls'}
      <h3>{t('Your walls')}</h3>
      <label>{t('Name of this wall')}<input type="text" bind:value={now.title} oninput={changed} maxlength="80" placeholder={t('My wall')} /></label>
      <div class="cards">
        {#each all.filter((w) => w.id !== now.id) as w (w.id)}<div class="row"><button class="card" onclick={() => show(w)}><strong>{w.title || t('My wall')}</strong><span>{t('Pins: {n}', { n: pinsOf(w) })}</span></button><button class="quiet" onclick={() => (sure === w.id ? away(w) : (sure = w.id))}>{sure === w.id ? t('Really delete it?') : t('Delete')}</button></div>{/each}
      </div>
      <button class="btn soft wide" onclick={() => show(null)} disabled={!wall.pins.length}>{t('Start a new wall')}</button>
      <p class="note">{t('Your walls are kept on this device, and with your account when you are signed in.')}</p>
    {/if}
  </div>{/if}
</div>

<style>
  .board { position: relative; height: calc(100dvh - 266px); min-height: 440px; margin: 0 calc(-1 * var(--space-5)); overflow: hidden; touch-action: none; user-select: none; -webkit-user-select: none; cursor: grab; color: #f0e6d2; background-color: #14100c; background-image: radial-gradient(120% 90% at 50% 34%, transparent 30%, rgb(4 3 2 / 0.86)), radial-gradient(rgb(255 214 150 / 0.055) 1px, transparent 1.4px), radial-gradient(rgb(0 0 0 / 0.5) 1px, transparent 1.6px), radial-gradient(90% 70% at 50% 30%, #4a3421, #1f160e); background-size: auto, 7px 7px, 11px 11px, auto; background-position: 0 0, 0 0, 3px 5px, 0 0; }
  :global(.rm.app) .board { height: calc(100dvh - 130px); }
  @media (min-width: 720px) { .board { height: calc(100dvh - 230px); margin-inline: 0; border-radius: 22px; } }
  .plane { position: absolute; left: 0; top: 0; transform-origin: 0 0; will-change: transform; }
  .plane.gliding { transition: transform 620ms cubic-bezier(0.2, 0.8, 0.2, 1); }
  .pin { position: absolute; box-sizing: border-box; display: flex; flex-direction: column; gap: 4px; padding: 17px 13px 10px; overflow: hidden; rotate: var(--lean); background: #efe4cb; color: #2a1f14; border-radius: 2px; box-shadow: 0 1px 0 rgb(255 255 255 / 0.35) inset, 0 12px 22px -6px rgb(0 0 0 / 0.75); cursor: grab; transition: box-shadow 200ms, scale 200ms; }
  .pin.held { scale: 1.06; box-shadow: 0 26px 40px -8px rgb(0 0 0 / 0.85); z-index: 2; }
  .pin.on, .pin.from, .pin:focus-visible { outline: 3px solid #e8b659; outline-offset: 3px; }
  .pin.fresh { animation: hung 460ms cubic-bezier(0.2, 1.3, 0.4, 1); }
  @keyframes hung { from { opacity: 0; scale: 1.5; rotate: 8deg; } }
  .pin strong { font: 600 15px/1.2 var(--reading-font); color: #7c2d12; }
  .pin .words { font: 400 13.5px/1.38 var(--reading-font); overflow: hidden; mask-image: linear-gradient(#000 78%, transparent); flex: 1; }
  .pin.note { background: #f1cf6b; } .pin.note .words { font: 500 15px/1.35 var(--reading-font); }
  .pin.name { background: #dcd6c6; border-top: 5px solid #5a4a36; } .pin.name strong { color: #2a1f14; font-size: 19px; }
  .pin.siege { background: #1c222b; color: #dde4ec; } .pin.siege strong { color: #f0b95a; }
  .pin.art, .pin.photo { background: #f7f3ea; padding: 9px 9px 10px; } .pin img, .photo { width: 100%; flex: 1; min-height: 0; object-fit: cover; pointer-events: none; }
  .pin.art img { filter: sepia(0.25) contrast(1.05); } .pin.art strong { color: #2a1f14; font-size: 13px; text-align: center; }
  .lines { position: absolute; left: 0; top: 0; width: 1px; height: 1px; overflow: visible; pointer-events: none; }
  .lines path { fill: none; stroke-linecap: round; }
  .lines .red { stroke: #d32f22; stroke-width: 3.2; stroke-dasharray: 1; animation: pull 700ms ease-out; }
  @keyframes pull { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
  .lines .shade { stroke: rgb(0 0 0 / 0.5); stroke-width: 4; translate: 2px 7px; }
  .lines .faint { stroke: #e8b659; stroke-width: 2; stroke-dasharray: 3 8; opacity: 0.8; }
  .lines .touch { stroke: transparent; stroke-width: 30; pointer-events: stroke; }
  .lines rect { fill: #f7efdc; stroke: #8a2a1c; } .lines text { fill: #2a1f14; font: 600 13px var(--ui-font); text-anchor: middle; }
  .lines circle { fill: #c4281b; stroke: rgb(0 0 0 / 0.45); } .lines .shine { fill: rgb(255 255 255 / 0.7); stroke: none; }
  .head { position: absolute; top: 12px; inset-inline-start: 14px; max-width: 70%; }
  .head button { display: flex; align-items: center; gap: 6px; min-height: 44px; max-width: 100%; padding: 0 16px; border-radius: 999px; border: 1px solid rgb(255 236 200 / 0.2); background: rgb(12 9 6 / 0.78); color: inherit; font: 600 1rem var(--reading-font); cursor: pointer; }
  .head b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .empty { position: absolute; inset: 0; display: grid; align-content: center; justify-items: center; padding: 30px; text-align: center; pointer-events: none; } .empty p { max-width: 30ch; color: #cdbd9f; line-height: 1.5; margin: 6px 0 0; }
  .pg.rm .empty h2, :global(.pg.rm) .empty h2 { font: 600 2rem var(--reading-font); margin: 0; padding: 0; border: 0; color: #f6ecd8; text-transform: none; letter-spacing: 0; }
  .banner { position: absolute; inset-inline: 14px; bottom: 84px; margin: 0 auto; width: fit-content; max-width: 92%; padding: 10px 16px; border-radius: 16px; background: rgb(12 9 6 / 0.88); border: 1px solid rgb(255 236 200 / 0.2); font-size: 0.93rem; line-height: 1.4; } .banner.gold { border-color: rgb(232 182 89 / 0.55); }
  .banner button { border: 0; background: none; color: #e8b659; font: 600 0.93rem var(--ui-font); padding: 8px 4px; margin: -8px 0; cursor: pointer; }
  .tools { position: absolute; bottom: 16px; inset-inline: 14px; display: flex; justify-content: center; gap: 10px; }
  .tools button { display: grid; grid-auto-flow: column; place-items: center; gap: 8px; min-width: 52px; min-height: 52px; border-radius: 999px; border: 1px solid rgb(255 236 200 / 0.22); background: rgb(12 9 6 / 0.85); color: #f6ecd8; font: 600 1rem var(--ui-font); cursor: pointer; } .tools .big { padding: 0 24px; background: #c4281b; border-color: #e0584b; color: #fff; } .tools button:disabled { opacity: 0.45; }
  .sheet { position: absolute; inset-inline: 0; bottom: 0; max-height: 76%; max-width: 560px; margin: 0 auto; overflow: auto; padding: 20px var(--space-5) 24px; border-radius: 24px 24px 0 0; background: var(--surface); color: var(--text); box-shadow: 0 -20px 50px rgb(0 0 0 / 0.6); cursor: auto; touch-action: pan-y; animation: up 280ms var(--ease-out); }
  @keyframes up { from { transform: translateY(40%); opacity: 0; } }
  .sheet h3 { padding-inline-end: 44px; } .x { position: absolute; top: 10px; inset-inline-end: 12px; width: 44px; height: 44px; border: 0; background: none; color: var(--muted); font-size: 1.7rem; cursor: pointer; }
  .sheet form { display: flex; gap: 10px; } .sheet form .btn { flex: none; } .long { font-family: var(--reading-font); font-size: 1.08rem; line-height: 1.55; white-space: pre-line; user-select: text; -webkit-user-select: text; }
  .sheet textarea { min-height: 100px; margin-bottom: 10px; }
  .quiet { min-height: 44px; width: 100%; border: 0; background: none; color: var(--muted); font: inherit; font-size: 0.95rem; cursor: pointer; } .row { display: grid; }
  .arts { display: grid; grid-template-columns: repeat(auto-fill, minmax(92px, 1fr)); gap: 8px; } .arts button { padding: 0; border: 0; background: none; cursor: pointer; } .arts img { display: block; width: 100%; aspect-ratio: 1; object-fit: cover; border-radius: 10px; }
  @media (prefers-reduced-motion: reduce) { .plane.gliding { transition: none; } .pin.fresh, .lines .red, .sheet { animation: none; } }
</style>
