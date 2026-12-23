// Voice and video calls in messages (notes/MESSAGING.md). The sound and
// pictures go straight between the phones and browsers (WebRTC); this only
// introduces them to each other. One CallRoom (a Durable Object) per
// conversation passes the introductions, and when the last person leaves it
// writes the call into the conversation ("Voice call · 3:12" or "Missed").
//
// Up to MOST_IN_CALL people, each connected to each other (a mesh), which
// suits a private call or a small group.

export const MOST_IN_CALL = 8;
/** A call nobody has said anything in for this long is over. */
export const CALL_QUIET_MS = 120_000;

export interface Db {
  prepare(sql: string): { bind(...v: unknown[]): { run(): Promise<unknown>; first<T>(): Promise<T | null> } };
}


/** What the conversation shows for a finished call. */
export function callText(video: boolean, seconds: number | null): string {
  const kind = video ? 'Video call' : 'Voice call';
  if (seconds === null) return `📞 Missed ${kind.toLowerCase()}`;
  const m = Math.floor(seconds / 60);
  const s = String(seconds % 60).padStart(2, '0');
  return `📞 ${kind} · ${m}:${s}`;
}

/** Writes the finished call into its conversation and clears it. */
export async function endCall(db: Db, convo: string, now: number) {
  const call = await db.prepare('SELECT by, video, started, answered FROM calls WHERE convo = ?').bind(convo).first<{ by: string; video: number; started: number; answered: number | null }>();
  if (!call) return;
  await db.prepare('DELETE FROM calls WHERE convo = ?').bind(convo).run();
  // A prayer circle has no messages to write it in (circle.ts).
  if ((await db.prepare('SELECT kind FROM convos WHERE id = ?').bind(convo).first<{ kind: string }>())?.kind === 'circle') return;
  const seconds = call.answered ? Math.max(1, Math.round((now - call.answered) / 1000)) : null;
  const text = callText(!!call.video, seconds);
  await db
    .prepare('INSERT INTO convo_messages (convo, user, text, prayer, at, call) VALUES (?, ?, ?, 0, ?, ?)')
    .bind(convo, call.by, text, now, JSON.stringify({ video: !!call.video, seconds, missed: seconds === null }))
    .run();
  await db.prepare('UPDATE convos SET last = ? WHERE id = ?').bind(now, convo).run();
}

/** The servers a phone or browser uses to find its way to the others. With
 * Cloudflare's TURN keys set (CALLS_TURN_KEY_ID and CALLS_TURN_TOKEN), a relay
 * too, for networks that block direct connections. */
/** One entry of the list WebRTC takes. */
export interface IceServer {
  urls: string | string[];
  username?: string;
  credential?: string;
}

export async function iceServers(env: { CALLS_TURN_KEY_ID?: string; CALLS_TURN_TOKEN?: string }, fetcher: typeof fetch = fetch): Promise<IceServer[]> {
  const stun: IceServer[] = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];
  if (!env.CALLS_TURN_KEY_ID || !env.CALLS_TURN_TOKEN) return stun;
  try {
    const r = await fetcher(`https://rtc.live.cloudflare.com/v1/turn/keys/${env.CALLS_TURN_KEY_ID}/credentials/generate-ice-servers`, {
      method: 'POST',
      headers: { authorization: `Bearer ${env.CALLS_TURN_TOKEN}`, 'content-type': 'application/json' },
      body: JSON.stringify({ ttl: 86_400 }),
    });
    if (!r.ok) return stun;
    const got = (await r.json()) as { iceServers?: IceServer[] | IceServer };
    const list = Array.isArray(got.iceServers) ? got.iceServers : got.iceServers ? [got.iceServers] : [];
    return list.length ? list : stun;
  } catch {
    return stun;
  }
}
