// Turns a recording into the plain sound format the speech check accepts: WAV, one channel,
// 16 kHz, 16-bit. Done in the browser, so the local server never has to convert anything.

/** samples: Float32Array of -1..1 → ArrayBuffer holding a complete WAV file. */
export function encodeWav(samples, rate = 16000) {
  const buf = new ArrayBuffer(44 + samples.length * 2);
  const v = new DataView(buf);
  const text = (at, s) => { for (let i = 0; i < s.length; i++) v.setUint8(at + i, s.charCodeAt(i)); };
  text(0, 'RIFF'); v.setUint32(4, 36 + samples.length * 2, true); text(8, 'WAVE');
  text(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  text(36, 'data'); v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    v.setInt16(44 + i * 2, Math.round(s < 0 ? s * 0x8000 : s * 0x7FFF), true);
  }
  return buf;
}

/** A MediaRecorder blob (WebM, MP4 …) → a 16 kHz mono WAV blob. Browser only. */
export async function toWav16k(blob) {
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
  const ac = new AC();
  try {
    const decoded = await ac.decodeAudioData(await blob.arrayBuffer());
    const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(decoded.duration * 16000)), 16000);
    const src = off.createBufferSource();
    src.buffer = decoded; src.connect(off.destination); src.start();
    const out = await off.startRendering();
    return new Blob([encodeWav(out.getChannelData(0), 16000)], { type: 'audio/wav' });
  } finally { ac.close?.().catch(() => {}); }
}
