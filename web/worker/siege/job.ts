// A Siege question or sermon plan, run to the end on its own. The Worker hands
// the job over and streams its events back; the job itself runs in an alarm,
// which keeps going for minutes even when nobody is connected, so a phone that
// locks or leaves the app still gets the answer: the page asks again with the
// number of events it saw and gets the rest. Kept for an hour, then deleted.
import { DurableObject } from "cloudflare:workers";
import {
  runAsk,
  runSermon,
  sse,
  STREAM_HEADERS,
  type Job,
  type SiegeEnv,
} from "./index";

const KEEP = 60 * 60 * 1000;
/** The longest one connection is held open; the page asks again after that. */
const HOLD = 5 * 60 * 1000;

export class SiegeJob extends DurableObject {
  private chain: Promise<unknown> = Promise.resolve();

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const store = this.ctx.storage;
    if (url.pathname === "/start" && request.method === "POST") {
      if (await store.get("job"))
        return new Response("Already started", { status: 409 });
      await store.put({
        job: await request.json(),
        count: 0,
        state: "waiting",
      });
      await store.setAlarm(Date.now());
      return new Response(null, { status: 202 });
    }
    if (url.pathname === "/events") {
      if (!(await store.get("job")))
        return Response.json({ error: "gone" }, { status: 404 });
      let from = Math.max(0, Number(url.searchParams.get("from")) || 0);
      const { readable, writable } = new TransformStream<
        Uint8Array,
        Uint8Array
      >();
      const writer = writable.getWriter();
      const enc = new TextEncoder();
      const pump = (async () => {
        const until = Date.now() + HOLD;
        try {
          while (Date.now() < until) {
            const count = (await store.get<number>("count")) ?? 0;
            for (; from < count; from++) {
              const ev = await store.get<Record<string, unknown>>(`e${from}`);
              if (ev) await writer.write(enc.encode(sse(String(ev.type), ev)));
            }
            if ((await store.get("state")) === "done") break;
            await new Promise((r) => setTimeout(r, 250));
          }
        } catch {
          // The page went away; the job carries on without it.
        } finally {
          await writer.close().catch(() => {});
        }
      })();
      this.ctx.waitUntil(pump);
      return new Response(readable, { headers: STREAM_HEADERS });
    }
    return new Response("Not found", { status: 404 });
  }

  /** Keeps one event, in order. */
  private push(
    type: string,
    data: Record<string, unknown> = {},
  ): Promise<void> {
    const store = this.ctx.storage;
    const next = this.chain.then(async () => {
      const n = (await store.get<number>("count")) ?? 0;
      await store.put({ [`e${n}`]: { ...data, type }, count: n + 1 });
    });
    this.chain = next.catch(() => {});
    return next.catch(() => {});
  }

  async alarm(): Promise<void> {
    const store = this.ctx.storage;
    const state = await store.get<string>("state");
    if (state === "done") {
      await store.deleteAll();
      return;
    }
    if (state === "running") {
      // Cut off part way (a new version of the site went out): say so rather than run it twice.
      await this.push("error", { code: "server" });
    } else {
      await store.put("state", "running");
      const job = (await store.get<Job>("job"))!;
      const env = this.env as unknown as SiegeEnv;
      const later: Promise<unknown>[] = [];
      const waits = { waitUntil: (p: Promise<unknown>) => void later.push(p) };
      const send = (type: string, data?: Record<string, unknown>) =>
        this.push(type, data);
      try {
        if (job.kind === "ask") await runAsk(env, job, send, waits);
        else await runSermon(env, job, send, waits);
      } catch (e) {
        console.error("siege job", e);
        await this.push("error", { code: "server" });
      }
      await Promise.allSettled(later);
    }
    await this.chain;
    await store.put("state", "done");
    await store.setAlarm(Date.now() + KEEP);
  }
}
