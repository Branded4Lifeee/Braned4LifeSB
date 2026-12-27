// Recordings as plain WAV, for the ears on the server. Nothing here asks the
// network for anything: the rooms use it as well (src/rooms/pages/Teach.svelte).

/** The recording as a plain 16,000 a second WAV: every browser records its own kind of file, and this one is read everywhere. */
export async function toWav(sound: Blob): Promise<Blob> {
  const rate = 16_000;
  const heard = await new OfflineAudioContext(1, 1, rate).decodeAudioData(await sound.arrayBuffer());
  const mix = new OfflineAudioContext(1, Math.max(1, Math.ceil(heard.duration * rate)), rate);
  const node = mix.createBufferSource();
  node.buffer = heard;
  node.connect(mix.destination);
  node.start();
  return wav((await mix.startRendering()).getChannelData(0), rate);
}

export function wav(samples: Float32Array, rate: number, sides = 1): Blob {
  const v = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const text = (at: number, s: string) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  v.setUint32(4, 36 + samples.length * 2, true);
  text(8, 'WAVEfmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, sides, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2 * sides, true);
  v.setUint16(32, 2 * sides, true);
  v.setUint16(34, 16, true);
  text(36, 'data');
  v.setUint32(40, samples.length * 2, true);
  samples.forEach((x, i) => v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x)) * 32767, true));
  return new Blob([v.buffer], { type: 'audio/wav' });
}
