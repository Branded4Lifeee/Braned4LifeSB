// Going live on Radio Branded (onair.ts has the sound itself):
//   POST /StudyBible/api/station/golive/part/<code>   MP3 frames → { heard }
//   POST /StudyBible/api/station/golive/end/<code>
//   GET  /StudyBible/api/station/golive               { live } for anyone
// The owner:
//   POST /StudyBible/api/station/golive/invite        { name } → { code }, for a day
//   POST /StudyBible/api/station/golive/take          stops the host and the code
import { currentSession, fail, json, readBody, type D1Database } from './account';
import { rightSound, type OnAir } from './onair';
import { isAdmin, type AccessEnv } from './siege/access';

export interface GoLiveEnv extends AccessEnv { DB?: D1Database; ONAIR?: DurableObjectNamespace<OnAir> }
/** Without what is mixed up when read out: no 0, 1, i, l or o. */
const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789';
const CODE = /^[a-z2-9]{10}$/;
const MOST = 288 * 1500;

export const theHost = (env: GoLiveEnv) => env.ONAIR?.get(env.ONAIR.idFromName('radio-branded'));

export async function goLiveApi(request: Request, rest: string, env: GoLiveEnv, now = Date.now()): Promise<Response> {
  const air = theHost(env);
  if (!air || !env.DB) return fail('This is not on yet.', 503);
  const [a = '', code = ''] = rest.split('/').filter(Boolean);
  if (request.method === 'GET') return a ? fail('Not found.', 404) : json({ live: await air.now() });
  if (request.method !== 'POST') return fail('Not found.', 404);
  if (!request.headers.get('authorization') && request.headers.get('x-b4l') !== '1') return fail('Not allowed.', 403);
  if (a === 'part' && CODE.test(code)) {
    if (Number(request.headers.get('content-length') ?? 0) > MOST) return fail('Not allowed.', 413);
    const bytes = new Uint8Array(await request.arrayBuffer());
    if (bytes.length && !rightSound(bytes)) return fail('Not allowed.', 400);
    const heard = await air.part(code, bytes);
    return heard === null ? fail('This code does not work, or no longer.', 403) : json({ heard });
  }
  if (a === 'end' && CODE.test(code)) {
    await air.end(code);
    return json({ ok: true });
  }
  const session = await currentSession(env.DB, request, now);
  if (!session || !(await isAdmin(env.DB, env, session.user))) return fail('Not allowed.', 403);
  if (a === 'invite') {
    const name = String((await readBody(request))?.name ?? '').replace(/[^\P{C}]/gu, ' ').trim().slice(0, 40);
    if (!name) return fail('Something is missing. Fill in every line.', 400);
    const made = [...crypto.getRandomValues(new Uint8Array(10))].map((n) => LETTERS[n % LETTERS.length]).join('');
    await air.invite(made, name);
    return json({ code: made });
  }
  if (a === 'take') {
    await air.take();
    return json({ ok: true });
  }
  return fail('Not found.', 404);
}
