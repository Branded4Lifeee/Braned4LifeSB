// Siege's memory, for signed-in people only (notes/SIEGE.md, step 4).
//
// Kept facts: Siege may propose one with the remember tool; nothing is kept
// until the person taps Keep. Sensitive things are never proposed.
// Conversations: kept in the account so they open on every device.
//
//   GET    /memory              kept facts
//   POST   /memory/<id>/keep    keep a proposal      POST /memory/<id>/drop
//   DELETE /memory/<id>         forget one           DELETE /memory   forget all
//   GET    /convs               the list             GET /convs/<id>  one
//   PUT    /convs/<id>          save one             DELETE /convs/<id>, /convs
import type { D1Database } from '../account';
import type { ToolSpec } from './tools';
import { inDangerText } from './danger';

export interface MemoryFiles {
  get(key: string): Promise<{ arrayBuffer(): Promise<ArrayBuffer> } | null>;
  put(key: string, value: Uint8Array, options?: { httpMetadata?: { contentType?: string }; customMetadata?: Record<string, string> }): Promise<unknown>;
  delete(keys: string | string[]): Promise<void>;
  list(o: { prefix: string; cursor?: string; limit?: number }): Promise<{ objects: { key: string }[]; truncated: boolean; cursor?: string }>;
}

export const MOST_MEMORIES = 50;
export const MEMORIES_IN_CONTEXT = 15;
const MOST_CONVERSATIONS = 100;
const MOST_CONVERSATION_BYTES = 300_000;
const KINDS = new Set(['preference', 'context', 'goal']);
const ID = /^[a-z0-9]{6,24}$/;

/** Never kept, whatever the model proposes: health, sexuality, abuse, crime, money, danger. */
const SENSITIVE =
  /\b(ill|illness|sick|cancer|diagnos\w*|disease|medic\w*|depress\w*|anxiety|disorder|therap\w*|pregnan\w*|sex\w*|gay|lesbian|transgender|abus\w*|assault\w*|rape\w*|addict\w*|alcohol\w*|drugs?|crime|criminal|arrest\w*|prison|jail|debt|money|salary|income|bankrupt\w*|divorc\w*|affair|suicid\w*|self-harm|password|address|phone)\b/i;

export const allowedFact = (text: string) => text.length >= 4 && text.length <= 160 && !SENSITIVE.test(text) && !inDangerText(text);

export const REMEMBER_SPEC: ToolSpec = {
  name: 'remember',
  description:
    'Propose keeping one short, lasting fact about the person, in the third person ("Leads a youth group of 15-year-olds", "Preaching through Romans"). Only when they share something lasting about their church role, tradition, studies or goals. Never health, relationships, sins, money, crime or anything private. The person decides; they see a Keep button.',
  input_schema: {
    type: 'object',
    properties: {
      fact: { type: 'string', description: 'At most 160 characters.' },
      kind: { type: 'string', enum: ['preference', 'context', 'goal'] },
    },
    required: ['fact', 'kind'],
    additionalProperties: false,
  },
};

const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => (b % 36).toString(36)).join('');

/** Saves a proposal (pending until Keep); null if it is not allowed or already kept. */
export async function propose(db: D1Database, user: string, fact: string, kind: string, now: number): Promise<{ id: string; text: string } | null> {
  const text = fact.replace(/\s+/g, ' ').trim();
  if (!allowedFact(text)) return null;
  const same = await db.prepare('SELECT id FROM siege_memory WHERE user = ? AND lower(text) = lower(?)').bind(user, text).first();
  if (same) return null;
  const id = newId();
  await db
    .prepare('INSERT INTO siege_memory (id, user, text, kind, state, made) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(id, user, text, KINDS.has(kind) ? kind : 'context', 'pending', now)
    .run();
  return { id, text };
}

/** The kept facts to tell Siege, most recently used first; marks them used. */
export async function memoriesFor(db: D1Database, user: string, now: number): Promise<string[]> {
  const rows = await db
    .prepare("SELECT id, text FROM siege_memory WHERE user = ? AND state = 'kept' ORDER BY COALESCE(used, made) DESC LIMIT ?")
    .bind(user, MEMORIES_IN_CONTEXT)
    .all<{ id: string; text: string }>();
  const list = rows.results ?? [];
  if (list.length) await db.prepare(`UPDATE siege_memory SET used = ? WHERE id IN (${list.map(() => '?').join(',')})`).bind(now, ...list.map((r) => r.id)).run();
  return list.map((r) => r.text);
}

export async function recentTitles(db: D1Database, user: string): Promise<string[]> {
  const rows = await db.prepare('SELECT title FROM siege_conv WHERE user = ? ORDER BY at DESC LIMIT 3').bind(user).all<{ title: string }>();
  return (rows.results ?? []).map((r) => r.title);
}

const readText = async (o: { arrayBuffer(): Promise<ArrayBuffer> }) => new TextDecoder().decode(await o.arrayBuffer());

const convAt = (user: string, id?: string) => `siege/${user}/conv/${id ? `${id}.json` : ''}`;

async function deletePrefix(files: MemoryFiles, prefix: string) {
  let cursor: string | undefined;
  do {
    const page = await files.list({ prefix, cursor, limit: 1000 });
    if (page.objects.length) await files.delete(page.objects.map((o) => o.key));
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
}

/** Everything Siege keeps for a person, removed with their account. */
export async function forgetUser(db: D1Database, files: MemoryFiles | undefined, user: string) {
  if (files) await deletePrefix(files, `siege/${user}/`);
  await db.batch([db.prepare('DELETE FROM siege_memory WHERE user = ?').bind(user), db.prepare('DELETE FROM siege_conv WHERE user = ?').bind(user)]);
}

/** For the account export. */
export async function exportUser(db: D1Database, files: MemoryFiles | undefined, user: string) {
  const memories = (await db.prepare("SELECT text, kind, made FROM siege_memory WHERE user = ? AND state = 'kept' ORDER BY made").bind(user).all()).results ?? [];
  const list = (await db.prepare('SELECT id FROM siege_conv WHERE user = ? ORDER BY at DESC').bind(user).all<{ id: string }>()).results ?? [];
  const conversations: unknown[] = [];
  for (const c of list) {
    const o = files ? await files.get(convAt(user, c.id)) : null;
    if (o) {
      try {
        conversations.push(JSON.parse(await readText(o)));
      } catch {}
    }
  }
  return { memories, conversations };
}

const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'no-store' } });

interface Said {
  role: 'user' | 'assistant';
  content: string;
  [k: string]: unknown;
}

function readConversation(raw: unknown, id: string): { id: string; title: string; at: number; said: Said[] } | null {
  if (!raw || typeof raw !== 'object') return null;
  const b = raw as Record<string, unknown>;
  if (typeof b.title !== 'string' || !Array.isArray(b.said) || typeof b.at !== 'number') return null;
  const said = b.said.filter((s): s is Said => !!s && (s.role === 'user' || s.role === 'assistant') && typeof s.content === 'string');
  return { id, title: b.title.slice(0, 120), at: Math.floor(b.at), said };
}

export async function memoryRoutes(request: Request, parts: string[], db: D1Database, files: MemoryFiles | undefined, user: string, now: number): Promise<Response> {
  const method = request.method;
  if (parts[0] === 'memory') {
    if (parts.length === 1 && method === 'GET') {
      const rows = await db.prepare("SELECT id, text, kind, made FROM siege_memory WHERE user = ? AND state = 'kept' ORDER BY made DESC").bind(user).all();
      return json({ memories: rows.results ?? [] });
    }
    if (parts.length === 1 && method === 'DELETE') {
      await db.prepare('DELETE FROM siege_memory WHERE user = ?').bind(user).run();
      return json({ ok: true });
    }
    const id = parts[1];
    if (!id || !ID.test(id)) return json({ error: 'Not found' }, 404);
    if (parts.length === 2 && method === 'DELETE') {
      await db.prepare('DELETE FROM siege_memory WHERE id = ? AND user = ?').bind(id, user).run();
      return json({ ok: true });
    }
    if (parts.length === 3 && method === 'POST' && parts[2] === 'keep') {
      const kept = await db.prepare("SELECT COUNT(*) AS n FROM siege_memory WHERE user = ? AND state = 'kept'").bind(user).first<{ n: number }>();
      if ((kept?.n ?? 0) >= MOST_MEMORIES) return json({ error: 'full' }, 409);
      await db.prepare("UPDATE siege_memory SET state = 'kept', used = ? WHERE id = ? AND user = ?").bind(now, id, user).run();
      return json({ ok: true });
    }
    if (parts.length === 3 && method === 'POST' && parts[2] === 'drop') {
      await db.prepare("DELETE FROM siege_memory WHERE id = ? AND user = ? AND state = 'pending'").bind(id, user).run();
      return json({ ok: true });
    }
    return json({ error: 'Not found' }, 404);
  }
  if (parts[0] === 'convs') {
    if (!files) return json({ error: 'not ready' }, 503);
    if (parts.length === 1 && method === 'GET') {
      const rows = await db.prepare('SELECT id, title, at FROM siege_conv WHERE user = ? ORDER BY at DESC LIMIT ?').bind(user, MOST_CONVERSATIONS).all();
      return json({ conversations: rows.results ?? [] });
    }
    if (parts.length === 1 && method === 'DELETE') {
      await deletePrefix(files, convAt(user));
      await db.prepare('DELETE FROM siege_conv WHERE user = ?').bind(user).run();
      return json({ ok: true });
    }
    const id = parts[1];
    if (parts.length !== 2 || !id || !ID.test(id)) return json({ error: 'Not found' }, 404);
    if (method === 'GET') {
      const o = await files.get(convAt(user, id));
      return o ? new Response(await readText(o), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } }) : json({ error: 'Not found' }, 404);
    }
    if (method === 'DELETE') {
      await files.delete(convAt(user, id));
      await db.prepare('DELETE FROM siege_conv WHERE user = ? AND id = ?').bind(user, id).run();
      return json({ ok: true });
    }
    if (method === 'PUT') {
      const text = await request.text();
      if (text.length > MOST_CONVERSATION_BYTES) return json({ error: 'too big' }, 413);
      let c: ReturnType<typeof readConversation> = null;
      try {
        c = readConversation(JSON.parse(text), id);
      } catch {}
      if (!c) return json({ error: 'bad request' }, 400);
      await files.put(convAt(user, id), new TextEncoder().encode(JSON.stringify(c)), { httpMetadata: { contentType: 'application/json' }, customMetadata: { user } });
      await db
        .prepare('INSERT INTO siege_conv (id, user, title, at) VALUES (?, ?, ?, ?) ON CONFLICT (user, id) DO UPDATE SET title = excluded.title, at = excluded.at')
        .bind(id, user, c.title, c.at)
        .run();
      // Only the newest conversations are kept.
      const old = await db.prepare('SELECT id FROM siege_conv WHERE user = ? ORDER BY at DESC LIMIT -1 OFFSET ?').bind(user, MOST_CONVERSATIONS).all<{ id: string }>();
      for (const o of old.results ?? []) {
        await files.delete(convAt(user, o.id));
        await db.prepare('DELETE FROM siege_conv WHERE user = ? AND id = ?').bind(user, o.id).run();
      }
      return json({ ok: true });
    }
  }
  return json({ error: 'Not found' }, 404);
}
