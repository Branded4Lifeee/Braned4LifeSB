<script lang="ts">
  // A letter to someone in prison, written the way a mail room will let through.
  // It is printed here; nothing is sent until a ministry reads and passes them on.
  import { host, isoDay, msg, named, t, wordsOf } from '../host';
  import { keep } from '../keep.svelte';
  import Paper from '../parts/Paper.svelte';
  import Ref from '../parts/Ref.svelte';
  import type { Block } from '../print/plain';
  const s = keep('inside.letter', { to: '', from: '', text: '', ref: 'LAM 3:22' });
  const VERSES = ['LAM 3:22', 'PSA 139:7', 'HEB 13:3', 'ROM 8:38', 'ISA 43:1', 'MAT 25:36', 'PSA 27:10', 'JOS 1:9', '2CO 5:17'];
  const START = [msg('You do not know me, but I have been praying for whoever opens this.'), msg('I am not writing to preach. I am writing so you get mail today.'), msg('Here is what an ordinary day looks like where I am.'), msg('Somebody wrote to me once when I was at the bottom. Now it is my turn.')];
  const DO: string[] = [msg('Write by hand if you can, or print it. Blue or black ink, white paper.'), msg('First name only. No home address, no phone number.'), msg('Tell a small true story about your week.'), msg('Say you do not need an answer.')];
  const DONT: string[] = [msg('Do not ask what they did, or how long they have.'), msg('Do not promise money, a visit, help with a case, or love.'), msg('No stickers, glitter, perfume, tape, cards with batteries, or photos of yourself.'), msg('Nothing about other prisoners, guards or the building.')];
  /** What a mail room or a scammer would stop at. */
  const care = $derived([/\+?\d[\d\s().-]{8,}\d/.test(s.text) && t('That looks like a phone number. Take it out.'), /\b\d{1,5}\s+\p{L}+\s+(?:st|street|ave|avenue|rd|road|dr|drive|ln|lane|blvd|calle)\b/iu.test(s.text) && t('That looks like an address. Take it out.'), /\S+@\S+\.\S+/.test(s.text) && t('That looks like an email address. Take it out.')].filter(Boolean) as string[]);
  const sheet = async (): Promise<Block[]> => [{ k: 'p', t: new Date(`${isoDay()}T12:00`).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' }), size: 12, gap: 16 }, { k: 'p', t: s.to.trim() ? t('Dear {name},', { name: s.to.trim() }) : t('Dear friend,'), size: 14, gap: 10 }, ...s.text.split(/\n+/).filter((x) => x.trim()).map((x) => ({ k: 'p' as const, t: x.trim(), size: 14, gap: 10 })), { k: 'p', t: `“${await wordsOf(s.ref)}”`, size: 14, gap: 2 }, { k: 'p', t: named(s.ref), size: 12, gap: 18 }, { k: 'p', t: s.from.trim(), size: 14 }];
</script>

<div class="hero"><img src={host.art(92, true)} alt="" /><h2>{t('Mail call')}</h2><p>{t('Some people hear every name but theirs, every day, for years. One page changes that.')}</p></div>
<div class="card"><h3>{t('How it gets there')}</h3><p>{t('Give the printed letter to a prison ministry, a jail chaplain or your church’s prison team. They know the rules, read it first, and pass it on. This site does not send letters yet.')}</p></div>
<label>{t('First name, if you have one')}<input type="text" bind:value={s.to} maxlength="30" /></label>
<h3>{t('A way to begin')}</h3>
<div class="cards">{#each START as x (x)}<button class="card" onclick={() => (s.text = s.text.trim() ? `${s.text.trim()}\n\n${t(x)}` : `${t(x)}\n\n`)}><span>{t(x)}</span></button>{/each}</div>
<label>{t('Your letter')}<textarea rows="12" bind:value={s.text} maxlength="3000"></textarea></label>
{#each care as c (c)}<p class="warn" role="alert">{c}</p>{/each}
<label>{t('A verse')}<select bind:value={s.ref}>{#each VERSES as r (r)}<option value={r}>{named(r)}</option>{/each}</select></label><Ref at={s.ref} />
<label>{t('Your first name')}<input type="text" bind:value={s.from} maxlength="30" /></label>
{#if s.text.trim() && !care.length}<Paper name="A letter" label={t('Print the letter')} blocks={sheet} foot="" />{/if}
<h2>{t('What a good letter does')}</h2><ul>{#each DO as x (x)}<li>{t(x)}</li>{/each}</ul>
<h2>{t('What gets it thrown away')}</h2><ul>{#each DONT as x (x)}<li>{t(x)}</li>{/each}</ul>
<p class="note">{t('The letter stays on this device. If someone writes back and asks for money, tell the ministry and stop.')}</p>

<style>
  ul { margin: 0; padding-left: 1.2em; } li { margin: 10px 0; line-height: 1.5; }
</style>
