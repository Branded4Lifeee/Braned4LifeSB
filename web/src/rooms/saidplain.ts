/** Words without the marks of a list or a heading, one thing to a line. */
export const plain = (s: string) => s.replace(/^[#>*\-•\s]+/gm, '').replace(/[*_`]/g, '').replace(/\n{3,}/g, '\n\n').trim();
