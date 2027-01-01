/** A name as the end of an address: "1 Samuel" is 1-samuel. Used by the site's server too (worker/seo.ts). */
export const slug = (s: string) =>
  s
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
