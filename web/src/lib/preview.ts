// The new look is on for everyone. Opening the site once with ?look=old keeps
// the old look on this device, and ?look=new brings the new one back.
const KEY = 'b4l.look';

function read(): boolean {
  try {
    const asked = new URLSearchParams(location.search).get('look');
    if (asked === 'old') localStorage.setItem(KEY, 'old');
    if (asked === 'new') localStorage.removeItem(KEY);
    if (asked) {
      const url = new URL(location.href);
      url.searchParams.delete('look');
      history.replaceState(history.state, '', url);
    }
    return localStorage.getItem(KEY) !== 'old';
  } catch {
    return true;
  }
}

/** This device shows the new look. */
export const newLook = read();
if (newLook) document.documentElement.dataset.look = 'new';
