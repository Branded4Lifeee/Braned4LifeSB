<script lang="ts">
  // Pocket cards with a verse and a code, ten to a sheet, in the language of
  // whoever will be handed one.
  import { host, t } from '../host';
  import langs from '../content/street.json';
  import Look from '../parts/Look.svelte';
  import Made from '../parts/Made.svelte';
  import { paper } from '../print/plain';
  import { card, sheetsPdf, tenUp } from '../print/poster';
  const TAG: Record<string, string> = { en: 'en', spanish: 'es', german: 'de', french: 'fr', italian: 'it', vietnamese: 'vi' };
  const FREE: Record<string, string> = { en: 'A free Bible to read or hear', spanish: 'Una Biblia gratis para leer u oír', german: 'Eine kostenlose Bibel zum Lesen und Hören', french: 'Une Bible gratuite à lire ou à écouter', italian: 'Una Bibbia gratuita da leggere o ascoltare', vietnamese: 'Kinh Thánh miễn phí để đọc hoặc nghe' };
  // The books of the five verses, as these languages write them.
  const BOOKS: Record<string, string[]> = { en: ['Psalm', 'Romans', 'Romans', 'John', 'Romans'], spanish: ['Salmo', 'Romanos', 'Romanos', 'Juan', 'Romanos'], german: ['Psalm', 'Römer', 'Römer', 'Johannes', 'Römer'], french: ['Psaume', 'Romains', 'Romains', 'Jean', 'Romains'], italian: ['Salmo', 'Romani', 'Romani', 'Giovanni', 'Romani'], vietnamese: ['Thi Thiên', 'Rô-ma', 'Rô-ma', 'Giăng', 'Rô-ma'] };
  const ART = [15, 44, 88, 91, 84];
  let code = $state('spanish');
  let on = $state([3]);
  let who = $state('');
  const l = $derived(langs.find((x) => x.code === code)!);
  const root = host.site.replace(/StudyBible\/$/, '');
  const size = paper();
  const cards = (k: number) => Promise.all([...on].sort().map((i) => card(252 * k, 144 * k, { big: l.cards[i], verse: l.verses[i][1], ref: `${BOOKS[code][i]} ${/\d+:\d+$/.exec(l.verses[i][0])![0]}`, foot: who.trim() || FREE[code], code: code === 'spanish' ? `${root}es` : root, art: ART[i] })));
  const draw = $derived.by(() => { void [code, on.length, on.join(), who]; return async () => tenUp(await cards(2), size); });
  const flip = (i: number) => (on = on.includes(i) ? (on.length > 1 ? on.filter((x) => x !== i) : on) : [...on, i]);
</script>

<p class="lead">{t('Ten cards on one sheet, to cut out and keep in a pocket. The code opens a free Bible on their phone.')}</p>
<label>{t('Their language')}<select bind:value={code}>{#each langs as x (x.code)}<option value={x.code} lang={TAG[x.code]}>{x.name}</option>{/each}</select></label>
<h2>{t('What do they say?')}</h2>
<div class="list">{#each l.cards as c, i (i)}<label class="tick" lang={TAG[code]}><input type="checkbox" checked={on.includes(i)} onchange={(e) => { flip(i); e.currentTarget.checked = on.includes(i); }} />{c}</label>{/each}</div>
<label>{t('Your church or group, if you want it on there')}<input type="text" bind:value={who} maxlength="40" /></label>
<Look {draw} label={t('Ten cards on a sheet')} />
<Made name="cards-{TAG[code]}.pdf" label={t('Make the cards')} make={async () => sheetsPdf([tenUp(await cards(4), size)], size, l.name)} />
<p class="note">{t('Heavy paper works best. Write your first name and number on the back, so they can find you again.')}</p>
