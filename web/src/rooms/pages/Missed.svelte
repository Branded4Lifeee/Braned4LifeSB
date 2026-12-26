<script lang="ts">
  // Every Rough Road that has been on, to hear again.
  import { onMount } from 'svelte';
  import { host, t } from '../host';
  import { keep } from '../keep.svelte';
  import Ref from '../parts/Ref.svelte';
  interface Show { slug: string; at: number; title: string; ref: string; secs: number }
  const s = keep('missed', { at: {} as Record<string, number> });
  let shows = $state<Show[] | null>(null), lost = $state(false), on = $state(''), sent = $state('');
  const wanted = host.link && /^\d{3}-[a-z0-9-]+$/.test(host.link) ? host.link : '';
  onMount(async () => { const r = await host.api('GET', '/station/shows').catch(() => null); if (r?.status === 200) { shows = r.data.shows; if (wanted && shows!.some((x) => x.slug === wanted)) on = wanted; } else lost = true; });
  const src = (x: Show) => `${host.site}api/station/show/${x.slug}.mp3`;
  const day = (n: number) => new Date(n * 1000).toLocaleDateString(undefined, { month: 'long', day: 'numeric' });
  function ready(e: Event, x: Show) { const a = e.currentTarget as HTMLAudioElement; const was = s.at[x.slug] ?? 0; if (was > 5 && was < x.secs - 20) a.currentTime = was; }
  let last = 0;
  function along(e: Event, x: Show) { const a = e.currentTarget as HTMLAudioElement; if (Math.abs(a.currentTime - last) > 5) { last = a.currentTime; s.at[x.slug] = Math.floor(last); } }
  const feed = $derived(`${host.site}api/station/podcast.xml`);
</script>

<p class="lead">{t('The Rough Road: half an hour, one story, somebody God was not done with. A new one every Sunday at 4 PM, station time.')}</p>
{#if lost}<p class="warn" role="alert">{t('The shows could not be fetched. Check the connection and try again.')}</p>{/if}
{#if shows && !shows.length}<div class="card"><h3>{t('The first one has not been on yet')}</h3><p>{t('It will be here as soon as it has.')}</p></div>{/if}
<div class="cards">{#each shows ?? [] as x (x.slug)}<article class="card" class:on={on === x.slug}>
  <h3>{x.title}</h3><p class="note">{day(x.at)}, {Math.round(x.secs / 60)} min</p>
  {#if on === x.slug}<!-- svelte-ignore a11y_media_has_caption --><audio controls autoplay={!wanted} preload="metadata" src={src(x)} onloadedmetadata={(e) => ready(e, x)} ontimeupdate={(e) => along(e, x)}></audio><Ref at={x.ref} bare />{:else}<button class="btn" onclick={() => { host.ride('stop').catch(() => {}); on = x.slug; }}>{s.at[x.slug] > 5 && s.at[x.slug] < x.secs - 20 ? t('Go on listening') : t('Listen')}</button>{/if}
  <button class="btn soft" onclick={async () => { if (await host.share(`${t('Listen to this one')}: ${x.title}\n${host.site}onair/missed#${x.slug}`)) sent = x.slug; }}>{sent === x.slug ? t('Copied or sent.') : t('Send it to someone')}</button>
</article>{/each}</div>
<h3>{t('In your podcast app')}</h3>
<p>{t('Copy this address and paste it where your podcast app says “add by address”.')}</p>
<button class="btn soft wide" onclick={async () => { if (await host.share(feed)) sent = 'feed'; }}>{sent === 'feed' ? t('Copied or sent.') : t('Copy the address')}</button>

<style>
  audio { width: 100%; margin: 6px 0; } .card.on { border-color: var(--accent); } .card .btn { margin-top: 8px; } h3 { margin: 0; } .cards + h3 { margin-top: 28px; }
</style>
