<script lang="ts">
  // A short letter on Monday, for whoever was not there on Sunday.
  import { host, t } from '../host';
  import { keep } from '../keep.svelte';
  const w = keep('week', { title: '', at: '', notes: '', sum: [] as string[], ask: [] as string[], pray: '' });
  const s = keep('monday', { from: '', hello: '', news: '', next: '' });
  let who = $state('');
  let text = $state('');
  let sent = $state(false);
  let own = $state(false);
  const letter = $derived([
    who.trim() ? t('Hi {name},', { name: who.trim() }) : t('Hi friend,'), '',
    s.hello.trim() || t('We missed you on Sunday. No need to explain. I only wanted you to have this.'), '',
    ...(w.title || w.at ? [[w.title && `“${w.title}”`, w.at].filter(Boolean).join(', ')] : []), ...w.sum, '',
    ...(w.ask[2] || w.ask[0] ? [t('One thing to think about this week:'), w.ask[2] ?? w.ask[0], ''] : []),
    ...(s.news.trim() ? [s.news.trim(), ''] : []), ...(s.next.trim() ? [t('Next time: {when}', { when: s.next.trim() }), ''] : []),
    t('Is there anything we can pray for? Just write back.'), '', s.from.trim(),
  ].join('\n').replace(/\n{3,}/g, '\n\n').trim());
  $effect(() => { const l = letter; if (!own) text = l; });
</script>

{#if !w.sum.length}<div class="card"><p>{t('The letter is better with Sunday in it. Make the week’s study first, and its summary comes in here by itself.')}</p><button class="btn soft" onclick={() => host.visit('parish/weekstudy')}>{t('Make the week’s study')}</button></div>{/if}
<label>{t('Who is it for?')}<input type="text" bind:value={who} maxlength="40" placeholder={t('One name is better than everyone')} /></label>
<label>{t('News, one or two lines')}<textarea rows="2" bind:value={s.news} maxlength="400"></textarea></label>
<label>{t('Next time')}<input type="text" bind:value={s.next} maxlength="80" placeholder={t('Sunday at ten, coffee from nine thirty')} /></label>
<label>{t('Your name')}<input type="text" bind:value={s.from} maxlength="40" /></label>
<label class="letter">{t('The letter')}<textarea rows="14" bind:value={text} oninput={() => (own = true)}></textarea></label>
{#if own}<button class="btn soft wide" onclick={() => (own = false)}>{t('Set it back')}</button>{/if}
<button class="btn wide send" onclick={async () => (sent = await host.share(text))}>{t('Send it')}</button>
{#if sent}<p class="note" role="status">{t('Copied or sent.')}</p>{/if}
<p class="note">{t('Send it to people who would be glad to get it, one at a time, and stop if someone asks you to.')}</p>

<style>
  .letter textarea { padding: 22px 20px; font-size: 1.12rem; line-height: 1.55; field-sizing: content; } .send { margin-top: 10px; } .card { display: grid; gap: 10px; margin-bottom: 14px; }
</style>
