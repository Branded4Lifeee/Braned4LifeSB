<script lang="ts">
  // The weeks before release, for someone inside or for the family waiting:
  // what belongs to this stretch, and a word once a week.
  import { daysTo, host, isoDay, msg, t } from '../host';
  import { keep } from '../keep.svelte';
  import Paper from '../parts/Paper.svelte';
  import Ref from '../parts/Ref.svelte';
  import type { Block } from '../print/plain';
  const s = keep<{ day: string; name: string; side: 'in' | 'out'; done: Record<string, boolean>; tell: boolean }>('release', { day: '', name: '', side: 'out', done: {}, tell: false });
  interface Leg { from: number; name: string; ref: string; in: string[]; out: string[] }
  // From so many days before the day.
  const LEGS: Leg[] = [
    { from: 9999, name: msg('More than six months'), ref: 'JER 29:11',
      in: [msg('Ask what papers they hold for you: birth certificate, Social Security card, ID. Ask in writing, and keep a copy.'), msg('Take the class with the certificate, any class. It gives you something to put on a resume.'), msg('Write to one person outside every week. Someone has to know you when you walk out.')],
      out: [msg('Write once a week, even two lines. Say something ordinary: the dog, the weather, the ball game.'), msg('Find out which class or program they are in and ask about it by name.'), msg('Start a small fund for the first week: ten dollars when you can.')] },
    { from: 182, name: msg('Six months to three'), ref: 'PRO 24:27',
      in: [msg('Send for your birth certificate now. It takes weeks, and everything else waits on it.'), msg('Write down three places you could live, with an address and a name for each.'), msg('Ask your counselor what you must do in the first 72 hours, and get it on paper.')],
      out: [msg('Talk as a family about where they will live, before they ask. A clear no now is kinder than a no on the day.'), msg('Find the closest meeting, church and bus line to that address.'), msg('Ask which papers they still need, and send for the ones a family can send for.')] },
    { from: 91, name: msg('Three months to one'), ref: 'NEH 2:17',
      in: [msg('Write the resume. Put prison jobs on it: kitchen, welding, grounds. They are jobs.'), msg('Write to two churches near where you will live. Say the day you get out and ask who could meet you.'), msg('Make the list of people you will not call, and the list of people you will.')],
      out: [msg('Fix the room, or the couch, or the shelf. One place that is theirs.'), msg('Ask your church who would give them a ride in the first month.'), msg('Take the beer and the old pills out of the house, before the day.')] },
    { from: 30, name: msg('The last month'), ref: 'ISA 43:19',
      in: [msg('Know who is picking you up, the time, and what you do if they do not come.'), msg('Pack the letters you want to keep. Mail them home if you cannot carry them.'), msg('Practice saying it in one sentence: what you did, what has changed, what you want now.')],
      out: [msg('Buy a prepaid phone and one set of clothes that fit now, not then.'), msg('Put the first appointments on a list: the officer, the ID office, the doctor.'), msg('Plan no party. Plan one meal, a shower and an early night.')] },
    { from: 7, name: msg('The last week'), ref: 'PSA 126:1',
      in: [msg('Say goodbye well. Leave no debt and pick no fight. Someone will try you this week.'), msg('Eat, sleep, walk. Being scared is normal. It does not mean you are not ready.'), msg('Write yourself a letter to open on day thirty.')],
      out: [msg('Check the time and the gate, and check it again the day before.'), msg('Put water, food, a jacket and a phone in the car.'), msg('Pray for the ride home. It can be a quiet one. Let it be.')] },
  ];
  const left = $derived(s.day ? daysTo(isoDay(), s.day) : null);
  const at = $derived(left === null ? 0 : LEGS.reduce((n, l, i) => (left <= l.from ? i : n), 0));
  let look = $state<number | null>(null);
  const leg = $derived(LEGS[look ?? at]);
  const things = $derived(leg[s.side]);
  const who = $derived(s.name.trim() || (s.side === 'in' ? t('You') : t('They')));
  let said = $state('');
  async function tell() {
    const d = new Date(); d.setDate(d.getDate() + 7); d.setHours(18, 0, 0, 0);
    const ok = await host.remind('release', s.tell && left && left > 0 ? +d : 0, s.tell ? t('This week before the day') : '', s.tell ? t('See what belongs to this week.') : '', 7);
    if (s.tell && !ok) { s.tell = false; said = t('Reminders are not allowed on this device.'); }
  }
  const pages = (): Block[] => LEGS.slice(at).flatMap((l): Block[] => [{ k: 'h', t: t(l.name) }, ...l[s.side].map((x): Block => ({ k: 'p', t: `☐  ${t(x)}`, gap: 9 })), { k: 'lines', n: 2 }, { k: 'space', h: 12 }]);
</script>

<div class="hero"><img src={host.art(96, true)} alt="" />{#if left === null}<h2>{t('Count the days, and use them')}</h2><p>{t('For the one inside, and for the ones at home. Each stretch has three things to do.')}</p>
  {:else if left > 0}<span class="eyebrow">{t(LEGS[at].name)}</span><h2 class="n">{left}</h2><p>{left === 1 ? t('One more night.') : t('days to go')}</p>
  {:else if left === 0}<h2>{t('Today is the day')}</h2><p>{t('Get there early. Hug first, talk later.')}</p>
  {:else}<h2>{t('Home')}</h2><p>{t('The first thirty days have their own page, one step a day.')}</p>{/if}</div>
<div class="seg" role="group" aria-label={t('Which side are you on?')}><button aria-pressed={s.side === 'out'} onclick={() => (s.side = 'out')}>{t('I am waiting for someone')}</button><button aria-pressed={s.side === 'in'} onclick={() => (s.side = 'in')}>{t('It is me')}</button></div>
<div class="pair"><label>{t('The day')}<input type="date" bind:value={s.day} onchange={tell} /></label>{#if s.side === 'out'}<label>{t('Their name')}<input type="text" bind:value={s.name} maxlength="40" /></label>{/if}</div>
{#if left !== null && left <= 0}<button class="btn wide" onclick={() => host.visit('giveout/homeagain')}>{t('Open the first thirty days')}</button>{/if}
<h2>{t(leg.name)}</h2>
{#each things as x (x)}<label class="tick big" class:on={s.done[x]}><input type="checkbox" checked={!!s.done[x]} onchange={(e) => (s.done = { ...s.done, [x]: e.currentTarget.checked })} /><span>{t(x)}</span></label>{/each}
<Ref at={leg.ref} />
<div class="legs">{#each LEGS as l, i (l.from)}<button aria-pressed={(look ?? at) === i} onclick={() => (look = i)}>{t(l.name)}</button>{/each}</div>
{#if left && left > 0}<label class="tick"><input type="checkbox" bind:checked={s.tell} onchange={tell} />{t('A word from my phone once a week')}</label>{/if}
{#if said}<p class="note" role="alert">{said}</p>{/if}
<Paper soft name="before-the-day" label={t('Print the plan to mail inside')} blocks={() => [{ k: 'h', t: s.side === 'in' ? t('My plan for the day') : t('Before {name} comes home', { name: who }), size: 26 }, { k: 'space', h: 8 }, ...pages()]} />
<div class="line even"><button class="btn soft" onclick={() => host.visit('giveout/papers')}>{t('Papers')}</button><button class="btn soft" onclick={() => host.visit('giveout/job')}>{t('Work')}</button></div>
<p class="note">{t('The date can move. When it does, change it here and the plan moves with it. All of this stays on this device.')}</p>

<style>
  .pg.rm .hero h2.n { font-size: clamp(5rem, 30vw, 9rem); line-height: 0.9; font-variant-numeric: tabular-nums; }
  .pair { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; }
  .big { padding: 14px 0; border-bottom: 1px solid var(--line); } .big span { font: 1.12rem/1.5 var(--reading-font); } .on span { color: var(--muted); text-decoration: line-through; }
  .legs { display: flex; flex-wrap: wrap; gap: 8px; margin: var(--space-4) 0; } .legs button { min-height: 44px; padding: 0 14px; border-radius: 12px; border: 1px solid var(--line); background: none; color: var(--muted); font: inherit; font-size: 0.93rem; cursor: pointer; } .legs [aria-pressed='true'] { color: var(--accent); border-color: var(--accent); }
</style>
