// Asking a model, with Siege's lookups as tools, until it answers. The models
// run on Cloudflare Workers AI (the AI binding), in the shape of chat
// completions: messages, tools as functions, tool_calls back.
import { specsFor, type Book, type ToolContext } from './tools';
import { phase, runThreads, type ThreadEvents } from './threads';

export interface AiBinding {
  run(model: string, input: Record<string, unknown>): Promise<unknown>;
}

export type Message =
  | { role: 'system' | 'user'; content: string }
  | { role: 'user'; content: ({ type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } })[] }
  | { role: 'assistant'; content: string | null; tool_calls?: ToolCall[] }
  | { role: 'tool'; tool_call_id: string; content: string };

interface ToolCall {
  id: string;
  type: 'function';
  function: { name: string; arguments: string };
}

export interface Turn {
  text: string;
  calls: { id: string; name: string; input: Record<string, unknown> }[];
  tokensIn: number;
  tokensOut: number;
}

/** Neurons per million tokens, in and out (developers.cloudflare.com/workers-ai/platform/pricing, 2026-12-15). */
const NEURONS: Record<string, [number, number]> = {
  '@cf/google/gemma-4-26b-a4b-it': [9091, 27273],
  '@cf/openai/gpt-oss-120b': [31818, 68182],
  '@cf/openai/gpt-oss-20b': [18182, 27273],
  '@cf/qwen/qwen3-30b-a3b-fp8': [4625, 30475],
};
const UNKNOWN_MODEL: [number, number] = [40000, 120000];

export const neurons = (model: string, tokensIn: number, tokensOut: number) => {
  const [a, b] = NEURONS[model] ?? UNKNOWN_MODEL;
  return Math.ceil((tokensIn * a + tokensOut * b) / 1e6);
};

/** The daily allowance is used up, or the service is unavailable: Siege rests. */
export class Resting extends Error {}
/** The service is full for a moment (3040, or no first word in time). Not the end of the day's allowance. */
class Busy extends Error {}

/** Asked instead when the usual model is full. */
export const STAND_IN = '@cf/openai/gpt-oss-20b';
/** How long to wait for the first word before asking the stand-in. */
export const FIRST_WORD = 12_000;

const within = <T>(p: Promise<T>, ms: number): Promise<T> => {
  let timer: ReturnType<typeof setTimeout>;
  return Promise.race([p, new Promise<never>((_, no) => (timer = setTimeout(() => no(new Busy('no answer in time')), ms)))]).finally(() => clearTimeout(timer));
};


function parseArgs(raw: unknown): Record<string, unknown> {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw as Record<string, unknown>;
  if (typeof raw !== 'string') return {};
  try {
    const v = JSON.parse(raw);
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
}

/** Reads either answer shape Workers AI gives: chat completions, or the older {response, tool_calls}. */
export function readTurn(out: unknown): Turn {
  const o = (out ?? {}) as Record<string, any>;
  const usage = o.usage ?? {};
  const tokensIn = Number(usage.prompt_tokens ?? 0);
  const tokensOut = Number(usage.completion_tokens ?? 0);
  const choice = Array.isArray(o.choices) ? o.choices[0] : null;
  if (choice) {
    const m = choice.message ?? {};
    const calls = (Array.isArray(m.tool_calls) ? m.tool_calls : []).map((c: any, i: number) => ({
      id: String(c.id ?? `call_${i}`),
      name: String(c.function?.name ?? c.name ?? ''),
      input: parseArgs(c.function?.arguments ?? c.arguments),
    }));
    return { text: typeof m.content === 'string' ? m.content : '', calls, tokensIn, tokensOut };
  }
  const calls = (Array.isArray(o.tool_calls) ? o.tool_calls : []).map((c: any, i: number) => ({
    id: String(c.id ?? `call_${i}`),
    name: String(c.name ?? c.function?.name ?? ''),
    input: parseArgs(c.arguments ?? c.function?.arguments),
  }));
  return { text: typeof o.response === 'string' ? o.response : '', calls, tokensIn, tokensOut };
}

/**
 * Reads an answer sent as it is written (server-sent events, either shape),
 * giving each new piece of text to `heard`, and returns the whole turn. Words
 * that come after a tool call has started are kept but not passed on.
 */
export async function readStream(body: ReadableStream<Uint8Array>, heard: (piece: string) => void, firstWithin = 0): Promise<Turn> {
  const reader = body.getReader();
  const dec = new TextDecoder();
  const calls = new Map<number, { id: string; name: string; args: string }>();
  let text = '';
  let rest = '';
  let usage: Record<string, any> = {};
  const line = (raw: string) => {
    if (!raw.startsWith('data:')) return;
    const data = raw.slice(5).trim();
    if (!data || data === '[DONE]') return;
    let o: Record<string, any>;
    try {
      o = JSON.parse(data);
    } catch {
      return;
    }
    if (o.error || o.errors?.length) throw new Error(JSON.stringify(o.error ?? o.errors));
    if (o.usage) usage = o.usage;
    const d = o.choices?.[0]?.delta ?? {};
    const piece = typeof d.content === 'string' ? d.content : typeof o.response === 'string' ? o.response : '';
    for (const c of d.tool_calls ?? []) {
      const i = Number(c.index ?? calls.size);
      const kept = calls.get(i) ?? { id: '', name: '', args: '' };
      if (c.id) kept.id = String(c.id);
      if (c.function?.name) kept.name = String(c.function.name);
      if (c.function?.arguments) kept.args += typeof c.function.arguments === 'string' ? c.function.arguments : JSON.stringify(c.function.arguments);
      calls.set(i, kept);
    }
    if (piece) {
      text += piece;
      if (!calls.size) heard(piece);
    }
  };
  for (let begun = !firstWithin; ; ) {
    let got: ReadableStreamReadResult<Uint8Array>;
    try {
      got = await (begun ? reader.read() : within(reader.read(), firstWithin));
    } catch (e) {
      void reader.cancel().catch(() => {});
      throw e;
    }
    begun = true;
    const { done, value } = got;
    rest += done ? dec.decode() : dec.decode(value, { stream: true });
    const lines = rest.split(/\r?\n/);
    rest = done ? '' : lines.pop()!;
    lines.forEach(line);
    if (done) break;
  }
  return {
    text,
    calls: [...calls].map(([i, c]) => ({ id: c.id || `call_${i}`, name: c.name, input: parseArgs(c.args) })),
    tokensIn: Number(usage.prompt_tokens ?? 0),
    // Without a count, about four letters to a token.
    tokensOut: Number(usage.completion_tokens ?? Math.ceil(text.length / 4)),
  };
}

/**
 * The models reason silently before they answer unless told not to, which took
 * most of a minute for a simple question. `think` leaves that on, for sermon
 * plans and "go deeper".
 */
export const quickly = (model: string): Record<string, unknown> =>
  /gpt-oss/.test(model) ? { reasoning_effort: 'low' } : /gemma-4|qwen3/.test(model) ? { chat_template_kwargs: { enable_thinking: false } } : {};

/** status: the line to show; looked: a lookup's answer, kept to check the verses quoted; thread: a lookup starts or ends. */
export type LoopEvents = ThreadEvents;

export interface LoopResult {
  text: string;
  neurons: number;
  rounds: number;
  /** Tokens written, all rounds together. */
  wrote: number;
}

/**
 * Asks the model, runs the lookups it calls, and asks again, at most `rounds`
 * times; the last time without tools, so it must answer with what it has.
 */
export async function runLoop(o: {
  ai: AiBinding;
  model: string;
  messages: Message[];
  tools: ToolContext;
  books: Book[];
  rounds: number;
  maxTokens: number;
  events: LoopEvents;
  /** Reason at length before answering: better for long work, much slower. */
  think?: boolean;
  /** Given each piece of the answer as it is written. */
  heard?: (piece: string) => void;
}): Promise<LoopResult> {
  const messages = [...o.messages];
  const functions = specsFor(o.tools).map((t) => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.input_schema } }));
  let used = 0;
  let wrote = 0;
  let model = o.model;
  let quick = o.think ? {} : quickly(model);
  for (let round = 1; ; round++) {
    const last = round > o.rounds;
    o.events.status(phase(last));
    let out: unknown;
    try {
      const ask = () =>
        o.ai.run(model, {
          messages,
          ...(last ? {} : { tools: functions }),
          max_tokens: o.maxTokens,
          ...quick,
          ...(o.heard || !o.think ? { stream: true, stream_options: { include_usage: true } } : {}),
        });
      // Quick answers are read as they are written, so a full service shows at once.
      const turnOf = async (): Promise<Turn> => {
        const wait = o.think ? 0 : FIRST_WORD;
        const got = await (wait ? within(ask(), wait) : ask());
        return got instanceof ReadableStream ? readStream(got, o.heard ?? (() => {}), wait) : readTurn(got);
      };
      try {
        out = await turnOf();
      } catch (e) {
        const why = String((e as Error)?.message ?? e);
        if ((e instanceof Busy || /3040|capacity|429/i.test(why)) && !/3036|allocation/i.test(why)) {
          console.error('siege busy', model, why.slice(0, 200));
          if (model === STAND_IN) throw new Busy(why);
          model = STAND_IN;
          quick = o.think ? {} : quickly(model);
          out = await turnOf();
        } else {
          // A model that does not take the setting is asked without it.
          if (!Object.keys(quick).length || !/5006|chat_template|reasoning_effort|additional propert/i.test(String((e as Error)?.message ?? e))) throw e;
          console.error('siege quick setting refused', o.model, String((e as Error)?.message ?? e).slice(0, 200));
          quick = {};
          out = await turnOf();
        }
      }
    } catch (e) {
      const text = String((e as Error)?.message ?? e);
      // 3036: the account's daily free allocation is used up; 5035/403: the plan does not allow the model.
      // A full service (3040) passes in a moment, so it is an ordinary error that can be tried again.
      if (/3036|allocation|5035|403/i.test(text)) throw new Resting(text);
      throw e;
    }
    const turn = out as Turn;
    wrote += turn.tokensOut;
    used += neurons(model, turn.tokensIn, turn.tokensOut);
    const calls = turn.calls.filter((c) => c.name);
    if (!calls.length || last) {
      if (turn.text.trim()) return { text: turn.text, neurons: used, rounds: round, wrote };
      if (last) return { text: '', neurons: used, rounds: round, wrote };
    }
    messages.push({
      role: 'assistant',
      content: turn.text || null,
      tool_calls: calls.map((c) => ({ id: c.id, type: 'function', function: { name: c.name, arguments: JSON.stringify(c.input) } })),
    });
    // Every lookup asked for in this turn runs at the same time.
    const results = await runThreads(calls, o.tools, o.books, o.events);
    results.forEach((r, i) => messages.push({ role: 'tool', tool_call_id: calls[i].id, content: JSON.stringify(r.result) }));
  }
}
