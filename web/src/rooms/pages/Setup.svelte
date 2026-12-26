<script lang="ts">
  // Choose how the app should be on someone else's phone, and send it there.
  import { onMount } from 'svelte';
  import { host, t, type Ease } from '../host';
  import { dial, easy, openUp, packUp, type Friend } from '../easy';
  const s = easy();
  const given = host.link ? openUp(host.link) : null;
  let e = $state<Ease>({ big: true, contrast: true, calm: true, speed: 0.9, start: 'onebutton', goOn: true });
  let from = $state('');
  let people = $state<Friend[]>([]);
  let name = $state('');
  let tel = $state('');
  let copied = $state(false);
  let done = $state(false);
  let own = $state<Ease | null>(null);
  onMount(async () => (own = await host.ease()));
  const STARTS: [string, () => string, () => string][] = [
    ['onebutton', () => t('One big button'), () => t('Tap and it reads. Hold and say what to read.')],
    ['pictures', () => t('Pictures'), () => t('A picture for each thing. A tap says its name.')],
    ['', () => t('The whole app'), () => t('As you know it, only bigger.')],
  ];
  function add(ev: Event) { ev.preventDefault(); if (name.trim() && dial(tel)) { people = [...people, { name: name.trim(), tel: tel.trim() }].slice(0, 6); name = tel = ''; } }
  async function use(x: { ease: Partial<Ease>; people: Friend[] }) {
    await host.ease(x.ease);
    if (x.people.length) s.people = x.people;
    done = true;
    scrollTo(0, 0);
  }
  const send = async () => (copied = await host.share(`${t('Open this on your phone and tap the big button. It sets up your Bible.')}\n${host.site}easy/setup#${packUp({ from: from.trim(), ease: e, people })}`));
</script>

{#if done}
  <div class="hero"><img src={host.art(84, true)} alt="" /><h2>{t('It is ready')}</h2><p>{t('Close the app and open it again. It begins by itself.')}</p></div>
  <button class="btn wide huge" onclick={() => host.visit((given?.ease.start ?? e.start) ? `easy/${given?.ease.start ?? e.start}` : 'today')}>{t('Begin')}</button>
  <button class="btn soft wide top" onclick={async () => { await host.ease({ big: false, contrast: false, calm: false, speed: 1, start: '', goOn: false }); done = false; }}>{t('Put everything back')}</button>
{:else if given}
  <h2 class="ask">{given.from ? t('{name} set up your Bible for you', { name: given.from }) : t('Someone set up your Bible for you')}</h2>
  <button class="btn wide huge" onclick={() => use(given)}>{t('Yes, use it')}</button>
  <p class="lead center">{t('Letters, buttons and reading are set for you. You can change it back at any time.')}</p>
  {#if given.people.length}<p class="lead center">{t('You can call: {names}', { names: given.people.map((p) => p.name).join(', ') })}</p>{/if}
{:else}
  <p class="lead">{t('Choose it here on your phone, then send it to theirs. They tap one button, and their Bible is ready.')}</p>
  <h2>{t('What do they see first?')}</h2>
  <div class="cards">{#each STARTS as [k, a, b] (k)}<button class="card" class:on={e.start === k} aria-pressed={e.start === k} onclick={() => (e.start = k)}><strong>{a()}</strong><span>{b()}</span></button>{/each}</div>
  <h2>{t('How should it be?')}</h2>
  <label class="tick"><input type="checkbox" bind:checked={e.goOn} />{t('It goes on reading by itself when they open it')}</label>
  <label class="tick"><input type="checkbox" bind:checked={e.big} />{t('Bigger letters and buttons')}</label>
  <label class="tick"><input type="checkbox" bind:checked={e.contrast} />{t('Stronger contrast')}</label>
  <label class="tick"><input type="checkbox" bind:checked={e.calm} />{t('Nothing moves')}</label>
  <label>{e.speed < 0.85 ? t('Reads slowly') : e.speed < 1 ? t('Reads a little slower') : t('Reads at the usual speed')}<input type="range" min="0.7" max="1" step="0.1" bind:value={e.speed} /></label>
  <h2>{t('Whom can they call with one tap?')}</h2>
  {#each people as p, i (i)}<div class="line who"><strong>{p.name}</strong><span>{p.tel}</span><button class="btn soft" onclick={() => (people = people.filter((_, j) => j !== i))}>{t('Remove')}</button></div>{/each}
  {#if people.length < 6}<form onsubmit={add}><input type="text" bind:value={name} maxlength="40" aria-label={t('Name')} placeholder={t('Name')} /><input type="text" inputmode="tel" bind:value={tel} maxlength="24" aria-label={t('Phone number')} placeholder={t('Phone number')} /><button class="btn soft" disabled={!name.trim() || !dial(tel)}>{t('Add')}</button></form>{/if}
  <label>{t('Who is it from?')}<input type="text" bind:value={from} maxlength="40" /></label>
  <button class="btn wide" onclick={send}>{t('Send it to their phone')}</button>
  {#if copied}<p class="note" role="status">{t('Copied. Paste it into a message to them.')}</p>{/if}
  <button class="btn soft wide top" onclick={() => use({ ease: e, people })}>{t('Use it on this phone')}</button>
  {#if own?.start || own?.goOn}<button class="btn soft wide top" onclick={async () => (own = await host.ease({ big: false, contrast: false, calm: false, speed: 1, start: '', goOn: false }))}>{t('Put this phone back as it was')}</button>{/if}
  <p class="note">{t('Everything you chose is inside the link itself. This site is not sent the names or the numbers.')}</p>
{/if}

<style>
  .btn.huge { min-height: 120px; font-size: 1.7rem; border-radius: 28px; } .top { margin-top: 12px; } .center { text-align: center; margin-top: var(--space-4); }
  .ask { font-size: 2rem; }
  form { display: grid; gap: 10px; } .who strong { flex: 1; font: 600 1.15rem var(--reading-font); } .who span { color: var(--muted); font-variant-numeric: tabular-nums; }
</style>
