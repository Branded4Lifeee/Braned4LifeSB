import { describe, expect, it } from 'vitest';
import { NOISE, quietMeter } from '../src/rooms/quiet';

const room = (hum: number, n: number) => Array.from({ length: n }, (_, i) => hum * (1 + 0.5 * Math.sin(i * 2.3)));
const noisy = (levels: number[], m = quietMeter()) => levels.map(m).filter((l) => l >= NOISE).length;

describe('the quiet meter', () => {
  it('calls a still room quiet, however strongly the phone hears it', () => {
    for (const hum of [0.0005, 0.004, 0.02, 0.08]) expect(noisy(room(hum, 150)), String(hum)).toBe(0);
  });
  it('is not fooled by a microphone that starts with silence', () => {
    expect(noisy([...Array(10).fill(0), ...room(0.02, 150)])).toBe(0);
    expect(noisy([...Array(4).fill(0.00001), ...room(0.02, 150)])).toBe(0);
  });
  it('gets used to a fan that comes on', () => {
    const m = quietMeter();
    noisy(room(0.002, 60), m);
    noisy(room(0.03, 100), m);
    expect(noisy(room(0.03, 60), m)).toBe(0);
  });
  it('still hears someone talking, for as long as they talk', () => {
    const m = quietMeter();
    noisy(room(0.004, 40), m);
    const talk = Array.from({ length: 150 }, (_, i) => (i % 6 === 5 ? 0.005 : 0.08));
    expect(noisy(talk, m)).toBeGreaterThan(100);
  });
});
