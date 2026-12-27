<script lang="ts">
  // Ready for work: a resume from a few questions, what to say about the
  // record, and an interview to practice with Siege.
  import { host, msg, t } from '../host';
  import { keep } from '../keep.svelte';
  import { help, type Part } from '../siege';
  import HelpFirst from '../../lib/moments/HelpFirst.svelte';
  import Paper from '../parts/Paper.svelte';
  import Ref from '../parts/Ref.svelte';
  import type { Block } from '../print/plain';
  interface Work { what: string; where: string; when: string; did: string }
  const s = keep('job', { name: '', tel: '', mail: '', town: '', want: '', about: '', works: [{ what: '', where: '', when: '', did: '' }] as Work[], skills: [] as string[], school: '', people: '' });
  const SKILLS = [msg('On time, every day'), msg('Hard physical work'), msg('Kitchen'), msg('Cleaning'), msg('Warehouse'), msg('Forklift'), msg('Driving'), msg('Welding'), msg('Building'), msg('Painting'), msg('Engines'), msg('Yard work'), msg('Sewing'), msg('Customers'), msg('Computers'), msg('Two languages'), msg('Training others'), msg('Night shifts')];
  let tab = $state<'paper' | 'say' | 'talk'>('paper');
  let more = $state('');
  const flip = (k: string) => (s.skills = s.skills.includes(k) ? s.skills.filter((x) => x !== k) : [...s.skills, k]);
  const page = (): Block[] => {
    const works = s.works.filter((w) => w.what.trim());
    const out: Block[] = [{ k: 'h', t: s.name.trim() || t('Your name'), size: 28 }, { k: 'p', t: [s.town, s.tel, s.mail].filter((x) => x.trim()).join('   ·   '), size: 11.5, gap: 4 }, { k: 'rule' }];
    if (s.want.trim() || s.about.trim()) out.push({ k: 'p', t: [s.want.trim() && t('Looking for work as: {work}', { work: s.want.trim() }), s.about.trim()].filter(Boolean).join('\n'), size: 12.5, gap: 12 });
    if (s.skills.length) out.push({ k: 'h', t: t('What I can do'), size: 15 }, { k: 'p', t: s.skills.map((x) => t(x)).join('   ·   '), gap: 12 });
    if (works.length) out.push({ k: 'h', t: t('Work'), size: 15 });
    for (const w of works) { out.push({ k: 'p', t: [w.what, w.where].filter(Boolean).join(', '), f: 'bold', gap: 1 }); if (w.when) out.push({ k: 'p', t: w.when, size: 10.5, ink: [0.42, 0.38, 0.33], gap: 2 }); if (w.did) out.push({ k: 'p', t: w.did, gap: 10 }); }
    if (s.school.trim()) out.push({ k: 'h', t: t('School, classes and certificates'), size: 15 }, { k: 'p', t: s.school.trim(), gap: 12 });
    if (s.people.trim()) out.push({ k: 'h', t: t('Who can speak for me'), size: 15 }, { k: 'p', t: s.people.trim() });
    return out;
  };
  // The interview: what was said so far lives on this page and nowhere else.
  let talk = $state<{ who: 'boss' | 'me'; t: string }[]>([]);
  let tip = $state(''), end = $state<Part[]>([]), mine = $state(''), busy = $state(false), bad = $state(''), danger = $state(false);
  async function next(e?: Event) {
    e?.preventDefault();
    if (busy || (talk.length && !mine.trim())) return;
    if (talk.length) talk = [...talk, { who: 'me', t: mine.trim() }];
    busy = true; bad = '';
    const r = await help('practice', { text: talk.map((x) => `${x.who === 'boss' ? 'BOSS' : 'ME'}: ${x.t}`).join('\n'), about: s.want.trim() || t('any honest work') });
    busy = false; bad = r.bad; danger = r.danger;
    if (!r.parts.length) { if (talk.at(-1)?.who === 'me') talk = talk.slice(0, -1); return; }
    mine = '';
    tip = r.parts.filter((p) => p.k === 'TIP').map((p) => p.t).join(' ');
    const q = r.parts.find((p) => p.k === 'NEXT')?.t ?? '';
    end = r.parts.filter((p) => p.k === 'GOOD' || p.k === 'WORK');
    talk = [...talk, { who: 'boss', t: q }];
    void host.say(q);
  }
  const again = () => { talk = []; end = []; tip = ''; mine = ''; };
</script>

<div class="hero"><img src={host.art(38, true)} alt="" /><h2>{t('Ready for work')}</h2><p>{t('A resume, the hard question, and a boss to practice on.')}</p></div>
<div class="seg" role="group" aria-label={t('Ready for work')}><button aria-pressed={tab === 'paper'} onclick={() => (tab = 'paper')}>{t('My resume')}</button><button aria-pressed={tab === 'say'} onclick={() => (tab = 'say')}>{t('About my record')}</button><button aria-pressed={tab === 'talk'} onclick={() => (tab = 'talk')}>{t('Practice the interview')}</button></div>
{#if tab === 'paper'}
  <div class="pair"><label>{t('Your name')}<input type="text" bind:value={s.name} maxlength="60" /></label><label>{t('Phone number')}<input type="tel" bind:value={s.tel} maxlength="24" /></label><label>{t('Email')}<input type="email" bind:value={s.mail} maxlength="80" /></label><label>{t('Town')}<input type="text" bind:value={s.town} maxlength="60" /></label></div>
  <label>{t('What work do you want?')}<input type="text" bind:value={s.want} maxlength="80" placeholder={t('Warehouse, kitchen, anything with my hands')} /></label>
  <label>{t('One or two sentences about how you work')}<textarea rows="2" bind:value={s.about} maxlength="300" placeholder={t('I show up early and I finish what I start.')}></textarea></label>
  <h2>{t('What can you do?')}</h2>
  <div class="chips">{#each SKILLS as k (k)}<button aria-pressed={s.skills.includes(k)} onclick={() => flip(k)}>{t(k)}</button>{/each}{#each s.skills.filter((x) => !SKILLS.includes(x)) as k (k)}<button aria-pressed="true" onclick={() => flip(k)}>{k}</button>{/each}</div>
  <form class="line" onsubmit={(e) => { e.preventDefault(); if (more.trim()) s.skills = [...s.skills, more.trim()]; more = ''; }}><input type="text" bind:value={more} maxlength="50" placeholder={t('Something else')} aria-label={t('Something else')} style="flex:1;width:auto" /><button class="btn soft">{t('Add')}</button></form>
  <h2>{t('Where have you worked?')}</h2>
  <p class="note">{t('Work inside counts. Write “Kitchen, State of Texas” or “Grounds crew, Department of Corrections”. Work for family and side jobs count too.')}</p>
  {#each s.works as w, i (i)}<div class="card work"><label>{t('The job')}<input type="text" bind:value={w.what} maxlength="60" /></label><div class="pair"><label>{t('Where')}<input type="text" bind:value={w.where} maxlength="60" /></label><label>{t('From when to when')}<input type="text" bind:value={w.when} maxlength="40" placeholder="2021 – 2024" /></label></div><label>{t('What you did, with a number in it')}<textarea rows="2" bind:value={w.did} maxlength="300" placeholder={t('Cooked three meals a day for 400 people.')}></textarea></label>{#if s.works.length > 1}<button class="btn soft" onclick={() => (s.works = s.works.filter((_, j) => j !== i))}>{t('Take it out')}</button>{/if}</div>{/each}
  {#if s.works.length < 6}<button class="btn soft wide" onclick={() => (s.works = [...s.works, { what: '', where: '', when: '', did: '' }])}>{t('Another job')}</button>{/if}
  <label>{t('School, classes and certificates')}<textarea rows="2" bind:value={s.school} maxlength="400"></textarea></label>
  <label>{t('Who can speak for you? A name and a number. Ask them first.')}<textarea rows="2" bind:value={s.people} maxlength="300"></textarea></label>
  <Paper name="resume" foot="" label={t('Make the resume')} blocks={page} />
  <p class="note">{t('One page is enough. What you write here stays on this device.')}</p>
{:else if tab === 'say'}
  <p class="lead">{t('They may ask. Have three sentences ready, and then talk about the job.')}</p>
  <ol class="say"><li><strong>{t('Say it')}</strong>{t('“In 2019 I was convicted of a felony, and I served three years.” No story, no excuse, no details they did not ask for.')}</li><li><strong>{t('Say what changed')}</strong>{t('“I have been clean for two years. I finished my welding certificate inside, and I have not missed a day since.”')}</li><li><strong>{t('Go back to the job')}</strong>{t('“I want a place where I can show up and be counted on. What would my first week look like?”')}</li></ol>
  <h2>{t('Good to know')}</h2>
  <ul class="know"><li>{t('Do not lie on the form. Being found out later costs the job, and the record alone might not have.')}</li><li>{t('Read the question. Some ask only about the last seven years, or only about certain crimes. Answer what it asks.')}</li><li>{t('In many places an employer may not ask until after they have offered the job.')}</li><li>{t('In the United States, a tax credit and a free bond can make it easier to hire you. Tell them to look up the Work Opportunity Tax Credit and the Federal Bonding Program.')}</li></ul>
  <Ref at="COL 3:23" />
  <button class="btn wide" onclick={() => (tab = 'talk')}>{t('Practice saying it')}</button>
{:else}
  {#if danger}<HelpFirst country={host.country} open />{/if}
  {#if !talk.length}
    <p class="lead">{t('Siege plays the boss: six questions, one at a time, and one of them is about the gap. After each answer you hear what worked.')}</p>
    <label>{t('What work do you want?')}<input type="text" bind:value={s.want} maxlength="80" /></label>
    <button class="btn wide" disabled={busy} onclick={() => next()}>{busy ? t('One moment…') : t('Sit down and start')}</button>
  {:else}
    {#if tip}<div class="card tip"><span class="eyebrow">{t('On that answer')}</span><p>{tip}</p></div>{/if}
    <blockquote>{talk.at(-1)?.t}</blockquote>
    {#if end.length}{#each end as p, i (i)}<div class="card tip"><span class="eyebrow">{p.k === 'GOOD' ? t('What you did well') : t('Practice this one')}</span><p>{p.t}</p></div>{/each}<button class="btn wide" onclick={again}>{t('Do it again')}</button>
    {:else}<form onsubmit={next}><label>{t('Say it aloud first, then write it')}<textarea rows="4" bind:value={mine} maxlength="900"></textarea></label><button class="btn wide" disabled={busy || !mine.trim()}>{busy ? t('They are thinking…') : t('That is my answer')}</button></form><button class="btn soft wide gap" onclick={again}>{t('Stop here')}</button>{/if}
  {/if}
  {#if bad}<p class="warn" role="alert">{bad}</p>{/if}
  <p class="note">{t('Your answers go to Siege, an AI trained on the Bible, and are not kept. Each question counts as one of today’s.')}</p>
{/if}

<style>
  .pair { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 0 12px; } .work { margin: 10px 0; } .gap { margin-top: 10px; }
  .chips { display: flex; flex-wrap: wrap; gap: 8px; } .chips button { min-height: 46px; padding: 0 16px; border-radius: 14px; border: 1px solid var(--line); background: var(--surface); color: var(--text); font: 600 0.98rem var(--ui-font); cursor: pointer; } .chips [aria-pressed='true'] { background: var(--accent); border-color: var(--accent); color: var(--base); }
  .say { list-style: none; margin: 0; padding: 0; } .say li { padding: 16px 0; border-bottom: 1px solid var(--line); font: 1.15rem/1.5 var(--reading-font); } .say strong { display: block; color: var(--accent); font: 600 0.95rem var(--ui-font); margin-bottom: 4px; }
  .know { padding-left: 20px; line-height: 1.55; } .know li { margin: 10px 0; }
  blockquote { margin: var(--space-4) 0; padding: 0; font: 600 clamp(1.5rem, 6.4vw, 2.2rem)/1.25 var(--reading-font); text-wrap: balance; } .tip { margin: 10px 0; border-color: var(--accent); }
</style>
