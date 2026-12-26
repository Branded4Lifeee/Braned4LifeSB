<script lang="ts">
  // Every reminder in one place, and the hours when none may sound.
  import { flush, host, put, recall, t } from '../host';
  import { NO_BELLS, type Bells } from '../care';
  let b = $state.raw(recall<Bells>('bells', NO_BELLS));
  let daily = $state<number | null | undefined>(undefined);
  let said = $state('');
  void host.daily().then((x) => (daily = x)).catch(() => {});
  const list = $derived(Object.entries(b.coming).filter(([, x]) => x.at > Date.now()).sort((x, y) => x[1].at - y[1].at));
  const when = (at: number) => new Date(at).toLocaleString([], { weekday: 'long', hour: 'numeric', minute: '2-digit', day: 'numeric', month: 'short' });
  const clock = (h: number) => new Date(2026, 0, 1, h).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  /** Sets every reminder again, as the hours or the switches now are. */
  async function save(next: Bells) {
    b = next;
    put('bells', next);
    for (const [key, x] of Object.entries(next.coming)) if (x.at > Date.now() && !next.off.includes(key)) await host.remind(key, x.at, x.title, x.words).catch(() => false);
    flush();
  }
  async function flip(key: string) {
    const off = b.off.includes(key);
    if (!off) {
      const x = b.coming[key];
      await host.remind(key, 0, '', '').catch(() => false);
      return save({ ...b, coming: { ...b.coming, [key]: x }, off: [...b.off, key] });
    }
    await save({ ...b, off: b.off.filter((k) => k !== key) });
  }
  async function setDaily(e: Event) {
    const v = (e.currentTarget as HTMLInputElement).value;
    const [h, m] = v.split(':').map(Number);
    daily = await host.daily(v ? h * 60 + m : null);
    if (v && daily === null) said = t('Reminders are not allowed on this device.');
  }
  const HOURS = Array.from({ length: 24 }, (_, h) => h);
</script>

{#if daily !== undefined}
  <label>{t('Remind me to read each day at')}<input type="time" value={daily === null ? '' : `${String(Math.floor(daily / 60)).padStart(2, '0')}:${String(daily % 60).padStart(2, '0')}`} onchange={setDaily} /></label>
  {#if daily !== null}<button class="btn soft" onclick={async () => (daily = await host.daily(null))}>{t('Turn it off')}</button>{/if}
{/if}
{#if said}<p role="alert" class="note">{said}</p>{/if}

<h2>{t('Quiet hours')}</h2>
<label class="tick"><input type="checkbox" checked={b.quiet.on} onchange={() => save({ ...b, quiet: { ...b.quiet, on: !b.quiet.on } })} /><span>{t('No reminders at night')}</span></label>
{#if b.quiet.on}
  <div class="line even">
    <label>{t('From')}<select value={b.quiet.from} onchange={(e) => save({ ...b, quiet: { ...b.quiet, from: Number(e.currentTarget.value) } })}>{#each HOURS as h}<option value={h}>{clock(h)}</option>{/each}</select></label>
    <label>{t('Until')}<select value={b.quiet.to} onchange={(e) => save({ ...b, quiet: { ...b.quiet, to: Number(e.currentTarget.value) } })}>{#each HOURS as h}<option value={h}>{clock(h)}</option>{/each}</select></label>
  </div>
  <p class="note">{t('A reminder that falls in these hours waits until they end. “Did you make it home?” still sounds.')}</p>
{/if}

<h2>{t('Coming up')}</h2>
{#each list as [key, x] (key)}
  <label class="tick"><input type="checkbox" checked={!b.off.includes(key)} onchange={() => flip(key)} /><span>{x.title}<br /><small>{when(x.at)}</small></span></label>
{:else}<p class="gone">{t('No reminders are set. Letters, check-ins, ride days and grief dates put theirs here.')}</p>{/each}
{#if !host.app}<p class="note">{t('On the website a reminder sounds only while the page is open. In the app it always does.')}</p>{/if}

<style>
  small { color: var(--muted); }
</style>
