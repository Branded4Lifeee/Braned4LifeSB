<script lang="ts">
  // Courses: "teach me Romans in 10 days" becomes a plan, a lesson each day
  // with three questions, and a final test. Earlier questions come back so
  // they stick. Kept on this device.
  import './studio.css';
  import { t } from '../../i18n/index.svelte';
  import { msg } from '../../i18n/msg';
  import type { Book } from '../../data';
  import UrgentHelp from '../../UrgentHelp.svelte';
  import Brain from '../Brain.svelte';
  import Answer from '../Answer.svelte';
  import Verse from '../Verse.svelte';
  import QuizCard from './QuizCard.svelte';
  import { courses, desk, dropCourse, failedText, keepCourses, loadCourses, make, newCourse, recall, rightOf, StudioError, type Quiz } from './studio.svelte';

  let { byCode, nameOf, open, country, back }: { byCode: Map<string, Book>; nameOf: (ref: string) => string; open: (ref: string) => void; country: string | null; back: () => void } = $props();

  const IDEAS = [msg('Teach me Romans'), msg('The life of David'), msg('How to pray'), msg('Who is the Holy Spirit?'), msg('The parables of Jesus')];
  let top: HTMLElement | undefined = $state();

  void loadCourses();
  const c = $derived(courses.list.find((x) => x.id === desk.id) ?? null);
  const d = $derived(c && typeof desk.day === 'number' ? c.days[desk.day] : null);
  const next = $derived(c ? c.days.findIndex((x) => !x.done) : -1);
  const finished = (x: { days: { done?: number }[] }) => x.days.filter((y) => y.done).length;
  const answered = (quiz: Quiz[], picked: (number | null)[]) => quiz.every((_, i) => picked[i] !== null && picked[i] !== undefined);

  async function work(kind: 'course' | 'lesson' | 'exam', f: () => Promise<void>) {
    desk.busy = kind;
    desk.problem = '';
    desk.crisis = false;
    try {
      await f();
    } catch (e) {
      if (e instanceof StudioError && e.code === 'crisis') desk.crisis = true;
      else desk.problem = failedText(e);
    }
    desk.busy = '';
  }
  const build = () => work('course', async () => {
    desk.id = (await newCourse(desk.goal.trim(), desk.days)).id;
    desk.day = null;
    desk.goal = '';
  });
  function openDay(i: number) {
    desk.problem = '';
    desk.day = i;
    const r = c && !c.days[i].done ? recall(c, i, Date.now()) : null;
    desk.again = r && { ...r, picked: null };
    top?.scrollTo({ top: 0 });
  }
  const teach = () => work('lesson', async () => {
    const [course, at, one] = [c!, desk.day as number, d!];
    const r = await make<{ text: string; quiz: Quiz[]; credits: string[] }>('lesson', { course: course.title, day: at + 1, of: course.days.length, ref: one.ref, title: one.title, aim: one.aim });
    one.lesson = { text: r.text, quiz: r.quiz, credits: r.credits };
    one.picked = r.quiz.map(() => null);
    await keepCourses();
  });
  const test = () => work('exam', async () => {
    const course = c!;
    const r = await make<{ quiz: Quiz[] }>('exam', { course: course.title, days: course.days.map((x) => ({ ref: x.ref, title: x.title, aim: x.aim })) });
    course.exam = { quiz: r.quiz, picked: r.quiz.map(() => null) };
    await keepCourses();
  });
  function finishDay() {
    d!.done = Date.now();
    void keepCourses();
    desk.day = null;
    top?.scrollTo({ top: 0 });
  }
  function examPick(i: number, k: number) {
    const e = c!.exam!;
    e.picked[i] = k;
    if (answered(e.quiz, e.picked)) e.done = Date.now();
    void keepCourses();
  }
</script>

<div class="studio" bind:this={top}>
  {#if desk.busy}
    <div class="working"><Brain stage={desk.busy === 'exam' ? 'checking' : 'reading'} also={['searching', 'words']} size="large" /><h3>{desk.busy === 'course' ? t('Planning your course') : desk.busy === 'lesson' ? t('Preparing today’s lesson') : t('Writing your test')}</h3><p class="soft">{t('This takes up to a minute.')}</p></div>
  {:else if !c}
    <button class="backlink" onclick={back}>‹ {t('Back')}</button>
    <h3>{t('Build me a course')}</h3>
    <p class="soft">{t('Name a book or a topic. Siege plans it, teaches a lesson a day, and gives you a test at the end.')}</p>
    {#if desk.crisis}<UrgentHelp {country} />{/if}
    {#if desk.problem}<p class="bad" role="alert">{desk.problem}</p>{/if}
    <input bind:value={desk.goal} maxlength="300" placeholder={t('What do you want to learn?')} aria-label={t('What do you want to learn?')} />
    <div class="pills">{#each IDEAS as x (x)}<button aria-pressed={desk.goal === t(x)} onclick={() => (desk.goal = t(x))}>{t(x)}</button>{/each}</div>
    <div class="length" role="group" aria-label={t('How many days')}>{#each [5, 7, 10, 14, 21] as n (n)}<button aria-pressed={desk.days === n} aria-label={t('{n} days', { n })} onclick={() => (desk.days = n)}><b>{n}</b></button>{/each}</div>
    <button class="main" disabled={desk.goal.trim().length < 2} onclick={build}>{t('Plan {n} days', { n: desk.days })}</button>
    {#if courses.list.length}
      <h4>{t('Your courses')}</h4>
      {#each courses.list as x (x.id)}
        <button class="mine" onclick={() => ((desk.id = x.id), (desk.day = null))}>
          <strong>{x.title}</strong><span>{t('{n} of {all} days', { n: finished(x), all: x.days.length })}</span>
          <i style:--p={finished(x) / x.days.length} aria-hidden="true"></i>
        </button>
      {/each}
    {/if}
  {:else if d && typeof desk.day === 'number'}
    <button class="backlink" onclick={() => (desk.day = null)}>‹ {c.title}</button>
    <h3>{d.title}</h3>
    <p class="soft">{t('Day {n} of {all}', { n: desk.day + 1, all: c.days.length })}. {d.aim}</p>
    {#if desk.again}
      <section class="again">
        <h4>{t('Do you remember? From day {n}', { n: desk.again.day + 1 })}</h4>
        <QuizCard quiz={desk.again.quiz} picked={desk.again.picked} {nameOf} {open} pick={(k) => { desk.again!.picked = k; c!.recalled.push(desk.again!.key); void keepCourses(); }} />
      </section>
    {/if}
    <Verse ref={d.ref} name={nameOf(d.ref)} {byCode} quote most={60} open={() => open(d.ref)} />
    {#if desk.problem}<p class="bad" role="alert">{desk.problem}</p>{/if}
    {#if !d.lesson}
      <button class="main" onclick={teach}>{t('I have read it. Teach me')}</button>
    {:else}
      <article class="say"><Answer text={d.lesson.text} {nameOf} {byCode} {open} /></article>
      {#if d.lesson.credits?.length}<p class="soft credits">{d.lesson.credits.join(' · ')}</p>{/if}
      {#each d.lesson.quiz as q, i (i)}<QuizCard quiz={q} n={i + 1} picked={d.picked[i]} {nameOf} {open} pick={(k) => { d!.picked[i] = k; void keepCourses(); }} />{/each}
      {#if !d.done}<button class="main" disabled={!answered(d.lesson.quiz, d.picked)} onclick={finishDay}>{t('Finish day {n}', { n: desk.day + 1 })}</button>{/if}
    {/if}
  {:else if desk.day === 'exam' && c.exam}
    <button class="backlink" onclick={() => (desk.day = null)}>‹ {c.title}</button>
    <h3>{t('Final test')}</h3>
    {#if c.exam.done}<p class="result"><b>{rightOf(c.exam.quiz, c.exam.picked)}</b> {t('right out of {n}', { n: c.exam.quiz.length })}</p>{/if}
    {#each c.exam.quiz as q, i (i)}<QuizCard quiz={q} n={i + 1} picked={c.exam.picked[i]} {nameOf} {open} pick={(k) => examPick(i, k)} />{/each}
  {:else}
    <button class="backlink" onclick={() => (desk.id = null)}>‹ {t('Your courses')}</button>
    <h3>{c.title}</h3>
    <p class="soft">{c.intro}</p>
    {#if desk.problem}<p class="bad" role="alert">{desk.problem}</p>{/if}
    <ol class="road">
      {#each c.days as x, i (x.ref)}
        <li class:done={x.done} class:now={i === next}>
          <button onclick={() => openDay(i)}><i aria-hidden="true">{x.done ? '✓' : i + 1}</i><span><strong>{x.title}</strong><small>{nameOf(x.ref)}{#if x.done && x.lesson?.quiz.length} · {t('{n} of {all} right', { n: rightOf(x.lesson.quiz, x.picked), all: x.lesson.quiz.length })}{/if}</small></span></button>
        </li>
      {/each}
    </ol>
    {#if next >= 0}<button class="main" onclick={() => openDay(next)}>{next === 0 && !c.days[0].lesson ? t('Start day 1') : t('Go on with day {n}', { n: next + 1 })}</button>
    {:else}<button class="main" onclick={async () => { if (!c!.exam) await test(); if (c?.exam) desk.day = 'exam'; }}>{c.exam?.done ? t('See your test') : t('Take the final test')}</button>{/if}
    <p class="soft small">{t('Courses are kept on this device. Each lesson uses one of the day’s questions.')}</p>
    <button class="side" onclick={() => { void dropCourse(c!.id); desk.id = null; }}>{t('Delete this course')}</button>
  {/if}
</div>

<style>
  .length { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; }
  .length button { min-height: 60px; border-radius: 16px; border: 1px solid var(--line); background: none; color: var(--text); cursor: pointer; }
  .length b { font: 500 1.5rem / 1 var(--reading-font); }
  .length button[aria-pressed='true'] { border-color: var(--accent); background: var(--accent); color: var(--base, #000); }
  .mine { position: relative; display: grid; gap: 4px; padding: 16px 18px 20px; text-align: left; border-radius: 20px; border: 1px solid var(--line); background: color-mix(in srgb, var(--surface) 65%, transparent); color: var(--text); font: inherit; overflow: hidden; cursor: pointer; }
  .mine strong { font: 500 1.25rem / 1.2 var(--reading-font); }
  .mine span { color: var(--muted); font-size: 0.88rem; }
  .mine i { position: absolute; inset: auto 0 0; height: 5px; background: var(--accent); transform: scaleX(var(--p)); transform-origin: left; }
  .again { display: grid; gap: 10px; padding: var(--space-4); border-radius: 20px; background: color-mix(in srgb, var(--accent) 13%, transparent); }
  .again h4 { color: var(--accent); }
  .credits, .small { font-size: 0.82rem; }
  .result { font: 500 1.4rem / 1.2 var(--reading-font); }
  .result b { font-size: 3.4rem; font-weight: 500; color: var(--accent); }
  .road { list-style: none; margin: 0; padding: 0; }
  .road li { position: relative; }
  .road li:not(:last-child)::after { content: ''; position: absolute; left: 21px; top: 52px; bottom: -8px; width: 2px; background: var(--line); }
  .road .done:not(:last-child)::after { background: var(--accent); }
  .road button { display: flex; gap: 14px; width: 100%; min-height: 64px; padding: 8px 0; align-items: center; text-align: left; border: 0; background: none; color: var(--text); font: inherit; cursor: pointer; }
  .road i { position: relative; z-index: 1; flex: none; display: grid; place-items: center; width: 42px; height: 42px; border-radius: 50%; border: 2px solid var(--line); background: var(--base, var(--bg)); font-style: normal; font-weight: 700; }
  .road .done i { background: var(--accent); border-color: var(--accent); color: var(--base, #000); }
  .road .now i { border-color: var(--accent); color: var(--accent); box-shadow: 0 0 22px -4px var(--accent); }
  .road span { display: grid; gap: 2px; }
  .road strong { font: 500 1.12rem / 1.25 var(--reading-font); }
  .road small { color: var(--muted); }
</style>
