<script lang="ts">
  // Turning kids mode on is one tap; turning it off asks a sum only a grown-up
  // is likely to know, so a child cannot leave it by accident.
  import { t } from './i18n/index.svelte';
  import { settings } from './settings.svelte';
  import { grownUpSum } from './kids';

  let check: { a: number; b: number; answer: number } | null = $state(null);
  let typed = $state('');
  let wrong = $state(false);

  function flip() {
    if (!settings.kids) {
      settings.kids = true;
      return;
    }
    check = grownUpSum();
    typed = '';
    wrong = false;
  }

  function submit(e: SubmitEvent) {
    e.preventDefault();
    if (check && Number(typed) === check.answer) {
      settings.kids = false;
      check = null;
    } else {
      wrong = true;
      check = grownUpSum();
      typed = '';
    }
  }
</script>

<section class="kidsmode" aria-labelledby="kids-title">
  <h2 id="kids-title">{t('Kids mode')}</h2>
  <p class="quiet">{t('A bright home of picture stories, a verse to remember and simple prayers, and Siege answers for children. A grown-up is asked a sum before it turns off.')}</p>
  <button class="flip" class:on={settings.kids} aria-pressed={settings.kids} onclick={flip}>
    <span class="knob" aria-hidden="true"></span>
    <span><strong>{t('Kids mode')}</strong><small>{settings.kids ? t('On. Today is the kids’ home.') : t('Off')}</small></span>
  </button>
  {#if check}
    <form onsubmit={submit} class="grownup">
      <label for="grownup-sum">{t('For grown-ups: what is {a} × {b}?', { a: String(check.a), b: String(check.b) })}</label>
      <div class="row">
        <!-- svelte-ignore a11y_autofocus -->
        <input id="grownup-sum" inputmode="numeric" autocomplete="off" bind:value={typed} autofocus />
        <button type="submit">{t('Turn off')}</button>
        <button type="button" class="ghost" onclick={() => (check = null)}>{t('Cancel')}</button>
      </div>
      {#if wrong}<p class="wrong" role="alert">{t('Not quite. Here is another one.')}</p>{/if}
    </form>
  {/if}
</section>

<style>
  .kidsmode { margin: 18px 0; }
  h2 {
    font-family: var(--ui-font);
    font-size: 0.74rem;
    font-weight: 600;
    letter-spacing: 0.16em;
    text-transform: uppercase;
    color: var(--accent);
    margin: 0 0 var(--space-3);
  }
  .quiet { color: var(--muted); margin: var(--space-2) 0; }
  .flip {
    display: flex; align-items: center; gap: 14px; width: 100%; min-height: 64px; padding: 12px 16px;
    border-radius: 18px; border: 1px solid var(--line); background: var(--raised); color: var(--text); text-align: left; font: inherit;
  }
  .flip span:last-child { display: grid; }
  .flip small { color: var(--muted); }
  .knob { flex: 0 0 auto; position: relative; width: 50px; height: 30px; border-radius: 999px; background: var(--line); transition: background 200ms; }
  .knob::after {
    content: ''; position: absolute; left: 3px; top: 3px; width: 24px; height: 24px; border-radius: 50%; background: #fff;
    transition: transform 260ms cubic-bezier(0.34, 1.56, 0.64, 1);
  }
  .on .knob { background: linear-gradient(135deg, #ffc94d, #ff7a59); }
  .on .knob::after { transform: translateX(20px); }
  .grownup { margin-top: 12px; padding: 14px; border-radius: 16px; background: var(--surface); border: 1px solid var(--line); }
  .grownup label { display: block; margin-bottom: 8px; font-weight: 600; }
  .row { display: flex; gap: 8px; flex-wrap: wrap; }
  .row input { width: 6em; min-height: 44px; padding: 0 12px; border-radius: 12px; border: 1px solid var(--line); background: var(--base); color: var(--text); font-size: 1.1rem; }
  .row button { min-height: 44px; padding: 0 16px; border-radius: 12px; border: 0; background: var(--accent); color: var(--base); font-weight: 700; }
  .row .ghost { background: none; color: var(--text); border: 1px solid var(--line); }
  .wrong { margin: 8px 0 0; color: #ff9b8a; }
</style>
