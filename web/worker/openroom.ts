// The Durable Object behind an open room (worker/open.ts). It keeps nothing:
// what is written is in the accounts database. It only tells everyone who has
// the room open that something changed, so it shows at once, and how many are
// here. Between messages it sleeps.
import { DurableObject } from 'cloudflare:workers';

const MOST = 2000;

export class OpenRoom extends DurableObject {
  private soon: ReturnType<typeof setTimeout> | null = null;

  constructor(ctx: DurableObjectState, env: Cloudflare.Env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  private open() {
    return this.ctx.getWebSockets().filter((ws) => ws.readyState === WebSocket.OPEN);
  }

  private tell(words: string) {
    for (const ws of this.open()) {
      try {
        ws.send(words);
      } catch {
        /* closing */
      }
    }
  }

  /** Many coming and going at once are told together. */
  private count() {
    this.soon ??= setTimeout(() => {
      this.soon = null;
      this.tell(JSON.stringify({ t: 'here', here: this.open().length }));
    }, 1000);
  }

  async fetch(request: Request): Promise<Response> {
    if (request.method === 'POST') {
      this.tell(await request.text());
      return new Response(null, { status: 204 });
    }
    if (request.headers.get('upgrade')?.toLowerCase() !== 'websocket') return new Response(null, { status: 426 });
    if (this.open().length >= MOST) return new Response(null, { status: 503 });
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    this.count();
    return new Response(null, { status: 101, webSocket: client });
  }

  // Nothing is taken from the page over the socket; it is only for hearing.
  async webSocketMessage() {}

  async webSocketClose(ws: WebSocket, code: number) {
    try {
      ws.close(code === 1005 || code === 1006 ? 1000 : code, 'Bye');
    } catch {
      /* already closed */
    }
    this.count();
  }

  async webSocketError() {
    this.count();
  }
}
