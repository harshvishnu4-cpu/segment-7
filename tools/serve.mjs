#!/usr/bin/env node
// Minimal static file server for local use (localhost counts as a secure context, which the
// microphone needs). Requests are not logged.
//
// Optional speech check. If an Azure Speech key is configured (in the environment or in a .env
// file in the project folder: AZURE_SPEECH_KEY, AZURE_SPEECH_REGION), the app can send a learner's
// recording to POST /api/speech-check. This server passes it to Azure Speech and returns the
// words that were heard and how clearly each one was said. The key stays on this machine: it
// is never sent to the browser, and files whose names start with a dot are never served.
// The recording and the result are not written to disk and not logged. Without a key there are
// no outbound connections at all and the app works as before (everything on the device).
// On Vercel this file does not run: api/speech-status.js and api/speech-check.js do the same job there.
//
// Why it lives in tools/ and is not called server.mjs: Vercel treats a file named server.* in the
// project root as the whole application and sends every request to it, so the site's own files
// (js/, css/, assets/) were never served there. Do not move it back to the root under that name.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { speechSettings, sameOrigin, checkRecording, allow, limits, MAX_AUDIO } from '../lib/speech-check.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url)); // the project folder (this file is in tools/)
const PORT = Number(process.env.PORT ?? process.argv[2] ?? 8080); // 0: any free port (the tests)
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.md': 'text/plain; charset=utf-8' };

// ---------- optional speech check (the checking itself is in lib/speech-check.mjs) ----------
/** Settings: the environment wins (also when set to nothing), then the .env file. */
function settings() {
  const file = {};
  try {
    for (const row of readFileSync(join(ROOT, '.env'), 'utf8').split(/\r?\n/)) {
      const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(row);
      if (m) file[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
    }
  } catch { /* no .env file */ }
  const names = ['AZURE_SPEECH_KEY', 'AZURE_SPEECH_REGION', 'AZURE_SPEECH_LANG', 'AZURE_SPEECH_ENDPOINT'];
  return speechSettings(Object.fromEntries(names.map((n) => [n, n in process.env ? process.env[n] : file[n]])));
}
const SPEECH = settings();
const CLOUD = SPEECH.on;
const json = (res, code, body) => res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }).end(JSON.stringify(body));

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const parts = []; let size = 0;
    // Past the limit the rest is read and thrown away, so that the answer (413) can still be sent.
    req.on('data', (c) => { size += c.length; if (size > limit) parts.length = 0; else parts.push(c); });
    req.on('end', () => (size > limit ? reject(new Error('too large')) : resolve(Buffer.concat(parts))));
    req.on('error', reject);
  });
}

async function speechCheck(req, res) {
  if (!CLOUD) return json(res, 404, { status: 'off' });
  if (!sameOrigin({ site: req.headers['sec-fetch-site'], origin: req.headers.origin, host: req.headers.host })) return json(res, 403, { status: 'error' });
  if (!/^audio\/wav\b/i.test(req.headers['content-type'] || '')) return json(res, 415, { status: 'error' });
  let wav;
  try { wav = await readBody(req, MAX_AUDIO); } catch { return json(res, 413, { status: 'error' }); }
  if (!allow(req.socket.remoteAddress || 'local', limits(process.env))) return json(res, 429, { status: 'error' });
  const { code, body } = await checkRecording(SPEECH, wav);
  return json(res, code, body);
}

createServer(async (req, res) => {
  try {
    let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (path === '/api/speech-status') return json(res, 200, { cloud: CLOUD });
    if (path === '/api/speech-check') return req.method === 'POST' ? await speechCheck(req, res) : json(res, 405, { status: 'error' });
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
