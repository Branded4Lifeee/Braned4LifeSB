<script lang="ts" module>
  // Kept while the person opens the verse in the reader and comes back.
  const eye = $state({ picture: '', busy: false, problem: '', found: null as null | { about: string; words: string; found: { ref: string; text: string }[]; sure: boolean } });
</script>

<script lang="ts">
  // Siege's eyes: a photo of a sign, a tattoo, a painting or an old page, and
  // the verse that is on it. The picture is looked at once and never kept.
  import '../studio/studio.css';
  import { t, lang } from '../../i18n/index.svelte';
  import { at } from '../../base';
  import type { Book } from '../../data';
  import Verse from '../Verse.svelte';
  import { failedText, StudioError } from '../studio/studio.svelte';

  let { byCode, nameOf, open, back, talkOver }: { byCode: Map<string, Book>; nameOf: (ref: string) => string; open: (ref: string) => void; back: () => void; talkOver: (question: string) => void } = $props();

  /** Small enough to send quickly, still sharp enough to read; the place it was taken is left behind. */
  async function small(file: File): Promise<Blob> {
    const full = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const size = Math.min(1, 1280 / Math.max(full.width, full.height));
    const c = document.createElement('canvas');
    c.width = Math.round(full.width * size);
    c.height = Math.round(full.height * size);
    c.getContext('2d')!.drawImage(full, 0, 0, c.width, c.height);
    return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('picture'))), 'image/jpeg', 0.85));
  }

  async function look(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || eye.busy) return;
    eye.problem = '';
    eye.found = null;
    eye.busy = true;
    try {
      const b = await small(file).catch(() => null);
      if (!b) {
        eye.problem = t('This picture could not be opened. Try another one.');
        return;
      }
      if (eye.picture) URL.revokeObjectURL(eye.picture);
      eye.picture = URL.createObjectURL(b);
      if (!navigator.onLine) throw new StudioError('offline');
      const r = await fetch(at(`api/siege/see?lang=${lang.code}`), { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'image/jpeg' }, body: b });
      const d = await r.json().catch(() => ({}));
      if (r.ok) eye.found = d;
      else if (d.error === 'limit') eye.problem = t('That is all the pictures for today. Siege is back tomorrow.');
      else throw new StudioError(d.error === 'resting' ? 'resting' : 'server');
    } catch (err) {
      eye.problem = failedText(err);
    } finally {
      eye.busy = false;
    }
  }
  const again = () => {
    eye.found = null;
    eye.problem = '';
    eye.picture = '';
  };
</script>

<div class="studio">
  <button class="backlink" onclick={back}>‹ {t('Back')}</button>
  {#if !eye.picture || (eye.problem && !eye.found)}
    <h3>{t('Which verse is this?')}</h3>
    <p class="say">{t('Take a picture of a sign, a tattoo, a painting or an old page. Siege reads it and finds the verse.')}</p>
  {/if}
  {#if eye.problem}<p class="bad" role="alert">{eye.problem}</p>{/if}
  {#if eye.picture}
    <div class="shot" class:busy={eye.busy}>
      <img src={eye.picture} alt={eye.found?.about || t('Your picture')} />
      {#if eye.busy}<i aria-hidden="true"></i>{/if}
    </div>
  {/if}
  {#if eye.busy}<p class="soft" role="status">{t('Siege is looking…')}</p>{/if}
  {#if eye.found}
    {@const f = eye.found}
    {#if f.words}<p class="read">“{f.words}”</p>{/if}
    {#if f.found.length}
      <h3>{f.sure ? nameOf(f.found[0].ref) : t('It may be from here')}</h3>
      {#each f.sure ? f.found.slice(0, 1) : f.found as x (x.ref)}<Verse ref={x.ref} name={nameOf(x.ref)} {byCode} quote open={() => open(x.ref)} />{/each}
      <button class="main" onclick={() => talkOver(f.words ? t('I saw these words: “{words}”. They seem to be from {ref}. What do they mean there?', { words: f.words.slice(0, 300), ref: nameOf(f.found[0].ref) }) : t('I saw a picture of {ref}. What is happening there, and what does it mean?', { ref: nameOf(f.found[0].ref) }))}>{t('Ask Siege about it')}</button>
    {:else}
      <h3>{t('No verse found')}</h3>
      <p>{f.about}</p>
      <p class="soft">{t('Siege did not find words or a scene from the Bible here. A closer, straighter picture often helps.')}</p>
    {/if}
    <div class="pills"><button onclick={again}>{t('Another picture')}</button></div>
  {:else if !eye.busy}
    <label class="take"><input type="file" accept="image/*" capture="environment" onchange={look} />
      <svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4zM12 10a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7z" /></svg>{t('Take a picture')}</label>
    <label class="side pick"><input type="file" accept="image/*" onchange={look} />{t('Choose a picture')}</label>
    <p class="soft">{t('The picture is sent to be read and is then dropped. It is never kept. Please leave out other people’s faces.')}</p>
  {/if}
</div>

<style>
  .take, .pick { display: grid; place-items: center; cursor: pointer; }
  .take { gap: 10px; min-height: 190px; border-radius: 26px; font: 500 1.5rem / 1 var(--reading-font); background: radial-gradient(110% 130% at 50% 0%, color-mix(in srgb, var(--accent) 46%, transparent), color-mix(in srgb, var(--accent) 9%, var(--surface)) 70%); transition: transform 160ms var(--ease-out); }
  .take:active { transform: scale(0.98); }
  .take svg { fill: none; stroke: var(--accent); stroke-width: 1.5; stroke-linejoin: round; width: 46px; height: 46px; }
  label input { position: absolute; width: 1px; height: 1px; min-height: 0; opacity: 0; }
  label:focus-within { outline: 2px solid var(--accent); outline-offset: 3px; }
  .shot { position: relative; overflow: hidden; border-radius: 22px; background: #000; }
  .shot img { display: block; width: 100%; max-height: 46vh; object-fit: contain; }
  .shot i { position: absolute; left: 0; right: 0; top: 0; height: 34%; background: linear-gradient(transparent, color-mix(in srgb, var(--accent) 45%, transparent)); border-bottom: 2px solid var(--accent); animation: scan 1.8s cubic-bezier(0.45, 0, 0.55, 1) infinite alternate; }
  @keyframes scan { from { transform: translateY(-100%); } to { transform: translateY(290%); } }
  @media (prefers-reduced-motion: reduce) { .shot i { animation: none; height: 100%; opacity: 0.4; } }
  .read { font-family: var(--reading-font); font-style: italic; font-size: 1.1rem; color: color-mix(in srgb, var(--text) 82%, transparent); }
</style>
