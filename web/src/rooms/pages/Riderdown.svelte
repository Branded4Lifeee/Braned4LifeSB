<script lang="ts">
  // One button for a rider on their own who is down. It counts, it makes noise,
  // and then it puts the place and the words into a text to the people chosen.
  // It never decides by itself that someone has crashed.
  import { onDestroy } from 'svelte';
  import { host, t } from '../host';
  import { keep } from '../keep.svelte';
  import { dial } from '../sober';
  import { endSound, shake, sound } from '../aloud';
  import { written, type Spot } from '../road';
  const s = keep<{ people: { name: string; phone: string }[]; about: string }>('riderdown', { people: [{ name: '', phone: '' }, { name: '', phone: '' }, { name: '', phone: '' }], about: '' });
  const ready = $derived(s.people.filter((p) => dial(p.phone).length > 2));
  const emergency = ['US', 'CA', null].includes(host.country) ? '911' : '112';
  let changing = $state(!s.people.some((p) => dial(p.phone).length > 2)), stage = $state<'' | 'count' | 'down'>(''), left = $state(15), spot = $state<Spot | null>(null), at = $state(0);
  let tick: ReturnType<typeof setInterval> | undefined, horn: HTMLAudioElement | null = null;
  function press() {
    stage = 'count'; left = 15; host.awake(true); spot = null;
    void host.here().then((p) => (spot = p)).catch(() => {});
    clearInterval(tick);
    tick = setInterval(() => { left--; shake(200); if (left <= 0) down(); }, 1000);
  }
  function down() { clearInterval(tick); stage = 'down'; at = Date.now(); if (!spot) void host.here().then((p) => (spot = p)).catch(() => {}); void sound('trumpet', { loop: true }).then((a) => { if (stage === 'down') horn = a; else endSound(a); }); shake([500, 200, 500, 200, 500]); }
  function off() { clearInterval(tick); stage = ''; host.awake(false); endSound(horn); horn = null; }
  const text = $derived([t('I am down on the road and need help.'), spot ? `https://maps.google.com/?q=${written(spot)}` : '', s.about.trim()].filter(Boolean).join(' '));
  const sms = $derived(`sms:${ready.map((p) => dial(p.phone)).join(',')}?body=${encodeURIComponent(text)}`);
  // The button on a watch opens the page here: it counts at once.
  if (host.link === 'down') press();
  onDestroy(off);
</script>

{#if stage}
  <div class="full" class:down={stage === 'down'} role="alertdialog" aria-modal="true" aria-label={t('Rider down')}>
    {#if stage === 'count'}<strong aria-live="assertive">{left}</strong><p>{t('Getting the text ready. If you are all right, stop it.')}</p><button class="stop" onclick={off}>{t('I am all right')}</button><button class="now" onclick={down}>{t('Now')}</button>
    {:else}
      <a class="call" href="tel:{emergency}">{t('Call {n}', { n: emergency })}</a>
      {#if ready.length}<a class="now" href={sms}>{t('Text my people')}</a>{/if}
      {#each ready as p (p.phone)}<a class="one" href="tel:{dial(p.phone)}">{t('Call {name}', { name: p.name || p.phone })}</a>{/each}
      <div class="read"><p>{t('For whoever finds this phone: this rider asked for help at {time}.', { time: new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) })}</p>{#if spot}<p>{t('Place')}: <b>{written(spot)}</b></p>{/if}{#if s.about}<p>{s.about}</p>{/if}</div>
      <button class="stop" onclick={off}>{t('Stop the noise. I am all right')}</button>{/if}
  </div>
{:else}
  <button class="big" disabled={!ready.length} onclick={press}>{t('I am down')}<small>{t('Fifteen seconds to stop it')}</small></button>
  {#if ready.length && !changing}
    <p class="mid">{t('It gets a text ready for {names}, with where you are. You tap Send.', { names: ready.map((p) => p.name || p.phone).join(', ') })}</p>
    <button class="btn soft wide" onclick={() => (changing = true)}>{t('Change the people')}</button>
  {:else}
    <h2>{t('Who should know?')}</h2>
    {#each s.people as p, i (i)}<div class="pair"><label>{t('Name')}<input type="text" bind:value={p.name} maxlength="40" /></label><label>{t('Phone number')}<input type="tel" bind:value={p.phone} maxlength="24" /></label></div>{/each}
    <label>{t('What should a medic know?')}<textarea rows="2" bind:value={s.about} maxlength="300" placeholder={t('Blood type, allergies, medicine')}></textarea></label>
    <button class="btn wide" disabled={!ready.length} onclick={() => (changing = false)}>{t('Save')}</button>
  {/if}
  <div class="warn"><h3>{t('What it is not')}</h3><p>{t('It is a button. It does not notice a crash, it does not call an ambulance, and without signal nothing goes out. If you are hurt or anyone else is, call {n} first.', { n: emergency })}</p></div>
  <button class="btn soft wide" onclick={() => host.visit('daily/onwatch')}>{t('Put this button on your watch')}</button>
  <button class="btn soft wide" style="margin-top: 10px" onclick={() => host.visit('riders/pack')}>{t('Riding with others? Ride together tells the whole group')}</button>
  <p class="note">{t('The names, the numbers and what a medic should know stay on this phone until you send the text.')}</p>
{/if}

<style>
  .big { display: grid; place-content: center; gap: 8px; width: min(76vw, 320px); aspect-ratio: 1; margin: 14px auto 22px; border: 0; border-radius: 50%; background: radial-gradient(circle at 50% 35%, #ff8a66, #c2401d 70%); color: #170a04; font: 700 2.4rem/1.1 var(--ui-font); cursor: pointer; transition: transform 160ms var(--ease-out); } .big:active { transform: scale(0.97); } .big:disabled { opacity: 0.4; } .big small { font: 500 1rem var(--ui-font); } .mid { text-align: center; } .pair { display: grid; grid-template-columns: 1fr 1fr; gap: 0 12px; }
  .full { align-content: center; gap: 14px; padding: 24px; text-align: center; background: #4a160a; } .full.down { align-content: start; padding-top: max(28px, env(safe-area-inset-top)); } .full strong { font: 700 9rem/1 var(--ui-font); font-variant-numeric: tabular-nums; } .full p { margin: 0; font-size: 1.15rem; } .full button, .full a { display: grid; place-items: center; min-height: 76px; border: 0; border-radius: 24px; color: #170a04; font: 700 1.5rem var(--ui-font); text-decoration: none; cursor: pointer; } .stop { background: #f6ecd8; } .now { background: #f0bf62; } .call { background: #ff8a66; } .full .one { background: none; border: 2px solid #f0bf62; color: #f6ecd8; font-size: 1.2rem; min-height: 60px; } .read { display: grid; gap: 8px; padding: 18px; border-radius: 20px; background: rgb(0 0 0 / 0.35); text-align: start; }
</style>
