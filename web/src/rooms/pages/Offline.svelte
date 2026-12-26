<script lang="ts">
  // One tap keeps what was chosen for when there is no connection.
  import { host, t } from '../host';
  type Take = Awaited<ReturnType<typeof host.takes>>[number];
  let all = $state.raw<Take[] | null>(null);
  let on = $state<Record<string, boolean>>({});
  let working = $state(false);
  let said = $state('');
  const look = async () => {
    all = await host.takes().catch(() => []);
    for (const [i, x] of (all ?? []).entries()) on[x.id] ??= i < 2;
  };
  void look();
  const chosen = $derived((all ?? []).filter((x) => on[x.id] && !x.have));
  const size = $derived(Math.max(1, Math.round(chosen.reduce((n, x) => n + x.mb, 0))));
  async function take() {
    working = true;
    said = '';
    const seen = setInterval(look, 700);
    for (const x of chosen) await host.take(x.id).catch(() => {});
    clearInterval(seen);
    await look();
    working = false;
    said = chosen.length ? t('Some of it did not come. Tap again to go on where it stopped.') : t('It is all on this device. You can go where there is no signal.');
  }
</script>

<p class="lead">{t('Going where there is no signal? Pick what comes with you.')}</p>
{#each all ?? [] as x (x.id)}
  <label class="tick"><input type="checkbox" checked={x.have || on[x.id]} disabled={x.have || working} onchange={() => (on[x.id] = !on[x.id])} /><span>{t(x.title)}<br /><small>{x.have ? t('On this device') : t('{n} MB', { n: x.mb < 1 ? 1 : Math.round(x.mb) })}</small>{#if x.share !== null && !x.have}<i class="bar"><i style="width: {x.share * 100}%"></i></i>{/if}</span></label>
{/each}
{#if all && (chosen.length || working)}<button class="btn wide" disabled={working} onclick={take}>{working ? t('Bringing it…') : t('Take it with me, {n} MB', { n: size })}</button>{/if}
{#if said}<p role="status">{said}</p>{/if}
<p class="note">{t('Your own notes and everything you made are on this device already. Radio, messages and asking Siege need a connection.')}</p>

<style>
  small { color: var(--muted); }
  label span { flex: 1; }
  .bar { display: block; margin-top: 6px; }
</style>
