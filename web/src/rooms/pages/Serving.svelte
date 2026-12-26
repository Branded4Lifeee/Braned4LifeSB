<script lang="ts">
  // Who does what on which day: people put themselves down, and can hand a
  // turn on without asking the pastor.
  import { host, t } from '../host';
  import { sheetIn, sheets, type Sheet, type SheetLine } from '../sheets.svelte';
  import Ending from '../parts/Ending.svelte';
  import Mine from '../parts/Mine.svelte';
  const box = sheets('serve');
  let id = $state(sheetIn(host.link));
  let sheet = $state<Sheet | null>(null);
  let bad = $state('');
  let busy = $state(false);
  let title = $state('');
  let note = $state('');
  let first = $state(sunday());
  let weeks = $state(4);
  let jobs = $state([{ t: 'Doors', n: 2 }, { t: 'Coffee', n: 1 }, { t: 'Kids', n: 2 }, { t: 'Sound', n: 1 }, { t: 'Reading', n: 1 }]);
  let name = $state('');
  let rung = $state('');
  let sent = $state(false);
  function sunday() { const d = new Date(); d.setDate(d.getDate() + ((7 - d.getDay()) % 7)); return iso(d); }
  function iso(d: Date) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
  const url = $derived(`${host.site}parish/serving#${id}`);
  async function run(f: () => Promise<unknown>) { busy = true; bad = ''; try { await f(); } catch (e) { bad = (e as Error).message || t('That did not work. Check the connection and try again.'); } busy = false; }
  const look = async () => { sheet = await box.look(id); const l = sheet.lines.find((x) => x.me); if (l && !name) name = l.name; };
  $effect(() => { if (id) void run(look); });
  const make = (e: Event) => { e.preventDefault(); void run(async () => {
    const list: string[] = [];
    const d = new Date(`${first}T12:00`);
    for (let i = 0; i < weeks; i++) { for (const j of jobs) if (j.t.trim()) list.push(`${iso(d)} ${j.t.trim()}|${j.n}`); d.setDate(d.getDate() + 7); }
    id = await box.make(title, { jobs: list.slice(0, 60), note }, d.getTime());
  }); };
  /** The sheet as days, each with its jobs and who has them. */
  const days = $derived.by(() => {
    const out: { day: string; jobs: { job: string; t: string; open: number; who: SheetLine[] }[] }[] = [];
    for (const x of (sheet?.about.jobs ?? []) as string[]) {
      const [job, n] = x.split('|');
      const day = job.slice(0, 10);
      const who = sheet!.lines.filter((l) => l.job === job);
      if (out.at(-1)?.day !== day) out.push({ day, jobs: [] });
      out.at(-1)!.jobs.push({ job, t: job.slice(11), open: Math.max(0, (Number(n) || 1) - who.length), who });
    }
    return out;
  });
  const said = (d: string) => new Date(`${d}T12:00`).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  async function remind(day: string, what: string) {
    const at = new Date(`${day}T18:00`).getTime() - 864e5;
    if (at > Date.now()) rung = (await host.remind(`serve.${id}.${day}.${what}`.slice(0, 60), at, t('Tomorrow: {what}', { what }), sheet!.title).catch(() => false)) ? t('You will get a note the evening before.') : '';
  }
  const put = (day: string, job: string, what: string) => run(async () => { await box.write(id, sheet!.title, { name, job }); await look(); await remind(day, what); });
  const offer = (l: SheetLine) => run(async () => { await box.write(id, sheet!.title, { name: l.name, job: l.job, swap: l.swap ? '' : '1' }, l.n); await look(); });
  const take = (day: string, l: SheetLine, what: string) => run(async () => { await box.take(id, sheet!.title, l.n, name); await look(); await remind(day, what); });
  const off = (l: SheetLine, day: string, what: string) => run(async () => { await box.wipe(id, l.n); void host.remind(`serve.${id}.${day}.${what}`.slice(0, 60), 0, '', '').catch(() => {}); await look(); });
</script>

{#if bad}<p class="warn" role="alert">{bad}</p>{/if}
{#if id && sheet}
  <h2 class="name">{sheet.title}</h2>
  {#if sheet.about.note}<p class="lead">{sheet.about.note}</p>{/if}
  <button class="btn soft wide" onclick={async () => (sent = await host.share(`${sheet!.title}\n${url}`))}>{sent ? t('Copied or sent.') : t('Send the link')}</button>
  <label>{t('Your name')}<input type="text" bind:value={name} maxlength="40" placeholder={t('Write it once, then tap what you can do')} /></label>
  {#if rung}<p class="note" role="status">{rung}</p>{/if}
  {#each days as d (d.day)}
    <h3 class="day">{said(d.day)}</h3>
    <ul>{#each d.jobs as j (j.job)}<li><b>{j.t}</b><div>
      {#each j.who as l (l.n)}<span class="who" class:me={l.me} class:swap={l.swap}>{l.name}
        {#if l.me}<button class="link" onclick={() => offer(l)}>{l.swap ? t('Keep it') : t('I need a swap')}</button>{#if !l.swap}<button class="link" onclick={() => off(l, d.day, j.t)}>{t('Take me off')}</button>{/if}
        {:else if l.swap}<button class="link" disabled={!name.trim() || busy} onclick={() => take(d.day, l, j.t)}>{t('I can take it')}</button>
        {:else if sheet!.mine}<button class="link" aria-label={t('Remove {name}', { name: l.name })} onclick={() => off(l, d.day, j.t)}>✕</button>{/if}</span>{/each}
      {#if j.open && !j.who.some((l) => l.me)}<button class="btn soft" disabled={!name.trim() || busy} onclick={() => put(d.day, j.job, j.t)}>{j.open > 1 ? t('I will ({n} open)', { n: j.open }) : t('I will')}</button>{/if}
    </div></li>{/each}</ul>
  {/each}
  <Ending {sheet} end={() => run(async () => { await box.end(id); id = ''; sheet = null; })} back={() => { id = ''; sheet = null; }} note={t('Everyone with the link sees the names.')} />
{:else if !id}
  <p class="lead">{t('Send one link. People put their name on what they can do, and hand it on if they get sick.')}</p>
  <Mine list={box.mine} pick={(k) => (id = k)} />
  <form onsubmit={make}>
    <h2>{t('Start a list')}</h2>
    <label>{t('Name of the list')}<input type="text" bind:value={title} maxlength="80" placeholder={t('Sundays in January')} required /></label>
    <div class="pair"><label>{t('First day')}<input type="date" bind:value={first} required /></label><label>{t('How many weeks?')}<input type="number" min="1" max="12" bind:value={weeks} /></label></div>
    <h3>{t('What needs doing each time')}</h3>
    {#each jobs as j, i (i)}<div class="job"><input type="text" aria-label={t('Job {n}', { n: i + 1 })} bind:value={j.t} maxlength="30" /><input type="number" aria-label={t('How many people')} min="1" max="20" bind:value={j.n} /><button type="button" class="btn soft" aria-label={t('Remove {name}', { name: j.t || t('Job {n}', { n: i + 1 }) })} onclick={() => (jobs = jobs.filter((_, n) => n !== i))}>✕</button></div>{/each}
    <button type="button" class="btn soft wide" onclick={() => (jobs = [...jobs, { t: '', n: 1 }])}>{t('Add a job')}</button>
    <label>{t('Note')}<input type="text" bind:value={note} maxlength="200" /></label>
    {#if weeks * jobs.length > 60}<p class="warn">{t('That is more than sixty turns. Use fewer weeks or jobs.')}</p>{/if}
    <button class="btn wide" disabled={busy || !title.trim() || weeks * jobs.length > 60}>{t('Make the list')}</button>
  </form>
{/if}

<style>
  .name { font-size: clamp(1.9rem, 8vw, 2.8rem); } .day { margin: 28px 0 6px; font: 600 1.35rem var(--reading-font); } ul { list-style: none; margin: 0; padding: 0; } li { display: grid; grid-template-columns: 6.5rem 1fr; gap: 12px; align-items: center; min-height: 60px; padding: 6px 0; border-bottom: 1px solid var(--line); } li > div { display: flex; flex-wrap: wrap; gap: 6px 14px; align-items: center; }
  .who { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 0 10px; } .me { font-weight: 700; } .swap { color: var(--accent); } .link { min-height: 44px; padding: 0; border: 0; background: none; color: var(--accent); font: 600 0.94rem var(--ui-font); text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
  .pair { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; } .job { display: grid; grid-template-columns: 1fr 72px 52px; gap: 8px; margin: 8px 0; align-items: center; } .job .btn { min-width: 0; padding: 0; } form h3 { margin: 18px 0 4px; }
</style>
