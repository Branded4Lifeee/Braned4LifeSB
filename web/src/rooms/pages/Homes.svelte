<script lang="ts">
  // The same story on the same night at both homes. Nothing is sent: both
  // phones count from the same day.
  import { host, isoDay, t, tongue, type Story } from '../host';
  import { codeOf, dad, fromCode, storyOn } from '../dads';
  const s = dad();
  let stories = $state<Story[]>([]);
  host.stories().then((x) => (stories = x)).catch(() => {});
  let first = $state(0);
  let code = $state(host.link && fromCode(host.link) ? host.link : '');
  let bad = $state(false);
  let copied = $state('');
  let sure = $state(false);
  const now = $derived(s.homes ? storyOn(s.homes.first, s.homes.day) : 0);
  const S = $derived(stories[now]);
  const N = $derived(stories[(now + 1) % 50]);
  function join(e: Event) {
    e.preventDefault();
    const h = fromCode(code);
    bad = !h;
    if (h) { s.homes = h; code = ''; scrollTo(0, 0); }
  }
  async function send() {
    copied = (await host.share(`${t('The same bedtime story at both homes, every night. Open this, or type the code {code} in Two homes, one story.', { code: codeOf(s.homes!) })}\n${host.site}dads/homes#${codeOf(s.homes!)}`)) ? 'code' : '';
  }
  async function tell() {
    copied = (await host.share(t('We read “{story}” tonight.', { story: S!.title }) + (note.trim() ? ` ${note.trim()}` : ''))) ? 'note' : '';
    note = '';
  }
  let note = $state('');
</script>

{#if s.homes && S}
  <div class="hero"><img src={host.storyArt(S.id)} alt="" /><h2 lang={tongue()}>{S.title}</h2><p>{t('Tonight, at both homes')}</p></div>
  <div class="tale" lang={tongue()}>{#each S.frames as f}<p>{f}</p>{/each}</div>
  {#if N}<p class="note">{t('Tomorrow:')} <span lang={tongue()}>{N.title}</span></p>{/if}
  {#if !host.kids}
    <h2>{t('A line to the other home')}</h2>
    <label>{t('Something they said or asked. Only good news goes here.')}<input type="text" bind:value={note} maxlength="200" placeholder={t('She asked where the dove slept.')} /></label>
    <button class="btn wide" onclick={tell}>{t('Send it')}</button>
    {#if copied === 'note'}<p class="note" role="status">{t('Copied. Paste it into a message to them.')}</p>{/if}
    <h2>{t('The other phone')}</h2>
    <p class="lead">{t('Type this code there, and both homes read the same story from tonight on.')}</p>
    <p class="code">{codeOf(s.homes)}</p>
    <button class="btn soft wide" onclick={send}>{t('Send the code')}</button>
    {#if copied === 'code'}<p class="note" role="status">{t('Copied. Paste it into a message to them.')}</p>{/if}
    <button class="btn soft wide top" onclick={() => { if (!sure) return void (sure = true); s.homes = null; sure = false; }}>{sure ? t('Tap again to stop') : t('Start again from another story')}</button>
  {/if}
{:else if host.kids}<p class="gone">{t('Nothing here yet. Ask your dad.')}</p>
{:else}
  <div class="hero"><img src={host.art(75, true)} alt="" /><h2>{t('Two homes. One bedtime story.')}</h2><p>{t('Mom’s house, dad’s house, or grandma’s: the same story every night, so nobody loses their place.')}</p></div>
  <h2>{t('Do you have a code from the other home?')}</h2>
  <form onsubmit={join}><input type="text" bind:value={code} maxlength="20" aria-label={t('The code')} placeholder="S07-261226" autocapitalize="characters" autocomplete="off" /><button class="btn" disabled={!code.trim()}>{t('Use it')}</button></form>
  {#if bad}<p class="warn" role="alert">{t('That code is not right. It looks like S07-261226.')}</p>{/if}
  <h2>{t('Or start here')}</h2>
  <label>{t('The first story')}<select bind:value={first} lang={tongue()}>{#each stories as x, i (x.id)}<option value={i}>{i + 1}. {x.title}</option>{/each}</select></label>
  <button class="btn wide" disabled={!stories.length} onclick={() => { s.homes = { first, day: isoDay() }; scrollTo(0, 0); }}>{t('Read this one tonight')}</button>
  <p class="note">{t('The two phones never talk to each other. Neither home can see what the other one does.')}</p>
{/if}

<style>
  .tale p { font: 1.25rem/1.6 var(--reading-font); }
  form { display: grid; grid-template-columns: 1fr auto; gap: 10px; }
  .code { margin: 0 0 var(--space-3); padding: 18px; border-radius: 18px; background: var(--surface); border: 1px solid var(--line); text-align: center; font: 600 1.9rem var(--ui-font); letter-spacing: 0.04em; font-variant-numeric: tabular-nums; }
  .top { margin-top: 10px; }
</style>
