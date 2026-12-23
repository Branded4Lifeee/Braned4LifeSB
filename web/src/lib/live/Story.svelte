<script lang="ts">
  // A testimony as a line through time: moments, and the verses that carried
  // you. Kept to yourself, shared with a group, or by link.
  import { t } from '../i18n/index.svelte';
  import type { Book } from '../data';
  import type { Place } from '../settings.svelte';
  import { placeName, resolveRef } from '../refs';
  import { inbox, type Summary } from '../messages.svelte';
  import { ask, make, mine, drop, thing, send, linkTo, type Mine, type Step } from './api';
  import Verse from './Verse.svelte';

  let { id, books, go, open }: { id: string | null; books: Book[]; go: (p: Place) => void; open: (key: string) => void } = $props();
  interface Told { title: string; by: string; steps: Step[]; link: boolean }
  type Row = { when: string; text: string; ref: string };
  const blank = (): Row => ({ when: '', text: '', ref: '' });
  let got: { mine: boolean; data: Told } | null = $state(null);
  let list: Mine[] = $state([]);
  let groups: Summary[] = $state([]);
  let editing = $state(false);
  let form = $state({ title: '', by: '', link: false, convo: '' });
  let rows: Row[] = $state([blank(), blank()]);
  let problem = $state('');
  let copied = $state(false);

  $effect(() => {
    editing = false;
    got = null;
    problem = '';
    if (id) thing<NonNullable<typeof got>>(id).then((g) => (got = g), (e: Error) => (problem = t(e.message)));
    else mine().then((m) => (list = m.filter((x) => x.kind === 'story')), (e: Error) => (problem = t(e.message)));
    inbox().then((r) => (groups = r.convos.filter((c) => c.kind === 'group')), () => {});
  });
  function edit() {
    if (got) {
      form = { title: got.data.title, by: got.data.by, link: got.data.link, convo: '' };
      rows = got.data.steps.map((s) => ({ when: s.when, text: s.text, ref: s.at ? placeName(s.at, books) : '' }));
    }
    editing = true;
  }
  async function save(e: SubmitEvent) {
    e.preventDefault();
    problem = '';
    const steps: Step[] = [];
    for (const r of rows) {
      const p = r.ref.trim() ? resolveRef(r.ref, books) : null;
      if (r.ref.trim() && !p) return void (problem = t('“{ref}” was not found.', { ref: r.ref }));
      steps.push({ when: r.when, text: r.text, at: p && { book: p.book, chapter: p.chapter, verse: p.verse ?? 0 } });
    }
    const body = { title: form.title, by: form.by, link: form.link, steps, convo: form.convo || null };
    try {
      const to = id ?? (await make('new/story', body)).id;
      await ask('PUT', `live/thing/${to}`, body);
      if (id) {
        got = await thing(id);
        editing = false;
      } else open(`story-${to}`);
    } catch (x) {
      problem = t((x as Error).message);
    }
  }
</script>

{#if editing}
  <form onsubmit={save}>
    <h1>{t('Your story')}</h1>
    <label class="field">{t('Title')}<input bind:value={form.title} maxlength="80" required /></label>
    <label class="field">{t('Your name, as you want it shown')}<input bind:value={form.by} maxlength="40" /></label>
    {#each rows as r, i (r)}
      <div class="card">
        <div class="line"><input bind:value={r.when} maxlength="40" placeholder={t('When, such as 2014 or “that winter”')} aria-label={t('When')} /><input bind:value={r.ref} placeholder={t('The verse that carried you')} aria-label={t('The verse that carried you')} /></div>
        <textarea bind:value={r.text} maxlength="1000" placeholder={t('What happened')} aria-label={t('What happened')}></textarea>
        {#if rows.length > 1}<button type="button" class="link" onclick={() => rows.splice(i, 1)}>{t('Remove')}</button>{/if}
      </div>
    {/each}
    <p><button type="button" class="ghost small" disabled={rows.length >= 40} onclick={() => rows.push(blank())}>{t('Add a moment')}</button></p>
    <label class="field">{t('Share with a group')}<select bind:value={form.convo}><option value="">{t('No group')}</option>{#each groups as g (g.id)}<option value={g.id}>{g.title}</option>{/each}</select></label>
    <label class="switch"><span>{t('Anyone with the link can read it')}<small>{t('Off keeps it to you and the group you chose')}</small></span><input type="checkbox" bind:checked={form.link} /></label>
    <p class="line end"><button class="go">{t('Save')}</button><button type="button" class="ghost" onclick={() => (editing = false)}>{t('Cancel')}</button></p>
  </form>
{:else if got}
  <h1>{got.data.title}</h1>
  {#if got.data.by}<p class="intro">{got.data.by}</p>{/if}
  <ol class="plain time">
    {#each got.data.steps as s, i (i)}<li>{#if s.when}<span class="ref">{s.when}</span>{/if}{#if s.text}<p>{s.text}</p>{/if}{#if s.at}<Verse at={s.at} {books} {go} />{/if}</li>{/each}
  </ol>
  <div class="line">
    {#if got.mine}<button class="go small" onclick={edit}>{t('Change it')}</button>{/if}
    {#if got.data.link}<button class="ghost small" onclick={async () => (copied = await send(linkTo(`story-${id}`), got!.data.title).catch(() => false))}>{copied ? t('Copied') : t('Send the link')}</button>{/if}
    {#if got.mine}<button class="link" onclick={() => confirm(t('Remove this story?')) && void drop(id!).then(() => open('story'))}>{t('Remove')}</button>
    {:else}<button class="link" onclick={() => { const why = prompt(t('What is wrong with it?')); if (why) void ask('POST', `live/thing/${id}/report`, { reason: why }).then(() => alert(t('Thank you. The report was sent.'))); }}>{t('Report')}</button>{/if}
  </div>
{:else if !id}
  <header class="hero"><h1>{t('Your story')}</h1><p>{t('Set the moments of your life beside the verses that carried you. Keep it to yourself, or share it.')}</p><button class="go" onclick={() => { rows = [blank(), blank()]; form = { title: '', by: '', link: false, convo: '' }; edit(); }}>{t('Begin')}</button></header>
  {#each list as s (s.id)}<button class="row" onclick={() => open(`story-${s.id}`)}><strong>{s.data.title}</strong></button>{/each}
{/if}
{#if problem}<p class="bad" role="alert">{problem}</p>{/if}

<style>
  .time { position: relative; padding-inline-start: 26px !important; }
  .time::before { content: ''; position: absolute; inset: 8px auto 8px 6px; width: 2px; background: linear-gradient(180deg, var(--accent), color-mix(in srgb, var(--accent) 15%, transparent)); }
  .time li { position: relative; margin: 0 0 30px; }
  .time li::before { content: ''; position: absolute; left: -26px; top: 5px; width: 14px; height: 14px; border-radius: 50%; background: var(--accent); box-shadow: 0 0 0 5px var(--base), 0 0 22px var(--accent); }
  .time p { margin: 4px 0 10px; font-size: 1.05rem; line-height: 1.6; white-space: pre-line; }
  .card textarea { margin-top: 10px; }
  .end { margin-top: 20px; }
</style>
