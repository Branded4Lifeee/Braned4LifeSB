<script lang="ts">
  // Deleted by mistake: it waits here for 30 days (care.ts).
  import { everything, flush, host, put, recall, t } from '../host';
  import { restore, wordsIn, WAITS, DAY, NO_BIN, type Bin, type Lost } from '../care';
  import { ROOM_PAGES } from '../list';
  interface Row { id: string; from: string; text: string; at: number; back: () => Promise<boolean> | boolean }
  let bin = $state.raw(recall<Bin>('bin', NO_BIN));
  let notes = $state.raw<Awaited<ReturnType<typeof host.gone>>>([]);
  let said = $state('');
  let sure = $state(false);
  const load = () => host.gone().then((x) => (notes = x)).catch(() => {});
  void load();
  const from = (key: string) => { const p = ROOM_PAGES.find((x) => x.key === key.split('.')[0]); return p ? t(p.title) : t('From your rooms'); };
  const kinds: Record<string, string> = { note: t('A note'), prayer: t('A prayer'), sermon: t('Sermon notes'), study: t('A study') };
  function back(one: Lost) {
    const all = everything();
    if (!restore(all, one)) return false;
    const text = JSON.stringify(one.value) ?? '';
    const next = { things: bin.things.filter((x) => x.id !== one.id), files: recall<Bin>('bin', NO_BIN).files.filter((f) => !text.includes(`"${f.name}"`)) };
    put('bin', next);
    flush();
    bin = next;
    return true;
  }
  const rows = $derived<Row[]>([
    ...bin.things.map((x) => ({ id: x.id, from: from(x.key), text: wordsIn(x.value)[0] ?? t('A drawing'), at: x.at, back: () => back(x) })),
    ...notes.map((x) => ({ id: x.id, from: kinds[x.what] ?? '', text: x.text, at: x.at, back: async () => { const ok = await host.bringBack(x.id); await load(); return ok; } })),
  ].sort((a, b) => b.at - a.at));
  const left = (at: number) => Math.max(1, Math.ceil((at + WAITS - Date.now()) / DAY));
  async function bring(r: Row) { said = (await r.back()) ? t('It is back where it was.') : t('Its place has something new in it now, so it stays here.'); }
  async function empty() {
    if (!sure) return void (sure = true);
    await host.empty?.();
    await host.bringBack(null);
    bin = recall<Bin>('bin', NO_BIN);
    notes = [];
    sure = false;
    said = t('All of it is gone for good.');
  }
</script>

<p class="lead">{t('Notes, prayers, letters, lists and recordings you delete wait here for 30 days. After that they are gone.')}</p>
{#if said}<p role="status" class="note">{said}</p>{/if}
{#if rows.length}
  <ul>
    {#each rows as r (r.id)}
      <li><div><small>{r.from}</small><p>{r.text}</p><small>{t('{n} days left', { n: left(r.at) })}</small></div><button class="btn soft" onclick={() => bring(r)}>{t('Bring it back')}</button></li>
    {/each}
  </ul>
  <button class="btn soft wide" onclick={empty}>{sure ? t('Tap again to delete it all for good') : t('Delete it all now')}</button>
{:else}<p class="gone">{t('Nothing is waiting here.')}</p>{/if}
<p class="note">{t('This list stays on this device.')}</p>

<style>
  ul { list-style: none; margin: 0 0 var(--space-5); padding: 0; }
  li { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; justify-content: space-between; padding: var(--space-4) 0; border-bottom: 1px solid var(--line); }
  li div { flex: 1 1 200px; min-width: 0; }
  li p { margin: 4px 0; font-family: var(--reading-font); font-size: 1.1rem; line-height: 1.45; display: -webkit-box; -webkit-line-clamp: 3; line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; }
  small { color: var(--muted); }
</style>
