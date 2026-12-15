// The new look, before everyone gets it: open the site once with ?look=new to
// try it on this device, and ?look=old to go back. Kept in this browser only.
const KEY = 'b4l.look';

function read(): boolean {
  try {
    const asked = new URLSearchParams(location.search).get('look');
    if (asked === 'new') localStorage.setItem(KEY, 'new');
    if (asked === 'old') localStorage.removeItem(KEY);
    if (asked) {
      const url = new URL(location.href);
      url.searchParams.delete('look');
      history.replaceState(history.state, '', url);
    }
    return localStorage.getItem(KEY) === 'new';
  } catch {
    return false;
  }
}

/** This device is trying the new look. */
export const newLook = read();
if (newLook) document.documentElement.dataset.look = 'new';
