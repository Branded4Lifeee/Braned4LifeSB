// The Durable Object behind a call (worker/calls.ts says how calls work).
// It passes the introductions between the people in a call and sleeps
// between them.
import { DurableObject } from 'cloudflare:workers';
import { endCall, MOST_IN_CALL, type Db } from './calls';

interface Peer {
  peer: string;
  user: string;
  name: string;
  colour: number;
  video: boolean;
  muted: boolean;
}

const PEER = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => (b % 36).toString(36)).join('');

export class CallRoom extends DurableObject<{ DB?: Db }> {
  constructor(ctx: DurableObjectState, env: { DB?: Db }) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  private peers(): { ws: WebSocket; p: Peer }[] {
    return this.ctx
      .getWebSockets()
      .filter((ws) => ws.readyState === WebSocket.OPEN)
      .map((ws) => ({ ws, p: ws.deserializeAttachment() as Peer }))
      .filter((x) => x.p);
  }

  private send(ws: WebSocket, data: unknown) {
    try {
      ws.send(JSON.stringify(data));
    } catch {
      /* closing */
    }
  }

  private async touch(convo: string) {
    const db = this.env.DB;
    if (!db) return;
    const people = new Set(this.peers().map((x) => x.p.user));
    const now = Date.now();
    await db.prepare('UPDATE calls SET seen = ? WHERE convo = ?').bind(now, convo).run();
    if (people.size >= 2) await db.prepare('UPDATE calls SET answered = ? WHERE convo = ? AND answered IS NULL').bind(now, convo).run();
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const convo = request.headers.get('x-convo') ?? '';
    await this.ctx.storage.put('convo', convo);
    if (url.pathname.endsWith('/decline')) {
      // Someone said no: in a private call that ends the ringing.
      const user = request.headers.get('x-user') ?? '';
      for (const { ws } of this.peers()) this.send(ws, { type: 'declined', user });
      return new Response(null, { status: 204 });
    }
    if (request.headers.get('upgrade')?.toLowerCase() !== 'websocket') return new Response(null, { status: 426 });
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    const now = this.peers();
    if (now.length >= MOST_IN_CALL) {
      server.close(4009, 'This call is full');
      return new Response(null, { status: 101, webSocket: client });
    }
    const me: Peer = {
      peer: PEER(),
      user: request.headers.get('x-user') ?? '',
      name: decodeURIComponent(request.headers.get('x-name') ?? 'Someone'),
      colour: Number(request.headers.get('x-colour') ?? 0) || 0,
      video: url.searchParams.get('video') === '1',
      muted: false,
    };
    server.serializeAttachment(me);
    // The newcomer calls each one already here.
    this.send(server, { type: 'hello', you: me.peer, peers: now.map((x) => x.p) });
    for (const { ws } of now) this.send(ws, { type: 'joined', peer: me });
    await this.touch(convo);
    await this.ctx.storage.setAlarm(Date.now() + 30_000);
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    if (typeof raw !== 'string' || raw.length > 64_000) return;
    let m: { type?: string; to?: string; data?: unknown; muted?: boolean; video?: boolean };
    try {
      m = JSON.parse(raw);
    } catch {
      return;
    }
    const me = ws.deserializeAttachment() as Peer | null;
    if (!me) return;
    if (m.type === 'signal' && typeof m.to === 'string') {
      const target = this.peers().find((x) => x.p.peer === m.to);
      if (target) this.send(target.ws, { type: 'signal', from: me.peer, data: m.data });
    } else if (m.type === 'state') {
      me.muted = m.muted === true;
      me.video = m.video === true;
      ws.serializeAttachment(me);
      for (const { ws: other } of this.peers()) if (other !== ws) this.send(other, { type: 'state', peer: me });
    }
  }

  private async left(ws: WebSocket) {
    const me = ws.deserializeAttachment() as Peer | null;
    const rest = this.peers().filter((x) => x.ws !== ws);
    if (me) for (const { ws: other } of rest) this.send(other, { type: 'left', peer: me.peer });
    const convo = (await this.ctx.storage.get<string>('convo')) ?? '';
    if (!rest.length && convo && this.env.DB) {
      await endCall(this.env.DB, convo, Date.now());
      await this.ctx.storage.deleteAlarm();
    }
  }

  async webSocketClose(ws: WebSocket) {
    await this.left(ws);
  }

  async webSocketError(ws: WebSocket) {
    await this.left(ws);
  }

  async alarm() {
    const convo = (await this.ctx.storage.get<string>('convo')) ?? '';
    if (!this.peers().length) {
      if (convo && this.env.DB) await endCall(this.env.DB, convo, Date.now());
      return;
    }
    await this.touch(convo);
    await this.ctx.storage.setAlarm(Date.now() + 30_000);
  }
}

