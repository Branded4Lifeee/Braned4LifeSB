// The pictures offered for anything shared, in order; the same as shareLooks
// in lib/share/share_sheet.dart. The first is set over an engraving.
import { msg } from '../i18n/msg';
import type { Design } from '../art/studio';

export const LOOKS: (Pick<Design, 'backdrop' | 'layout' | 'face'> & { name: string })[] = [
  { name: msg('Engraving'), backdrop: 'photo', layout: 'lower', face: 'serif' },
  { name: msg('Embers'), backdrop: 'ember', layout: 'centre', face: 'serif' },
  { name: msg('Parchment'), backdrop: 'parchment', layout: 'centre', face: 'slab' },
  { name: msg('Dawn'), backdrop: 'dawn', layout: 'editorial', face: 'serif' },
  { name: msg('Starfield'), backdrop: 'stars', layout: 'centre', face: 'serif' },
  { name: msg('Deep water'), backdrop: 'deep', layout: 'lower', face: 'clear' },
  { name: msg('Olive grove'), backdrop: 'olive', layout: 'editorial', face: 'slab' },
];
