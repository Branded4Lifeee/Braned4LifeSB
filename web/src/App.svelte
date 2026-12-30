<script lang="ts">
  import { give } from './lib/daily';
  import { calm } from './lib/motion';
  import Aurora from './lib/Aurora.svelte';
  import Reader from './lib/Reader.svelte';
  import BookSheet from './lib/BookSheet.svelte';
  import DisplaySheet from './lib/DisplaySheet.svelte';
  import { power, thrifty } from './lib/power.svelte';
  import { themes, themeNames, themeOf } from './lib/themes';
  import { books as loadBooks, type Book } from './lib/data';
  import { settings, persistSettings, type Place } from './lib/settings.svelte';
  import { parse, href } from './lib/route.svelte';
  import { at, local } from './lib/base';
  import Mine from './lib/Mine.svelte';
  import Doors from './lib/Doors.svelte';
  import Help from './lib/guide/Help.svelte';
  import Tour from './lib/guide/Tour.svelte';
  import { leaf, openDoor, whereIs } from './lib/doors';
  import { opened as noteOpened } from './lib/shelf.svelte';
  import Search from './lib/Search.svelte';
  import Command from './lib/Command.svelte';
  import Jump from './lib/Jump.svelte';
  import { newLook } from './lib/preview';
  import Embers from './lib/Embers.svelte';
  import { tick } from 'svelte';
  import Today from './lib/Today.svelte';
  import Siege from './lib/siege/Siege.svelte';
  import { siege, loadStatus as loadSiege, openSiege } from './lib/siege/siege.svelte';
  import Plans from './lib/Plans.svelte';
  import Guide from './lib/Guide.svelte';
  import { pwa, applyUpdate } from './lib/pwa.svelte';
  import ListenBar from './lib/ListenBar.svelte';
  import { radio as onRadio } from './lib/station/station.svelte';
  import { connectListen } from './lib/listen.svelte';
  import { snapshot } from './lib/user/store';
  import { status } from './lib/user/status.svelte';
  import { startAutoFile } from './lib/user/autofile.svelte';
  import { startSync } from './lib/user/sync.svelte';
  import { loadAccount, accountState } from './lib/user/account.svelte';
  import { unread, watchUnread, refreshUnread } from './lib/messages.svelte';
  import { ROOM_LOOKS, roomLook } from './lib/room/looks';
  import Report from './lib/Report.svelte';
  import { openReport, watchErrors } from './lib/report.svelte';
  import RingBanner from './lib/RingBanner.svelte';
  import OwnVoice from './lib/OwnVoice.svelte';
  import { t as tr, msg } from './lib/i18n/index.svelte';

  persistSettings();
  // Shown inside the Android app (lib/live/live_page.dart): the app has its own bars.
  const inApp = 'B4L' in globalThis;

  let books: Book[] = $state([]);
  let place: Place = $state({ ...settings.place });
  let held: string[] = $state([]);
  let country: string | null = $state(null);
  let pickBook = $state(false);
  let display = $state(false);
  /** The jump-to-anything menu, and words it sent to the Search page. */
  let menu = $state(false);
  let searchFor = $state('');
  let failed = $state(false);
  // The welcome tour waits while someone is reading the privacy notice, the
  // terms or the credits, or is on a page for a hard moment (/now), so a first visit to those pages shows the page.
  const READING_ONLY = /^\/(privacy|terms|about|(now|live|life|home|sober|heart|dads|easy|giveout|wear|parish|tongues|riders|giveback)(\/.*)?)\/?$/;
  let touring = $state((() => { try { if (inApp) return false; return localStorage.getItem('b4l.tour') === 'again' || (!READING_ONLY.test(local(location.pathname)) && !localStorage.getItem('b4l.toured') && !localStorage.getItem('b4l.settings')); } catch { return false; } })());
  // a study sent as a link: /mine#b4l-study:... (or any address with
  // that hash). A /s/ link to a list, notes or a plan comes here as #s=<id>.
  const sent = decodeURIComponent(location.hash.slice(1));
  const incoming = sent.startsWith('b4l-study:') ? sent : /^s=[a-z0-9]{10}$/.test(sent) ? `/s/${sent.slice(2)}` : '';
  // A sync link from another device: /mine#sync=CODE. The code stays after #, so it is never sent to the server.
  const syncCode = sent.startsWith('sync=') ? sent.slice(5) : '';
  if (incoming) history.replaceState(null, '', at('settings'));
  if (syncCode) history.replaceState(null, '', at('settings/account'));
  type View = 'today' | 'read' | 'search' | 'mine' | 'plans' | 'guide' | 'prayer' | 'feasts' | 'light' | 'paths' | 'memory' | 'connections' | 'glance' | 'maps' | 'timeline' | 'charts' | 'about' | 'privacy' | 'terms' | 'study' | 'kinds' | 'compare' | 'retold' | 'variants' | 'quotes' | 'guides' | 'topics' | 'dictionary' | 'articles' | 'connect' | 'learn' | 'aramaic' | 'library' | 'shelf' | 'stories' | 'prayerbook' | 'group' | 'sermons' | 'journal' | 'recap' | 'notebook' | 'radio' | 'shared' | 'explore' | 'settings' | 'packs' | 'studies' | 'together' | 'devotional' | 'church' | 'gallery' | 'messages' | 'now' | 'discover' | 'listen' | 'page' | 'games' | 'live' | 'world' | 'life' | 'home' | 'daily' | 'sight' | 'make' | 'sober' | 'heart' | 'dads' | 'easy' | 'giveout' | 'wear' | 'parish' | 'tongues' | 'riders' | 'giveback' | 'onair';
  function viewAt(path: string): View {
    const p = local(path);
    for (const v of ['read', 'search', 'mine', 'plans', 'guide', 'prayer', 'feasts', 'light', 'paths', 'memory', 'connections', 'glance', 'maps', 'timeline', 'charts', 'about', 'privacy', 'terms', 'study', 'kinds', 'compare', 'retold', 'variants', 'quotes', 'guides', 'topics', 'dictionary', 'articles', 'connect', 'learn', 'aramaic', 'library', 'shelf', 'stories', 'prayerbook', 'group', 'sermons', 'journal', 'recap', 'notebook', 'radio', 'shared', 'explore', 'settings', 'packs', 'studies', 'together', 'devotional', 'church', 'gallery', 'messages', 'now', 'discover', 'listen', 'page', 'games', 'live', 'world', 'life', 'home', 'daily', 'sight', 'make', 'sober', 'heart', 'dads', 'easy', 'giveout', 'wear', 'parish', 'tongues', 'riders', 'giveback', 'onair'] as const) if (p === `/${v}` || p.startsWith(`/${v}/`)) return v;
    return 'today';
  }
  const planAt = (path: string) => /^\/plans\/([^/]+)/.exec(local(path))?.[1] ?? null;
  // Someone chose what this device opens with (notes/EASY.md).
  const easyStart = !inApp && !incoming && !syncCode && settings.start && !settings.kids && viewAt(location.pathname) === 'today' ? settings.start : '';
  let view: View = $state(incoming || syncCode ? 'settings' : easyStart ? 'easy' : viewAt(location.pathname));
  let planKey: string | null = $state(planAt(location.pathname));
  const pathAt = (path: string) => {
    const m = /^\/paths\/([^/]+)(?:\/(\d+))?/.exec(local(path));
    return { id: m ? decodeURIComponent(m[1]) : null, step: m?.[2] ? Number(m[2]) - 1 : null };
  };
  let pathRoute = $state(pathAt(location.pathname));
  /** The item open in a view that has one: a place on the map, a chart. */
  const subAt = (path: string) => {
    const m = /^\/(?:today|settings|explore|maps|charts|kinds|compare|retold|guides|topics|articles|learn|aramaic|stories|prayerbook|group|sermons|shared|packs|studies|church|now|discover|listen|page|games|live|world|life|home|daily|sight|make|sober|heart|dads|easy|giveout|wear|parish|tongues|riders|giveback|onair)\/([^/]+)/.exec(local(path))?.[1];
    return m ? decodeURIComponent(m) : null;
  };
  let subKey: string | null = $state(easyStart || subAt(location.pathname));
  /** A theme opened from a study pack starts with following it. */
  let themeNow = $state(false);
  // Something was handed to a room (give, in daily.ts), which may be open already.
  let handed = $state(0);
  function openMake(v: string) {
    handed++;
    const [wing, key] = v.split('/');
    openSub(wing as View, key);
  }
  function openSub(v: View, key: string | null) {
    const swap = () => {
      view = v;
      subKey = key;
      scrollTo({ top: 0, behavior: 'instant' });
    };
    document.documentElement.dataset.move = 'pick';
    if (document.startViewTransition && !calm()) document.startViewTransition(swap);
    else swap();
    history.pushState(null, '', at(key ? `${v}/${encodeURIComponent(key)}` : v));
  }
  const TITLES: Record<View, string> = { today: msg('Today'), read: '', search: msg('Search'), mine: msg('You'), plans: msg('Reading plans'), guide: msg('How are you?'), prayer: msg('Daily prayer'), feasts: msg('Feasts and seasons'), light: msg('Daily Light'), paths: msg('Study paths'), memory: msg('Learn by heart'), connections: msg('Every connection'), glance: msg('Your Bible at a glance'), maps: msg('Maps'), timeline: msg('Timeline'), charts: msg('Charts and family trees'), about: msg('Sources and credits'), privacy: msg('Privacy'), terms: msg('Terms of use'), study: msg('Study'), kinds: msg('Browse by kind'), compare: msg('Side by side'), retold: msg('Told again'), variants: msg('Where the copies differ'), quotes: msg('The Old Testament in the New'), guides: msg('Book guides'), topics: msg('Topics'), dictionary: msg('Dictionary'), articles: msg('Themes and people'), connect: msg('Connections'), learn: msg('Learn Hebrew and Greek'), aramaic: msg('Aramaic'), library: msg('Library'), shelf: msg('Your bookshelf'), stories: msg('Story books'), prayerbook: msg('Prayer book'), group: msg('Reading plan'), sermons: msg('Sermon notes'), journal: msg('Prayer journal'), recap: msg('Your year'), notebook: msg('Your notes as a book'), radio: msg('Christian radio'), shared: msg('Shared with you'), explore: msg('Explore'), settings: msg('Settings'), packs: msg('Study packs'), studies: msg('Your studies'), together: msg('Together'), devotional: msg('Today’s devotional'), church: msg('Church mode'), gallery: msg('Public studies'), messages: msg('Messages'), now: msg('For this moment'), discover: msg('Discover'), listen: msg('Listen'), page: msg('A smarter page'), games: msg('Games'), live: msg('Live together'), world: msg('Time and place'), life: msg('Guided paths'), home: msg('Family and sharing'), daily: msg('Every day'), sight: msg('Sight and sound'), make: msg('Make it and keep it'), sober: msg('The sober road'), heart: msg('Memorize it'), dads: msg('Kids and dads'), easy: msg('Easy for everyone'), giveout: msg('Things to hand out'), wear: msg('Wear it'), parish: msg('The church kit'), tongues: msg('Two languages'), riders: msg('Road groups'), giveback: msg('Give back'), onair: msg('On the radio') };
  const addressOf = (v: View) => (v === 'read' ? href(place, books) : v === 'today' ? at('') : at(v));

  // A copy of everything once a day, kept in the browser (see Yours).
  void snapshot().catch(() => {});
  void startAutoFile();
  void startSync().catch(() => {});
  // Asks who is signed in only if this browser signed in before.
  void loadAccount();
  watchErrors();
  watchUnread();
  $effect(() => {
    if (accountState.status) void refreshUnread();
    // Back to the invite or message link that asked them to sign in.
    if (accountState.status === 'in') {
      let next: string | null = null;
      try {
        next = sessionStorage.getItem('b4l.messagesNext');
        sessionStorage.removeItem('b4l.messagesNext');
      } catch {
        /* No storage. */
      }
      if (next && (next.startsWith(at('messages')) || next.startsWith(at('live')))) {
        history.pushState(null, '', next);
        dispatchEvent(new PopStateEvent('popstate'));
      }
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) void snapshot().catch(() => {});
  });

  // A Sabbath (rooms/pages/Sabbath.svelte): until it ends, only reading,
  // prayer and help for a hard moment are here.
  const QUIET: View[] = ['read', 'prayer', 'prayerbook', 'journal', 'light', 'now', 'privacy', 'terms', 'about'];
  let minute = $state(Date.now());
  setInterval(() => (minute = Date.now()), 30_000);
  const resting = $derived(!inApp && settings.sabbath > minute);

  // The five places of the dock, in order, so moving between them can slide
  // the way the finger would expect.
  const TAB_OF: Partial<Record<View, number>> = { today: 0, read: 1, explore: 2, together: 3, mine: 4 };
  const ROOM_TABS: Partial<Record<View, number>> = { today: 0, read: 1, search: 2, mine: 3 };
  function moveTo(next: View) {
    if (!newLook) return 'pick';
    const buttons = [...(dockEl?.querySelectorAll('button') ?? [])];
    const from = buttons.findIndex((b) => b.classList.contains('on'));
    const to = (screening ? ROOM_TABS : TAB_OF)[next] ?? -1;
    if (from < 0 || to < 0 || from === to) return 'pick';
    return to > from ? 'tab-next' : 'tab-prev';
  }

  function show(next: View) {
    if (view === next) return;
    const swap = () => {
      view = next;
      scrollTo({ top: 0, behavior: 'instant' });
    };
    document.documentElement.dataset.move = moveTo(next);
    if (document.startViewTransition && !calm()) document.startViewTransition(swap);
    else swap();
    if (next !== 'plans') planKey = null;
    if (next !== 'paths') pathRoute = { id: null, step: null };
    subKey = null;
    history.pushState(null, '', addressOf(next));
  }

  // The screening room (lib/room), an optional look: rows of posters for a home,
  // and four tabs. The app has its own look, and a Sabbath and the children's
  // home keep the classic one.
  const uk = $derived(['GB', 'UK', 'GG', 'JE', 'IM'].includes(((country as string | null) ?? '').toUpperCase()));
  const screening = $derived(!inApp && newLook && !resting && !settings.kids ? roomLook(settings.room) : null);
  // Asked for once, not for each theme, so changing the theme leaves the page as it is.
  const roomOn = $derived(!!screening);
  const roomKit = $derived(roomOn ? import('./lib/room') : null);
  const atHome = $derived(!!screening && view === 'today' && !subKey);
  const finding = $derived(!!screening && view === 'search' && !searchFor);
  let allBooks = $state(false);
  /** The page now open, as the screening room's posters name it. */
  const pageKey = $derived(['world', 'life', 'home', 'daily', 'sight', 'make', 'sober', 'heart', 'dads', 'easy', 'giveout', 'wear', 'parish', 'tongues', 'riders', 'giveback', 'onair', 'now', 'discover', 'listen', 'page'].includes(view) ? `${view}/${subKey ?? ''}` : subKey ? '' : view);
  const ALONE = ['read', 'search', 'messages', 'live', 'games', 'maps', 'settings', 'about', 'privacy', 'terms', 'now/sos', 'now/breathe'];

  /** Any page by its name in the menu: "maps", or "sober/ride" in two parts. */
  function visit(v: string, k?: string | null) {
    const [first, key = k ?? null] = v.split('/');
    if (first === 'paths') openPath(null);
    else if (first === 'plans') openPlan(null);
    else if (key) openSub(first as View, key);
    else show(first as View);
  }
  /** Opens a page and points at its first button (Siege was asked how). */
  function point(v: string) {
    visit(v);
    let tries = 0;
    const look = setInterval(() => {
      const it = document.querySelector<HTMLElement>('main .btn:not(.soft), main button.primary, main .primary-wide');
      if (!it && ++tries < 20) return;
      clearInterval(look);
      if (!it) return;
      it.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' });
      it.classList.add('pointed');
      setTimeout(() => it.classList.remove('pointed'), 6000);
    }, 200);
  }
  /** Back to the section of Explore a page stands in. */
  function upFrom(v: string) {
    const at = whereIs(v);
    if (!at && v.startsWith('easy/')) return show('settings');
    openSub('explore', at ? `${at[0].key}.${at[1].key}` : null);
  }
  const helpView = $derived(subKey && !['explore', 'plans', 'paths', 'today', 'settings', 'studies', 'stories', 'games', 'aramaic', 'sermons'].includes(view) ? `${view}/${subKey}` : view);
  $effect(() => noteOpened(helpView));

  function openPoster(v: string) {
    if (v === 'siege') openSiege();
    else if (v === 'today') openSub('today', 'page');
    else if (v === 'paths') openPath(null);
    else if (v === 'plans') openPlan(null);
    else if (v.includes('/')) openSub(v.split('/')[0] as View, v.split('/')[1]);
    else {
      searchFor = '';
      show(v as View);
    }
  }
  /** A tab of the screening room. One already open goes back to its top. */
  function tab(next: View) {
    if (next === 'search') searchFor = '';
    if (view === next && !subKey) return scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' });
    if (view !== next) return show(next);
    subKey = null;
    scrollTo({ top: 0, behavior: 'instant' });
    history.pushState(null, '', addressOf(next));
  }
  function leaveRoom() {
    settings.room = '';
    scrollTo({ top: 0, behavior: 'instant' });
  }

  const chosen = $derived(themeOf(settings.theme, settings.own));
  const t = $derived(screening ?? (power.low && settings.saver ? thrifty(chosen) : chosen));
  const book = $derived(books.find((b) => b.id === place.book));

  // Colours from the chosen look.
  $effect(() => {
    const root = document.documentElement;
    root.dataset.theme = settings.theme;
    if (screening) root.dataset.room = screening.key;
    else delete root.dataset.room;
    for (const [k, v] of Object.entries(t)) {
      if (typeof v === 'string' && k !== 'label' && k !== 'key') root.style.setProperty(`--${k === 'headingFont' ? 'heading-font' : k}`, v);
    }
    root.style.colorScheme = t.dark ? 'dark' : 'light';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t.base);
  });

  /** The page now showing, said by screen readers when it changes. */
  let heard = $state('');

  // Keep the address, the title and the saved place in step with the chapter.
  $effect(() => {
    if (!books.length || !book) return;
    if (view !== 'read') {
      const own = view === 'explore' ? openDoor(subKey)?.door : subKey ? leaf(`${view}/${subKey}`) : null;
      document.title = `${tr(own?.title ?? TITLES[view])} · Branded 4 Life`;
      heard = tr(TITLES[view]);
      return;
    }
    const url = href(place, books);
    if (location.pathname !== url) history.replaceState(null, '', url);
    document.title = `${book.name}${book.chapters > 1 ? ' ' + place.chapter : ''} · Branded 4 Life`;
    heard = `${book.name}${book.chapters > 1 ? ' ' + place.chapter : ''}`;
    settings.place = { book: place.book, chapter: place.chapter };
  });

  loadBooks()
    .then((b) => {
      books = b;
      // Reading aloud turns the page along with it while the chapter is on show.
      connectListen(b, (p) => view === 'read' && go(p, 'next'));
      const fromUrl = parse(location.pathname, b);
      if (fromUrl) place = fromUrl;
      else if (!b.some((x) => x.id === place.book && place.chapter <= x.chapters)) place = { book: 1, chapter: 1 };
    })
    .catch(() => (failed = true));

  // A tapped notification opens its page in this tab (sw/sw.js).
  navigator.serviceWorker?.addEventListener('message', (e) => {
    const path = (e.data as { open?: unknown } | null)?.open;
    if (typeof path !== 'string' || !path.startsWith(at(''))) return;
    history.pushState(null, '', path);
    dispatchEvent(new PopStateEvent('popstate'));
  });

  // The last answer is kept, so the same translations are held back offline.
  const useRegion = (r: { held?: unknown; country?: unknown } | null) => {
    if (r && Array.isArray(r.held)) held = r.held;
    if (r && typeof r.country === 'string') country = r.country;
  };
  try {
    useRegion(JSON.parse(localStorage.getItem('b4l.region') ?? 'null'));
  } catch {}
  fetch(at('api/region'))
    .then((r) => (r.ok ? r.json() : null))
    .then((r) => {
      useRegion(r);
      if (r) localStorage.setItem('b4l.region', JSON.stringify(r));
    })
    .catch(() => {});

  function openPath(id: string | null, step: number | null = null) {
    const swap = () => {
      view = 'paths';
      pathRoute = { id, step };
      scrollTo({ top: 0, behavior: 'instant' });
    };
    document.documentElement.dataset.move = 'pick';
    if (document.startViewTransition && !calm()) document.startViewTransition(swap);
    else swap();
    history.pushState(null, '', at(id ? `paths/${encodeURIComponent(id)}${step != null ? `/${step + 1}` : ''}` : 'paths'));
  }

  function openPlan(key: string | null) {
    const swap = () => {
      view = 'plans';
      planKey = key;
      scrollTo({ top: 0, behavior: 'instant' });
    };
    document.documentElement.dataset.move = 'pick';
    if (document.startViewTransition && !calm()) document.startViewTransition(swap);
    else swap();
    history.pushState(null, '', at(key ? `plans/${encodeURIComponent(key)}` : 'plans'));
  }

  // The light behind the open section glides from the last one to it.
  let dockEl: HTMLElement | undefined = $state();
  let ember = $state({ x: 0, y: 0, w: 0, h: 0, on: false, ready: false });
  let emberTail: ReturnType<typeof setTimeout> | undefined;
  function placeEmber() {
    const b = dockEl?.querySelector<HTMLElement>('button.on');
    if (!b) return void (ember.on = false);
    const first = !ember.on;
    const to = { x: b.offsetLeft, y: b.offsetTop, w: b.offsetWidth, h: b.offsetHeight };
    // New look: the light moves like a drop of liquid. Its leading edge reaches
    // the new place first, stretching it across both, then the tail follows.
    if (newLook && !first && ember.ready && to.y === ember.y && to.x !== ember.x && !calm()) {
      const left = Math.min(ember.x, to.x);
      const right = Math.max(ember.x + ember.w, to.x + to.w);
      ember = { ...ember, x: left, w: right - left, on: true };
      clearTimeout(emberTail);
      emberTail = setTimeout(() => (ember = { ...ember, ...to }), 170);
      return;
    }
    ember = { ...to, on: true, ready: ember.ready && !first };
    if (!ember.ready) requestAnimationFrame(() => requestAnimationFrame(() => (ember.ready = true)));
  }
  $effect(() => {
    void view;
    void resting;
    void screening;
    void tr('Today');
    void tick().then(placeEmber);
  });

  // New look: a ripple of light wherever a finger or pointer presses, and a
  // short buzz on the dock's tabs where the phone allows it.
  $effect(() => {
    if (!newLook || calm()) return;
    const press = (e: PointerEvent) => {
      // Only on things that can be pressed: a scroll should not flash.
      const target = (e.target as HTMLElement | null)?.closest?.('button, a, [role="option"], [role="tab"], .verse');
      if (!target) return;
      const ring = document.createElement('span');
      ring.className = 'touchlight';
      ring.style.left = `${e.clientX}px`;
      ring.style.top = `${e.clientY}px`;
      document.body.append(ring);
      ring.addEventListener('animationend', () => ring.remove(), { once: true });
      if (target.closest('.dock button')) navigator.vibrate?.(8);
    };
    addEventListener('pointerdown', press, { passive: true });
    return () => removeEventListener('pointerdown', press);
  });

  // Siege, the Bible teacher, shows its button once the server says it is on.
  void loadSiege();

  function go(p: Place, from?: 'next' | 'prev' | 'pick') {
    if (from === 'pick') document.documentElement.dataset.move = 'pick';
    if (view !== 'read') {
      view = 'read';
      place = p;
      history.pushState(null, '', href(p, books));
      return;
    }
    if (p.book === place.book && p.chapter === place.chapter && !p.verse) return;
    if (p.book !== place.book || p.chapter !== place.chapter) history.pushState(null, '', href(p, books));
    place = p;
  }
</script>

<svelte:window
  onresize={placeEmber}
  onpopstate={() => {
    view = viewAt(location.pathname);
    planKey = planAt(location.pathname);
    pathRoute = pathAt(location.pathname);
    subKey = subAt(location.pathname);
    const p = parse(location.pathname, books);
    if (p) {
      document.documentElement.dataset.move = 'pick';
      place = p;
    }
  }}
/>

{#if touring && books.length}
  <Tour {books} {view} open={visit} go={(p) => go(p, 'pick')} done={() => { touring = false; try { localStorage.setItem('b4l.toured', '1'); localStorage.removeItem('b4l.tour'); } catch {} }} />
{/if}
{#if newLook}
<Command
  bind:open={menu}
  {books}
  go={(p) => go(p, 'pick')}
  show={visit}
  search={(words) => {
    searchFor = words;
    show('search');
  }}
  actions={[
    ...(siege.on ? [{ id: 'siege', title: tr('Ask Siege'), run: () => openSiege() }] : []),
    { id: 'display', title: tr('Reading display'), run: () => (display = true) },
    ...(screening ? ROOM_LOOKS.map((l) => ({ id: `room-${l.key}`, title: tr('Look: {name}', { name: tr(l.label) }), hint: settings.room === l.key ? '✓' : l.scenic ? tr('With scenery') : undefined, run: () => (settings.room = l.key) })) : themeNames.map((name) => ({ id: `look-${name}`, title: tr('Look: {name}', { name: tr(themes[name].label) }), hint: settings.theme === name ? '✓' : undefined, run: () => (settings.theme = name) }))),
  ]}
/>
{:else}
<Jump {books} go={(p) => go(p, 'pick')} />
{/if}
{#if screening}<div class="rm-wall" aria-hidden="true"></div>{:else}<Aurora base={t.base} glow={t.glow} />{/if}
{#if newLook && !screening && t.dark && view !== 'read'}<Embers glow={t.glow} />{/if}

<a class="skip" href="#main">{tr('Skip to the page')}</a>
{#if !inApp && !atHome && !finding}
<header class="bar">
  <span class="mark" class:saving={status.state === 'saving'} title={status.state === 'failed' ? tr('Not saved') : tr('Saved on this device')}>
    <img src={at('brand/mark.webp')} alt="" width="28" height="28" />
  </span>
  <button class="place" onclick={() => (pickBook = true)} disabled={!books.length} aria-haspopup="dialog">
    {#if book}
      {book.name}{book.chapters > 1 ? ` ${place.chapter}` : ''}
    {:else}
      Branded 4 Life
    {/if}
    <svg class="caret" viewBox="0 0 12 12" width="10" height="10" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5" /></svg>
  </button>
  {#if newLook}
  <button class="tool" class:on={menu} onclick={() => (menu = true)} aria-label={tr('Search everything')} aria-haspopup="dialog" title={`${tr('Search everything')} (Ctrl K)`}>
    <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></svg>
  </button>
  {:else}
  <button class="tool" class:on={view === 'search'} onclick={() => show('search')} aria-label={tr('Search')} aria-current={view === 'search' ? 'page' : undefined}>
    <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></svg>
  </button>
  {/if}
  {#if siege.on && !resting}
    <button class="tool" class:on={siege.open} onclick={() => (siege.open ? (siege.open = false) : openSiege())} aria-label={tr('Ask Siege')} aria-expanded={siege.open}>
      <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" /><path d="M12 7.5v6M9.5 9.5h5" /></svg>
    </button>
  {/if}
  {#if view !== 'read'}<Help view={helpView} />{/if}
  <button class="tool type" onclick={() => (display = true)} aria-label={tr('Reading display')} aria-haspopup="dialog">Aa</button>
</header>
{/if}

{#snippet room(key: string)}
  {#await import('./lib/Rooms.svelte') then { default: Rooms }}
    {#key `${key} ${handed}`}<Rooms page={key} {books} {country} go={(p) => go(p, 'pick')} back={() => (key === 'begin' ? show('today') : screening || view === 'today' ? show(screening ? 'today' : 'explore') : settings.kids ? show('today') : upFrom(`${view}/${key}`))} visit={visit} sabbath={(until) => { settings.sabbath = until ?? 0; minute = Date.now(); }} />{/key}
  {/await}
{/snippet}

<p class="heard" aria-live="polite" aria-atomic="true">{heard}</p>
<main id="main" tabindex="-1">
  {#if failed}
    <div class="failed" role="alert">
      <p>{navigator.onLine ? tr('The books did not load just now.') : tr('You are offline, and the books are not saved on this device yet.')}</p>
      <p>{navigator.onLine ? tr('This is usually a slow connection. Your notes and marks are safe on this device.') : tr('Connect once and the whole Bible is kept for next time, so it works without a connection.')}</p>
      <button class="retry" onclick={() => location.reload()}>{tr('Try again')}</button>
      {#if navigator.onLine}<button class="retry" onclick={openReport}>{tr('Something’s wrong')}</button>{/if}
    </div>
  {:else if books.length}
    {#if resting && !QUIET.includes(view)}
      {@render room('sabbath')}
    {:else if (view === 'world' || view === 'life' || view === 'home' || view === 'daily' || view === 'sight' || view === 'make' || view === 'sober' || view === 'heart' || view === 'dads' || view === 'easy' || view === 'giveout' || view === 'wear' || view === 'parish' || view === 'tongues' || view === 'riders' || view === 'giveback' || view === 'onair') && subKey}
      {@render room(subKey)}
    {:else if atHome && roomKit}
      {#await roomKit then { Home }}<Home {books} open={openPoster} leave={leaveRoom} />{/await}
    {:else if finding && roomKit}
      {#await roomKit then { Find }}<Find open={openPoster} search={(words) => { searchFor = words; scrollTo({ top: 0, behavior: 'instant' }); }} />{/await}
    {:else if view === 'mine' || view === 'settings'}
      <Mine {visit} part={view === 'settings' ? 'settings' : 'yours'} sub={view === 'settings' ? subKey : null} openSettings={(k) => openSub('settings', k)} {books} go={(p) => go(p, 'pick')} {incoming} {syncCode} openMemory={() => show('memory')} openPaths={() => openPath(null)} openPlans={() => openPlan(null)} openView={(v) => (v === 'studies' ? openSub('studies', null) : show(v))} />
    {:else if view === 'together'}
      {#await import('./lib/Together.svelte') then { default: Together }}<Together read={() => show('read')} openPlan={(k) => openPlan(k)} openStudy={(id) => openSub('studies', id)} openMessages={() => show('messages')} openLive={(k) => openSub('live', k)} />{/await}
    {:else if view === 'live'}
      {#await import('./lib/live/Live.svelte') then { default: Live }}<Live page={subKey} {books} go={(p) => go(p, 'pick')} open={(k) => openSub('live', k)} back={() => show('together')} openMessages={(id) => { history.pushState(null, '', at(id ? `messages/${id}` : 'messages')); view = 'messages'; subKey = null; }} openAccount={() => openSub('settings', 'account')} />{/await}
    {:else if view === 'messages'}
      {#await import('./lib/Messages.svelte') then { default: Messages }}<Messages openAccount={() => openSub('settings', 'account')} openLive={(k) => openSub('live', k)} />{/await}
    {:else if (view === 'now' || view === 'discover' || view === 'listen' || view === 'page') && subKey}
      {@const room = view}
      {#await import('./lib/moments/Moments.svelte') then { default: Moments }}<Moments {room} page={subKey} {books} {country} go={(p) => go(p, 'pick')} back={() => (screening ? show('today') : upFrom(`${room}/${subKey}`))} />{/await}
    {:else if view === 'games'}
      {#await import('./lib/Games.svelte') then { default: Games }}<Games game={subKey} go={(p) => go(p, 'pick')} close={() => show('explore')} signIn={() => openSub('settings', 'account')} went={(k) => ((subKey = k), history.pushState(null, '', at(k ? `games/${k}` : 'games')))} />{/await}
    {:else if view === 'daily' || view === 'sight' || view === 'make' || view === 'sober' || view === 'heart' || view === 'dads' || view === 'easy' || view === 'giveout' || view === 'wear' || view === 'parish' || view === 'tongues' || view === 'riders' || view === 'giveback' || view === 'onair' || view === 'world' || view === 'life' || view === 'home' || view === 'explore' || view === 'study' || view === 'now' || view === 'discover' || view === 'listen' || view === 'page'}
      <Doors hidden={(v) => (v === 'radio' && uk) || (v === 'light' && held.includes('kjv'))} opened={view === 'explore' ? subKey : view} onopen={(k) => openSub('explore', k)} open={visit} />
    {:else if view === 'today' && settings.kids}
      {#await import('./lib/KidsHome.svelte') then { default: KidsHome }}<KidsHome {books} go={(p) => go(p, 'pick')} openStory={(k) => openSub('stories', k)} openTapes={(room) => openSub(room === 'tonight' ? 'home' : 'dads', room)} />{/await}
    {:else if view === 'today'}
      <Today
        {books}
        last={settings.place}
        go={(p) => go(p, 'pick')}
        resume={() => show('read')}
        openPlans={(key) => openPlan(key ?? null)}
        openGuide={() => show('guide')}
        openPrayer={() => show('prayer')}
        openFeasts={() => show('feasts')}
        openLight={() => show('light')}
        openPath={(id, step) => openPath(id, step ?? null)}
        openMemory={() => show('memory')}
        openYours={() => show('mine')}
        openTogether={() => show('together')}
        openDevotional={() => show('devotional')}
        openMoment={(room, key) => openSub(room, key)}
        openPage={visit}
        {held}
      />
    {:else if view === 'prayer'}
      {#await import('./lib/Prayer.svelte') then { default: Prayer }}<Prayer {books} go={(p) => go(p, 'pick')} openFeasts={() => show('feasts')} openBook={() => show('prayerbook')} />{/await}
    {:else if view === 'timeline'}
      {#await import('./lib/visual/Timeline.svelte') then { default: Timeline }}<Timeline {books} go={(p) => go(p, 'pick')} />{/await}
    {:else if view === 'maps'}
      {#await import('./lib/visual/Maps.svelte') then { default: Maps }}<Maps {books} go={(p) => go(p, 'pick')} opened={subKey} onopen={(k) => openSub('maps', k)} />{/await}
    {:else if view === 'charts'}
      {#await import('./lib/visual/Charts.svelte') then { default: Charts }}<Charts {books} go={(p) => go(p, 'pick')} opened={subKey} onopen={(k) => openSub('charts', k)} />{/await}
    {:else if view === 'connections'}
      {#await import('./lib/visual/Connections.svelte') then { default: Connections }}<Connections {books} go={(p) => go(p, 'pick')} />{/await}
    {:else if view === 'glance'}
      {#await import('./lib/visual/Glance.svelte') then { default: Glance }}<Glance {books} go={(p) => go(p, 'pick')} />{/await}
    {:else if view === 'memory'}
      {#await import('./lib/Memory.svelte') then { default: Memory }}<Memory {books} go={(p) => go(p, 'pick')} />{/await}
    {:else if view === 'paths'}
      {#await import('./lib/Paths.svelte') then { default: Paths }}<Paths {books} go={(p) => go(p, 'pick')} opened={pathRoute.id} step={pathRoute.step} onopen={openPath} />{/await}
    {:else if view === 'feasts'}
      {#await import('./lib/Feasts.svelte') then { default: Feasts }}<Feasts {books} go={(p) => go(p, 'pick')} />{/await}
    {:else if view === 'about' || view === 'privacy' || view === 'terms'}
      {#await import('./lib/About.svelte') then { default: About }}<About page={view} open={(p) => show(p)} />{/await}
    {:else if view === 'light' && !held.includes('kjv')}
      {#await import('./lib/DailyLight.svelte') then { default: DailyLight }}<DailyLight go={(p) => go(p, 'pick')} />{/await}
    {:else if view === 'kinds'}
      {#await import('./lib/study/Kinds.svelte') then { default: Kinds }}<Kinds {books} go={(p) => go(p, 'pick')} opened={subKey} onopen={(k) => openSub('kinds', k)} />{/await}
    {:else if view === 'compare' || view === 'retold'}
      {#await import('./lib/study/Compare.svelte') then { default: Compare }}<Compare {books} go={(p) => go(p, 'pick')} mode={view} opened={subKey} onopen={(k) => openSub(view, k)} />{/await}
    {:else if view === 'variants'}
      {#await import('./lib/study/Variants.svelte') then { default: Variants }}<Variants {books} go={(p) => go(p, 'pick')} />{/await}
    {:else if view === 'quotes'}
      {#await import('./lib/study/Quotes.svelte') then { default: Quotes }}<Quotes {books} go={(p) => go(p, 'pick')} />{/await}
    {:else if view === 'guides'}
      {#await import('./lib/study/Guides.svelte') then { default: Guides }}<Guides {books} go={(p) => go(p, 'pick')} opened={subKey} onopen={(k) => openSub('guides', k)} />{/await}
    {:else if view === 'topics'}
      {#await import('./lib/study/Topics.svelte') then { default: Topics }}<Topics {books} go={(p) => go(p, 'pick')} opened={subKey} onopen={(k) => { themeNow = false; openSub('topics', k); }} follow={themeNow} openStudy={(k) => openSub('studies', k)} />{/await}
    {:else if view === 'packs'}
      {#await import('./lib/Packs.svelte') then { default: Packs }}<Packs {books} go={(p) => go(p, 'pick')} opened={subKey} onopen={(k) => openSub('packs', k)} openPlan={(k) => openPlan(k)} openTheme={(id) => { themeNow = true; openSub('topics', String(id)); }} openMemory={() => show('memory')} />{/await}
    {:else if view === 'dictionary'}
      {#await import('./lib/study/Dictionary.svelte') then { default: Dictionary }}<Dictionary />{/await}
    {:else if view === 'articles'}
      {#await import('./lib/study/Articles.svelte') then { default: Articles }}<Articles {books} go={(p) => go(p, 'pick')} opened={subKey} onopen={(k) => openSub('articles', k)} openChart={(id) => openSub('charts', id)} />{/await}
    {:else if view === 'library'}
      {#await import('./lib/library/Library.svelte') then { default: Library }}<Library {books} go={(p) => go(p, 'pick')} open={(v, k) => (k ? openSub(v as View, k) : show(v as View))} />{/await}
    {:else if view === 'shelf'}
      {#await import('./lib/library/Bookshelf.svelte') then { default: Bookshelf }}<Bookshelf {books} go={(p) => go(p, 'pick')} />{/await}
    {:else if view === 'stories'}
      {#await import('./lib/library/Stories.svelte') then { default: Stories }}<Stories {books} go={(p) => go(p, 'pick')} opened={subKey} onopen={(k) => openSub('stories', k)} />{/await}
    {:else if view === 'connect'}
      {#await import('./lib/study/Connect.svelte') then { default: Connect }}<Connect {books} start={settings.place} go={(p) => go(p, 'pick')} />{/await}
    {:else if view === 'learn'}
      {#await import('./lib/study/Learn.svelte') then { default: Learn }}<Learn {books} go={(p) => go(p, 'pick')} opened={subKey} onopen={(k) => openSub('learn', k)} />{/await}
    {:else if view === 'journal'}
      {#await import('./lib/PrayerJournal.svelte') then { default: PrayerJournal }}<PrayerJournal {books} go={(p) => go(p, 'pick')} />{/await}
    {:else if view === 'radio'}
      {#await import('./lib/study/Radio.svelte') then { default: Radio }}<Radio {books} go={(p) => go(p, 'pick')} />{/await}
    {:else if view === 'notebook'}
      {#await import('./lib/Notebook.svelte') then { default: Notebook }}<Notebook {books} go={(p) => go(p, 'pick')} />{/await}
    {:else if view === 'devotional'}
      {#await import('./lib/Devotional.svelte') then { default: Devotional }}<Devotional {books} go={(p) => go(p, 'pick')} />{/await}
    {:else if view === 'recap'}
      {#await import('./lib/Recap.svelte') then { default: Recap }}<Recap {books} />{/await}
    {:else if view === 'church'}
      {#await import('./lib/Church.svelte') then { default: Church }}<Church {books} go={(p) => go(p, 'pick')} opened={subKey} onopen={(k) => openSub('church', k)} openLive={(k) => openSub('live', k)} />{/await}
    {:else if view === 'sermons'}
      {#await import('./lib/Sermons.svelte') then { default: Sermons }}<Sermons {books} go={(p) => go(p, 'pick')} opened={subKey} onopen={(k) => openSub('sermons', k)} />{/await}
    {:else if view === 'shared'}
      {#await import('./lib/Shared.svelte') then { default: Shared }}<Shared id={subKey ?? ''} {books} {country} visit={(v) => (v.includes('/') ? openSub(v.split('/')[0] as View, v.split('/')[1]) : show(v as View))} openStudy={(k) => openSub('studies', k)} go={(p) => go(p, 'pick')} openSermon={(k) => openSub('sermons', k)} />{/await}
    {:else if view === 'studies'}
      {#await import('./lib/Studies.svelte') then { default: Studies }}<Studies {books} go={(p) => go(p, 'pick')} opened={subKey} onopen={(k) => openSub('studies', k)} ongallery={() => show('gallery')} />{/await}
    {:else if view === 'gallery'}
      {#await import('./lib/Gallery.svelte') then { default: Gallery }}<Gallery {books} onopen={(id) => openSub('shared', id)} />{/await}
    {:else if view === 'group'}
      {#await import('./lib/GroupJoin.svelte') then { default: GroupJoin }}<GroupJoin id={subKey ?? ''} openPlan={(k) => openPlan(k)} />{/await}
    {:else if view === 'prayerbook'}
      {#await import('./lib/PrayerBook.svelte') then { default: PrayerBook }}<PrayerBook opened={subKey} onopen={(k) => openSub('prayerbook', k)} openPrayer={() => show('prayer')} />{/await}
    {:else if view === 'aramaic'}
      {#await import('./lib/study/Aramaic.svelte') then { default: Aramaic }}<Aramaic {books} go={(p) => go(p, 'pick')} opened={subKey} onopen={(k) => openSub('aramaic', k)} />{/await}
    {:else if view === 'guide'}
      <Guide {books} go={(p) => go(p, 'pick')} {country} openPray={() => openSub('live', 'pray')} />
    {:else if view === 'plans'}
      <Plans {books} go={(p) => go(p, 'pick')} opened={planKey} onopen={openPlan} />
    {:else if view === 'search'}
      {#key searchFor}<Search {books} go={(p) => go(p, 'pick')} {country} initial={searchFor} />{/key}
    {:else if !inApp && settings.taken > minute}
      {@render room('nobible')}
    {:else}
      <Reader {books} {place} {go} {held} clip={() => openSub('listen', 'clip')} openPage={(k) => openSub('page', k)} openDaily={settings.kids ? undefined : (k) => openSub('daily', k)} openMake={settings.kids ? undefined : openMake} />
    {/if}
    {#if roomKit && !atHome && !ALONE.includes(pageKey)}
      {#await roomKit then { Beside }}<Beside view={pageKey} open={openPoster} />{/await}
    {/if}
  {/if}
</main>

{#if pwa.updateReady}
  <div class="update" role="status">
    <span>{tr('A new version is ready.')}</span>
    <button onclick={applyUpdate}>{tr('Update now')}</button>
  </div>
{/if}

{#if !inApp}
<div class="dock-fade" aria-hidden="true"></div>
<OwnVoice />
{#if accountState.status === 'in'}<RingBanner open={() => { view = 'messages'; subKey = null; }} />{/if}
<nav class="dock" aria-label={tr('Sections')} bind:this={dockEl}>
  <span class="ember" class:on={newLook && ember.on} class:ready={ember.ready} style:translate={`${ember.x}px ${ember.y}px`} style:width={`${ember.w}px`} style:height={`${ember.h}px`} aria-hidden="true"></span>
  <a class="home" href={at('')} onclick={(e) => { e.preventDefault(); show('today'); }} aria-hidden="true" tabindex="-1"><img src={at('brand/mark.webp')} alt="" width="34" height="34" /><span>Branded 4 Life</span></a>
  {#if screening}
  <button class:on={view !== 'read' && view !== 'search' && !['mine', 'settings', 'studies', 'sermons', 'church', 'journal', 'recap', 'notebook', 'about', 'privacy', 'terms'].includes(view)} aria-current={atHome ? 'page' : undefined} onclick={() => tab('today')}>
    <svg class="ico" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M4 10.5 12 4l8 6.5V20h-5.5v-5.5h-5V20H4z" /></svg>{tr('Home')}{#if unread.count}<span class="unread" aria-label={tr('{n} unread messages', { n: unread.count })}>{unread.count > 99 ? '99+' : unread.count}</span>{/if}
  </button>
  <button class:on={view === 'read'} aria-current={view === 'read' ? 'page' : undefined} onclick={() => tab('read')}>
    <svg class="ico" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M2 5c3-1.5 7-1.5 10 1 3-2.5 7-2.5 10-1v14c-3-1.5-7-1.5-10 1-3-2.5-7-2.5-10-1z" /><path d="M12 6v14" /></svg>{tr('Bible')}
  </button>
  <button class:on={view === 'search'} aria-current={view === 'search' ? 'page' : undefined} onclick={() => tab('search')}>
    <svg class="ico" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></svg>{tr('Search')}
  </button>
  <button class:on={['mine', 'settings', 'studies', 'sermons', 'church', 'journal', 'recap', 'notebook', 'about', 'privacy', 'terms'].includes(view)} aria-current={view === 'mine' ? 'page' : undefined} onclick={() => tab('mine')}>
    <svg class="ico" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" /></svg>{tr('You')}
  </button>
  {:else}
  <button class:on={view === 'today'} aria-current={view === 'today' ? 'page' : undefined} onclick={() => show('today')}>
    <svg class="ico" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>{tr('Today')}
  </button>
  <button class:on={view === 'read'} aria-current={view === 'read' ? 'page' : undefined} onclick={() => show('read')}>
    <svg class="ico" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M2 5c3-1.5 7-1.5 10 1 3-2.5 7-2.5 10-1v14c-3-1.5-7-1.5-10 1-3-2.5-7-2.5-10-1z" /><path d="M12 6v14" /></svg>{tr('Bible')}
  </button>
  {#if !resting}
  <button class:on={['explore', 'study', 'library', 'shelf', 'stories', 'kinds', 'compare', 'retold', 'variants', 'quotes', 'guides', 'topics', 'dictionary', 'articles', 'connect', 'learn', 'aramaic', 'prayerbook', 'radio', 'packs', 'paths', 'memory', 'connections', 'feasts', 'charts', 'prayer', 'maps', 'timeline', 'guide', 'glance', 'light', 'plans', 'search', 'games', 'world', 'life', 'home', 'daily', 'sight', 'make', 'sober', 'heart', 'dads', 'easy', 'giveout', 'wear', 'parish', 'tongues', 'riders', 'giveback', 'onair'].includes(view)} aria-current={view === 'explore' ? 'page' : undefined} onclick={() => show('explore')}>
    <svg class="ico" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2 5-5 2 2-5z" /></svg>{tr('Explore')}
  </button>
  {/if}
  {#if !resting}
  <button class:on={['together', 'group', 'shared', 'gallery', 'messages'].includes(view)} aria-current={view === 'together' ? 'page' : undefined} onclick={() => show('together')}>
    <svg class="ico" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><circle cx="9" cy="8" r="3.2" /><circle cx="17" cy="9" r="2.5" /><path d="M3 19c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5M15 14.2c3 0 5.5 1.8 5.5 4.8" /></svg>{tr('Together')}{#if unread.count}<span class="unread" aria-label={tr('{n} unread messages', { n: unread.count })}>{unread.count > 99 ? '99+' : unread.count}</span>{/if}
  </button>
  {/if}
  {#if !resting}
  <button class:on={['mine', 'settings', 'studies', 'sermons', 'church', 'journal', 'recap', 'notebook', 'about', 'privacy', 'terms'].includes(view)} aria-current={view === 'mine' ? 'page' : undefined} onclick={() => show('mine')}>
    <svg class="ico" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" /></svg>{tr('You')}
  </button>
  {/if}
  {/if}
  {#key status.saves}
    <span class="saved" class:show={status.state === 'saved'} class:failed={status.state === 'failed'} role="status">
      {status.state === 'failed' ? tr('Not saved') : tr('Saved on this device')}
    </span>
  {/key}
</nav>
{/if}

{#if books.length}
  {#if roomKit}
    {#await roomKit then { Books }}<Books bind:open={pickBook} {books} current={place} go={(p) => go(p, 'pick')} all={() => (allBooks = true)} />{/await}
    <BookSheet bind:open={allBooks} {books} current={place} go={(p) => go(p, 'pick')} />
  {:else}
    <BookSheet bind:open={pickBook} {books} current={place} go={(p) => go(p, 'pick')} />
  {/if}
{/if}
<Report />
<DisplaySheet bind:open={display} {held} room={!!screening} />
<ListenBar {books} />
{#if onRadio.state !== 'off' && view !== 'radio'}
  {#await import('./lib/station/Bar.svelte') then { default: Bar }}<Bar onopen={() => show('radio')} />{/await}
{/if}
{#if books.length && siege.on && !resting}
  <Siege showPage={point} {books} {country} go={(p) => go(p, 'pick')} openAccount={() => openSub('settings', 'account')} openSermon={(id) => openSub('sermons', id)} pinIt={(pin) => { give({ pin }); openMake('make/wall'); }} handOn={(text) => { give({ text }); openMake('daily/voicemsg'); }} />
{/if}

<style>
  .heard { position: absolute; width: 1px; height: 1px; margin: -1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  .skip {
    position: fixed;
    top: 8px;
    left: 8px;
    z-index: 100;
    padding: 10px 16px;
    border-radius: 999px;
    background: var(--accent);
    color: var(--base);
    font-weight: 600;
    text-decoration: none;
    transform: translateY(-200%);
  }
  .skip:focus { transform: none; }
  main:focus { outline: none; }
  .update {
    position: fixed;
    left: 50%;
    bottom: calc(96px + env(safe-area-inset-bottom));
    z-index: 40;
    display: flex;
    gap: var(--space-3);
    align-items: center;
    padding: 8px 8px 8px 18px;
    border: 1px solid var(--line);
    border-radius: 999px;
    background: color-mix(in srgb, var(--base) 92%, transparent);
    backdrop-filter: blur(14px);
    box-shadow: 0 12px 40px rgb(0 0 0 / 0.35);
    transform: translateX(-50%);
    white-space: nowrap;
    animation: rise-in 0.4s cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  .update button {
    min-height: 40px;
    padding: 0 16px;
    border: none;
    border-radius: 999px;
    background: var(--accent);
    color: var(--base);
    font: inherit;
    font-weight: 700;
    cursor: pointer;
  }
  @keyframes rise-in {
    from {
      opacity: 0;
      transform: translate(-50%, 16px);
    }
  }
  .bar {
    position: sticky;
    top: 0;
    z-index: 10;
    display: grid;
    /* The mark, the place, then one 44px column for each tool, however many show. */
    grid-template-columns: 44px 1fr;
    grid-auto-flow: column;
    grid-auto-columns: 44px;
    align-items: center;
    gap: var(--space-1);
    padding: max(var(--space-2), env(safe-area-inset-top)) var(--space-3) var(--space-2);
    background: color-mix(in srgb, var(--base) 84%, transparent);
    backdrop-filter: blur(20px) saturate(1.2);
    -webkit-backdrop-filter: blur(20px) saturate(1.2);
    border-bottom: 1px solid color-mix(in srgb, var(--line) 55%, transparent);
    view-transition-name: bar;
  }
  .mark {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
  }
  .mark.saving img {
    animation: pulse 0.8s ease-in-out infinite;
  }
  @keyframes pulse {
    50% {
      transform: scale(0.9);
      opacity: 0.7;
    }
  }
  .mark img {
    filter: drop-shadow(0 0 8px color-mix(in srgb, var(--glow) 35%, transparent));
  }
  .place {
    justify-self: center;
    display: inline-flex;
    align-items: center;
    gap: 0.45em;
    min-height: 44px;
    padding: 0 var(--space-4);
    border-radius: 999px;
    border: none;
    background: none;
    color: var(--text);
    font-family: var(--heading-font), serif;
    font-size: min(1.08rem, 26px);
    max-width: 100%;
    min-width: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    font-weight: 500;
    letter-spacing: 0.01em;
    cursor: pointer;
    transition: background-color var(--dur-quick);
  }
  .place:hover {
    background: color-mix(in srgb, var(--text) 6%, transparent);
  }
  .caret {
    fill: none;
    stroke: var(--accent);
    stroke-width: 1.6;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .tool {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    border-radius: 50%;
    border: none;
    background: none;
    color: var(--text);
    cursor: pointer;
    transition: background-color var(--dur-quick), color var(--dur-quick);
  }
  .tool:hover { background: color-mix(in srgb, var(--text) 6%, transparent); }
  .tool svg {
    fill: none;
    stroke: currentColor;
    stroke-width: 1.6;
    stroke-linecap: round;
  }
  .tool.on { color: var(--accent); background: color-mix(in srgb, var(--accent) 14%, transparent); }
  .type {
    font-family: var(--reading-font);
    font-size: min(1.05rem, 24px);
    letter-spacing: 0.02em;
    white-space: nowrap;
  }
  /* The page fades out under the dock, so its words never sit behind the labels. */
  .dock-fade {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    height: calc(110px + env(safe-area-inset-bottom));
    z-index: 14;
    pointer-events: none;
    background: linear-gradient(to bottom, transparent, color-mix(in srgb, var(--base) 92%, transparent) 62%);
  }
  .dock {
    position: fixed;
    bottom: max(var(--space-3), env(safe-area-inset-bottom));
    left: 50%;
    transform: translateX(-50%);
    z-index: 15;
    display: flex;
    gap: 2px;
    padding: 5px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--raised) 94%, transparent);
    backdrop-filter: blur(20px) saturate(1.2);
    -webkit-backdrop-filter: blur(20px) saturate(1.2);
    border: 1px solid color-mix(in srgb, var(--line) 80%, transparent);
    box-shadow: 0 18px 40px -20px rgb(0 0 0 / 0.55), inset 0 1px 0 color-mix(in srgb, var(--text) 5%, transparent);
    view-transition-name: dock;
  }
  .dock button {
    min-height: 54px;
    min-width: 62px;
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    padding: 0 var(--space-2);
    border-radius: 999px;
    border: none;
    background: none;
    color: var(--muted);
    font: inherit;
    /* Capped: five places share the width of the phone. */
    font-size: min(0.72rem, 14px);
    overflow-wrap: normal;
    letter-spacing: 0.03em;
    line-height: 1.1;
    cursor: pointer;
    transition: background-color var(--dur-quick), color var(--dur-quick);
  }
  .dock button { position: relative; }
  /* Unread messages, on Together. */
  .dock .unread {
    position: absolute;
    top: 4px;
    inset-inline-end: 10px;
    min-width: 18px;
    height: 18px;
    padding: 0 5px;
    border-radius: 999px;
    display: grid;
    place-items: center;
    background: var(--accent);
    color: var(--base);
    font-size: 0.65rem;
    font-weight: 800;
    letter-spacing: 0;
    box-shadow: 0 0 12px -2px var(--accent);
  }
  /* Line icons in the text colour; the open section's glows like the fire in the icon. */
  .dock .ico {
    fill: none;
    stroke: currentColor;
    stroke-width: 1.7;
    stroke-linecap: round;
    stroke-linejoin: round;
    transition: transform 220ms var(--ease-out), filter 220ms;
  }
  .dock button.on .ico {
    transform: scale(1.06);
    filter: drop-shadow(0 0 6px color-mix(in srgb, var(--glow) 70%, transparent));
  }
  .dock .home {
    display: none;
  }
  /* On a wide screen the sections become a menu down the left side. */
  @media (min-width: 1100px) {
    :global(body) {
      padding-left: 240px;
    }
    .dock {
      top: 0;
      bottom: 0;
      left: 0;
      transform: none;
      width: 240px;
      box-sizing: border-box;
      flex-direction: column;
      gap: 4px;
      padding: var(--space-5) var(--space-4);
      border-radius: 0;
      border-width: 0 1px 0 0;
      box-shadow: none;
    }
    .dock .home {
      display: flex;
      align-items: center;
      gap: var(--space-3);
      padding: 0 var(--space-2) var(--space-5);
      color: var(--text);
      font-family: var(--heading-font), serif;
      font-size: 1.2rem;
      text-decoration: none;
    }
    .dock .home img {
      border-radius: 50%;
    }
    .dock button {
      flex-direction: row;
      justify-content: flex-start;
      gap: var(--space-3);
      min-height: 46px;
      padding: 0 var(--space-3);
      border-radius: 14px;
      font-size: 0.98rem;
      letter-spacing: 0;
    }
    .dock-fade {
      display: none;
    }
    .bar .mark {
      visibility: hidden;
    }
    .saved {
      bottom: var(--space-5);
      top: auto;
    }
  }
  .dock button.on {
    color: var(--accent);
  }
  :global(html:not([data-look='new'])) .dock button.on {
    background: color-mix(in srgb, var(--accent) 11%, transparent);
  }
  .dock button {
    position: relative;
    z-index: 1;
  }
  .dock button:not(.on):hover {
    color: var(--text);
  }
  /* One light sits behind the open section and glides to the next one. */
  .ember {
    position: absolute;
    left: 0;
    top: 0;
    border-radius: 999px;
    background: color-mix(in srgb, var(--accent) 13%, transparent);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 18%, transparent), 0 6px 18px -8px color-mix(in srgb, var(--glow) 55%, transparent);
    opacity: 0;
    pointer-events: none;
  }
  .ember.on {
    opacity: 1;
  }
  .ember.ready {
    transition:
      translate 460ms var(--ease-spring),
      width 460ms var(--ease-spring),
      height 460ms var(--ease-spring),
      opacity var(--dur-1);
  }
  /* New look: solid bars instead of live blur. Blurring the moving embers and
     scrolling page under them every frame is what made phones stutter. */
  :global(html[data-look='new']) .bar {
    background: color-mix(in srgb, var(--base) 96%, transparent);
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
  }
  :global(html[data-look='new']) .dock {
    background: var(--raised);
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
  }
  /* New look: the open tab's icon comes alive, and the light pours between tabs. */
  :global(html[data-look='new']) .ember.ready {
    transition:
      translate 300ms cubic-bezier(0.22, 1, 0.36, 1),
      width 300ms cubic-bezier(0.22, 1, 0.36, 1),
      height 300ms cubic-bezier(0.22, 1, 0.36, 1),
      opacity var(--dur-1);
  }
  :global(html[data-look='new']) .ember {
    background:
      radial-gradient(60% 90% at 50% 0%, color-mix(in srgb, var(--glow) 35%, transparent), transparent 70%),
      color-mix(in srgb, var(--accent) 14%, transparent);
    box-shadow:
      inset 0 0 0 1px color-mix(in srgb, var(--accent) 30%, transparent),
      0 6px 16px -8px rgb(0 0 0 / 0.6);
  }
  :global(html[data-look='new']) .dock button.on .ico {
    animation: come-alive 320ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  @keyframes come-alive {
    0% {
      transform: scale(0.85) rotate(-8deg);
    }
    100% {
      transform: none;
    }
  }
  :global(html[data-look='new']) .dock button:active .ico {
    transform: scale(0.85);
    transition: transform 90ms;
  }
  :global(.touchlight) {
    position: fixed;
    z-index: 9999;
    width: 120px;
    height: 120px;
    margin: -60px 0 0 -60px;
    border-radius: 50%;
    pointer-events: none;
    background: radial-gradient(circle, color-mix(in srgb, var(--accent) 45%, transparent) 0%, color-mix(in srgb, var(--glow) 18%, transparent) 40%, transparent 70%);
    animation: touchlight 650ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
  }
  @keyframes touchlight {
    from {
      transform: scale(0.1);
      opacity: 1;
    }
    to {
      transform: scale(1.4);
      opacity: 0;
    }
  }
  @media (min-width: 1100px) {
    .ember {
      border-radius: 14px;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .ember.ready {
      transition: opacity var(--dur-1);
    }
  }
  .saved {
    position: absolute;
    bottom: calc(100% + 8px);
    left: 50%;
    transform: translate(-50%, 6px);
    white-space: nowrap;
    font-size: 0.8rem;
    color: var(--muted);
    opacity: 0;
    pointer-events: none;
    transition: opacity 400ms, transform 400ms var(--ease-out);
  }
  .saved.show {
    animation: saved 2.4s var(--ease-out);
  }
  .saved.failed {
    opacity: 1;
    transform: translate(-50%, 0);
    color: #ff8a80;
  }
  @keyframes saved {
    10%,
    70% {
      opacity: 1;
      transform: translate(-50%, 0);
    }
  }
  .retry { min-height: 48px; padding: 0 var(--space-5); border-radius: 999px; border: none; background: var(--accent); color: var(--base); font: inherit; font-weight: 600; cursor: pointer; }
  .failed {
    text-align: center;
    color: var(--muted);
    padding: var(--space-7) var(--space-5);
  }
</style>
