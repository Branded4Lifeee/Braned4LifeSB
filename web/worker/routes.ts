// The app's own addresses. Each opens the app's page, which shows the right view.
const PAGES = ['mine', 'search', 'plans', 'guide', 'prayer', 'feasts', 'light', 'paths', 'memory', 'connections', 'glance', 'maps', 'timeline', 'charts', 'about', 'privacy', 'terms', 'study', 'kinds', 'compare', 'retold', 'variants', 'quotes', 'guides', 'topics', 'dictionary', 'articles', 'connect', 'learn', 'aramaic', 'library', 'shelf', 'stories', 'prayerbook', 'group', 'sermons', 'journal', 'recap', 'notebook', 'radio', 'packs', 'studies', 'settings', 'explore', 'together', 'messages', 'now', 'discover', 'listen', 'page', 'games', 'live', 'world', 'life', 'home', 'daily', 'sight', 'make', 'sober', 'heart', 'dads', 'easy', 'giveout', 'wear', 'parish', 'tongues', 'riders', 'giveback', 'onair', 'church', 'gallery', 'devotional'];
const NESTED = ['today', 'read', 'mine', 'settings', 'plans', 'paths', 'maps', 'charts', 'kinds', 'compare', 'retold', 'guides', 'topics', 'dictionary', 'articles', 'learn', 'aramaic', 'stories', 'prayerbook', 'group', 'sermons', 'journal', 'recap', 'notebook', 'radio', 'shared', 'packs', 'studies', 'explore', 'messages', 'now', 'discover', 'listen', 'page', 'games', 'live', 'world', 'life', 'home', 'daily', 'sight', 'make', 'sober', 'heart', 'dads', 'easy', 'giveout', 'wear', 'parish', 'tongues', 'riders', 'giveback', 'onair', 'church', 'gallery', 'devotional'];
export function isAppPage(path: string): boolean {
  const APP = '/StudyBible/';
  if (!path.startsWith(APP)) return false;
  const rest = path.slice(APP.length);
  return PAGES.includes(rest) || NESTED.some((p) => rest.startsWith(`${p}/`));
}

