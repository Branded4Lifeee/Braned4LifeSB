<script lang="ts">
  // One day at a time. Days walked are counted, never a streak that breaks.
  import { host, isoDay, msg, t } from '../host';
  import { keep } from '../keep.svelte';
  import steps from '../content/freedom.json';
  import Course from '../parts/Course.svelte';
  import Ref from '../parts/Ref.svelte';
  import HelpFirst from '../../lib/moments/HelpFirst.svelte';
  const s = keep<{ free: string[]; falls: string[] }>('freedom', { free: [], falls: [] });
  let fell = $state(false);
  let wave = $state(0);
  let confirming = $state(false);
  const today = isoDay();
  $effect(() => { if (!wave) return; const x = setInterval(() => { if (wave > 0) wave--; }, 1000); return () => clearInterval(x); });
</script>

<Course id="freedom" {steps} art={[91, 52, 75, 64, 84, 78, 68]} start={msg('Free, one day at a time')} end={msg('Thirty days. The path does not run out. Start it again whenever you like, and read what you wrote.')}>
  {#snippet before()}
    <HelpFirst country={host.country} />
    <div class="warn"><h3>{t('Alcohol, sleeping pills or benzodiazepines?')}</h3>{t('Do not stop suddenly by yourself. Stopping these can be dangerous. Talk to a doctor first, and let them plan it with you.')}</div>
    <div class="card now">
      <span class="eyebrow">{t('Days walked free')}</span><strong>{s.free.length}</strong>
      {#if !s.free.includes(today)}<button class="btn" onclick={() => (s.free = [...s.free, today])}>{t('I made it through today')}</button>{:else}<p>{t('Today is counted. Well done.')}</p>{/if}
      <button class="btn soft" onclick={() => (wave = wave ? 0 : 600)}>{wave ? `${Math.floor(wave / 60)}:${String(wave % 60).padStart(2, '0')}` : t('It is pulling at me right now')}</button>
      {#if wave}<div aria-live="off"><Ref at="1CO 10:13" /><p>{t('A craving rises, peaks and passes, usually within minutes. Stand up. Drink some water. Go where people are. Wait with me until this reaches zero.')}</p></div>{/if}
      <button class="btn soft" onclick={() => { fell = !fell; if (fell && !s.falls.includes(today)) s.falls = [...s.falls, today]; }}>{t('I fell')}</button>
      {#if fell}<div class="grace"><h3>{t('Come here. You are not back at the start.')}</h3><p>{t('Every free day you have had still happened. Nobody took {n} days away from you. Tell one person tonight. Then sleep. Tomorrow is day one more, not day one.', { n: s.free.length })}</p><Ref at="LAM 3:22" /><Ref at="PRO 24:16" /></div>{/if}
    </div>
    <div class="line even"><button class="btn soft" onclick={() => host.visit('sober/partner')}>{t('Partner check-in')}</button><button class="btn soft" onclick={() => host.visit('sober/meet')}>{t('Find a meeting')}</button></div>
    <p class="note">{t('Everything on this page stays on this device. It is not in your backup, and no one is told.')}</p>
    {#if s.free.length || s.falls.length}<button class="btn soft wide" onclick={() => { if (confirming) { s.free = []; s.falls = []; confirming = false; } else confirming = true; }}>{confirming ? t('Tap again to erase the count') : t('Erase this count')}</button>{/if}
  {/snippet}
</Course>


<style>
  .now { margin: 14px 0; gap: 12px; }
  .now > strong { font: 600 clamp(4rem, 20vw, 6.5rem)/0.9 var(--reading-font); }
  .grace { padding: 16px; border-radius: 16px; background: color-mix(in srgb, var(--glow) 16%, transparent); }
</style>
