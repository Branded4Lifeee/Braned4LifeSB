<script lang="ts">
  // Twelve weeks with a mentor: one talk and one passage a week, three
  // questions, the mentor's own notes, two letters at the end, and the next one.
  import { host, isoDay, named, t, tongue } from '../host';
  import { keep } from '../keep.svelte';
  import m from '../content/mentor.json';
  import Paper from '../parts/Paper.svelte';
  import Reading from '../parts/Reading.svelte';
  import { GREY, type Block } from '../print/plain';
  import { passage } from '../passage';
  type Side = 'mentor' | 'walker';
  const s = keep<{ side: Side | ''; name: string; done: Record<number, string>; notes: Record<number, string>; how: Record<number, string>; letter: string; day: number; hour: string }>('mentor', { side: '', name: '', done: {}, notes: {}, how: {}, letter: '', day: 2, hour: '19:00' });
  const next = $derived.by(() => { const i = m.weeks.findIndex((_, k) => !s.done[k]); return i < 0 ? 12 : i; });
  let picked = $state<number | null>(null), sent = $state(''), told = $state(''), sure = $state(false);
  const at = $derived(picked ?? Math.min(next, 11));
  const w = $derived(m.weeks[at]);
  const them = $derived(s.name.trim() || (s.side === 'mentor' ? t('the one you walk with') : t('your mentor')));
  const HOW: [string, () => string][] = [['good', () => t('Good')], ['hard', () => t('Hard')], ['worried', () => t('I am worried')]];
  const DAYS = Array.from({ length: 7 }, (_, i) => new Date(2027, 0, 3 + i).toLocaleDateString([], { weekday: 'long' }));
  async function remind() {
    const [h, n] = s.hour.split(':').map(Number), d = new Date();
    d.setHours(h, n, 0, 0); d.setDate(d.getDate() + ((s.day - d.getDay() + 7) % 7)); d.setTime(+d - 2 * 36e5);
    if (+d < Date.now()) d.setDate(d.getDate() + 7);
    told = (await host.remind('mentor', +d, t('You meet today'), t('Open the week before you go.'), 7).catch(() => false)) ? t('You are told two hours before, every week.') : t('Reminders are not allowed on this device.');
  }
  function done() { s.done = { ...s.done, [at]: isoDay() }; picked = null; if (at === 11) void host.remind('mentor', 0, '', '').catch(() => {}); scrollTo(0, 0); }
  const share = async (k: string, text: string) => { if (await host.share(text)) sent = k; };
  const ask = () => [t('Week {n}: {title}', { n: at + 1, title: w.t }), named(w.ref) + (/(-\d+)$/.exec(w.ref)?.[1] ?? ''), '', ...w.ask.map((q, i) => `${i + 1}. ${q}`), '', `${t('This week')}: ${w.do}`].join('\n');
  const notes = (): Block[] => [{ k: 'h', t: t('Mentor’s notebook'), size: 26 }, { k: 'p', t: t('Private. Not for the church office, not for a group chat.'), size: 12, ink: GREY }, ...m.weeks.flatMap((x, i): Block[] => (s.notes[i] ? [{ k: 'h', t: `${i + 1}. ${x.t}`, size: 14 }, { k: 'p', t: s.notes[i], size: 12 }] : []))];
  async function book(): Promise<Block[]> {
    const out: Block[] = [{ k: 'h', t: t('Twelve weeks'), size: 34 }, { k: 'p', t: t('One talk, one passage, three questions'), size: 15, ink: GREY }];
    for (const [i, x] of m.weeks.entries()) out.push({ k: 'page' }, { k: 'p', t: t('Week {n}', { n: i + 1 }), size: 13, ink: GREY }, { k: 'h', t: x.t, size: 26 }, { k: 'p', t: x.talk, size: 13 }, { k: 'h', t: named(x.ref) + (/(-\d+)$/.exec(x.ref)?.[1] ?? ''), size: 14 }, { k: 'p', t: await passage(x.ref, 30), size: 12 }, ...x.ask.flatMap((q, n): Block[] => [{ k: 'p', t: `${n + 1}. ${q}`, size: 13 }, { k: 'lines', n: 2 }]), { k: 'h', t: t('This week'), size: 14 }, { k: 'p', t: x.do, size: 13 });
    return out;
  }
</script>

{#if !s.side}
  <div class="hero"><img src={host.art(41, true)} alt="" /><h2>{t('Nobody should have to work it out alone')}</h2><p>{t('Twelve weeks, two people. One talk and one passage a week, and then you raise the next one.')}</p></div>
  <div class="cards two"><button class="card" onclick={() => (s.side = 'walker')}><strong>{t('Someone walks with me')}</strong><span>{t('The passages and the questions, week by week.')}</span></button><button class="card" onclick={() => (s.side = 'mentor')}><strong>{t('I walk with someone')}</strong><span>{t('The same weeks, with a notebook only you see.')}</span></button></div>
  <button class="btn soft wide gap" onclick={() => host.visit('parish/beforementor')}>{t('Never done it? Four short lessons first')}</button>
  <Paper soft name="Twelve weeks" label={t('Print all twelve weeks')} blocks={book} />
{:else}
  <div class="bar"><i style="width:{(Object.keys(s.done).length / 12) * 100}%"></i></div>
  {#if next === 12 && picked === null}
    <div class="hero"><img src={host.art(41, true)} alt="" /><h2>{t('Twelve weeks. You both kept coming.')}</h2></div>
    <h2>{t('Raise the next one')}</h2>
    <p class="lead">{t('Somebody did this for you, or with you. Think of one person who is where you were twelve weeks ago.')}</p>
    <button class="btn wide" onclick={() => share('next', `${t('I just finished twelve weeks of reading and talking with someone, one hour a week. I would like to do it with you. Think about it and tell me.')}\n${host.site}parish/mentor`)}>{sent === 'next' ? t('Copied or sent.') : t('Ask them')}</button>
    <button class="btn soft wide gap" onclick={() => { if (!sure) sure = true; else { Object.assign(s, { side: 'mentor', name: '', done: {}, notes: {}, how: {}, letter: '' }); sure = false; } }}>{sure ? t('Tap again. The notes and the letter here are deleted') : t('Start again with someone new')}</button>
  {/if}
  <article lang={tongue()}>
    <span class="eyebrow">{t('Week {n}', { n: at + 1 })}</span><h2 class="name">{w.t}</h2>
    <p class="lead">{w.talk}</p>
    <Reading at={w.ref} />
    <h3>{t('Ask each other')}</h3><ol>{#each w.ask as q (q)}<li>{q}</li>{/each}</ol>
    <div class="card"><h3>{t('This week')}</h3><p>{w.do}</p></div>
  </article>
  {#if at === 11}<div class="card"><h3>{t('Your letter to {name}', { name: them })}</h3><p>{t('What did you see change? Where did you see God in it? What do you want them to remember on a bad day?')}</p><textarea rows="7" bind:value={s.letter} maxlength="4000" aria-label={t('Your letter')}></textarea>
    <button class="btn wide" disabled={!s.letter.trim()} onclick={() => share('letter', s.letter)}>{sent === 'letter' ? t('Copied or sent.') : t('Send the letter')}</button><Paper soft name="Letter" label={t('Print it')} blocks={() => [{ k: 'p', t: s.letter, size: 14 }]} /></div>{/if}
  {#if s.side === 'mentor'}
    <div class="card book"><h3>{t('Your notebook')}</h3><div class="seg" role="group" aria-label={t('How did it go?')}>{#each HOW as [k, name] (k)}<button aria-pressed={s.how[at] === k} onclick={() => (s.how = { ...s.how, [at]: k })}>{name()}</button>{/each}</div>
      <textarea rows="4" value={s.notes[at] ?? ''} oninput={(e) => (s.notes = { ...s.notes, [at]: e.currentTarget.value })} maxlength="3000" aria-label={t('Notes on this week')} placeholder={t('What to pray for, what to ask next time')}></textarea>
      {#if s.how[at] === 'worried'}<p class="warn">{t('Do not carry that by yourself. If they may hurt themselves, or a child is not safe, get help today.')} <button class="btn soft" onclick={() => host.visit('parish/beforementor')}>{t('When to call for help')}</button></p>{/if}<p class="note">{t('Only on this device. Write nothing you would not want them to read one day.')}</p></div>{/if}
  {#if s.done[at]}<p class="good">{t('Done')} ✓</p>{:else}<button class="btn wide go" onclick={done}>{t('We met this week')}</button>{/if}
  <button class="btn soft wide gap" onclick={() => share('ask', ask())}>{sent === 'ask' ? t('Copied or sent.') : t('Send this week’s questions')}</button>
  <h2>{t('All twelve')}</h2>
  <div class="weeks">{#each m.weeks as x, i (i)}<button class:done={s.done[i]} class:on={i === at} aria-label="{t('Week {n}', { n: i + 1 })}: {x.t}" onclick={() => { picked = i; scrollTo(0, 0); }}>{i + 1}</button>{/each}</div>
  <h2>{t('When do you meet?')}</h2>
  <label>{s.side === 'mentor' ? t('Who are you walking with?') : t('Who walks with you?')}<input type="text" bind:value={s.name} maxlength="40" /></label>
  <div class="pair"><label>{t('Day')}<select bind:value={s.day}>{#each DAYS as d, i (i)}<option value={i}>{d}</option>{/each}</select></label><label>{t('Hour')}<input type="time" bind:value={s.hour} /></label></div>
  <button class="btn soft wide" onclick={remind}>{t('Remind me')}</button>{#if told}<p class="note" role="status">{told}</p>{/if}
  <button class="btn soft wide gap" onclick={() => { s.side = s.side === 'mentor' ? 'walker' : 'mentor'; }}>{s.side === 'mentor' ? t('Close the notebook. Someone walks with me') : t('I am the mentor')}</button>
  <div class="gap"><Paper soft name="Twelve weeks" label={t('Print all twelve weeks')} blocks={book} /></div>
  {#if s.side === 'mentor' && Object.values(s.notes).some(Boolean)}<div class="gap"><Paper soft name="Notebook" label={t('Print my notebook')} blocks={notes} /></div>{/if}
{/if}

<style>
  .gap { margin-top: 10px; } .go { min-height: 60px; margin-top: 14px; } .name { border: 0; padding: 0; margin: 2px 0 8px; font-size: clamp(2rem, 9vw, 3rem); } ol { margin: 6px 0 18px; padding-inline-start: 1.3em; } li { margin: 12px 0; font-size: 1.15rem; line-height: 1.45; } .card { margin: 12px 0; } .good { color: var(--accent); font-weight: 600; } .pair { display: grid; grid-template-columns: 1fr 1fr; gap: 0 12px; }
  .weeks { display: grid; grid-template-columns: repeat(6, 1fr); gap: 8px; } .weeks button { min-height: 50px; border-radius: 14px; border: 1px solid var(--line); background: var(--surface); color: var(--muted); font: 600 1rem var(--ui-font); cursor: pointer; } .weeks .done { background: color-mix(in srgb, var(--accent) 24%, var(--surface)); color: var(--text); border-color: transparent; } .weeks .on { border-color: var(--accent); color: var(--accent); }
</style>
