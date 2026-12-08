#!/usr/bin/env node
// Minimal static file server for local use (localhost counts as a secure context, which the
// microphone needs). Requests are not logged.
//
// Optional speech check. If an Azure Speech key is configured (in the environment or in a .env
// file beside this script: AZURE_SPEECH_KEY, AZURE_SPEECH_REGION), the app can send a learner's
// recording to POST /api/speech/check. This server passes it to Azure Speech and returns the
// words that were heard and how clearly each one was said. The key stays on this machine: it
// is never sent to the browser, and files whose names start with a dot are never served.
// The recording and the result are not written to disk and not logged. Without a key there are
// no outbound connections at all and the app works as before (everything on the device).
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('.', import.meta.url));
const PORT = Number(process.env.PORT ?? process.argv[2] ?? 8080); // 0: any free port (the tests)
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.md': 'text/plain; charset=utf-8' };

// ---------- optional speech check ----------
/** Settings: the environment wins (also when set to nothing), then the .env file. */
function settings() {
  const file = {};
  try {
    for (const row of readFileSync(join(ROOT, '.env'), 'utf8').split(/\r?\n/)) {
      const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(row);
      if (m) file[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
    }
  } catch { /* no .env file */ }
  const get = (name, fallback = '') => (name in process.env ? process.env[name] : file[name] ?? fallback);
  const region = get('AZURE_SPEECH_REGION');
  return {
    key: get('AZURE_SPEECH_KEY'), region, lang: get('AZURE_SPEECH_LANG', 'en-IN'),
    // only the tests set this, to point at a stand-in service on this machine
    endpoint: get('AZURE_SPEECH_ENDPOINT') || (region ? `https://${region}.stt.speech.microsoft.com` : ''),
  };
}
const SPEECH = settings();
const CLOUD = !!(SPEECH.key && SPEECH.endpoint);
const MAX_AUDIO = 1_500_000; // 16 kHz mono 16-bit: about 45 seconds
const json = (res, code, body) => res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }).end(JSON.stringify(body));

/** Only this app's own pages may use the speech check (not another site open in the same browser). */
function sameOrigin(req) {
  const site = req.headers['sec-fetch-site'];
  if (site) return site === 'same-origin';
  const origin = req.headers.origin;
  try { return !!origin && new URL(origin).host === req.headers.host; } catch { return false; }
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const parts = []; let size = 0;
    // Past the limit the rest is read and thrown away, so that the answer (413) can still be sent.
    req.on('data', (c) => { size += c.length; if (size > limit) parts.length = 0; else parts.push(c); });
    req.on('end', () => (size > limit ? reject(new Error('too large')) : resolve(Buffer.concat(parts))));
    req.on('error', reject);
  });
}

async function azure(wav, assess) {
  const headers = { 'Ocp-Apim-Subscription-Key': SPEECH.key, 'Content-Type': 'audio/wav; codecs=audio/pcm; samplerate=16000', Accept: 'application/json' };
  // No reference text: the learner's own words are assessed, word by word.
  if (assess) headers['Pronunciation-Assessment'] = Buffer.from(JSON.stringify({ ReferenceText: '', GradingSystem: 'HundredMark', Granularity: 'Word' })).toString('base64');
  const url = `${SPEECH.endpoint}/speech/recognition/conversation/cognitiveservices/v1?language=${encodeURIComponent(SPEECH.lang)}&format=detailed&profanity=masked`;
  const r = await fetch(url, { method: 'POST', headers, body: wav, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error('speech service answered ' + r.status);
  return r.json();
}

/** One recording in, { status: 'heard'|'silent', text, words: [{ word, accuracy, error }] } out. */
async function speechCheck(req, res) {
  if (!CLOUD) return json(res, 404, { status: 'off' });
  if (!sameOrigin(req)) return json(res, 403, { status: 'error' });
  let wav;
  try { wav = await readBody(req, MAX_AUDIO); } catch { return json(res, 413, { status: 'error' }); }
  if (wav.length < 44 || wav.toString('latin1', 0, 4) !== 'RIFF') return json(res, 400, { status: 'error' });
  try {
    // Two requests side by side: the plain one gives the better transcript, the other the clarity of each word.
    const [plain, assessed] = await Promise.all([azure(wav, false), azure(wav, true).catch(() => null)]);
    const best = plain.NBest?.[0];
    const text = (best?.Display || plain.DisplayText || '').trim();
    if (plain.RecognitionStatus !== 'Success' || !text) return json(res, 200, { status: 'silent', text: '', words: [] });
    const words = (assessed?.RecognitionStatus === 'Success' ? assessed.NBest?.[0]?.Words || [] : [])
      .map((w) => ({ word: String(w.Word || ''), accuracy: typeof w.AccuracyScore === 'number' ? w.AccuracyScore : null, error: w.ErrorType || null }));
    return json(res, 200, { status: 'heard', text, words });
  } catch {
    return json(res, 502, { status: 'error' }); // the app then asks the learner to type what was said
  }
}

createServer(async (req, res) => {
  try {
    let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (path === '/api/speech') return json(res, 200, { cloud: CLOUD });
    if (path === '/api/speech/check') return req.method === 'POST' ? await speechCheck(req, res) : json(res, 405, { status: 'error' });
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end(); return; }
    if (path.split('/').some((part) => part.startsWith('.'))) throw new Error('hidden files are not served');
    if (path.endsWith('/')) path += 'index.html';
    const file = normalize(join(ROOT, path));
    if (!file.startsWith(ROOT.endsWith(sep) ? ROOT : ROOT + sep)) { res.writeHead(403).end('Forbidden'); return; }
    const info = await stat(file);
    if (!info.isFile()) throw new Error('not a file');
    const body = await readFile(file);
    const headers = { 'Content-Type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream', 'Content-Length': body.length, 'Cache-Control': 'no-cache', 'Accept-Ranges': 'bytes' };
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (range) { // audio seeking
      const start = range[1] ? Number(range[1]) : 0;
      const end = range[2] ? Math.min(Number(range[2]), body.length - 1) : body.length - 1;
      res.writeHead(206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${body.length}`, 'Content-Length': end - start + 1 });
      res.end(body.subarray(start, end + 1));
      return;
    }
    res.writeHead(200, headers).end(body);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
  }
}).listen(PORT, '127.0.0.1', function started() { console.log(`Segment 7 is running at http://localhost:${this.address().port}/ (speech check: ${CLOUD ? 'Azure Speech, ' + SPEECH.lang : 'off, everything stays on the device'})`); });
