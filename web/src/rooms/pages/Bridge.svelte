<script lang="ts">
  // Grandma writes in Spanish, the grandchildren read it in English, and back.
  // Both languages travel in the link itself, after the #: the site keeps nothing.
  import { host, t } from '../host';
  import { keep } from '../keep.svelte';
  import { siegeProblem } from '../siege';
  import HelpFirst from '../../lib/moments/HelpFirst.svelte';
  const LANGS: [string, string][] = [['es', 'Español'], ['en', 'English'], ['fr', 'Français'], ['de', 'Deutsch'], ['it', 'Italiano'], ['vi', 'Tiếng Việt']];
  interface Letter { a: string; b: string; f: string; t: string; n: string; w: string }
  const mine = document.documentElement.lang.slice(0, 2);
  const s = keep('bridge', { from: mine, to: mine === 'es' ? 'en' : 'es', name: '' });
  const pack = (l: Letter) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify([l.a, l.b, l.f, l.t, l.n, l.w])))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  function open(link: string | null): Letter | null {
    try {
      const got = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(link!.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))));
      if (!Array.isArray(got) || got.length !== 6 || got.some((x) => typeof x !== 'string') || !LANGS.some((l) => l[0] === got[2]) || !LANGS.some((l) => l[0] === got[3])) return null;
      const [a, b, f, to, n, w] = got.map((x: string) => x.slice(0, 3000));
      return { a, b, f, t: to, n: n.slice(0, 40), w: w.slice(0, 40) };
    } catch { return null; }
  }
  let got = $state(open(host.link));
  let writing = $state(!got);
  let first = $state(false);
  let text = $state('');
  let who = $state('');
  let other = $state('');
  let busy = $state(false);
  let bad = $state('');
  let danger = $state(false);
  let sent = $state(false);
  const nameOf = (k: string) => LANGS.find((l) => l[0] === k)![1];
  async function carry(e?: Event) {
    e?.preventDefault();
    busy = true; bad = ''; danger = false; sent = false;
    const r = await host.api('POST', '/siege/bridge', { text, from: s.from, lang: s.to }).catch(() => ({ status: 0, data: null }));
    busy = false;
    if (r.status === 200 && r.data?.text) other = r.data.text;
    else if (r.status === 422) danger = true;
    else bad = siegeProblem(r);
  }
  const send = async () => (sent = await host.share(`${other}\n\n${host.site}tongues/bridge#${pack({ a: text, b: other, f: s.from, t: s.to, n: s.name.trim(), w: who.trim() })}`));
  function reply() { s.from = got!.t; s.to = got!.f; who = got!.n; writing = true; scrollTo(0, 0); }
</script>

{#if got && !writing}
  <article class="letter" lang={first ? got.f : got.t}>
    {#if got.w}<p class="to">{got.w},</p>{/if}
    <p class="body">{first ? got.a : got.b}</p>
    {#if got.n}<p class="by">{got.n}</p>{/if}
  </article>
  <button class="btn wide" onclick={() => host.say(first ? got!.a : got!.b, first ? got!.f : got!.t, 0.95)}>{t('Hear it')}</button>
  <div class="line even"><button class="btn soft" aria-pressed={first} onclick={() => (first = !first)}>{first ? nameOf(got.t) : t('As it was written')}</button><button class="btn soft" onclick={reply}>{t('Write back')}</button></div>
{:else}
  <p class="lead">{t('Write in your language. They read it, and hear it, in theirs.')}</p>
  <form onsubmit={carry}>
    <div class="pair"><label>{t('I write in')}<select bind:value={s.from}>{#each LANGS as [k, n] (k)}<option value={k} disabled={k === s.to}>{n}</option>{/each}</select></label><label>{t('They read')}<select bind:value={s.to}>{#each LANGS as [k, n] (k)}<option value={k} disabled={k === s.from}>{n}</option>{/each}</select></label></div>
    <label>{t('Who is it for?')}<input type="text" bind:value={who} maxlength="40" /></label>
    <label>{t('Your letter')}<textarea rows="7" lang={s.from} bind:value={text} oninput={() => (other = '')} maxlength="1200" required></textarea></label>
    <label>{t('Your name')}<input type="text" bind:value={s.name} maxlength="40" placeholder={t('Grandma')} /></label>
    <button class="btn wide" class:soft={!!other} disabled={busy || !text.trim() || s.from === s.to}>{busy ? t('One moment…') : other ? t('Do it again') : t('Put it in {language}', { language: nameOf(s.to) })}</button>
  </form>
  {#if danger}<HelpFirst country={host.country} />{/if}
  {#if bad}<p class="warn" role="alert">{bad}</p>{/if}
  {#if other}<label class="done">{t('How they will read it')}<textarea rows="7" lang={s.to} bind:value={other} maxlength="3000"></textarea></label>
    <button class="btn wide" onclick={send}>{t('Send it')}</button>{#if sent}<p class="note" role="status">{t('Copied or sent.')}</p>{/if}{/if}
  <p class="note">{t('Siege, an AI trained on the Bible, does the translating, and it can get a word wrong. If someone near you speaks both, let them look. Both letters travel inside the link; this site keeps neither.')}</p>
{/if}

<style>
  .letter { margin: 10px 0 18px; padding: 28px 24px; border-radius: 20px; background: #f4ead6; color: #2b2118; font: 400 clamp(1.35rem, 5.4vw, 1.7rem)/1.6 var(--reading-font); } .letter p { margin: 0 0 14px; } .body { white-space: pre-wrap; } .by { font-weight: 600; margin: 0 !important; }
  .pair { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; } .done { margin-top: 22px; } .done + .btn { margin-top: 10px; }
</style>
