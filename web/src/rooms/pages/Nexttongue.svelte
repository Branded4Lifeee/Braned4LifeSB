<script lang="ts">
  // Which language should come next? One vote for each device.
  import { onMount } from 'svelte';
  import { host, t } from '../host';
  import { keep } from '../keep.svelte';
  import { books } from '../give.svelte';
  const LIST: [string, string, string][] = [['pt', 'Português', 'Portuguese'], ['tl', 'Tagalog', 'Tagalog'], ['zh', '中文', 'Chinese'], ['ko', '한국어', 'Korean'], ['ht', 'Kreyòl ayisyen', 'Haitian Creole'], ['ar', 'العربية', 'Arabic'], ['ru', 'Русский', 'Russian'], ['uk', 'Українська', 'Ukrainian'], ['pl', 'Polski', 'Polish'], ['hi', 'हिन्दी', 'Hindi'], ['sw', 'Kiswahili', 'Swahili'], ['nv', 'Diné bizaad', 'Navajo'], ['fa', 'فارسی', 'Persian'], ['am', 'አማርኛ', 'Amharic'], ['my', 'မြန်မာ', 'Burmese'], ['so', 'Soomaali', 'Somali']];
  const s = keep('tongue.vote', { who: '', pick: '' });
  let votes = $state<Record<string, number> | null>(null), bad = $state('');
  const look = async () => { votes = (await books())?.votes ?? {}; };
  onMount(look);
  const most = $derived(Math.max(1, ...Object.values(votes ?? {})));
  const order = $derived(s.pick ? [...LIST].sort((a, b) => (votes?.[b[0]] ?? 0) - (votes?.[a[0]] ?? 0)) : LIST);
  async function vote(k: string) {
    s.who ||= crypto.randomUUID().replace(/-/g, '');
    bad = '';
    const r = await host.api('POST', '/give/vote', { who: s.who, tongue: k }).catch(() => null);
    if (r?.status !== 200) { bad = r?.data?.error ? t(r.data.error) : t('That did not work. Check the connection and try again.'); return; }
    s.pick = k;
    await look();
  }
</script>

<p class="lead">{t('The site speaks English, Spanish, German, French, Italian and Vietnamese. Which one would someone you know need next?')}</p>
{#if bad}<p class="warn" role="alert">{bad}</p>{/if}
<div class="cards">{#each order as [k, own, en] (k)}<button class="card" class:on={s.pick === k} aria-pressed={s.pick === k} onclick={() => vote(k)}><strong><bdi lang={k}>{own}</bdi></strong><span>{en}{#if s.pick && votes}, {(votes[k] ?? 0) === 1 ? t('one vote') : t('{n} votes', { n: votes[k] ?? 0 })}{/if}</span>{#if s.pick && votes}<div class="bar"><i style="width:{(100 * (votes[k] ?? 0)) / most}%"></i></div>{/if}</button>{/each}</div>
<p class="note">{t('One vote for each device, and you can change it. A language can be built only where there is a Bible in it that is free to use.')}</p>
