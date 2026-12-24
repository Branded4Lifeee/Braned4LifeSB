// The short address on a tap card: branded4life.net/t/JHN.3.16 opens the verse
// (web/src/rooms/pages/Tap.svelte). Short, because the smallest tags hold
// little more than a line. With the app on the phone, the app opens instead.
const AT = /^([1-3]?[A-Z]{2,3})\.(\d{1,3})(?:\.(\d{1,3}))?(?:-\d{1,3})?$/;

export function tap(request: Request, rest: string): Response {
  const m = AT.exec(decodeURIComponent(rest).replace(/\/$/, '').toUpperCase());
  const to = m ? `read/${m[1].toLowerCase()}/${Number(m[2])}${m[3] ? `/${Number(m[3])}` : ''}` : 'today';
  return new Response(null, { status: 302, headers: { location: new URL(`/StudyBible/${to}`, request.url).toString(), 'cache-control': 'public, max-age=3600' } });
}
