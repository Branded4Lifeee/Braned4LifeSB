// A number that counts up from nothing the first time it is shown, in the
// new look. It only changes the digits of the text Svelte already drew, so
// later updates still land, and it does nothing for anyone who asks for less motion.
import { newLook } from './preview';

export function countUp(node: HTMLElement) {
  const text = node.firstChild;
  if (!newLook || !(text instanceof Text) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const to = Number(text.data);
  if (!Number.isFinite(to) || to <= 0) return;
  const start = performance.now();
  const length = 900 + Math.min(600, to * 4);
  let frame = requestAnimationFrame(function step(now) {
    const t = Math.min(1, (now - start) / length);
    // Fast at first, settling at the end.
    const eased = 1 - Math.pow(1 - t, 4);
    if (text.data === String(to) || t < 1) text.data = String(Math.round(to * eased));
    if (t < 1) frame = requestAnimationFrame(step);
  });
  return { destroy: () => cancelAnimationFrame(frame) };
}
