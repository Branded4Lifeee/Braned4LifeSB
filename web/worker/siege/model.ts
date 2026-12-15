// Asking a model, with Siege's lookups as tools, until it answers. The models
// run on Cloudflare Workers AI (the AI binding), in the shape of chat
// completions: messages, tools as functions, tool_calls back.
import { specsFor, runTool, statusLine, type Book, type ToolContext } from './tools';

export interface AiBinding {
  run(model: string, input: Record<string, unknown>): Promise<unknown>;
}

export type Message =
  | { role: 'system' | 'user'; content: string }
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

export interface LoopEvents {
  status(line: { text: string; values: Record<string, string> }): void;
  /** A lookup's answer, kept to check the verses quoted. */
  looked(name: string, result: unknown): void;
}

export interface LoopResult {
  text: string;
  neurons: number;
  rounds: number;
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
}): Promise<LoopResult> {
  const messages = [...o.messages];
  const functions = specsFor(o.tools).map((t) => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.input_schema } }));
  let used = 0;
  for (let round = 1; ; round++) {
    const last = round > o.rounds;
    let out: unknown;
    try {
      out = await o.ai.run(o.model, {
        messages,
        ...(last ? {} : { tools: functions }),
        max_tokens: o.maxTokens,
      });
    } catch (e) {
      const text = String((e as Error)?.message ?? e);
      // 3036: the account's daily free allocation is used up; 5035/403: the plan does not allow the model.
      if (/3036|allocation|neurons|capacity|429|5035|403/i.test(text)) throw new Resting(text);
      throw e;
    }
    const turn = readTurn(out);
    used += neurons(o.model, turn.tokensIn, turn.tokensOut);
    const calls = turn.calls.filter((c) => c.name);
    if (!calls.length || last) {
      if (turn.text.trim()) return { text: turn.text, neurons: used, rounds: round };
      if (last) return { text: '', neurons: used, rounds: round };
    }
    messages.push({
      role: 'assistant',
      content: turn.text || null,
      tool_calls: calls.map((c) => ({ id: c.id, type: 'function', function: { name: c.name, arguments: JSON.stringify(c.input) } })),
    });
    const results = await Promise.all(
      calls.map(async (c) => {
        if (c.name !== 'remember') o.events.status(statusLine(c.name, c.input, o.books));
        const r = await runTool(o.tools, c.name, c.input);
        o.events.looked(c.name, r.result);
        return { id: c.id, content: JSON.stringify(r.result) };
      }),
    );
    for (const r of results) messages.push({ role: 'tool', tool_call_id: r.id, content: r.content });
  }
}
