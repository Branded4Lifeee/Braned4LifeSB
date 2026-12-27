<script lang="ts">
  // Clean out day: the house, the truck and the phone, with a friend there.
  import { host, isoDay, t } from '../host';
  import { keep } from '../keep.svelte';
  import { dial, sober } from '../sober';
  import Ref from '../parts/Ref.svelte';
  const s = sober();
  const c = keep<{ day: string; friend: string; phone: string; done: string[]; over: string }>('cleanout', { day: '', friend: '', phone: '', done: [], over: '' });
  const ROOMS: [string, string, string[]][] = $derived([
    ['house', t('The house'), [t('Your hiding places. All of them, also the one you just thought of.'), t('Bathroom cabinet and every old prescription'), t('Coat pockets, shoes, under the seat cushions'), t('Garage, shed, toolbox'), t('Bottles, also the good one you were keeping'), t('The gear that goes with it: pipes, papers, foil, scales'), t('The bed, and what is under it')]],
    ['truck', t('The truck or the bike'), [t('Glove box and console'), t('Under the seats and the mats'), t('Door pockets and the visor'), t('Saddlebags and the tool roll')]],
    ['phone', t('The phone'), [t('The numbers you used to buy from. Block them, then delete them.'), t('The chats with them'), t('Apps you used to find it or to pay for it'), t('Betting, dating and picture apps that pull you under'), t('Saved photos you should not keep')]],
    ['money', t('Wallet and accounts'), [t('Saved cards in the stores and apps that sell it'), t('A bar tab or a debt: tell your friend about it today')]],
  ]);
  const all = $derived(ROOMS.flatMap(([k, , list]) => list.map((_, i) => `${k}-${i}`)));
  const flip = (k: string) => (c.done = c.done.includes(k) ? c.done.filter((x) => x !== k) : [...c.done, k]);
  let said = $state('');
  async function set() {
    const at = new Date(`${c.day}T09:00`);
    const ok = await host.remind('cleanout', +at, t('Today is the day'), c.friend.trim() ? t('{name} is coming. Open the list.', { name: c.friend.trim() }) : t('Open the list.'));
    said = ok ? t('You will be reminded that morning.') : '';
  }
  const ask = $derived(t('I am clearing everything out of my place, my truck and my phone. I do not want to do it alone. Can you come?'));
</script>

<div class="hero"><img src={host.art(38, true)} alt="" /><h2>{t('Get it out of the house')}</h2><p>{t('One day, one friend, a trash bag. You cannot use what is not there.')}</p></div>
<div class="card warned"><h3>{t('Two things first')}</h3><p>{t('Do not do this alone. Finding it is the most dangerous minute, so somebody else picks it up and carries it out.')}</p><p>{t('If you drink every day or take pills such as Xanax every day, stopping all at once can kill you. Call a doctor before you throw it away.')}</p></div>
<h2>{t('Who and when')}</h2>
<div class="two"><label>{t('Your friend')}<input type="text" bind:value={c.friend} maxlength="40" placeholder={s.name} /></label><label>{t('Phone number')}<input type="tel" bind:value={c.phone} maxlength="24" /></label></div>
<a class="btn wide" href="sms:{dial(c.phone || s.phone)}?body={encodeURIComponent(ask)}">{t('Ask them to come')}</a>
<label>{t('The day')}<input type="date" bind:value={c.day} min={isoDay()} onchange={set} /></label>
{#if said}<p class="note" role="status">{said}</p>{/if}
{#each ROOMS as [k, name, list] (k)}
  <h2>{name}</h2>
  {#each list as x, i (i)}<label class="tick" class:off={c.done.includes(`${k}-${i}`)}><input type="checkbox" checked={c.done.includes(`${k}-${i}`)} onchange={() => flip(`${k}-${i}`)} />{x}</label>{/each}
{/each}
<h2>{t('Where it goes')}</h2>
<div class="card"><p>{t('Pills: a pharmacy or a police station with a drop box takes them, no questions.')}</p><p>{t('Needles: into a hard plastic bottle with the lid taped on. Ask a pharmacy or the health department where to bring it. Never loose in a bag.')}</p><p>{t('Drink: down the drain, by your friend, while you stand outside.')}</p><p>{t('Anything else: your friend takes it away and you do not ask where.')}</p></div>
{#if c.done.length >= all.length}
  <div class="card end"><h3>{t('It is out.')}</h3><Ref at="JOS 24:23" /><p>{t('Eat something together. Pray in every room. Do not be by yourself tonight.')}</p>{#if !c.over}<button class="btn" onclick={() => (c.over = isoDay())}>{t('Write down the day')}</button>{:else}<p><strong>{new Date(`${c.over}T12:00`).toLocaleDateString([], { dateStyle: 'long' })}</strong></p>{/if}</div>
{:else}<p class="note">{t('{n} of {all} done.', { n: c.done.length, all: all.length })}</p>{/if}
{#if c.done.length}<button class="btn soft wide" onclick={() => { c.done = []; c.over = ''; c.day = ''; }}>{t('Clear the list for another time')}</button>{/if}

<style>
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; } .warned { gap: 10px; border-color: #b8371d; } .card { gap: 10px; } .off { opacity: 0.55; text-decoration: line-through; } .end { border-color: var(--accent); margin-top: var(--space-4); }
</style>
