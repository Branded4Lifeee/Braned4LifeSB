// Siege, the Bible teacher built into the site and app (notes/SIEGE.md): its
// routes under /StudyBible/api/siege/. This first part only reports whether
// the Bible database it reads is in place.
import { books, type Db } from './tools';

export interface SiegeEnv {
  /** Siege's read-only Bible database (tool/build_siege_db.py); missing until the Website workflow has loaded it. */
  BIBLE?: D1Database;
}

export async function siege(request: Request, path: string, env: SiegeEnv): Promise<Response> {
  if (path === '/status' && request.method === 'GET') {
    if (!env.BIBLE) return Response.json({ bible: false });
    try {
      const list = await books(env.BIBLE as unknown as Db);
      return Response.json({ bible: list.length > 0, books: list.length });
    } catch {
      return Response.json({ bible: false });
    }
  }
  return new Response('Not found', { status: 404 });
}
