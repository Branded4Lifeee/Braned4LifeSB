<script lang="ts">
  // Someone who came forward leaves a name. Only the leaders read it, and each
  // name goes to one person, who calls within two days.
  import { host, t } from '../host';
  import { sheetPage, type SheetLine } from '../sheets.svelte';
  import { dial } from '../sober';
  import Ending from '../parts/Ending.svelte';
  import Mine from '../parts/Mine.svelte';
  import Sent from '../parts/Sent.svelte';
  import HelpFirst from '../../lib/moments/HelpFirst.svelte';
  const x = sheetPage('altar', 'parish/altarcard');
  let form = $state({ title: '', church: '', words: '' }), card = $state({ name: '', reach: '', what: '', words: '' }), thanks = $state(false), passing = $state(false), who = $state<Record<number, string>>({}), all = $state(false);
  const WHAT: [string, () => string][] = [['first', () => t('I am following Jesus for the first time')], ['back', () => t('I am coming back')], ['baptism', () => t('I want to be baptized')], ['pray', () => t('Please pray with me')], ['talk', () => t('I want to talk with somebody')]];
  const said = (k: unknown) => WHAT.find((y) => y[0] === k)?.[1]() ?? '';
  const s = $derived(x.p.sheet);
  const list = $derived([...(s?.lines ?? [])].filter((l) => all || !l.done).reverse());
  const hours = (l: SheetLine) => Math.floor((Date.now() - Number(l.at)) / 36e5);
  const send = (e: Event) => { e.preventDefault(); void x.run(async () => { await x.box.write(x.p.id, s!.title, card); card = { name: '', reach: '', what: '', words: '' }; thanks = true; scrollTo(0, 0); await x.look(); }); };
  const note = (l: SheetLine, y: Record<string, string>) => x.act(() => x.box.note(x.p.id, l.n, { who: l.who, done: l.done, ...y }));
  async function hand(l: SheetLine) { const to = (who[l.n] ?? '').trim(); if (!to) return; await note(l, { who: to }); await host.share([t('{name}, will you call this one within two days?', { name: to }), '', String(l.name), said(l.what), String(l.reach ?? ''), String(l.words ?? ''), '', t('Please keep it between us.')].filter((y, i) => y || i === 1).join('\n')); }
</script>

{#snippet paper()}
  {#if thanks}
    <div class="hero"><img src={host.art(75, true)} alt="" /><h2>{t('Welcome home')}</h2><p>{t('Someone will call you. If you gave no number, stay a minute and find one of us.')}</p></div>
    {#if passing}<button class="btn wide" onclick={() => (thanks = false)}>{t('Next person')}</button>{:else}<button class="btn wide" onclick={() => host.visit('home/kit')}>{t('What do I do now?')}</button><button class="btn soft wide gap" onclick={() => host.visit('parish/baptism')}>{t('About being baptized')}</button>{/if}
  {:else}
    <form class="white" onsubmit={send}>
      <h2 class="big">{s!.title}</h2>{#if s!.about.words}<p>{s!.about.words}</p>{/if}
      <div class="picks" role="group" aria-label={t('What is it today?')}>{#each WHAT as [k, n] (k)}<button type="button" aria-pressed={card.what === k} onclick={() => (card.what = k)}>{n()}</button>{/each}</div>
      <label>{t('First name')}<input type="text" bind:value={card.name} maxlength="40" autocomplete={passing ? 'off' : 'given-name'} required /></label><label>{t('Phone or email, if we may reach you')}<input type="text" bind:value={card.reach} maxlength="80" autocomplete="off" /></label><label>{t('Anything you want us to know')}<textarea rows="3" bind:value={card.words} maxlength="400"></textarea></label>
      <button class="btn wide" disabled={x.p.busy || !card.name.trim() || !card.what}>{t('Give it to the leaders')}</button><p>{t('Only the leaders read this. It is never shown to the others.')}</p>
    </form>
  {/if}
{/snippet}

{#if x.p.bad}<p class="warn" role="alert">{x.p.bad}</p>{/if}
{#if x.p.id && s && (!s.mine || passing)}
  {@render paper()}
  {#if passing}<button class="link" onclick={() => { passing = false; thanks = false; }}>{t('Back to the leaders’ page')}</button>{:else}<HelpFirst country={host.country} />{/if}
{:else if x.p.id && s}
  <h2 class="name">{s.title}</h2>
  <button class="btn wide" onclick={() => { passing = true; thanks = false; scrollTo(0, 0); }}>{t('Pass this phone along')}</button><div class="gap"><Sent {x} words={t('Leave your name here. Only the leaders see it.')} /></div>
  <h2>{t('Waiting for a call')}</h2>
  {#each list as l (l.n)}<article class="card" class:done={l.done}><span class="eyebrow">{said(l.what)}</span><h3>{l.name}</h3>{#if l.words}<p>{l.words}</p>{/if}
    {#if l.reach}{#if dial(String(l.reach)).length > 6}<a class="btn wide" href="tel:{dial(String(l.reach))}">{t('Call {name}', { name: l.name })}</a>{:else}<p><b>{l.reach}</b></p>{/if}{:else}<p class="note">{t('No number. Find them before they leave.')}</p>{/if}
    {#if l.who}<p class="with">{t('{name} has this one', { name: String(l.who) })}</p>{#if !l.done && hours(l) >= 48}<p class="late">{t('Two days have gone by. Has anyone called?')}</p>{/if}<div class="line"><button class="btn soft" onclick={() => note(l, { done: l.done ? '' : '1' })}>{l.done ? t('Open it again') : t('We talked')}</button><button class="btn soft" onclick={() => note(l, { who: '' })}>{t('Give it to someone else')}</button></div>
    {:else}<form class="line" onsubmit={(e) => { e.preventDefault(); void hand(l); }}><input type="text" bind:value={who[l.n]} maxlength="40" aria-label={t('Who will call?')} placeholder={t('Who will call?')} /><button class="btn soft" disabled={x.p.busy || !(who[l.n] ?? '').trim()}>{t('Give it to them')}</button></form>{/if}
    <button class="link" onclick={() => x.act(() => x.box.unsign(x.p.id, l.n))}>{t('Erase')}</button></article>{:else}<p class="lead">{t('Nobody is waiting.')}</p>{/each}
  {#if s.lines.some((l) => l.done)}<button class="btn soft wide" onclick={() => (all = !all)}>{all ? t('Only the ones waiting') : t('Show the finished ones too')}</button>{/if}
  <Ending sheet={s} end={x.end} back={x.back} note={t('Only this device can read the cards.')} />
{:else if !x.p.id}
  <div class="hero"><img src={host.art(75, true)} alt="" /><h2>{t('Nobody who came forward gets lost')}</h2><p>{t('Pass one phone along, or show the code. Each name goes to one person, who calls within two days.')}</p></div>
  <form onsubmit={(e) => { e.preventDefault(); void x.make(form.title, { words: form.words }); }}>
    <label>{t('What does the top of the card say?')}<input type="text" bind:value={form.title} maxlength="70" placeholder={t('We are glad you came')} required /></label><label>{t('One line under it')}<input type="text" bind:value={form.words} maxlength="200" /></label>
    <button class="btn wide" disabled={x.p.busy || !form.title.trim()}>{t('Make the card')}</button></form>
  <Mine list={x.box.mine} pick={(k) => (x.p.id = k)} />
  <p class="note">{t('Never press anyone for a number. A first name is enough. For a child, talk with the parent instead.')}</p>
{/if}

<style>
  .name { border: 0; padding: 0; margin: 0 0 12px; font-size: clamp(2.2rem, 10vw, 3.4rem); } .gap { margin-top: 10px; } article.card { display: block; margin: 12px 0; } article h3 { margin: 2px 0 6px; font-size: 1.5rem; } .done { opacity: 0.6; } .with { color: var(--accent); font-weight: 600; } .late { color: #ff9a76; font-weight: 600; } .link { min-height: 48px; padding: 0; border: 0; background: none; color: var(--muted); font: inherit; text-decoration: underline; cursor: pointer; }
  .white { padding: 24px 20px; border-radius: 10px; background: #f4ead6; color: #1c150c; } .white h2 { margin: 0 0 6px; border: 0; padding: 0; color: #1c150c; font-size: clamp(1.9rem, 8vw, 2.6rem); } .white label, .white p { color: #3d3120; } .white input, .white textarea { background: #fffaf0; color: #1c150c; border-color: #b9a47c; } .picks { display: grid; gap: 8px; margin: 14px 0 18px; } .picks button { min-height: 52px; padding: 8px 16px; border: 1.5px solid #b9a47c; border-radius: 12px; background: #fffaf0; color: #1c150c; font: 600 1.05rem var(--ui-font); text-align: start; cursor: pointer; } .picks [aria-pressed='true'] { background: #7a3b12; border-color: #7a3b12; color: #fff6e4; } .white .btn { background: #7a3b12; color: #fff6e4; }
</style>
