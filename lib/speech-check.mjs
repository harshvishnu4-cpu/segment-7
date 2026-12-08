// The speech check, shared by the local server (tools/serve.mjs) and the hosted functions (api/*.js).
// One recording in (WAV, 16 kHz, mono), the words that were heard and how clearly each was said out.
// The key is read from the environment by the caller and is only ever sent to Azure Speech.
// Nothing is written to disk and nothing is logged.

export const MAX_AUDIO = 700_000; // 16 kHz mono 16-bit: about 21 seconds (the longest turn in the app is 15)

// ---------- who may use it, and how often ----------
// There are no accounts, so on a public address anyone who has the link can call the check.
// These limits keep one caller from running up the speech-service bill quickly. They are kept
// in memory, so they are per server instance and start again when it restarts: a brake, not a
// lock. The firm limits are a spending cap on the Azure resource and the host's own protection.
const WINDOW_MS = 60_000;
const hits = new Map(); // caller -> times of recent checks
let allHits = [];

/** env: SPEECH_MAX_PER_MINUTE (one caller, default 30) and SPEECH_MAX_PER_MINUTE_ALL (everyone, default 240). */
export function limits(env = {}) {
  const n = (v, d) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Math.floor(Number(v)) : d);
  return { perCaller: n(env.SPEECH_MAX_PER_MINUTE, 30), all: n(env.SPEECH_MAX_PER_MINUTE_ALL, 240) };
}

/** True when this caller may make one more check now (and counts it). caller: an IP address. */
export function allow(caller, { perCaller, all }, now = Date.now()) {
  const fresh = (list) => list.filter((t) => now - t < WINDOW_MS);
  allHits = fresh(allHits);
  const mine = fresh(hits.get(caller) || []);
  if (hits.size > 5000) hits.clear(); // never grows without end
  if (mine.length >= perCaller || allHits.length >= all) { hits.set(caller, mine); return false; }
  mine.push(now); allHits.push(now);
  hits.set(caller, mine);
  return true;
}
export function resetLimits() { hits.clear(); allHits = []; } // for the tests

/** Is this the sound format the app itself sends: WAV, PCM, one channel, 16 kHz, 16-bit? */
export function isAppWav(bytes) {
  if (bytes.length < 44 || bytes.toString('latin1', 0, 4) !== 'RIFF' || bytes.toString('latin1', 8, 12) !== 'WAVE' || bytes.toString('latin1', 12, 16) !== 'fmt ') return false;
  return bytes.readUInt16LE(20) === 1 && bytes.readUInt16LE(22) === 1 && bytes.readUInt32LE(24) === 16000 && bytes.readUInt16LE(34) === 16;
}

/** env: an object with AZURE_SPEECH_KEY, AZURE_SPEECH_REGION, AZURE_SPEECH_LANG (and, in tests only, AZURE_SPEECH_ENDPOINT). */
export function speechSettings(env = {}) {
  const key = env.AZURE_SPEECH_KEY || '';
  const region = env.AZURE_SPEECH_REGION || '';
  const endpoint = env.AZURE_SPEECH_ENDPOINT || (region ? `https://${region}.stt.speech.microsoft.com` : '');
  return { key, lang: env.AZURE_SPEECH_LANG || 'en-IN', endpoint, on: !!(key && endpoint) };
}

/** Only this app's own pages may use the check (not another site open in the same browser). */
export function sameOrigin({ site, origin, host }) {
  if (site) return site === 'same-origin';
  try { return !!origin && new URL(origin).host === host; } catch { return false; }
}

async function azure(cfg, wav, assess) {
  const headers = { 'Ocp-Apim-Subscription-Key': cfg.key, 'Content-Type': 'audio/wav; codecs=audio/pcm; samplerate=16000', Accept: 'application/json' };
  // No reference text: the learner's own words are assessed, word by word.
  if (assess) headers['Pronunciation-Assessment'] = Buffer.from(JSON.stringify({ ReferenceText: '', GradingSystem: 'HundredMark', Granularity: 'Word' })).toString('base64');
  const url = `${cfg.endpoint}/speech/recognition/conversation/cognitiveservices/v1?language=${encodeURIComponent(cfg.lang)}&format=detailed&profanity=masked`;
  const r = await fetch(url, { method: 'POST', headers, body: wav, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error('speech service answered ' + r.status);
  return r.json();
}

/**
 * wav: Buffer or Uint8Array. Resolves { code, body }: the HTTP status and the JSON to answer with.
 * body: { status: 'heard', text, words: [{ word, accuracy, error }] } | { status: 'silent', … } | { status: 'error' }
 */
export async function checkRecording(cfg, wav) {
  const bytes = Buffer.from(wav.buffer ?? wav, wav.byteOffset ?? 0, wav.byteLength ?? wav.length);
  if (bytes.length > MAX_AUDIO) return { code: 413, body: { status: 'error' } };
  if (!isAppWav(bytes)) return { code: 400, body: { status: 'error' } };
  try {
    // Two requests side by side: the plain one gives the better transcript, the other the clarity of each word.
    const [plain, assessed] = await Promise.all([azure(cfg, bytes, false), azure(cfg, bytes, true).catch(() => null)]);
    const text = (plain.NBest?.[0]?.Display || plain.DisplayText || '').trim();
    if (plain.RecognitionStatus !== 'Success' || !text) return { code: 200, body: { status: 'silent', text: '', words: [] } };
    const words = (assessed?.RecognitionStatus === 'Success' ? assessed.NBest?.[0]?.Words || [] : [])
      .map((w) => ({ word: String(w.Word || ''), accuracy: typeof w.AccuracyScore === 'number' ? w.AccuracyScore : null, error: w.ErrorType || null }));
    return { code: 200, body: { status: 'heard', text, words } };
  } catch {
    return { code: 502, body: { status: 'error' } }; // the app then asks the learner to type what was said
  }
}
