// Looks for the whole app, bought with coins: each is a recipe, the same kind
// a reader's own picture gives (lib/page/look.ts).
import { lookCode, type Recipe } from '../../lib/page/look';
import { msg } from '../host';

export const LOOKS: Record<string, { title: string; about: string; recipe: Recipe }> = {
  galilee: { title: msg('Dawn over Galilee'), about: msg('Rose light on still water (Mark 1:35)'), recipe: { page: 0.03, light: 0.96, strength: 0.7, dark: false } },
  lilies: { title: msg('Lilies of the field'), about: msg('Fresh green and white (Matthew 6:28)'), recipe: { page: 0.3, light: 0.37, strength: 0.55, dark: false } },
  olives: { title: msg('Olive grove'), about: msg('Dark leaves and pressed oil (Psalm 52:8)'), recipe: { page: 0.26, light: 0.2, strength: 0.6, dark: true } },
  abram: { title: msg('Abram’s stars'), about: msg('Deep night, too many to count (Genesis 15:5)'), recipe: { page: 0.63, light: 0.57, strength: 0.95, dark: true } },
  refiner: { title: msg('Refiner’s fire'), about: msg('Red heat until it is pure (Malachi 3:2)'), recipe: { page: 0.01, light: 0.03, strength: 1, dark: true } },
  purple: { title: msg('Lydia’s purple'), about: msg('The dye only the rich could wear (Acts 16:14)'), recipe: { page: 0.78, light: 0.82, strength: 0.95, dark: true } },
  gates: { title: msg('Gates of pearl'), about: msg('Each gate a single pearl (Revelation 21:21)'), recipe: { page: 0.5, light: 0.46, strength: 1, dark: true } },
};
export const codeOf = (key: string) => lookCode(LOOKS[key].recipe);
