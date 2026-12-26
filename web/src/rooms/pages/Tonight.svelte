<script lang="ts">
  // Someone far away reads a story to a child. Three people see three pages:
  // the parent who makes the link, the relative who records, and the child.
  import { onMount } from 'svelte';
  import { host, t, tongue, type Story } from '../host';
  import { keep } from '../keep.svelte';
  import Play from '../parts/Play.svelte';
  import Recorder from '../parts/Recorder.svelte';
  interface Link { id: string; own: string; child: string; story: string | null; made: number }
  interface Tape { id: string; by: string; story: string; at: number; child: string }
  const s = keep<{ links: Link[]; tapes: Tape[] }>('tonight', { links: [], tapes: [] });
  let stories = $state<Story[]>([]);
  host.stories().then((x) => (stories = x)).catch(() => {});
  const title = (id: string) => stories.find((x) => x.id === id)?.title ?? '';

  // The relative, opened by the link.
  const guest = host.link && /^[a-z0-9]{16}$/.test(host.link) ? host.link : null;
  let asked = $state<{ child: string; story: string | null } | null>(null);
  let bad = $state('');
  let by = $state('');
  let story = $state<string | null>(null);
  let tape = $state<{ file: Blob; url: string } | null>(null);
  let sending = $state(false);
  let sent = $state(false);
  const S = $derived(stories.find((x) => x.id === story));
  async function send() {
    if (!tape || !story || !guest) return;
    sending = true; bad = '';
    const r = await host.api('POST', `/tales/${guest}?by=${encodeURIComponent(by.trim())}&story=${story}`, tape.file).catch(() => ({ status: 0, data: null }));
    sending = false;
    if (r.status === 200) { sent = true; scrollTo(0, 0); } else bad = r.data?.error ?? t('It could not be sent. Check the connection and try again.');
  }

  // The parent.
  let child = $state('');
  let want = $state('');
  let copied = $state(false);
  let last = $state<Link | null>(null);
  let looking = $state(false);
  const address = (l: Link) => `${host.site}home/tonight#${l.id}`;
  async function make() {
    bad = '';
    const r = await host.api('POST', '/tales', { child: child.trim(), story: want || null }).catch(() => ({ status: 0, data: null }));
    if (r.status !== 200) return void (bad = r.data?.error ?? t('It could not be sent. Check the connection and try again.'));
    last = { ...r.data, child: child.trim(), story: want || null, made: Date.now() };
    s.links = [...s.links, last!];
    child = '';
    await share(last!);
  }
  const share = async (l: Link) => (copied = await host.share(`${t('Would you read a bedtime story to {name}? Open this link and record it on your phone.', { name: l.child })}\n${address(l)}`));
  /** Fetches what has been recorded, keeps it here, and clears it from the server. */
  async function look() {
    looking = true;
    for (const l of [...s.links]) {
      const r = await host.api('GET', `/tales/${l.id}/tapes?own=${l.own}`).catch(() => null);
      if (r?.status === 404) { s.links = s.links.filter((x) => x.id !== l.id); continue; }
      for (const x of r?.status === 200 ? r.data.tapes : []) {
        const id = `tale-${l.id}-${x.n}`;
        if (!s.tapes.some((y) => y.id === id)) {
          const f = await host.fetchFile(`/tales/${l.id}/${x.n}?own=${l.own}`).catch(() => null);
          if (!f) continue;
          try { await host.keep(id, f); } catch { continue; }
          s.tapes = [{ id, by: x.by, story: x.story, at: x.at, child: l.child }, ...s.tapes];
        }
        await host.api('DELETE', `/tales/${l.id}/${x.n}?own=${l.own}`).catch(() => null);
      }
    }
    looking = false;
  }
  async function stop(l: Link) { await host.api('DELETE', `/tales/${l.id}?own=${l.own}`).catch(() => null); s.links = s.links.filter((x) => x.id !== l.id); }
  let playing = $state<string | null>(null);
  let sure = $state<string | null>(null);
  const P = $derived(s.tapes.find((x) => x.id === playing));
  let here = $state(false);
  async function local(file: Blob) { if (!story) return; const id = `tale-here-${Date.now()}`; await host.keep(id, file); s.tapes = [{ id, by: by.trim() || t('Someone who loves you'), story, at: Date.now(), child: '' }, ...s.tapes]; here = false; playing = id; }
  onMount(async () => {
    if (!guest) return void look();
    const r = await host.api('GET', `/tales/${guest}`).catch(() => ({ status: 0, data: null }));
    if (r.status === 200) { asked = r.data; story = r.data.story; } else bad = r.data?.error ?? t('This link could not be opened. Check the connection and try again.');
  });
</script>

{#snippet book(x: Story)}
  <div class="tale" lang={tongue()}><img class="thumb" src={host.storyArt(x.id)} alt="" />{#each x.frames as f}<p>{f}</p>{/each}</div>
{/snippet}

{#if guest}
  {#if sent}
    <div class="hero"><img src={host.storyArt(story!)} alt="" /><h2>{t('It is on its way to {name}', { name: asked!.child })}</h2><p>{t('Thank you. They will hear you tonight.')}</p></div>
    <button class="btn wide" onclick={() => { sent = false; tape = null; story = null; }}>{t('Read another one')}</button>
  {:else if asked}
    <p class="lead big">{t('{name} would love to hear you read.', { name: asked.child })}</p>
    <label>{t('What do they call you?')}<input type="text" bind:value={by} maxlength="40" placeholder={t('Grandma, Uncle Joe…')} /></label>
    {#if !S}
      <h2>{t('Choose a story')}</h2><div class="cards two" lang={tongue()}>{#each stories as x (x.id)}<button class="card" onclick={() => { story = x.id; scrollTo(0, 0); }}><img class="thumb" src={host.storyArt(x.id)} alt="" loading="lazy" /><strong>{x.title}</strong></button>{/each}</div>
    {:else}
      <h2 lang={tongue()}>{S.title}</h2>
      {#if tape}
        <!-- svelte-ignore a11y_media_has_caption --><audio controls src={tape.url}></audio>
        <div class="line even"><button class="btn" disabled={sending} onclick={send}>{sending ? t('Sending…') : t('Send it to {name}', { name: asked.child })}</button><button class="btn soft" disabled={sending} onclick={() => (tape = null)}>{t('Record again')}</button></div>
      {:else}<div class="sticky card mic"><Recorder done={(file) => (tape = { file, url: URL.createObjectURL(file) })} /></div>{/if}
      {#if bad}<p class="warn" role="alert">{bad}</p>{/if}
      {@render book(S)}
      <button class="btn soft wide" onclick={() => { story = null; tape = null; }}>{t('Choose a different story')}</button>
      <p class="note">{t('Your recording goes only to the family that sent this link. It is deleted here as soon as they have it, and after 30 days at the latest.')}</p>
    {/if}
  {:else if bad}<p class="gone">{bad}</p>{/if}
{:else if P}
  <div class="hero"><img src={host.storyArt(P.story)} alt="" /><span class="eyebrow">{P.by}</span><h2 lang={tongue()}>{title(P.story)}</h2></div>
  <Play name={P.id} label={title(P.story)} />
  {@const st = stories.find((x) => x.id === P.story)}{#if st}{@render book(st)}{/if}
  <button class="btn soft wide" onclick={() => (playing = null)}>{t('Back to the stories')}</button>
{:else}
  {#if s.tapes.length}
    <div class="cards">{#each s.tapes as x (x.id)}<button class="hero pick" onclick={() => { playing = x.id; scrollTo(0, 0); }}><img src={host.storyArt(x.story)} alt="" /><span class="eyebrow">{t('{name} reads', { name: x.by })}</span><h2 lang={tongue()}>{title(x.story)}</h2></button>
      {#if !host.kids}<button class="link" onclick={async () => { if (sure !== x.id) return void (sure = x.id); await host.drop(x.id); s.tapes = s.tapes.filter((y) => y.id !== x.id); }}>{sure === x.id ? t('Tap again to delete') : t('Delete')}</button>{/if}{/each}</div>
  {/if}
  {#if !host.kids}
    {#if !s.tapes.length}<div class="hero"><img src={host.art(61, true)} alt="" /><h2>{t('Far away, and still at the bedside')}</h2><p>{t('Send a link to someone who loves your child. They read a story on their phone, with nothing to install. It plays here, and in kids mode.')}</p></div>{/if}
    <h2>{t('Ask someone to read')}</h2>
    <label>{t('The child’s first name')}<input type="text" bind:value={child} maxlength="30" /></label>
    <label>{t('Which story?')}<select bind:value={want}><option value="">{t('Let them choose')}</option>{#each stories as x}<option value={x.id}>{x.title}</option>{/each}</select></label>
    <button class="btn wide" disabled={!child.trim()} onclick={make}>{t('Make the link and send it')}</button>
    {#if copied}<p class="note">{t('The link is copied. Paste it in a message.')}</p>{/if}{#if bad}<p class="warn" role="alert">{bad}</p>{/if}
    {#each s.links as l (l.id)}<div class="row"><strong>{t('A link for {name}', { name: l.child })}</strong><span>{l.story ? title(l.story) : t('Any story')}</span><span class="line"><button class="link" onclick={() => share(l)}>{t('Send again')}</button><button class="link" onclick={() => stop(l)}>{t('Stop this link')}</button></span></div>{/each}
    {#if s.links.length}<button class="btn soft wide gap" disabled={looking} onclick={look}>{looking ? t('Looking…') : t('See if a story has come')}</button>{/if}
    <h2>{t('Or record one here')}</h2>
    {#if !here}<button class="btn soft wide" onclick={() => { here = true; story = null; }}>{t('Record on this device')}</button>
    {:else}<label>{t('Who is reading?')}<input type="text" bind:value={by} maxlength="40" /></label><select bind:value={story} aria-label={t('Which story?')}><option value={null}>{t('Choose a story')}</option>{#each stories as x}<option value={x.id}>{x.title}</option>{/each}</select>{#if S}<div class="sticky card mic"><Recorder done={local} /></div>{@render book(S)}{/if}{/if}
  {:else if !s.tapes.length}<p class="gone">{t('No one has read a story here yet.')}</p>{/if}
{/if}

<style>
  .big { font-size: 1.6rem !important; } .mic { padding: 0 !important; margin: 12px 0; } .tale p { font-family: var(--reading-font); font-size: 1.35rem; line-height: 1.6; } audio { width: 100%; } .gap { margin-top: 12px; } .link { min-height: 44px; }
  .pick { width: 100%; min-height: 220px; margin: 0; border: 0; border-radius: 22px; font: inherit; text-align: start; cursor: pointer; }
</style>
