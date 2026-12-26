<script lang="ts">
  // Church mode: plan the order of service, put it on the projector a screen
  // at a time, and share it as a link the church can follow (church.ts).
  import { t } from './i18n/index.svelte';
  import type { Book } from './data';
  import type { Place } from './settings.svelte';
  import { placeName } from './refs';
  import { findRefs, type Slide } from './sermons';
  import { KINDS, blankItem, deleteService, newService, saveService, serviceSlides, services, shareBody, type ItemKind, type Service } from './church';
  import { makeShare, updateShare, canEdit } from './shares';
  import { calm } from './motion';

  let liveProblem = $state('');
  /** A sermon room: the church follows the leader's verse on its phones. */
  async function goLive() {
    try {
      const { startRoom } = await import('./live/room.svelte');
      openLive(`room-${await startRoom('sermon')}`);
    } catch (e) {
      liveProblem = t((e as Error).message);
    }
  }
  let { books, go, opened = null, onopen, openLive }: { openLive: (key: string) => void; books: Book[]; go: (p: Place) => void; opened?: string | null; onopen: (k: string | null) => void } = $props();

  let list: Service[] = $state([]);
  let draft: Service | null = $state(null);
  let slides: Slide[] | null = $state(null);
  let link = $state('');
  let linking = $state(false);
  let problem = $state('');
  let copied = $state(false);
  const still = calm();

  const kindName = (k: ItemKind) => t(KINDS.find((x) => x.kind === k)?.name ?? '');
  const ICON: Record<ItemKind, string> = { song: '♪', reading: '✦', prayer: '☩', sermon: '❡', notice: '✎' };

  async function refresh() {
    list = await services();
  }
  void refresh();

  $effect(() => {
    const want = opened;
    if (!want) {
      draft = null;
      return;
    }
    if (want === 'new') {
      draft = newService();
      return;
    }
    services().then((all) => (draft = structuredClone($state.snapshot(all.find((s) => s.id === want) ?? null)) as Service | null));
  });

  let timer: ReturnType<typeof setTimeout> | null = null;
  function changed() {
    if (!draft) return;
    if (timer) clearTimeout(timer);
    const keep = $state.snapshot(draft) as Service;
    timer = setTimeout(async () => {
      await saveService(keep);
      await refresh();
      if (opened === 'new') onopen(keep.id);
    }, 500);
  }

  function add(kind: ItemKind) {
    if (!draft) return;
    draft.items.push(blankItem(kind));
    changed();
  }
  function move(i: number, by: -1 | 1) {
    if (!draft) return;
    const j = i + by;
    if (j < 0 || j >= draft.items.length) return;
    const items = draft.items;
    [items[i], items[j]] = [items[j], items[i]];
    changed();
  }
  function remove(i: number) {
    if (!draft) return;
    draft.items.splice(i, 1);
    changed();
  }

  async function present(s: Service) {
    slides = await serviceSlides(s, books, (book, chapter, verse) => placeName({ book, chapter, verse: verse || undefined }, books), kindName);
  }

  async function share() {
    if (!draft) return;
    linking = true;
    problem = '';
    try {
      const title = draft.title.trim() || t('Order of service');
      const body = shareBody(draft);
      if (!body.items.length) throw new Error(t('Add at least one part first.'));
      if (draft.share && (await canEdit(draft.share))) {
        await updateShare(draft.share, 'service', title, body);
        link = `${location.origin}/s/${draft.share}`;
      } else {
        const m = await makeShare('service', title, body);
        draft.share = m.id;
        link = m.url;
        changed();
      }
    } catch (e) {
      problem = e instanceof Error ? t(e.message) : t('Could not make the link. Check the connection and try again.');
    }
    linking = false;
  }
  async function send() {
    if (navigator.share) await navigator.share({ title: draft?.title, url: link }).catch(() => {});
    else {
      await navigator.clipboard?.writeText(link);
      copied = true;
      setTimeout(() => (copied = false), 1800);
    }
  }

  async function drop() {
    if (!draft) return;
    await deleteService(draft.id);
    await refresh();
    onopen(null);
  }

  const when = (date: string) => {
    const [y, m, d] = date.split('-').map(Number);
    return y ? new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }) : '';
  };
  const firstRef = (title: string) => findRefs(title, books)[0] ?? null;
</script>

<div class="pg church" class:still>
  {#if !draft}
    <header class="hero">
      <p class="kicker">{t('Church mode')}</p>
      <h1>{t('Lead the service')}</h1>
      <p class="lede">{t('Plan the songs, readings, prayers and sermon. Put each part on the projector a screen at a time, and send the church a link to follow along.')}</p>
      <button class="cta" onclick={() => onopen('new')}>{t('Plan a service')}</button>
      <button class="cta second" onclick={goLive}>{t('Go live on every phone')}</button>
      <p><a href="/StudyBible/parish">{t('The church kit')}</a></p>
      {#if liveProblem}<p role="alert">{liveProblem}</p>{/if}
    </header>
    {#if list.length}
      <h2 class="sub">{t('Your services')}</h2>
      <ul class="cards">
        {#each list as s, i (s.id)}
          <li style={`--i:${i}`}>
            <button onclick={() => onopen(s.id)}>
              <span class="date">{when(s.date)}</span>
              <strong>{s.title || t('Order of service')}</strong>
              <span class="parts">{s.items.filter((x) => x.title.trim()).map((x) => ICON[x.kind]).join('  ')}</span>
            </button>
          </li>
        {/each}
      </ul>
    {/if}
  {:else}
    <div class="bar">
      <button class="back" onclick={() => onopen(null)}>← {t('Services')}</button>
      <button class="present" onclick={() => draft && present(draft)}>▶ {t('Present')}</button>
    </div>
    <input class="title" bind:value={draft.title} oninput={changed} placeholder={t('Order of service')} aria-label={t('Title')} />
    <label class="date-row">{t('Date')} <input type="date" bind:value={draft.date} onchange={changed} /></label>

    <ol class="order">
      {#each draft.items as item, i (item.id)}
        <li class="part {item.kind}">
          <div class="rail" aria-hidden="true"><span>{ICON[item.kind]}</span></div>
          <div class="body">
            <div class="head">
              <span class="kind">{kindName(item.kind)}</span>
              <span class="tools">
                <button aria-label={t('Move up')} disabled={i === 0} onclick={() => move(i, -1)}>↑</button>
                <button aria-label={t('Move down')} disabled={i === draft.items.length - 1} onclick={() => move(i, 1)}>↓</button>
                <button aria-label={t('Remove')} onclick={() => remove(i)}>✕</button>
              </span>
            </div>
            <input
              bind:value={item.title}
              oninput={changed}
              placeholder={item.kind === 'reading' ? t('Passage, such as Psalm 23 or John 3:16-21') : item.kind === 'song' ? t('Song title') : item.kind === 'sermon' ? t('Sermon title') : t('Title')}
              aria-label={kindName(item.kind)}
            />
            {#if item.kind === 'reading'}
              {@const r = firstRef(item.title)}
              {#if r}<button class="open" onclick={() => go({ book: r.book, chapter: r.chapter, verse: r.first || undefined })}>{t('Open in the Bible')} →</button>{/if}
            {:else}
              <textarea
                bind:value={item.text}
                oninput={changed}
                rows="2"
                placeholder={item.kind === 'song' ? t('The words, a blank line between verses') : t('Words to show (optional)')}
                aria-label={t('Words to show (optional)')}
              ></textarea>
            {/if}
          </div>
        </li>
      {/each}
    </ol>

    <div class="adds" aria-label={t('Add a part')}>
      {#each KINDS as k (k.kind)}
        <button onclick={() => add(k.kind)}>+ {t(k.name)}</button>
      {/each}
    </div>

    <section class="sharing">
      <h2 class="sub">{t('Share with the church')}</h2>
      <p class="quiet">{t('Anyone with the link sees the order and can open each reading. Changes you make here update the same link.')}</p>
      {#if link}
        <div class="link"><code>{link}</code><button onclick={send}>{copied ? t('Copied') : t('Send')}</button></div>
      {/if}
      <button class="cta small" disabled={linking} onclick={share}>{linking ? t('Making the link…') : draft.share ? t('Update the link') : t('Make a link')}</button>
      {#if problem}<p class="fail" role="alert">{problem}</p>{/if}
    </section>

    <button class="danger" onclick={drop}>{t('Delete this service')}</button>
  {/if}
</div>

{#if slides}
  {#await import('./Presenter.svelte') then { default: Presenter }}<Presenter {books} {slides} close={() => (slides = null)} />{/await}
{/if}

<style>
  .church { max-width: 760px; margin: 0 auto; padding: 8px 16px 120px; }
  .hero {
    position: relative;
    margin: 8px 0 28px;
    padding: 34px 24px 28px;
    border-radius: 28px;
    overflow: hidden;
    background:
      radial-gradient(90% 70% at 85% 0%, color-mix(in srgb, var(--accent) 45%, transparent), transparent 70%),
      linear-gradient(170deg, color-mix(in srgb, var(--surface) 80%, #000), var(--base));
    border: 1px solid color-mix(in srgb, var(--accent) 35%, transparent);
    animation: unveil 700ms cubic-bezier(0.22, 1, 0.36, 1) both;
  }
  .hero::after {
    /* Light through a tall window. */
    content: '';
    position: absolute;
    right: 18px;
    top: -20px;
    width: 120px;
    height: 220px;
    border-radius: 60px 60px 0 0;
    background: linear-gradient(180deg, color-mix(in srgb, var(--accent) 50%, transparent), transparent);
    opacity: 0.35;
    pointer-events: none;
  }
  @keyframes unveil { from { opacity: 0; transform: translateY(18px); clip-path: inset(0 0 30% 0 round 28px); } to { opacity: 1; transform: none; clip-path: inset(0 0 0 0 round 28px); } }
  .still .hero, .still .cards li { animation: none; }
  .kicker { margin: 0; font-size: 0.74rem; letter-spacing: 0.18em; text-transform: uppercase; color: var(--accent); }
  h1 { margin: 6px 0 10px; font-family: var(--heading-font, Spectral, serif); font-size: clamp(2.2rem, 9vw, 3.2rem); line-height: 1; }
  .lede { margin: 0 0 20px; color: var(--muted); max-width: 34em; line-height: 1.5; }
  .cta {
    min-height: 48px; padding: 0 24px; border: 0; border-radius: 999px; font-weight: 700;
    background: linear-gradient(135deg, color-mix(in srgb, var(--accent) 80%, #fff), var(--accent)); color: var(--base);
    box-shadow: 0 10px 30px -10px var(--accent);
    transition: transform 160ms ease-out;
  }
  .cta:active { transform: scale(0.97); }
  .cta.small { min-height: 44px; }
  .sub { font-size: 0.74rem; letter-spacing: 0.16em; text-transform: uppercase; color: var(--accent); margin: 24px 0 12px; }
  .cards { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
  .cards li { animation: unveil 520ms cubic-bezier(0.22, 1, 0.36, 1) both; animation-delay: calc(var(--i) * 50ms); }
  .cards button {
    display: grid; gap: 4px; width: 100%; padding: 16px 18px; text-align: left; border-radius: 18px;
    border: 1px solid var(--line); background: var(--raised); color: var(--text); font: inherit;
  }
  .cards .date { color: var(--accent); font-size: 0.85rem; }
  .cards strong { font-size: 1.15rem; }
  .cards .parts { color: var(--muted); letter-spacing: 0.2em; }

  .bar { display: flex; justify-content: space-between; align-items: center; margin: 4px 0 12px; }
  .back, .present { min-height: 44px; padding: 0 16px; border-radius: 999px; border: 1px solid var(--line); background: var(--raised); color: var(--text); font: inherit; }
  .present { border: 0; background: var(--accent); color: var(--base); font-weight: 700; }
  .title { width: 100%; padding: 8px 0; border: 0; border-bottom: 1px solid var(--line); background: none; color: var(--text); font-family: var(--heading-font, Spectral, serif); font-size: 2rem; }
  .title:focus { outline: none; border-color: var(--accent); }
  .date-row { display: flex; align-items: center; gap: 10px; margin: 12px 0 20px; color: var(--muted); }
  .date-row input { min-height: 40px; padding: 0 10px; border-radius: 10px; border: 1px solid var(--line); background: var(--surface); color: var(--text); }

  .order { list-style: none; margin: 0; padding: 0; }
  .part { display: grid; grid-template-columns: 40px 1fr; gap: 12px; }
  .rail { position: relative; display: flex; justify-content: center; }
  .rail::before { content: ''; position: absolute; top: 0; bottom: 0; width: 2px; background: var(--line); }
  .part:first-child .rail::before { top: 20px; }
  .part:last-child .rail::before { bottom: calc(100% - 20px); }
  .rail span {
    position: relative; z-index: 1; display: grid; place-items: center; width: 36px; height: 36px; margin-top: 4px;
    border-radius: 50%; background: var(--raised); border: 1px solid color-mix(in srgb, var(--accent) 50%, var(--line)); color: var(--accent);
  }
  .body { padding: 4px 0 18px; }
  .head { display: flex; justify-content: space-between; align-items: center; }
  .kind { font-size: 0.74rem; letter-spacing: 0.14em; text-transform: uppercase; color: var(--muted); }
  .tools { display: flex; gap: 4px; }
  .tools button { width: 36px; height: 36px; border-radius: 10px; border: 1px solid transparent; background: none; color: var(--muted); }
  .tools button:hover:not(:disabled) { border-color: var(--line); color: var(--text); }
  .tools button:disabled { opacity: 0.3; }
  .body input, .body textarea {
    width: 100%; margin-top: 6px; padding: 10px 12px; border-radius: 12px; border: 1px solid var(--line);
    background: var(--surface); color: var(--text); font: inherit;
  }
  .body input { font-size: 1.05rem; font-weight: 600; }
  .body textarea { resize: vertical; }
  .open { margin-top: 8px; min-height: 36px; padding: 0 12px; border: 0; border-radius: 999px; background: color-mix(in srgb, var(--accent) 18%, transparent); color: var(--accent); font: inherit; font-weight: 600; }

  .adds { display: flex; flex-wrap: wrap; gap: 8px; margin: 4px 0 8px 52px; }
  .adds button { min-height: 40px; padding: 0 14px; border-radius: 999px; border: 1px dashed color-mix(in srgb, var(--accent) 60%, var(--line)); background: none; color: var(--text); font: inherit; }

  .sharing { margin-top: 20px; }
  .quiet { color: var(--muted); }
  .link { display: flex; gap: 8px; align-items: center; margin: 8px 0 12px; }
  .link code { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 10px 12px; border-radius: 10px; background: var(--surface); }
  .link button { min-height: 40px; padding: 0 14px; border-radius: 10px; border: 1px solid var(--line); background: var(--raised); color: var(--text); }
  .fail { color: #ff9b8a; }
  .danger { margin-top: 28px; min-height: 44px; padding: 0 16px; border-radius: 12px; border: 1px solid #ff9b8a55; background: none; color: #ff9b8a; }
  .second { background: none; border: 1px solid var(--accent); color: var(--text); }
  button:focus-visible, input:focus-visible, textarea:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
</style>
