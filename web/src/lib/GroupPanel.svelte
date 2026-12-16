<script lang="ts">
  import { accountState } from './user/account.svelte';
  // Under any plan: share it with a group by link, see who has finished the
  // group's day, and catch up on days missed.
  import { t } from './i18n/index.svelte';
  import { getValue, type OwnPlan } from './user/store';
  import type { Book } from './data';
  import { planDays, type Plan } from './plans';
  import { share, counts, finished, fetchGroup, groupLink, groupIdOf, groupDay, missed, isoDay, groupName, setGroupName, chatMessages, chatSeen, type Counts, type Finished, type GroupPlan } from './groups';

  let { plan, books, day, done, pick }: { plan: Plan; books: Book[]; day: number; done: Set<number>; pick: (day: number) => void } = $props();
  const planKey = $derived(plan.key);
  let id: string | null = $state(null);
  let group: GroupPlan | null = $state(null);
  let tally: Counts | null = $state(null);
  let today: Finished | null = $state(null);
  let busy = $state(false);
  let problem = $state('');
  let copied = $state(false);
  let start = $state(isoDay());
  let name = $state('');
  let savedName = $state('');
  let naming = $state(false);

  let chatOpen = $state(false);
  let unread = $state(0);
  let latest = $state('');
  async function peek(g: string) {
    try {
      const [msgs, seen] = await Promise.all([chatMessages(g), chatSeen(g)]);
      if (id !== g) return;
      unread = msgs.filter((m) => m.n > seen && !m.mine).length;
      const top = msgs.at(-1);
      latest = top ? `${top.mine ? t('You') : top.name}: ${top.text}` : '';
    } catch {
      /* offline: the chat opens and says so */
    }
  }
  async function load(g: string) {
    void peek(g);
    const [c, p, n] = await Promise.all([counts(g), fetchGroup(g).catch(() => null), groupName(g)]);
    if (id !== g) return;
    tally = c;
    group = p;
    savedName = n;
    // Signed in, the account's name is offered; nothing is shown to the group until Save.
    name = n || (accountState.info?.account.name ?? '');
  }
  $effect(() => {
    const key = planKey;
    id = groupIdOf(key);
    tally = null;
    group = null;
    today = null;
    void getValue<string>(`groupOf.${key}`).then((g) => {
      id = g ?? id;
      if (id) void load(id);
    });
  });

  /** The group's day today, counted from 0, when the plan has a start. */
  const groupToday = $derived(group ? groupDay(group) : null);
  const behind = $derived(groupToday !== null && groupToday > 0 ? missed(done, Math.min(groupToday, plan.days)) : []);
  // Who finished the group's day (or the day on show, for plans without a start).
  const asked = $derived(groupToday !== null && groupToday >= 0 && groupToday < plan.days ? groupToday : day);
  $effect(() => {
    const g = id;
    const d = asked;
    if (!g) return;
    void finished(g, d).then((f) => {
      if (id === g && asked === d) today = f;
    });
  });
  // Ticking a day here shows up in the list soon after.
  $effect(() => {
    const g = id;
    void done.size;
    if (!g) return;
    const timer = setTimeout(() => void finished(g, asked).then((f) => id === g && (today = f)), 1500);
    return () => clearTimeout(timer);
  });

  /** A ready-made plan, set out as the chapters to read in order, as a plan of one's own is. */
  async function asOwn(p: Plan): Promise<OwnPlan> {
    const chapters: [number, number][] = [];
    for (const day of await planDays(p, books)) {
      for (const c of day) {
        const last = chapters.at(-1);
        if (!last || last[0] !== c.book || last[1] !== c.chapter) chapters.push([c.book, c.chapter]);
      }
    }
    if (!chapters.length) throw new Error(t('This plan could not be shared.'));
    return { key: p.key, title: p.title, days: p.days, chapters };
  }
  async function make() {
    busy = true;
    problem = '';
    try {
      id = await share((await getValue<OwnPlan[]>('ownPlans'))?.find((p) => p.key === planKey) ?? (await asOwn(plan)), '', start || undefined);
      await load(id);
    } catch (e) {
      problem = e instanceof Error ? t(e.message) : t('This plan could not be shared.');
    } finally {
      busy = false;
    }
  }
  async function send() {
    if (!id) return;
    const url = groupLink(id);
    if (navigator.share) {
      try {
        await navigator.share({ title: t('Reading plan'), url });
        return;
      } catch {
        /* closed */
      }
    }
    await navigator.clipboard?.writeText(url);
    copied = true;
    setTimeout(() => (copied = false), 2000);
  }
  async function saveName() {
    if (!id) return;
    naming = true;
    problem = '';
    try {
      await setGroupName(id, name);
      savedName = name.trim();
      today = await finished(id, asked);
    } catch {
      problem = t('Could not save the name. Check the connection and try again.');
    } finally {
      naming = false;
    }
  }
  const when = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'long' });
  const list = (names: string[], others: number) =>
    others ? (names.length ? t('{names} and {n} more', { names: names.join(', '), n: others }) : t('{n} people', { n: others })) : names.join(', ');
</script>

<section class="group" aria-label={t('Group')}>
  <h2>{t('Read with a group')}</h2>
  {#if id}
    {#if group && groupToday !== null}
      {@const s = group.start ?? (group.made ? isoDay(new Date(group.made)) : '')}
      <p class="quiet">
        {#if groupToday < 0}{t('The group starts on {date}.', { date: when(s) })}
        {:else if groupToday >= plan.days}{t('The group has reached the end of the plan.')}
        {:else}{t('Started {date}. The group is on day {n} today.', { date: when(s), n: groupToday + 1 })}
        {/if}
      </p>
    {/if}
    {#if today}
      {@const f = today as Finished}
      <p class="count">
        {#if f.names.length + f.others}
          {t('Finished day {n}:', { n: asked + 1 })} <strong>{list(f.names, f.others)}</strong>
        {:else}
          {t('No one has finished day {n} yet.', { n: asked + 1 })}
        {/if}
      </p>
    {/if}
    {#if tally}
      {@const c = tally as Counts}
      <p class="quiet small">{c.readers === 1 ? t('1 person is reading along.') : t('{n} people are reading along.', { n: c.readers })}</p>
    {/if}

    {#if behind.length}
      <div class="behind">
        <p>{behind.length === 1 ? t('You missed 1 day.') : t('You missed {n} days.', { n: behind.length })}</p>
        <button class="primary" onclick={() => pick(behind[0])}>{t('Catch up: day {n}', { n: behind[0] + 1 })}</button>
        {#if behind.length > 1}
          <p class="quiet small">{t('Read the missed days in any order; each one ticks off as you finish it.')}</p>
          <div class="missed">
            {#each behind.slice(0, 14) as d}<button onclick={() => pick(d)}>{d + 1}</button>{/each}
          </div>
        {/if}
      </div>
    {/if}

    <button class="chat-door" onclick={() => (chatOpen = true)}>
      <span class="glow" aria-hidden="true"></span>
      <span class="words">
        <strong>{t('Group chat')}</strong>
        <span>{latest || t('Talk about the reading and pray for each other')}</span>
      </span>
      {#if unread}<span class="unread">{unread > 99 ? '99+' : unread}<span class="sr"> {t('new')}</span></span>{/if}
    </button>
    {#if chatOpen}
      {#await import('./GroupChat.svelte') then { default: GroupChat }}
        <GroupChat id={id} title={group?.title ?? plan.title} day={groupToday !== null && groupToday >= 0 && groupToday < plan.days ? groupToday : null} onclose={() => { chatOpen = false; unread = 0; if (id) void peek(id); }} />
      {/await}
    {/if}
    <div class="line">
      <button class="primary" onclick={send}>{copied ? t('Link copied') : t('Send the link')}</button>
    </div>
    <form
      class="name"
      onsubmit={(e) => {
        e.preventDefault();
        void saveName();
      }}
    >
      <label>
        <span>{t('Your first name for the group (optional)')}</span>
        <input bind:value={name} maxlength="30" autocomplete="given-name" />
      </label>
      <button class="plain" disabled={naming || name.trim() === savedName}>{name.trim() || !savedName ? t('Save') : t('Hide my name')}</button>
    </form>
    <p class="quiet small">{t('Without a name, the group sees only how many have read each day, never who.')}</p>
  {:else}
    <p class="quiet">{t('Share this plan by link so a church or a small group reads the same passages together.')}</p>
    <label class="start">
      <span>{t('Start together on')}</span>
      <input type="date" bind:value={start} />
    </label>
    <button class="primary" disabled={busy} onclick={make}>{busy ? t('Making the link…') : t('Share with a group')}</button>
  {/if}
  {#if problem}<p class="problem" role="alert">{problem}</p>{/if}
</section>

<style>
  .group { margin-top: var(--space-6); }
  h2 { font-family: var(--heading-font), serif; font-size: 1.3rem; color: var(--accent); margin: 0 0 var(--space-2); }
  .quiet { color: var(--muted); }
  .small { font-size: 0.88rem; }
  .primary { min-height: 44px; padding: 0 var(--space-4); border-radius: 999px; border: none; background: var(--accent); color: var(--base); font: inherit; font-weight: 600; cursor: pointer; }
  .plain { min-height: 44px; padding: 0 var(--space-4); border-radius: 999px; border: 1px solid var(--line); background: transparent; color: var(--text); font: inherit; cursor: pointer; }
  .count { margin: var(--space-3) 0 0; }
  .line { margin: var(--space-3) 0; }
  .behind { margin: var(--space-4) 0; padding: var(--space-3) var(--space-4); border-radius: 16px; border: 1px solid color-mix(in srgb, var(--accent) 40%, transparent); background: color-mix(in srgb, var(--accent) 6%, transparent); }
  .behind p { margin: 0 0 var(--space-2); }
  .missed { display: flex; flex-wrap: wrap; gap: var(--space-2); margin-top: var(--space-2); }
  .missed button { min-width: 40px; min-height: 40px; border-radius: 10px; border: 1px solid var(--line); background: transparent; color: var(--text); font: inherit; cursor: pointer; }
  .name { display: flex; gap: var(--space-2); align-items: end; flex-wrap: wrap; }
  .name label, .start { display: grid; gap: var(--space-1); flex: 1; min-width: 12em; }
  .start { margin: var(--space-3) 0; max-width: 16em; }
  label span { font-size: 0.9rem; color: var(--muted); }
  .chat-door { position: relative; display: flex; align-items: center; gap: 14px; inline-size: 100%; margin: var(--space-3) 0; padding: 16px 18px; border-radius: 18px; text-align: start; font: inherit; color: inherit; cursor: pointer; overflow: hidden;
    border: 1px solid color-mix(in srgb, var(--accent) 45%, transparent);
    background: radial-gradient(120% 160% at 0% 50%, color-mix(in srgb, var(--accent) 22%, transparent), transparent 60%), var(--surface);
    transition: transform 0.18s cubic-bezier(0.2, 0.8, 0.2, 1); }
  .chat-door:active { transform: scale(0.98); }
  .glow { flex: none; inline-size: 14px; block-size: 22px; border-radius: 50% 50% 45% 45% / 65% 65% 35% 35%; background: radial-gradient(circle at 50% 70%, #fff6d8, var(--accent) 55%, transparent 72%); box-shadow: 0 0 26px 8px color-mix(in srgb, var(--accent) 35%, transparent); }
  .words { flex: 1; min-inline-size: 0; display: grid; gap: 2px; }
  .words strong { font-family: var(--heading-font), serif; font-size: 1.15rem; }
  .words span { color: var(--muted); font-size: 0.9rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .unread { flex: none; min-inline-size: 26px; block-size: 26px; padding: 0 8px; border-radius: 999px; display: grid; place-items: center; background: var(--accent); color: var(--base); font-weight: 800; font-size: 0.85rem; }
  .sr { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); }
  input { min-height: 44px; padding: 0 var(--space-3); border-radius: 12px; border: 1px solid var(--line); background: transparent; color: var(--text); font: inherit; }
  .problem { color: var(--danger, #e57373); }
</style>
