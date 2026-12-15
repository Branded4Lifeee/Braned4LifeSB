// The paid model for sermon plans (notes/SIEGE.md, step 3). Which service and
// model are secrets: SIEGE_API_URL (its messages endpoint), SIEGE_API_KEY,
// SIEGE_API_HEADERS (any other headers it needs, as JSON), SIEGE_MODEL_SERMON,
// SIEGE_PRICE_SERMON ("in,out" dollars per million tokens) and
// SIEGE_MONTHLY_CENTS (the most it may cost in a month). Without them, sermon
// plans use the free models.
//
// The service speaks the messages shape: a system text, messages whose content
// is a list of blocks, tools with an input_schema, and answers with text and
// tool_use blocks; lookups go back as tool_result blocks.
import { TOOL_SPECS, runTool, statusLine, type Book, type ToolContext } from './tools';
import type { LoopEvents } from './model';
import { today } from './guard';
import type { D1Database } from '../account';

export interface PaidEnv {
  SIEGE_API_URL?: string;
  SIEGE_API_KEY?: string;
  SIEGE_API_HEADERS?: string;
  SIEGE_MODEL_SERMON?: string;
  SIEGE_PRICE_SERMON?: string;
  /** The model for richer plans, and its price. */
  SIEGE_MODEL_SERMON_RICH?: string;
  SIEGE_PRICE_SERMON_RICH?: string;
  SIEGE_MONTHLY_CENTS?: string;
}

export const paidReady = (env: PaidEnv) => !!(env.SIEGE_API_URL && env.SIEGE_API_KEY && env.SIEGE_MODEL_SERMON);

export const richReady = (env: PaidEnv) => paidReady(env) && !!env.SIEGE_MODEL_SERMON_RICH;

/** Dollars per million tokens, in and out. */
export function price(env: PaidEnv, rich = false): [number, number] {
  const [a, b] = ((rich ? env.SIEGE_PRICE_SERMON_RICH : env.SIEGE_PRICE_SERMON) ?? '').split(',').map(Number);
  return Number.isFinite(a) && Number.isFinite(b) && a >= 0 && b >= 0 ? [a, b] : rich ? [5, 25] : [1, 5];
}

export const cents = (p: [number, number], tokensIn: number, tokensOut: number) => ((tokensIn * p[0] + tokensOut * p[1]) / 1e6) * 100;

export const monthlyCap = (env: PaidEnv) => {
  const n = Number(env.SIEGE_MONTHLY_CENTS);
  return Number.isFinite(n) && n >= 0 ? n : 1000;
};

export async function centsThisMonth(db: D1Database, now: number): Promise<number> {
  const row = await db
    .prepare('SELECT COALESCE(SUM(cents), 0) AS c FROM siege_day WHERE day >= ?')
    .bind(today(now).slice(0, 8) + '01')
    .first<{ c: number }>();
  return row?.c ?? 0;
}

export async function addCents(db: D1Database, c: number, now: number) {
  await db
    .prepare('INSERT INTO siege_day (day, cents) VALUES (?, ?) ON CONFLICT (day) DO UPDATE SET cents = cents + excluded.cents')
    .bind(today(now), c)
    .run();
}

/** The service said no, failed, or the answer was cut off: the free models take over. */
export class PaidFailed extends Error {}

type Block = { type: string; [k: string]: unknown };
type Msg = { role: 'user' | 'assistant'; content: string | Block[] };

const TOOLS = TOOL_SPECS.map((t) => ({ name: t.name, description: t.description, input_schema: t.input_schema }));

function headers(env: PaidEnv): Record<string, string> {
  let extra: Record<string, string> = {};
  try {
    const v = JSON.parse(env.SIEGE_API_HEADERS ?? '{}');
    if (v && typeof v === 'object') extra = Object.fromEntries(Object.entries(v).filter(([, x]) => typeof x === 'string')) as Record<string, string>;
  } catch {}
  return { 'content-type': 'application/json', 'x-api-key': env.SIEGE_API_KEY!, ...extra };
}

export interface PaidResult {
  text: string;
  cents: number;
}

/**
 * Like runLoop, on the paid service: asks, runs the lookups it calls, and asks
 * again, at most `rounds` times; the last time without tools.
 */
export async function runPaidLoop(o: {
  env: PaidEnv;
  system: string;
  messages: { role: 'user' | 'assistant'; content: string }[];
  tools: ToolContext;
  books: Book[];
  rounds: number;
  maxTokens: number;
  events: LoopEvents;
  rich?: boolean;
  fetcher?: typeof fetch;
}): Promise<PaidResult> {
  const call = o.fetcher ?? fetch;
  const rich = !!o.rich && richReady(o.env);
  const p = price(o.env, rich);
  const messages: Msg[] = o.messages.map((m) => ({ role: m.role, content: m.content }));
  let spent = 0;
  for (let round = 1; ; round++) {
    const last = round > o.rounds;
    let r: Response;
    try {
      r = await call(o.env.SIEGE_API_URL!, {
        method: 'POST',
        headers: headers(o.env),
        body: JSON.stringify({
          model: rich ? o.env.SIEGE_MODEL_SERMON_RICH : o.env.SIEGE_MODEL_SERMON,
          max_tokens: o.maxTokens,
          system: o.system,
          messages,
          ...(last ? {} : { tools: TOOLS }),
        }),
      });
    } catch (e) {
      throw new PaidFailed(String((e as Error)?.message ?? e));
    }
    if (!r.ok) throw new PaidFailed(`${r.status} ${(await r.text().catch(() => '')).slice(0, 300)}`);
    const out = (await r.json().catch(() => null)) as { content?: Block[]; stop_reason?: string; usage?: { input_tokens?: number; output_tokens?: number } } | null;
    if (!out || !Array.isArray(out.content)) throw new PaidFailed('no content');
    spent += cents(p, Number(out.usage?.input_tokens ?? 0), Number(out.usage?.output_tokens ?? 0));
    if (out.stop_reason === 'refusal') throw Object.assign(new PaidFailed('refusal'), { spent });
    const text = out.content
      .filter((b) => b.type === 'text' && typeof b.text === 'string')
      .map((b) => b.text as string)
      .join('');
    const calls = out.content.filter((b) => b.type === 'tool_use' && typeof b.name === 'string' && typeof b.id === 'string');
    if (!calls.length || last) {
      if (out.stop_reason === 'max_tokens' && !last) throw Object.assign(new PaidFailed('cut off'), { spent });
      return { text, cents: spent };
    }
    // Every block goes back as it came, so the service can carry on from it.
    messages.push({ role: 'assistant', content: out.content });
    const results = await Promise.all(
      calls.map(async (c) => {
        const input = (c.input && typeof c.input === 'object' ? c.input : {}) as Record<string, unknown>;
        o.events.status(statusLine(c.name as string, input, o.books));
        const res = await runTool(o.tools, c.name as string, input);
        o.events.looked(c.name as string, res.result);
        return { type: 'tool_result', tool_use_id: c.id as string, content: JSON.stringify(res.result) };
      }),
    );
    messages.push({ role: 'user', content: results });
  }
}
