// The guide: three lines of help for every page, the tours, the tips and the
// first seven days (assets/guide; the app reads the same files).
import help from '../../../../assets/guide/help.json';
import needs from '../../../../assets/guide/needs.json';
import tours from '../../../../assets/guide/tours.json';
import { lang, t } from '../i18n/index.svelte';
import { plain } from '../menu';
import { settings } from '../settings.svelte';

export interface Stop {
  do: 'read' | 'mark' | 'open';
  at?: (string | number)[];
  open?: string;
  title: string;
  body: string;
}
export interface Path {
  key: string;
  title: string;
  under: string;
  pages: string[];
  stops: Stop[];
}
export const ASK = tours.ask;
export const PATHS = tours.paths as Path[];
export const LEADER = { key: 'leader', pages: [], ...tours.leader } as Path;
export const WEEK = tours.week;

const FILES = import.meta.glob<Record<string, string>>('../../../../assets/guide/words/*.json', { import: 'default' });
let list: Record<string, string> = $state({});
$effect.root(() => {
  $effect(() => {
    const code = lang.code;
    const file = Object.keys(FILES).find((f) => f.endsWith(`/${code}.json`));
    if (!file) return void (list = {});
    void FILES[file]().then((got) => code === lang.code && (list = got), () => {});
  });
});

/** A line of the guide in the chosen language. */
export const g = (line: string) => list[line] ?? t(line);

/** What a page is for, how it works, and an example. */
export const helpFor = (view: string): string[] | null => (help as Record<string, string[]>)[view] ?? null;

export const myPath = () => PATHS.find((p) => p.key === settings.why) ?? null;

const SMALL = new Set(['i', 'a', 'an', 'the', 'my', 'to', 'is', 'am', 'im', 'in', 'of', 'for', 'on', 'with', 'and', 'me', 'it', 'at']);
const wordsOf = (s: string) => plain(s).replace(/['’]/g, '').split(/[^\p{L}\p{N}]+/u).filter((w) => w && !SMALL.has(w));

/** The pages for a need, such as "can't sleep" or "my dad died". */
export function pagesFor(typed: string): string[] {
  const asked = wordsOf(typed);
  if (!asked.length || asked.join('').length < 3) return [];
  let best = 0;
  let open: string[] = [];
  for (const need of needs) {
    for (const said of need.say) {
      for (const line of new Set([said, g(said)])) {
        const has = wordsOf(line);
        if (!has.length) continue;
        // The last word may still be being typed.
        const met = has.filter((w) => asked.some((a, i) => a === w || (i === asked.length - 1 && a.length > 2 && w.startsWith(a)))).length;
        const score = met / has.length + met / asked.length;
        if (met && score > best && (met === has.length || met === asked.length)) {
          best = score;
          open = need.open;
        }
      }
    }
  }
  return best >= 1.2 ? open : [];
}

const TIPS = tours.tips as Record<string, string[]>;
const TIP_KEY = 'b4l.tips';
/** Two short tips for a door, the first time it is opened and never again. */
export function firstTips(door: string): string[] {
  try {
    const seen: string[] = JSON.parse(localStorage.getItem(TIP_KEY) ?? '[]');
    if (seen.includes(door)) return [];
    localStorage.setItem(TIP_KEY, JSON.stringify([...seen, door]));
    return TIPS[door] ?? [];
  } catch {
    return [];
  }
}
