<script lang="ts">
  // Everything a shelter needs for one wall and one table, in one file.
  import { host, named, t, wordsOf } from '../host';
  import Look from '../parts/Look.svelte';
  import Made from '../parts/Made.svelte';
  import { GREY, paper, printFonts, setPlain, type Block } from '../print/plain';
  import { writePdf } from '../print/pdf';
  import { card, press, tenUp } from '../print/poster';
  let name = $state('');
  let hours = $state('');
  let spanish = $state(true);
  const size = paper();
  const site = host.site.replace(/StudyBible\/$/, '');
  const wall = async (k: number) => press(size.w * k, size.h * k, { top: name.trim() || undefined, big: 'You are welcome here', line: 'You matter to God, and to us.', facts: hours.trim() ? [hours.trim()] : [], verse: await wordsOf('PSA 46:1'), ref: named('PSA 46:1'), foot: 'A free Bible that reads to you: scan the code', code: site, art: 63 });
  const SHEETS: [string, string[]][] = [
    ['When you cannot sleep', ['PSA 4:8', 'PSA 121:3', 'PSA 121:4', 'MAT 11:28']],
    ['When you are afraid', ['PSA 56:3', 'ISA 41:10', 'JHN 14:27', 'PSA 23:4']],
    ['When you feel like nobody', ['PSA 34:18', 'ISA 43:1', 'LUK 12:7', '1JN 3:1']],
  ];
  const ASK = ['God, I need help today.', 'Thank You for a bed and a meal.', 'Be with the people I miss.', 'Show me the next right thing.', 'Forgive me. I want to begin again.'];
  async function kit(): Promise<Blob> {
    const fonts = await printFonts();
    if (!fonts) throw new Error('fonts');
    const blocks: Block[] = [];
    for (const [head, refs] of SHEETS) {
      if (blocks.length) blocks.push({ k: 'page' });
      blocks.push({ k: 'h', t: head, size: 34 }, { k: 'space', h: 14 });
      for (const r of refs) blocks.push({ k: 'p', t: await wordsOf(r), size: 21, gap: 3 }, { k: 'p', t: named(r), f: 'bold', size: 14, ink: GREY, gap: 18 });
    }
    if (spanish) {
      const es = (await import('../content/street.json')).default.find((x) => x.code === 'spanish')!;
      blocks.push({ k: 'page' }, { k: 'h', t: 'Dios te ama', size: 34 }, { k: 'space', h: 14 });
      es.cards.forEach((c, i) => blocks.push({ k: 'p', t: c, f: 'bold', size: 20, gap: 3 }, { k: 'p', t: es.verses[i][1], size: 17, gap: 16 }));
      blocks.push({ k: 'p', t: `Una Biblia gratis: ${site.replace(/^https?:\/\//, '')}es`, size: 14, ink: GREY });
    }
    const note: Block[] = [
      { k: 'h', t: 'For the person who puts this up', size: 24 }, { k: 'space', h: 8 },
      { k: 'p', t: 'Page 1 is a poster for the wall. The verse sheets go by a bed, a table or a bathroom mirror. The last sheet is ten prayer cards to cut out. Put a pen beside them.', size: 14 },
      { k: 'p', t: 'If people leave prayer cards with you, read them kindly and pray. Do not post them, and do not pass on what they say. Throw them away by tearing them up.', size: 14 },
      { k: 'p', t: 'If a card says someone may hurt themselves or is in danger, find them right then. In the United States you can call or text 988, day or night. In an emergency call 911.', size: 14 },
      { k: 'p', t: 'Nobody has to take one, read one or pray to get a bed or a meal.', f: 'bold', size: 14 },
      { k: 'p', t: 'You may copy all of this for free, as many times as you want.', size: 14 },
      { k: 'page' },
    ];
    const jpeg = async (c: HTMLCanvasElement) => ({ ops: [{ k: 'pic' as const, x: 0, y: 0, w: size.w, h: size.h, jpeg: new Uint8Array(await (await new Promise<Blob>((ok) => c.toBlob((b) => ok(b!), 'image/jpeg', 0.9))).arrayBuffer()), pw: c.width, ph: c.height, look: c }] });
    const verse = await wordsOf('1PE 5:7');
    const cards = tenUp(await Promise.all(ASK.map((big) => card(1008, 576, { big, verse, ref: named('1PE 5:7'), foot: 'Write your own on the back', code: site, art: 46 }))), size);
    return writePdf([await jpeg(await wall(2.8)), ...setPlain([...note, ...blocks], size, fonts, name.trim() || 'branded4life.net'), await jpeg(cards)], size, fonts, 'Shelter kit');
  }
  const draw = $derived.by(() => { void [name, hours]; return () => wall(1.4); });
</script>

<p class="lead">{t('One file for any shelter, kitchen or recovery house: a poster for the wall, verse sheets, and ten prayer cards.')}</p>
<label>{t('Name of the place')}<input type="text" bind:value={name} maxlength="50" /></label>
<label>{t('Doors and meals, if you want them on the poster')}<input type="text" bind:value={hours} maxlength="50" placeholder="Doors 5 PM, supper 6 PM" /></label>
<label class="tick"><input type="checkbox" bind:checked={spanish} />{t('Add a sheet in Spanish')}</label>
<Look {draw} label={t('The poster for the wall')} />
<Made name="shelter-kit.pdf" label={t('Make the whole kit')} make={kit} />
<p class="note">{t('Ask the people who run the place before you hang anything. A kit is not a visit, so go with it if you can.')}</p>
<button class="btn soft wide" onclick={() => host.visit('easy/booklets')}>{t('Giant print booklets')}</button>
