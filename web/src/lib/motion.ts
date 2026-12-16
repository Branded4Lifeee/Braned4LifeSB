// Whether to keep still: the system asks for less motion, or calm motion is on
// in Accessibility (settings.svelte.ts sets html[data-calm]).
export const calm = () =>
  (typeof document !== 'undefined' && document.documentElement.dataset.calm === '1') ||
  (typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches);
