import { t } from './host';

/** Why Siege did not answer, in words for the page. */
export function siegeProblem(r: { status: number; data: any }): string {
  if (!r.status) return t('Siege needs a connection. Try again when you are online.');
  const why = r.data?.error;
  if (why === 'limit') return t('That is all of today’s questions. Siege is back tomorrow.');
  if (why === 'resting') return t('Siege is resting. Try again tomorrow.');
  if (why === 'soon') return t('This opens soon. It is still being tried out.');
  return t('Siege could not answer just now. Try again in a moment.');
}
