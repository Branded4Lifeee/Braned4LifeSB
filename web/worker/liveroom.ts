// The Durable Object behind a live room (roomstate.ts says what is in one).
// It keeps the room while it is in use and clears itself six hours after the
// last thing anyone did. Between messages it sleeps and costs nothing.
import { DurableObject } from 'cloudflare:workers';
import { apply, cleanName, newRoom, viewFor, MOST_PEOPLE, type Person, type Room } from './roomstate';

const LASTS = 6 * 3_600_000;
const ID = /^[a-z0-9]{12,40}$/;

export class LiveRoom extends DurableObject {
  private room: Room | null | undefined;
  private soon: ReturnType<typeof setTimeout> | null = null;
  private alarmAt = 0;

  constructor(ctx: DurableObjectState, env: Cloudflare.Env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  private async load(): Promise<Room | null> {
    if (this.room === undefined) this.room = (await this.ctx.storage.get<Room>('room')) ?? null;
    return this.room;
  }

  private people(): Person[] {
    return this.ctx.getWebSockets().filter((ws) => ws.readyState === WebSocket.OPEN).map((ws) => ws.deserializeAttachment() as Person).filter((p) => p && !p.id.startsWith('screen'));
  }

  private async save() {
    await this.ctx.storage.put('room', this.room);
    // Moving the alarm is a write too, so only now and then.
    if (Date.now() - this.alarmAt > 600_000) {
      this.alarmAt = Date.now();
      await this.ctx.storage.setAlarm(this.alarmAt + LASTS);
    }
  }

  private tellNow() {
    if (this.soon) clearTimeout(this.soon);
    this.soon = null;
    if (!this.room) return;
    const people = this.people();
    const now = Date.now();
    for (const ws of this.ctx.getWebSockets()) {
      const who = ws.deserializeAttachment() as Person | null;
      if (!who) continue;
      try {
        ws.send(JSON.stringify(viewFor(this.room, who, people, now)));
      } catch {
        /* closing */
      }
    }
  }
  /** Many votes at once go out together. */
  private tellSoon() {
    this.soon ??= setTimeout(() => this.tellNow(), 300);
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (request.method === 'POST') {
      if (await this.load()) return new Response(null, { status: 409 });
      const b = (await request.json()) as { title?: string; mode?: string; key: string };
      this.room = newRoom(b.title, b.mode, b.key, Date.now());
      await this.save();
      return new Response(null, { status: 201 });
    }
    const room = await this.load();
    if (request.headers.get('upgrade')?.toLowerCase() !== 'websocket') {
      return room ? Response.json({ title: room.title, mode: room.mode, people: new Set(this.people().map((p) => p.id)).size }) : new Response(null, { status: 404 });
    }
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    const id = url.searchParams.get('id') ?? '';
    const answer = () => new Response(null, { status: 101, webSocket: client });
    if (!room || !ID.test(id)) {
      server.close(4004, 'There is no room with this code');
      return answer();
    }
    if (this.ctx.getWebSockets().length > MOST_PEOPLE) {
      server.close(4001, 'The room is full');
      return answer();
    }
    server.serializeAttachment({ id, name: cleanName(url.searchParams.get('name')), host: url.searchParams.get('key') === room.key } satisfies Person);
    this.tellNow();
    if (room.said?.lines.length) server.send(JSON.stringify({ t: 'lines', lines: room.said.lines }));
    return answer();
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer) {
    const who = ws.deserializeAttachment() as Person | null;
    const room = await this.load();
    if (!who || !room || typeof message !== 'string' || message.length > 8000) return;
    let m: Record<string, unknown>;
    try {
      m = JSON.parse(message);
    } catch {
      return;
    }
    if (!m || typeof m !== 'object') return;
    if (m.t === 'end' && who.host) return this.end();
    if (m.t === 'name') {
      ws.serializeAttachment({ ...who, name: cleanName(m.name) });
      return this.tellSoon();
    }
    const did = apply(room, who, m, Date.now());
    if (!did) return;
    if (did !== true) {
      const words = JSON.stringify(did);
      for (const each of this.ctx.getWebSockets()) {
        try {
          each.send(words);
        } catch {
          /* closing */
        }
      }
      // An amen passes; a preacher's words are kept for those who come in late.
      if (did.t === 'said') await this.save();
      return;
    }
    // What the leader does shows at once; votes and typing are gathered up.
    if (who.host) this.tellNow();
    else this.tellSoon();
    // A duel's typing comes many times a second and need not outlive a sleep.
    if (m.t !== 'run' || m.done === 100) await this.save();
  }

  async webSocketClose(ws: WebSocket, code: number) {
    try {
      ws.close(code === 1005 || code === 1006 ? 1000 : code, 'Bye');
    } catch {
      /* already closed */
    }
    await this.load();
    this.tellSoon();
  }

  async webSocketError(ws: WebSocket) {
    await this.webSocketClose(ws, 1011);
  }

  private async end() {
    for (const ws of this.ctx.getWebSockets()) ws.close(4000, 'The room has ended');
    this.room = null;
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
  }

  async alarm() {
    await this.end();
  }
}
