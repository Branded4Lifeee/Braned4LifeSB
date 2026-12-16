<script lang="ts">
  // An order of service someone shared: follow along on the phone, open each
  // reading, or put it on a screen (church.ts).
  import { t } from './i18n/index.svelte';
  import type { Book } from './data';
  import type { Place } from './settings.svelte';
  import { placeName } from './refs';
  import { findRefs, type Slide } from './sermons';
  import { KINDS, readShared, serviceSlides, type ItemKind } from './church';
  import OpenInApp from './OpenInApp.svelte';

  let { id, title, body, books, go }: { id: string; title: string; body: unknown; books: Book[]; go: (p: Place) => void } = $props();
  const service = $derived(readShared(title, body));
  let slides: Slide[] | null = $state(null);
  const kindName = (k: ItemKind) => t(KINDS.find((x) => x.kind === k)?.name ?? '');
  const ICON: Record<ItemKind, string> = { song: '♪', reading: '✦', prayer: '☩', sermon: '❡', notice: '✎' };
  const when = (date: string) => {
    const [y, m, d] = date.split('-').map(Number);
    return y ? new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }) : '';
  };
  async function present() {
    if (service) slides = await serviceSlides(service, books, (book, chapter, verse) => placeName({ book, chapter, verse: verse || undefined }, books), kindName);
  }
</script>

{#if service}
  <article class="svc">
    <p class="kicker">{t('Order of service')}{service.date ? ` · ${when(service.date)}` : ''}</p>
    <h1>{service.title}</h1>
    <ol>
      {#each service.items as item (item.id)}
        {@const r = item.kind === 'reading' ? (findRefs(item.title, books)[0] ?? null) : null}
        <li>
          <span class="icon" aria-hidden="true">{ICON[item.kind]}</span>
          <div>
            <span class="kind">{kindName(item.kind)}</span>
            {#if r}
              <button class="ref" onclick={() => go({ book: r.book, chapter: r.chapter, verse: r.first || undefined })}>{item.title} →</button>
            {:else}
              <strong>{item.title}</strong>
            {/if}
            {#if item.text.trim()}<p>{item.text}</p>{/if}
          </div>
        </li>
      {/each}
    </ol>
    <button class="present" onclick={present}>▶ {t('Present on this screen')}</button>
    <OpenInApp path={`/s/${id}`} />
  </article>
{:else}
  <p class="quiet">{t('This order of service could not be read.')}</p>
{/if}

{#if slides}
  {#await import('./Presenter.svelte') then { default: Presenter }}<Presenter {books} {slides} close={() => (slides = null)} />{/await}
{/if}

<style>
  .svc { max-width: 680px; margin: 0 auto; }
  .kicker { margin: 0; font-size: 0.74rem; letter-spacing: 0.16em; text-transform: uppercase; color: var(--accent); }
  h1 { margin: 6px 0 20px; font-family: var(--heading-font, Spectral, serif); font-size: clamp(2rem, 8vw, 2.8rem); line-height: 1.05; }
  ol { list-style: none; margin: 0 0 24px; padding: 0; }
  li { display: grid; grid-template-columns: 40px 1fr; gap: 12px; padding: 12px 0; border-bottom: 1px solid var(--line); }
  .icon { display: grid; place-items: center; width: 36px; height: 36px; border-radius: 50%; border: 1px solid color-mix(in srgb, var(--accent) 50%, var(--line)); color: var(--accent); }
  .kind { display: block; font-size: 0.72rem; letter-spacing: 0.14em; text-transform: uppercase; color: var(--muted); }
  strong, .ref { font-size: 1.15rem; }
  .ref { padding: 0; border: 0; background: none; color: var(--accent); font: inherit; font-weight: 700; text-align: left; }
  p { margin: 6px 0 0; white-space: pre-line; color: var(--muted); }
  .present { min-height: 48px; padding: 0 22px; border: 0; border-radius: 999px; background: var(--accent); color: var(--base); font-weight: 700; margin-bottom: 16px; }
  .quiet { color: var(--muted); }
</style>
