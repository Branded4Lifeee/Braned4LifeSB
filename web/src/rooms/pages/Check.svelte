<script lang="ts">
  // A post or a screenshot from anywhere, weighed claim by claim against the
  // Bible. The claim is judged, never whoever made it.
  import { onMount } from 'svelte';
  import { host, t } from '../host';
  import { small } from '../house';
  import { siegeProblem } from '../siege';
  import { partsOf, type Checked } from '../parts/claims';
  import Claims from '../parts/Claims.svelte';

  let text = $state(host.given?.text ?? '');
  let picture = $state.raw<Blob | null>(host.given?.picture ?? null);
  let busy = $state(false);
  let problem = $state('');
  let claims = $state<Checked[] | null>(host.given?.claims ?? null);
  let link = $state('');
  let copied = $state(false);
  let ready = $state<boolean | null>(null);
  const shown = $derived(picture ? URL.createObjectURL(picture) : '');
  $effect(() => { const u = shown; return () => { if (u) URL.revokeObjectURL(u); }; });
  const lang = document.documentElement.lang.slice(0, 2) || 'en';
  const VIDEO = /^\s*https?:\/\/\S+\s*$/i;

  onMount(() => void host.api('GET', '/siege/status').then((r) => (ready = r.status ? r.data?.check === true : null)));

  async function weigh() {
    if (busy || (!picture && !text.trim())) return;
    problem = '';
    if (!picture && VIDEO.test(text)) return void (problem = t('A link alone cannot be read. Paste the words of the post, or add a screenshot of it.'));
    busy = true;
    claims = null;
    link = '';
    try {
      const r = picture ? await host.api('POST', `/siege/check?lang=${lang}`, await small(picture)) : await host.api('POST', '/siege/check', { text: text.trim(), lang });
      if (r.status === 200) claims = r.data.claims;
      else if (r.data?.error === 'no words') problem = t('No words could be read in that picture.');
      else if (r.data?.error === 'too short') problem = t('Add a little more of the post.');
      else problem = siegeProblem(r);
    } catch {
      problem = t('This picture could not be opened. Try another one.');
    } finally {
      busy = false;
    }
  }
  async function add() { const got = await host.photo('album').catch(() => null); if (got) { picture = got; claims = null; problem = ''; } }
  async function share() {
    if (!link) {
      const r = await host.api('POST', '/shares', { kind: 'check', title: t('A teaching, checked against the Bible'), body: { claims: $state.snapshot(claims) } });
      if (r.status !== 201) return void (problem = t('Could not make the link. Check the connection and try again.'));
      link = r.data.url;
    }
    copied = await host.share(link);
  }
  function again() { claims = null; text = ''; picture = null; link = ''; copied = false; }
  const bookOf = (code: string) => host.books.find((b) => b.code === code);
  const name = (ref: string) => { const p = partsOf(ref); return p ? `${bookOf(p.code)?.name.replace(/^Psalms$/, 'Psalm') ?? p.code} ${p.chapter}${p.from ? `:${p.from}${p.to! > p.from ? `–${p.to}` : ''}` : ''}` : ref; };
  async function words(ref: string) { const p = partsOf(ref), b = p && bookOf(p.code); if (!p || !b) return ''; const all = await host.verses(b.id, p.chapter); return all.filter((v) => v.n >= (p.from ?? 1) && v.n <= (p.to ?? 3)).map((v) => v.text).join(' '); }
  const open = (ref: string) => { const p = partsOf(ref), b = p && bookOf(p.code); if (p && b) host.open({ book: b.id, chapter: p.chapter, verse: p.from }); };
</script>

{#if claims}
  {#if claims.length}
    <Claims {claims} {words} {name} {open} />
    <button class="btn wide" onclick={share}>{copied ? t('Link copied') : t('Share this answer')}</button>
    <p class="note">{t('The link holds only these claims and verses, not the post. Siege can be mistaken: open the verses and read around them.')}</p>
  {:else}<p class="lead">{t('There is nothing in it that the Bible could settle.')}</p>{/if}
  <button class="btn soft wide" onclick={again}>{t('Check another')}</button>
{:else}
  <div class="hero"><img src={host.art(61, true)} alt="" /><h2>{t('Is that really in the Bible?')}</h2><p>{t('Share a post or a screenshot here. Siege goes through it one claim at a time and shows you the verses.')}</p></div>
  {#if ready === false}<p class="warn">{t('This opens soon. It is still being tried out.')}</p>{/if}
  {#if picture}
    <figure><img src={shown} alt={t('The picture you added')} /><button class="btn soft" onclick={() => (picture = null)}>{t('Take it away')}</button></figure>
  {:else}
    <textarea bind:value={text} maxlength="5000" placeholder={t('Paste the words of the post')} aria-label={t('Paste the words of the post')}></textarea>
    <button class="btn soft wide" onclick={add}>{t('Add a screenshot')}</button>
  {/if}
  <button class="btn wide go" disabled={busy || ready === false || (!picture && text.trim().length < 12)} onclick={weigh}>{busy ? t('Weighing each claim…') : t('Check it')}</button>
  {#if busy}<div class="bar slow"><i></i></div>{/if}
  {#if problem}<p class="warn" role="alert">{problem}</p>{/if}
  <p class="note">{t('It weighs what is taught, never who teaches it. Nothing you send is kept. It counts as one question to Siege.')}</p>
{/if}

<style>
  .go { margin-top: 12px; }
  figure { display: grid; gap: 10px; justify-items: center; margin: 0; } figure img { max-width: 100%; max-height: 46vh; border-radius: 18px; border: 1px solid var(--line); }
  .slow { margin-top: 14px; } .slow i { width: 40%; animation: go 1.6s ease-in-out infinite alternate; }
  @keyframes go { from { transform: translateX(-20%); } to { transform: translateX(170%); } }
  @media (prefers-reduced-motion: reduce) { .slow i { animation: none; width: 100%; opacity: 0.6; } }
</style>
