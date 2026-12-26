<script lang="ts">
  // The oldest way to remember: walk through your own home, and leave a verse
  // in each room. The photos stay on this device.
  import { host, named, refAt, t, tongue, typed, wordsOf } from '../host';
  import { keep } from '../keep.svelte';
  import { MOST_ROOMS, placesOf, shareOut, small, wordsIn, type House, type Room } from '../house';
  import Kept from '../parts/Kept.svelte';

  const s = keep<House>('house', { rooms: [] });
  const READY: [string, string][] = [['PSA 23:1', '6'], ['EPH 6:10', '17'], ['MAT 5:3', '10'], ['EXO 20:3', '17'], ['ROM 8:31', '39'], ['PHP 4:4', '9'], ['1CO 13:4', '8']];
  let photos = $state<string[]>([]);
  let making = $state(false);
  let busy = $state(false);
  let failed = $state('');
  let said = $state('');
  let plan = $state<{ ref: string; to: number }[]>([]);
  /** The photo being tapped, while the verses are put in their places. */
  let putting = $state(-1);
  let spots = $state<{ x: number; y: number }[]>([]);
  let sure = $state(false);

  async function add(from: 'camera' | 'album') {
    busy = true;
    failed = '';
    try {
      const got = await host.photo(from);
      if (got) {
        const name = `house-${Date.now()}`;
        await host.keep(name, await small(got));
        photos = [...photos, name];
      }
    } catch {
      failed = t('That picture could not be kept. Try another one.');
    } finally {
      busy = false;
    }
  }
  const remove = (name: string) => { photos = photos.filter((p) => p !== name); void host.drop(name); };
  const first = (i: number) => { const p = [...photos]; [p[i - 1], p[i]] = [p[i], p[i - 1]]; photos = p; };

  async function choose(text: string, to?: number) {
    failed = '';
    const p = typed(text);
    const last = p && (await host.verses(p.book, p.chapter)).at(-1)?.n;
    if (!p || !last || (p.verse ?? 1) > last) return void (failed = t('Write a passage such as Psalm 23 or Romans 8:31-39.'));
    const from = p.verse ?? 1;
    const end = Math.min(last, to ?? (p.verse ? p.to! : last));
    plan = shareOut(from, end, photos.length).map(([a, b]) => ({ ref: refAt({ ...p, verse: a }), to: b }));
    spots = [];
    putting = 0;
  }
  async function mine() {
    failed = '';
    const due = (await host.due()).slice(0, photos.length);
    if (!due.length) return void (failed = t('No verses are waiting. Choose a passage instead.'));
    plan = due.map((p) => ({ ref: refAt(p), to: p.verse! }));
    spots = [];
    putting = 0;
  }
  async function put(e: MouseEvent) {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    // A key press has no place: the middle will do.
    spots = [...spots, e.clientX || e.clientY ? { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height } : { x: 0.5, y: 0.5 }];
    if (spots.length < plan.length) return void putting++;
    const rooms = plan.map((p, i): Room => ({ ...p, ...spots[i], photo: photos[i] }));
    for (const spare of photos.slice(plan.length)) void host.drop(spare);
    s.rooms = rooms;
    await host.learn(rooms.flatMap(placesOf));
    photos = [];
    putting = -1;
    making = false;
    scrollTo(0, 0);
  }
  function empty() {
    if (!sure) return void (sure = true);
    for (const r of s.rooms) void host.drop(r.photo);
    s.rooms = [];
    sure = false;
  }

  // The walk.
  let at = $state(-1);
  let shown = $state(false);
  let knew = $state<boolean[]>([]);
  const room = $derived(s.rooms[at]);
  const words = $derived(room ? wordsIn($state.snapshot(room) as Room).then((w) => w.split(' ')) : null);
  function walk() { at = 0; shown = false; knew = []; }
  function judge(yes: boolean) {
    for (const p of placesOf(room)) void host.practised(p, yes);
    knew = [...knew, yes];
    at++;
    shown = false;
  }
  const titleOf = (ref: string, to: number) => { const n = named(ref); return to > Number(ref.split(':')[1]) ? `${n}–${to}` : n; };
</script>

{#if !s.rooms.length && !making}
  <div class="hero"><img src={host.art(36, true)} alt="" /><h2>{t('Your home can hold a psalm')}</h2><p>{t('Photograph up to ten places in your home, starting at the front door. Leave a verse in each. Then walk through, and find them waiting.')}</p></div>
  <p class="lead">{t('This is one of the oldest ways to remember, used since Greek and Roman times. A place is easier to remember than a line of words.')}</p>
  <button class="btn wide" onclick={() => (making = true)}>{t('Begin at the front door')}</button>
  <p class="note">{t('The photos stay on this device. They are never sent anywhere.')}</p>
{:else if making && putting >= 0}
  <p class="eyebrow">{t('{n} of {all}', { n: putting + 1, all: plan.length })}</p>
  <h2 class="tap">{t('Tap where it should stand')}</h2>
  <button class="spot" onclick={put} aria-label={t('Put {ref} in this room', { ref: titleOf(plan[putting].ref, plan[putting].to) })}>{#key putting}<Kept name={photos[putting]} />{/key}</button>
  <p class="lead" lang={tongue()}><b>{titleOf(plan[putting].ref, plan[putting].to)}</b><br />{#await wordsOf(plan[putting].ref) then w}{w}{/await}</p>
{:else if making}
  <h2>{t('1. Photograph your home, in the order you walk it')}</h2>
  {#if photos.length}<ol class="photos">{#each photos as p, i (p)}<li><Kept name={p} /><b>{i + 1}</b>{#if i}<button class="move" onclick={() => first(i)} aria-label={t('Move photo {n} earlier', { n: i + 1 })}>←</button>{/if}<button class="off" onclick={() => remove(p)} aria-label={t('Remove photo {n}', { n: i + 1 })}>✕</button></li>{/each}</ol>{/if}
  {#if photos.length < MOST_ROOMS}<div class="line even"><button class="btn" disabled={busy} onclick={() => add('camera')}>{t('Take a photo')}</button><button class="btn soft" disabled={busy} onclick={() => add('album')}>{t('From the album')}</button></div>{/if}
  {#if photos.length > 1}
    <h2>{t('2. Choose what lives there')}</h2>
    <div class="cards two">{#each READY as [ref, to]}<button class="card" onclick={() => choose(named(ref), Number(to))}><strong lang={tongue()}>{named(ref)}–{to}</strong></button>{/each}</div>
    <form class="line" onsubmit={(e) => { e.preventDefault(); void choose(said); }}><input type="text" bind:value={said} placeholder={t('Psalm 23, or Romans 8:31-39')} aria-label={t('A passage')} style="flex:1;width:auto" /><button class="btn">{t('This one')}</button></form>
    <button class="btn soft wide" onclick={mine}>{t('The verses I am already learning')}</button>
  {:else}<p class="note">{t('Two photos are enough to begin. The front door first, then where your eyes go next.')}</p>{/if}
  {#if failed}<p class="warn" role="alert">{failed}</p>{/if}
{:else}
  <button class="door" onclick={walk}><Kept name={s.rooms[0].photo} /><span><b>{t('Walk through your house')}</b><small>{t('{n} rooms', { n: s.rooms.length })} · {named(s.rooms[0].ref)}</small></span></button>
  <ol class="photos">{#each s.rooms as r, i (r.photo)}<li style="--x:{r.x * 100}%;--y:{r.y * 100}%"><Kept name={r.photo} /><b>{i + 1}</b><i></i></li>{/each}</ol>
  <p class="note">{t('What you know and what you miss goes to Learn by heart, so each verse comes back when it is about to slip.')}</p>
  <button class="btn soft wide" onclick={empty}>{sure ? t('Tap again to empty the house') : t('Empty the house and begin again')}</button>
{/if}

{#if at >= 0}
  <div class="full walk" class:calm={host.calm}>
    <button class="shut" onclick={() => (at = -1)} aria-label={t('Close')}>✕</button>
    {#if room}
      {#key at}
        <div class="view" style="--x:{room.x * 100}%;--y:{room.y * 100}%"><Kept name={room.photo} /><i class="lamp" class:lit={shown}></i></div>
        <div class="words">
          <h2>{titleOf(room.ref, room.to)}</h2>
          {#if shown}
            {#await words then w}<p lang={tongue()}>{#each w ?? [] as x, n}<span style="--n:{n}">{x}</span>{' '}{/each}</p>{/await}
            <div class="line even"><button class="btn" onclick={() => judge(true)}>{t('I knew it')}</button><button class="btn soft" onclick={() => judge(false)}>{t('Not yet')}</button></div>
          {:else}
            <p class="ask">{t('Say the words that live here.')}</p>
            <button class="btn wide" onclick={() => (shown = true)}>{t('Light them up')}</button>
          {/if}
        </div>
      {/key}
    {:else}
      <img class="end" src={host.art(36, true)} alt="" />
      <div class="words last"><strong>{knew.filter(Boolean).length}/{s.rooms.length}</strong><h2>{t('You walked the whole house')}</h2><button class="btn" onclick={walk}>{t('Again')}</button> <button class="btn soft" onclick={() => (at = -1)}>{t('Done')}</button></div>
    {/if}
  </div>
{/if}

<style>
  .photos { display: grid; grid-template-columns: repeat(auto-fill, minmax(104px, 1fr)); gap: 10px; margin: var(--space-3) 0; padding: 0; list-style: none; }
  .photos li { position: relative; aspect-ratio: 1; border-radius: 16px; overflow: hidden; background: var(--surface); }
  .photos b { position: absolute; left: 8px; top: 6px; color: #fff; font: 600 1.5rem/1 var(--reading-font); text-shadow: 0 1px 8px #000, 0 0 2px #000; }
  .photos i { position: absolute; left: var(--x); top: var(--y); width: 14px; height: 14px; margin: -7px; border-radius: 50%; background: #ffd98a; box-shadow: 0 0 16px 5px #f0a63c; }
  .photos button { position: absolute; bottom: 0; width: 44px; height: 44px; border: 0; background: rgb(0 0 0 / 0.5); color: #fff; font-size: 1.05rem; cursor: pointer; } .move { left: 0; border-top-right-radius: 14px; } .off { right: 0; border-top-left-radius: 14px; }
  .tap { margin-top: 4px; }
  /* The whole photo, so that a place on it is the same place wherever it is cropped. */
  .spot { display: block; width: fit-content; max-width: 100%; margin: 0 auto; padding: 0; border: 2px solid var(--accent); border-radius: 22px; overflow: hidden; background: var(--surface); cursor: crosshair; }
  .spot :global(img) { width: auto; height: auto; max-width: 100%; max-height: 62vh; }
  .door { position: relative; display: block; width: 100%; aspect-ratio: 4 / 5; max-height: 66vh; padding: 0; border: 0; border-radius: 26px; overflow: hidden; cursor: pointer; background: #0b0908; }
  .door::after { content: ''; position: absolute; inset: 0; background: linear-gradient(to top, rgb(8 6 5 / 0.92), transparent 60%); }
  .door span { position: absolute; z-index: 1; left: 22px; right: 22px; bottom: 22px; display: grid; gap: 4px; text-align: start; color: #f6ecd8; font: 400 1rem var(--ui-font); } .door b { font: 600 clamp(2rem, 9vw, 3.2rem) / 1.05 var(--reading-font); }
  .end { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .view { position: absolute; inset: 0 0 24%; overflow: hidden; }
  .view :global(img) { transform-origin: var(--x) var(--y); animation: near 7s var(--ease-out) both; }
  @keyframes near { from { transform: scale(1); filter: brightness(1); } to { transform: scale(1.5); filter: brightness(0.62); } }
  .calm .view :global(img) { animation: none; filter: brightness(0.62); }
  .lamp { position: absolute; left: var(--x); top: var(--y); width: 26px; height: 26px; margin: -13px; border-radius: 50%; background: #ffe2a3; box-shadow: 0 0 40px 14px rgb(240 166 60 / 0.75); animation: glow 2s ease-in-out infinite alternate; transition: box-shadow 900ms; }
  .lamp.lit { box-shadow: 0 0 160px 90px rgb(240 166 60 / 0.55); }
  @keyframes glow { to { transform: scale(1.35); } }
  .words { position: relative; align-self: end; padding: 90px 22px max(26px, env(safe-area-inset-bottom)); background: linear-gradient(to top, rgb(8 6 5 / 0.95) 55%, transparent); }
  .words h2 { margin: 0 0 8px !important; padding: 0 !important; border: 0 !important; color: #e8c37a !important; font: 600 1.3rem var(--reading-font) !important; }
  .words p { margin: 0 0 16px; font: 400 clamp(1.5rem, 6vw, 2.3rem) / 1.3 var(--reading-font); color: #fbf3e2; }
  .words .ask { color: rgb(251 243 226 / 0.75); }
  .words span { animation: lit 700ms calc(var(--n) * 70ms) both; }
  @keyframes lit { from { opacity: 0.08; } 40% { color: #ffd98a; text-shadow: 0 0 26px #f0a63c; } }
  .calm .words span, .calm .lamp { animation: none; }
  .words .btn { --accent: #e8c37a; --base: #14100b; }
  .last { text-align: center; } .last strong { display: block; font: 600 clamp(5rem, 28vw, 9rem) / 1 var(--reading-font); color: #e8c37a; }
</style>
