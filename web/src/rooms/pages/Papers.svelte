<script lang="ts">
  // The papers everything else waits on, in plain words: what it is for, what
  // to bring, how to get it. And a letter that asks for one.
  import { host, msg, t } from '../host';
  import { keep } from '../keep.svelte';
  import Paper from '../parts/Paper.svelte';
  import type { Block } from '../print/plain';
  interface One { key: string; name: string; why: string; how: string[]; say?: string }
  const ALL: One[] = [
    { key: 'birth', name: msg('Birth certificate'), why: msg('Start here. The other papers ask for it.'), how: [msg('It comes from the state or country where you were born, not from where you live now. The office is called vital records.'), msg('Ask for a certified copy. A photo of one is not enough.'), msg('It usually costs a small fee. Some states drop the fee for people coming out of prison or living in a shelter. Always ask.'), msg('No ID yet? Many offices let a parent, a brother or sister, or a lawyer ask for you.')], say: msg('a certified copy of my birth certificate') },
    { key: 'ssn', name: msg('Social Security card'), why: msg('For work, and for almost every form.'), how: [msg('In the United States a new card is free. Never pay a website for it.'), msg('You need something that proves who you are. Ask the office which papers they take if you have no ID; some take a prison medical record or release papers.'), msg('Know your number? You may be able to start work before the card comes.')], say: msg('a replacement Social Security card') },
    { key: 'id', name: msg('State ID or license'), why: msg('To rent, to be paid, to pick up mail and medicine.'), how: [msg('Bring the birth certificate, the Social Security card, and two papers with your address on them. A letter from a shelter or a halfway house often counts.'), msg('Some states turn a prison ID or release papers into a state ID. Ask for that by name.'), msg('A license may be held for old fines. Ask for a payment plan, and get an ID card in the meantime. You can have one without a license.')], say: msg('a state identification card') },
    { key: 'food', name: msg('Food help'), why: msg('Apply on your first day out. It takes days, not months, when you have nothing.'), how: [msg('In the United States it is called SNAP. Ask for the fast one: people with almost no money can get it within a week.'), msg('You can apply with no kitchen and no fixed address.'), msg('A record does not shut you out in most states. Let them tell you no; do not tell yourself no.')] },
    { key: 'doctor', name: msg('A doctor and medicine'), why: msg('Before the pills you came out with run out.'), how: [msg('Ask at the gate for a written list of your medicines and a supply to go.'), msg('In the United States, apply for Medicaid the same day as food help. It is often the same form.'), msg('A community health center sees people without insurance and charges by what you earn.')] },
    { key: 'phone', name: msg('A phone and an address'), why: msg('No one can hire you if they cannot reach you.'), how: [msg('People who get food help can often get a free or cheap phone plan. In the United States ask about Lifeline.'), msg('No address? Ask a church, a shelter or the post office. Many post offices hold mail under your name; it is called General Delivery.'), msg('Get one email address with your name in it, and write the password down somewhere safe.')] },
    { key: 'bank', name: msg('A bank account'), why: msg('Cashing a check at a store takes a piece of every payday.'), how: [msg('Ask for a second chance account if a bank has turned you down before. Credit unions often have one.'), msg('You need an ID, your number and an address. Some ask for a few dollars to open it.')] },
    { key: 'owe', name: msg('Fines, fees and child support'), why: msg('Silence makes it bigger. A phone call makes it smaller.'), how: [msg('Ask the court clerk for a list of everything you owe, on paper.'), msg('Child support can keep growing while you are inside. Ask the office to change the amount to what you earn now; they cannot do it unless you ask.'), msg('Offer a small amount every month, and get the agreement in writing. Keep every receipt.')] },
    { key: 'vote', name: msg('Voting, and other rights'), why: msg('Many people have the right back and never hear it.'), how: [msg('It is different from state to state. In many, you may vote as soon as you are home. Ask the election office before you sign up, because signing up too early can be a crime.')] },
  ];
  const s = keep<{ is: Record<string, number>; name: string; born: string; where: string; send: string }>('papers', { is: {}, name: '', born: '', where: '', send: '' });
  const STATE = [msg('Need it'), msg('Asked for it'), msg('Have it')];
  let open = $state('birth');
  let asks = $state('birth');
  const got = $derived(ALL.filter((x) => s.is[x.key] === 2).length);
  const letter = (): Block[] => [
    { k: 'p', t: new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }), gap: 24 },
    { k: 'p', t: t('To whom it may concern,'), gap: 14 },
    { k: 'p', t: t('I am writing to ask for {thing}.', { thing: t(ALL.find((x) => x.key === asks)!.say!) }), gap: 12 },
    { k: 'p', t: t('My full name: {name}', { name: s.name || '______________________________' }) },
    { k: 'p', t: t('Date of birth: {day}', { day: s.born ? new Date(`${s.born}T12:00`).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }) : '____________________' }) },
    { k: 'p', t: t('Place of birth: {place}', { place: s.where || '______________________________' }), gap: 14 },
    { k: 'p', t: t('Please tell me which form you need, which papers I must send, and what it costs. If the fee can be dropped or lowered for someone coming home from prison or without a home, I ask for that too.'), gap: 14 },
    { k: 'p', t: t('Please send it to: {place}', { place: s.send || '______________________________' }), gap: 22 },
    { k: 'p', t: t('Thank you for your help.'), gap: 34 }, { k: 'p', t: '______________________________', gap: 2 }, { k: 'p', t: s.name },
  ];
</script>

<div class="hero"><img src={host.art(46, true)} alt="" /><h2>{t('Papers, in plain words')}</h2><p>{got ? t('{n} of {all} in hand.', { n: got, all: ALL.length }) : t('One paper opens the next. Go in this order.')}</p></div>
<div class="bar" role="img" aria-label={t('{n} of {all} in hand.', { n: got, all: ALL.length })}><i style="width:{(got / ALL.length) * 100}%"></i></div>
<ol>{#each ALL as x, i (x.key)}<li class:have={s.is[x.key] === 2}>
  <button class="top" aria-expanded={open === x.key} onclick={() => (open = open === x.key ? '' : x.key)}><b>{i + 1}</b><span><strong>{t(x.name)}</strong><small>{t(STATE[s.is[x.key] ?? 0])}</small></span></button>
  {#if open === x.key}<div class="in"><p class="why">{t(x.why)}</p><ul>{#each x.how as h (h)}<li>{t(h)}</li>{/each}</ul>
    <div class="seg" role="group" aria-label={t(x.name)}>{#each STATE as n, k (n)}<button aria-pressed={(s.is[x.key] ?? 0) === k} onclick={() => (s.is = { ...s.is, [x.key]: k })}>{t(n)}</button>{/each}</div></div>{/if}</li>{/each}</ol>
<h2>{t('A letter that asks for it')}</h2>
<p>{t('Fill in what you can. The rest prints as a line to write on.')}</p>
<label>{t('Which paper?')}<select bind:value={asks}>{#each ALL.filter((x) => x.say) as x (x.key)}<option value={x.key}>{t(x.name)}</option>{/each}</select></label>
<label>{t('Your full name, as it was at birth')}<input type="text" bind:value={s.name} maxlength="80" autocomplete="off" /></label>
<div class="pair"><label>{t('Date of birth')}<input type="date" bind:value={s.born} /></label><label>{t('Place of birth')}<input type="text" bind:value={s.where} maxlength="80" autocomplete="off" /></label></div>
<label>{t('Where should they send it?')}<textarea rows="2" bind:value={s.send} maxlength="200"></textarea></label>
<Paper name="letter" foot="" label={t('Print the letter')} blocks={letter} />
<p class="note">{t('Rules change and differ by place, so ask the office before you pay or travel. This is a plain guide and not legal advice. What you write stays on this device. Never put your Social Security number in a letter unless the office asks for it.')}</p>

<style>
  ol { list-style: none; margin: var(--space-4) 0; padding: 0; } ol > li { border-bottom: 1px solid var(--line); }
  .top { display: flex; align-items: center; gap: 14px; width: 100%; min-height: 68px; padding: 10px 0; border: 0; background: none; color: inherit; text-align: start; font: inherit; cursor: pointer; } .top b { display: grid; place-items: center; width: 40px; height: 40px; flex: none; border-radius: 50%; border: 1px solid var(--accent); color: var(--accent); } .have b { background: var(--accent); color: var(--base); } .top span { display: grid; } .top strong { font: 600 1.25rem var(--reading-font); } small { color: var(--muted); font-size: 0.92rem; }
  .in { padding: 0 0 var(--space-3) 54px; } .why { margin: 0 0 8px; color: var(--accent); font-weight: 600; } .in ul { margin: 0; padding-left: 18px; line-height: 1.55; } .in ul li { margin: 8px 0; }
  .in .seg { margin-inline: 0; padding-inline: 0; }
  .pair { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; }
</style>
