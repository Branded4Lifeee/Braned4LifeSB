// When the battery runs low, the page keeps still and goes true black, which
// costs a phone's screen the least. Only some browsers say how full it is.
import type { Theme } from './themes';

export const power = $state({ low: false });

interface Battery extends EventTarget {
  level: number;
  charging: boolean;
}
export function watchPower() {
  const ask = (navigator as { getBattery?: () => Promise<Battery> }).getBattery;
  void ask?.call(navigator).then((b) => {
    const look = () => (power.low = !b.charging && b.level <= 0.2);
    look();
    b.addEventListener('levelchange', look);
    b.addEventListener('chargingchange', look);
  }).catch(() => {});
}
export const thrifty = (t: Theme): Theme => (t.dark ? { ...t, base: '#000000', surface: '#080808', raised: '#101010' } : t);
