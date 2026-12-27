<script lang="ts">
  // New name: strike through what people called you, and take what Scripture
  // calls you, on a white stone (Revelation 2:17).
  import { host, msg, named, t } from '../host';
  import { keep } from '../keep.svelte';
  import { shake } from '../aloud';
  import { paper } from '../print/plain';
  import { printFile, sheetsPdf } from '../print/poster';
  import { stone, stoneSheet } from '../print/stone';
  import Made from '../parts/Made.svelte';
  import Ref from '../parts/Ref.svelte';
  const n = keep<{ old: { t: string; out: boolean }[]; mine: number }>('newname', { old: [], mine: -1 });
  const NAMES: [string, string][] = [[msg('Beloved'), 'COL 3:12'], [msg('Forgiven'), '1JN 2:12'], [msg('Free'), 'JHN 8:36'], [msg('Child of God'), '1JN 3:1'], [msg('New creation'), '2CO 5:17'], [msg('Redeemed'), 'ISA 43:1'], [msg('Chosen'), '1PE 2:9'], [msg('Friend'), 'JHN 15:15'], [msg('Sought Out'), 'ISA 62:12'], [msg('Overcomer'), '1JN 5:4'], [msg('Washed'), '1CO 6:11'], [msg('Mine'), 'ISA 43:1']];
  let word = $state(''), look = $state('');
  const ready = $derived(n.old.length > 0 && n.old.every((x) => x.out));
  const me = $derived(n.mine >= 0 ? NAMES[n.mine] : null);
  const strike = (x: { out: boolean }) => { x.out = !x.out; if (x.out) shake(40); };
  $effect(() => { const m = me; if (!m) return; let on = true; void stone(900, t(m[0]), named(m[1])).then((c) => { if (on) look = c.toDataURL('image/png'); }); return () => { on = false; }; });
</script>

<div class="hero"><img src={host.art(92, true)} alt="" /><h2>{t('That is not your name')}</h2><p>{t('Jacob the cheat walked away as Israel. Simon became Peter. God renames people.')}</p></div>
<h2>{t('What have they called you?')}</h2>
<form class="line" onsubmit={(e) => { e.preventDefault(); if (word.trim()) n.old = [...n.old, { t: word.trim(), out: false }]; word = ''; }}><input type="text" bind:value={word} maxlength="30" aria-label={t('A name they gave you')} placeholder={t('Junkie, failure, trash')} /><button class="btn soft">{t('Add')}</button></form>
<div class="old">{#each n.old as x, i (i)}<button class:out={x.out} aria-pressed={x.out} onclick={() => strike(x)}>{x.t}</button>{/each}</div>
{#if n.old.length && !ready}<p class="lead">{t('Now cross each one out with your finger.')}</p>{/if}
{#if ready || me}
  <h2>{t('Pick the one He calls you')}</h2>
  <div class="cards two">{#each NAMES as [name, ref], i (name)}<button class="card" class:on={n.mine === i} aria-pressed={n.mine === i} onclick={() => (n.mine = i)}><strong>{t(name)}</strong><span>{named(ref)}</span></button>{/each}</div>
{/if}
{#if me}
  <figure>{#if look}<img src={look} alt={t('A white stone with the name {name}', { name: t(me[0]) })} />{/if}</figure>
  <Ref at={me[1]} big />
  <Made name="white-stone.pdf" label={t('Print the stone')} make={async () => sheetsPdf([await stoneSheet(paper(), t(me![0]), named(me![1]))], paper(), t('A new name'))} />
  <Made soft name="white-stone.png" label={t('Save it as a picture')} make={async () => printFile(await stone(1800, t(me![0]), named(me![1])))} />
  <Ref at="REV 2:17" />
  <p class="note">{t('Or paint it on a real one: a flat white stone from a creek and a paint marker. Carry it in your pocket.')}</p>
{/if}
<p class="note">{t('The old names stay on this device.')} {#if n.old.length}<button class="link" onclick={() => (n.old = [])}>{t('Throw them away for good')}</button>{/if}</p>

<style>
  .line input { flex: 1; width: auto; } .old { display: flex; flex-wrap: wrap; gap: 6px 22px; margin: var(--space-4) 0; }
  .old button { position: relative; min-height: 52px; padding: 0 4px; border: 0; background: none; color: var(--text); font: 600 1.8rem var(--reading-font); cursor: pointer; } .old button::after { content: ''; position: absolute; left: -4px; right: -4px; top: 52%; height: 6px; border-radius: 6px; background: #c93a20; transform: rotate(-3deg) scaleX(0); transform-origin: 0 50%; transition: transform 320ms var(--ease-out); } .old .out { color: var(--muted); } .old .out::after { transform: rotate(-3deg) scaleX(1); }
  figure { margin: var(--space-5) 0 var(--space-3); } figure img { display: block; width: min(100%, 520px); margin: 0 auto; filter: drop-shadow(0 18px 26px rgb(0 0 0 / 0.5)); }
  .link { min-height: 44px; border: 0; background: none; color: var(--accent); font: inherit; text-decoration: underline; cursor: pointer; }
</style>
