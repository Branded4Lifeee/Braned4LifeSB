<script lang="ts">
  // Bibles given, meals served: a picture in the dark that lights up as it fills.
  import { daysTo, host, isoDay, t } from '../host';
  import { sheetPage } from '../sheets.svelte';
  import Ending from '../parts/Ending.svelte';
  import Mine from '../parts/Mine.svelte';
  import Sent from '../parts/Sent.svelte';
  const x = sheetPage('goal', 'parish/goal');
  const KINDS: [string, () => string, number][] = [['bibles', () => t('Bibles given'), 66], ['meals', () => t('Meals served'), 82], ['visits', () => t('Visits made'), 74], ['hours', () => t('Hours prayed'), 84], ['chapters', () => t('Chapters read'), 61], ['else', () => t('Something else'), 71]];
  let kind = $state('bibles'), form = $state({ title: '', many: 100, what: '', day: '', note: '' }), add = $state({ count: 1, words: '' }), thanks = $state(false);
  const s = $derived(x.p.sheet);
  const [k0, own] = $derived.by(() => { const [a, ...b] = String(s?.about.what ?? '').split('|'); return [a, b.join('|')] as const; });
  const it = $derived(KINDS.find((y) => y[0] === k0) ?? KINDS[5]);
  const name = $derived(k0 === 'else' && own ? own : it[1]());
  const many = $derived(Math.max(1, Number(s?.about.many) || 1));
  const sum = $derived((s?.lines ?? []).reduce((n, l) => n + Math.max(0, Math.round(Number(l.count)) || 0), 0));
  const part = $derived(Math.min(1, sum / many));
  const num = (n: number) => new Intl.NumberFormat().format(n);
  const give = (e: Event) => { e.preventDefault(); void x.act(async () => { await x.box.write(x.p.id, s!.title, { name: x.who.name, count: String(Math.min(99999, Math.max(1, Math.round(add.count)))), words: add.words }); add = { count: 1, words: '' }; thanks = true; }); };
</script>

{#if x.p.bad}<p class="warn" role="alert">{x.p.bad}</p>{/if}
{#if x.p.id && s}
  <h2 class="name">{s.title}</h2>{#if s.about.note}<p class="lead">{s.about.note}</p>{/if}
  <div class="fill" style="--p:{part * 100}%" role="img" aria-label={t('{n} of {all}', { n: num(sum), all: num(many) })}><img class="dark" src={host.art(it[2], true)} alt="" /><img class="lit" src={host.art(it[2], true)} alt="" /><i class:still={host.calm}></i><div class="count"><b>{num(sum)}</b><span>{t('of {n}', { n: num(many) })} · {name}</span></div></div>
  {#if part >= 1}<p class="lead good">{t('It is full. Thank God together, and set the next one.')}</p>{:else if s.about.day && daysTo(isoDay(), String(s.about.day)) >= 0}<p class="lead">{t('{n} days left', { n: daysTo(isoDay(), String(s.about.day)) })}</p>{/if}
  <form class="card" onsubmit={give}><h3>{t('Add yours')}</h3><label>{t('Your name')}<input type="text" bind:value={x.who.name} maxlength="40" required /></label><label>{t('How many?')}<input type="number" inputmode="numeric" min="1" max="99999" bind:value={add.count} required /></label><label>{t('What happened? One line')}<input type="text" bind:value={add.words} maxlength="200" /></label><button class="btn" disabled={x.p.busy || !x.who.name.trim() || !(add.count >= 1)}>{t('Add it')}</button>{#if thanks}<p class="good" role="status">{t('It counts. Thank you.')}</p>{/if}</form>
  {#if s.lines.length}<h2>{t('Who and what')}</h2><ul>{#each [...s.lines].reverse().slice(0, 40) as l (l.n)}<li><b>{num(Number(l.count))}</b><div><strong>{l.name}</strong>{#if l.words}<p>{l.words}</p>{/if}{#if l.me || s.mine}<button class="link" onclick={() => x.act(() => x.box.wipe(x.p.id, l.n))}>{t('Take it off')}</button>{/if}</div></li>{/each}</ul>{/if}
  <Sent {x} words={t('{name}: {n} of {all}. Add yours.', { name: s.title, n: num(sum), all: num(many) })} />
  <Ending sheet={s} end={x.end} back={x.back} note={t('Everyone with the link can read this. Name nobody you helped.')} />
{:else if !x.p.id}
  <div class="hero"><img src={host.art(71, true)} alt="" /><h2>{t('Watch it fill')}</h2><p>{t('Set a number for your group. Everyone adds what they did, and the picture comes out of the dark.')}</p></div>
  <form onsubmit={(e) => { e.preventDefault(); void x.make(form.title, { what: kind === 'else' ? `else|${form.what}` : kind, many: String(Math.round(form.many)), day: form.day, note: form.note }, form.day ? +new Date(`${form.day}T23:59`) : Date.now() + 360 * 864e5); }}>
    <label>{t('Name of the group')}<input type="text" bind:value={form.title} maxlength="60" required /></label>
    <label>{t('What do you count?')}<select bind:value={kind}>{#each KINDS as [k, n] (k)}<option value={k}>{n()}</option>{/each}</select></label>{#if kind === 'else'}<label>{t('What is it called?')}<input type="text" bind:value={form.what} maxlength="40" required /></label>{/if}
    <label>{t('How many?')}<input type="number" inputmode="numeric" min="1" max="1000000" bind:value={form.many} required /></label><label>{t('By when, if there is a day')}<input type="date" bind:value={form.day} min={isoDay()} /></label><label>{t('What is it for?')}<textarea rows="2" bind:value={form.note} maxlength="300"></textarea></label>
    <button class="btn wide" disabled={x.p.busy || !form.title.trim() || !(form.many >= 1)}>{t('Set it')}</button></form>
  <Mine list={x.box.mine} pick={(k) => (x.p.id = k)} />
{/if}

<style>
  .name { border: 0; padding: 0; margin: 0 0 8px; font-size: clamp(2.2rem, 10vw, 3.4rem); } .good { color: var(--accent); }
  .fill { position: relative; overflow: hidden; margin: 14px 0; border-radius: 26px; aspect-ratio: 4 / 5; max-height: 72vh; width: 100%; background: #0b0a08; } .fill img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; } .dark { filter: brightness(0.16) saturate(0.2); } .lit { filter: sepia(0.85) saturate(2.1) brightness(0.86); clip-path: inset(calc(100% - var(--p)) 0 0 0); transition: clip-path 1.6s cubic-bezier(0.23, 1, 0.32, 1); } .fill i { position: absolute; left: -10%; right: -10%; bottom: calc(var(--p) - 14px); height: 28px; background: radial-gradient(50% 50% at 50% 50%, #ffcf6b, transparent); opacity: 0.85; animation: ember 2.4s ease-in-out infinite alternate; transition: bottom 1.6s cubic-bezier(0.23, 1, 0.32, 1); } .fill .still { animation: none; } @keyframes ember { to { opacity: 0.45; transform: scaleY(1.7); } } @media (prefers-reduced-motion: reduce) { .fill i { animation: none; } .lit, .fill i { transition: none; } }
  .count { position: absolute; inset: auto 0 0; display: grid; padding: 90px 22px 20px; background: linear-gradient(transparent, rgb(0 0 0 / 0.78)); color: #f6ecd8; } .count b { font: 600 clamp(4rem, 22vw, 8rem)/0.9 var(--reading-font); } .count span { font-size: 1.15rem; font-weight: 600; }
  ul { list-style: none; padding: 0; } li { display: grid; grid-template-columns: minmax(60px, auto) 1fr; gap: 14px; padding: 14px 0; border-top: 1px solid var(--line); } li > b { color: var(--accent); font: 600 1.7rem/1.1 var(--reading-font); } li p { margin: 2px 0; } .link { min-height: 40px; padding: 0; border: 0; background: none; color: var(--muted); font: inherit; text-decoration: underline; cursor: pointer; }
</style>
