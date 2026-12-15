// The little of 'cloudflare:workers' that worker/siege/job.ts uses, for the
// site's type check, which runs without the Workers types (the Worker's own
// check, worker/tsconfig.json, uses the real ones).
declare module 'cloudflare:workers' {
  interface Storage {
    get<T = unknown>(key: string): Promise<T | undefined>;
    put(key: string | Record<string, unknown>, value?: unknown): Promise<void>;
    setAlarm(time: number): Promise<void>;
    deleteAll(): Promise<void>;
  }
  export class DurableObject {
    constructor(ctx: unknown, env: unknown);
    protected ctx: { storage: Storage; waitUntil(p: Promise<unknown>): void };
    protected env: unknown;
  }
}
