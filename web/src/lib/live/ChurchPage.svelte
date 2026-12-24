<script lang="ts">
  // A church's own page: when it meets, its groups, plans, services and
  // sermon notes behind one link, and the live room while one is open.
  import { t } from '../i18n/index.svelte';
  import { at } from '../base';
  import { ask, make, mine, drop, put, thing, send, linkTo, type Mine } from './api';
  import { startRoom } from './room.svelte';
  import Qr from './Qr.svelte';
  import { churchTalks, type TalkBrief } from './pulpit.svelte';
  import TalkRows from './TalkRows.svelte';

  let { id, open }: { id: string | null; open: (key: string) => void } = $props();
  interface Church { name: string; where: string; about: string; times: string[]; links: { title: string; to: string }[] }
  let got: { mine: boolean; data: Church; room: string | null } | null = $state(null);
  let list: Mine[] = $state([]);
  let talks: TalkBrief[] = $state([]);
  let editing = $state(false);
  let form = $state({ name: '', where: '', about: '', times: '', links: [{ title: '', to: '' }] });
  let problem = $state('');
  let copied = $state(false);
  const say = (e: unknown) => (problem = t((e as Error).message));

  $effect(() => {
    editing = false;
    got = null;
    problem = '';
    talks = [];
    if (id) churchTalks(id).then((all) => (talks = all), () => {});
    if (id) thing<NonNullable<typeof got>>(id).then((g) => (got = g), say);
    else mine().then((m) => (list = m.filter((x) => x.kind === 'church')), say);
  });
  function edit() {
    const d = got?.data;
    form = d ? { ...d, times: d.times.join('\n'), links: [...d.links.map((l) => ({ title: l.title, to: l.to.startsWith('/') ? location.origin + l.to : l.to })), { title: '', to: '' }] } : { name: '', where: '', about: '', times: '', links: [{ title: '', to: '' }] };
    editing = true;
  }
  async function save(e: SubmitEvent) {
    e.preventDefault();
    problem = '';
    const links = form.links.filter((l) => l.title.trim() && l.to.trim()).map((l) => ({ title: l.title, to: l.to.trim().replace(/^https:\/\/(www\.)?branded4life\.net(?=\/)/, '').replace(location.origin, '') }));
    const body = { ...$state.snapshot(form), times: form.times.split('\n'), links };
    try {
      if (id) {
        await ask('PUT', `live/thing/${id}`, body);
        got = await thing(id);
        editing = false;
      } else open(`church-${(await make('new/church', body)).id}`);
    } catch (x) {
      say(x);
    }
  }
  async function begin() {
    try {
      const code = await startRoom('sermon', got!.data.name);
      await put(id!, 'room', { code });
      open(`room-${code}`);
    } catch (e) {
      say(e);
    }
  }
</script>

{#if editing}
  <form onsubmit={save}>
    <h1>{t('Church page')}</h1>
    <label class="field">{t('Name of the church')}<input bind:value={form.name} maxlength="80" required /></label>
    <label class="field">{t('Where')}<input bind:value={form.where} maxlength="120" /></label>
    <label class="field">{t('When you meet, one to a line')}<textarea bind:value={form.times} rows="3"></textarea></label>
    <label class="field">{t('A few words of welcome')}<textarea bind:value={form.about} maxlength="600"></textarea></label>
    <h2>{t('Links')}</h2>
    <p class="quiet">{t('Paste the links the app gives you: a group’s invite, a reading plan, an order of service, sermon notes. Your own website works too.')}</p>
    {#each form.links as l, i (l)}<div class="line pair"><input bind:value={l.title} maxlength="80" placeholder={t('Name')} aria-label={t('Name')} /><input bind:value={l.to} maxlength="300" placeholder="https://" aria-label={t('Link')} />{#if form.links.length > 1}<button type="button" class="link" onclick={() => form.links.splice(i, 1)}>{t('Remove')}</button>{/if}</div>{/each}
    <p><button type="button" class="ghost small" onclick={() => form.links.push({ title: '', to: '' })}>{t('Add a link')}</button></p>
    <p class="line"><button class="go">{t('Save')}</button><button type="button" class="ghost" onclick={() => (editing = false)}>{t('Cancel')}</button></p>
  </form>
{:else if got}
  <header class="hero">
    <h1>{got.data.name}</h1>
    {#if got.data.where}<p>{got.data.where}</p>{/if}
    {#each got.data.times as x (x)}<p class="time">{x}</p>{/each}
    {#if got.room}<button class="go" onclick={() => open(`room-${got!.room}`)}>● {t('Live now. Come in')}</button>{:else if got.mine}<button class="go" onclick={begin}>{t('Go live')}</button>{/if}
  </header>
  {#if got.data.about}<p class="intro">{got.data.about}</p>{/if}
  {#each got.data.links as l (l.to)}<a class="row" href={l.to} rel="noopener">{#if l.to.startsWith('https:')}<strong>{l.title}</strong><span>{new URL(l.to).hostname}</span>{:else}<strong>{l.title}</strong>{/if}</a>{/each}
  {#if talks.length}<h2>{t('Sermons')}</h2><TalkRows {talks} {open} />{:else if got.mine}<button class="row" onclick={() => open('sermon')}><strong>{t('Put a sermon here')}</strong><span>{t('Record it, and it becomes a page to share')}</span></button>{/if}
  <div class="line foot">
    <button class="ghost small" onclick={async () => (copied = await send(linkTo(`church-${id}`), got!.data.name).catch(() => false))}>{copied ? t('Copied') : t('Send the link')}</button>
    {#if got.mine}<button class="ghost small" onclick={edit}>{t('Change it')}</button><button class="link" onclick={() => confirm(t('Remove this page?')) && void drop(id!).then(() => open('church'))}>{t('Remove')}</button>{/if}
  </div>
  {#if got.mine}<div class="qr"><Qr link={linkTo(`church-${id}`)} label={t('Code for this page')} /><p class="quiet">{t('Print this code, or put it on the projector.')}</p></div>{/if}
{:else if !id}
  <header class="hero"><h1>{t('Your church, one link')}</h1><p>{t('When you meet, your groups, plans, services and sermon notes on one page, and a button when you are live.')}</p><button class="go" onclick={edit}>{t('Make the page')}</button></header>
  {#each list as c (c.id)}<button class="row" onclick={() => open(`church-${c.id}`)}><strong>{(c.data as unknown as Church).name}</strong><span>branded4life.net{at(`live/church-${c.id}`)}</span></button>{/each}
{/if}
{#if problem}<p class="bad" role="alert">{problem}</p>{/if}

<style>
  .time { margin: 0 0 4px !important; font-size: 1.15rem; }
  .time + .go { margin-top: 14px; }
  a.row { text-decoration: none; }
  .pair { margin-bottom: 10px; }
  .foot { margin: 22px 0; }
  .qr { display: grid; justify-items: center; max-width: 220px; margin: 0 auto; text-align: center; }
</style>
