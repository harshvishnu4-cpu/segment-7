// The local server: static files, hidden files, and the optional speech check, against a
// stand-in speech service on this machine. No request leaves the computer in these tests.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SERVER = fileURLToPath(new URL('../../tools/serve.mjs', import.meta.url));
import { encodeWav } from '../../js/core/wav.js';
import { allow, limits, resetLimits, isAppWav } from '../../lib/speech-check.mjs';
const wav = () => Buffer.from(encodeWav(new Float32Array(1600), 16000)); // 0.1 s, the format the app sends
const seen = []; // what the stand-in service received
let fake, fakeUrl, mode = 'ok';
const servers = [];

function start(env) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [SERVER], { env: { PATH: process.env.PATH, PORT: '0', ...env }, stdio: ['ignore', 'pipe', 'inherit'] });
    servers.push(child);
    child.stdout.on('data', (d) => { const m = /localhost:(\d+)/.exec(String(d)); if (m) resolve({ url: `http://localhost:${m[1]}`, banner: String(d) }); });
    child.on('exit', () => reject(new Error('server stopped')));
  });
}

before(async () => {
  fake = createServer((req, res) => {
    const parts = [];
    req.on('data', (c) => parts.push(c));
    req.on('end', () => {
      const assess = req.headers['pronunciation-assessment'];
      seen.push({ url: req.url, key: req.headers['ocp-apim-subscription-key'], type: req.headers['content-type'], assess: assess ? JSON.parse(Buffer.from(assess, 'base64').toString()) : null, size: Buffer.concat(parts).length });
      if (mode === 'down') { res.writeHead(500).end(); return; }
      const body = mode === 'silent' ? { RecognitionStatus: 'InitialSilenceTimeout' }
        : assess ? { RecognitionStatus: 'Success', NBest: [{ Display: 'ignored', Words: [{ Word: 'sorry', AccuracyScore: 91, ErrorType: 'None' }, { Word: 'slowly', AccuracyScore: 48, ErrorType: 'Mispronunciation' }] }] }
          : { RecognitionStatus: 'Success', DisplayText: 'Sorry, slowly?', NBest: [{ Display: 'Sorry, slowly?' }] };
      res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(body));
    });
  });
  await new Promise((r) => fake.listen(0, '127.0.0.1', r));
  fakeUrl = `http://127.0.0.1:${fake.address().port}`;
});
after(() => { fake.close(); for (const s of servers) s.kill(); });

const post = (base, body, headers = { 'Sec-Fetch-Site': 'same-origin' }) => fetch(base + '/api/speech-check', { method: 'POST', headers: { 'Content-Type': 'audio/wav', ...headers }, body });

test('no key: the speech check is off and the server makes no outbound request', async () => {
  const s = await start({ AZURE_SPEECH_KEY: '', AZURE_SPEECH_REGION: '', AZURE_SPEECH_ENDPOINT: fakeUrl });
  assert.match(s.banner, /speech check: off/);
  assert.deepEqual(await (await fetch(s.url + '/api/speech-status')).json(), { cloud: false });
  assert.equal((await post(s.url, wav())).status, 404);
  assert.equal(seen.length, 0);
});

test('with a key: static files still work, hidden files and the key are never served', async () => {
  const s = await start({ AZURE_SPEECH_KEY: 'test-key-123', AZURE_SPEECH_ENDPOINT: fakeUrl });
  assert.equal((await fetch(s.url + '/')).status, 200);
  assert.equal((await fetch(s.url + '/.env')).status, 404);
  assert.equal((await fetch(s.url + '/.vscode/settings.json')).status, 404);
  const status = await (await fetch(s.url + '/api/speech-status')).text();
  assert.equal(status, '{"cloud":true}');
  assert.ok(!s.banner.includes('test-key-123'), 'the key is not printed');
});

test('speech check: the recording is passed on, and words come back with their clarity', async () => {
  const s = await start({ AZURE_SPEECH_KEY: 'test-key-123', AZURE_SPEECH_ENDPOINT: fakeUrl });
  seen.length = 0; mode = 'ok';
  const r = await post(s.url, wav());
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { status: 'heard', text: 'Sorry, slowly?', words: [{ word: 'sorry', accuracy: 91, error: 'None' }, { word: 'slowly', accuracy: 48, error: 'Mispronunciation' }] });
  assert.equal(seen.length, 2, 'one plain request and one with word values');
  for (const q of seen) {
    assert.equal(q.key, 'test-key-123');
    assert.equal(q.size, 44 + 3200);
    assert.match(q.url, /language=en-IN/);
    assert.match(q.type, /audio\/wav/);
  }
  assert.deepEqual(seen.map((q) => !!q.assess).sort(), [false, true]);
  assert.equal(seen.find((q) => q.assess).assess.ReferenceText, '', 'no reference sentence: the learner may say it in their own words');
});

test('speech check: silence, a service that is down, and requests that are refused', async () => {
  const s = await start({ AZURE_SPEECH_KEY: 'test-key-123', AZURE_SPEECH_ENDPOINT: fakeUrl });
  mode = 'silent';
  assert.deepEqual(await (await post(s.url, wav())).json(), { status: 'silent', text: '', words: [] });
  mode = 'down';
  const down = await post(s.url, wav());
  assert.equal(down.status, 502);
  assert.deepEqual(await down.json(), { status: 'error' });
  mode = 'ok'; seen.length = 0;
  assert.equal((await post(s.url, wav(), { 'Sec-Fetch-Site': 'cross-site' })).status, 403, 'another site cannot use the check');
  assert.equal((await post(s.url, wav(), { Origin: 'https://example.com' })).status, 403);
  assert.equal((await post(s.url, Buffer.from('not audio'))).status, 400);
  assert.equal((await post(s.url, wav(), { 'Sec-Fetch-Site': 'same-origin', 'Content-Type': 'application/json' })).status, 415, 'only the app\'s sound format');
  const stereo = wav(); stereo.writeUInt16LE(2, 22);
  assert.equal((await post(s.url, stereo)).status, 400, 'not the format the app sends');
  assert.equal((await post(s.url, Buffer.alloc(800_000, 1))).status, 413, 'recordings that are too long are refused');
  assert.equal((await fetch(s.url + '/api/speech-check')).status, 405);
  assert.equal(seen.length, 0, 'nothing was passed on for refused requests');
});

// ---------- the hosted functions (api/*.js, used on Vercel instead of tools/serve.mjs) ----------
const withEnv = async (env, fn) => {
  const names = ['AZURE_SPEECH_KEY', 'AZURE_SPEECH_REGION', 'AZURE_SPEECH_LANG', 'AZURE_SPEECH_ENDPOINT'];
  const before = Object.fromEntries(names.map((n) => [n, process.env[n]]));
  for (const n of names) { if (env[n] === undefined) delete process.env[n]; else process.env[n] = env[n]; }
  try { return await fn(); } finally { for (const n of names) { if (before[n] === undefined) delete process.env[n]; else process.env[n] = before[n]; } }
};
const hosted = (body, headers = { 'sec-fetch-site': 'same-origin' }) => new Request('https://example.test/api/speech-check', { method: 'POST', headers: { 'content-type': 'audio/wav', ...headers }, body });

test('hosted functions: off without a key in the environment, and the key is never in an answer', async () => {
  const { GET } = await import('../../api/speech-status.js');
  const { POST } = await import('../../api/speech-check.js');
  await withEnv({}, async () => {
    assert.deepEqual(await (await GET()).json(), { cloud: false });
    assert.equal((await POST(hosted(wav()))).status, 404);
  });
  await withEnv({ AZURE_SPEECH_KEY: 'hosted-key-9', AZURE_SPEECH_ENDPOINT: fakeUrl }, async () => {
    const r = await GET();
    assert.equal(await r.text(), '{"cloud":true}');
    assert.equal(r.headers.get('cache-control'), 'no-store');
  });
});

test('hosted functions: the same check as the local server, with the same refusals', async () => {
  const { POST } = await import('../../api/speech-check.js');
  await withEnv({ AZURE_SPEECH_KEY: 'hosted-key-9', AZURE_SPEECH_ENDPOINT: fakeUrl }, async () => {
    seen.length = 0; mode = 'ok';
    const r = await POST(hosted(wav()));
    assert.equal(r.status, 200);
    assert.deepEqual(await r.json(), { status: 'heard', text: 'Sorry, slowly?', words: [{ word: 'sorry', accuracy: 91, error: 'None' }, { word: 'slowly', accuracy: 48, error: 'Mispronunciation' }] });
    assert.equal(seen.length, 2);
    assert.ok(seen.every((q) => q.key === 'hosted-key-9' && q.size === 44 + 3200));
    mode = 'silent';
    assert.deepEqual(await (await POST(hosted(wav()))).json(), { status: 'silent', text: '', words: [] });
    mode = 'down';
    assert.equal((await POST(hosted(wav()))).status, 502);
    mode = 'ok'; seen.length = 0;
    assert.equal((await POST(hosted(wav(), { 'sec-fetch-site': 'cross-site' }))).status, 403);
    assert.equal((await POST(hosted(wav(), { origin: 'https://other.example' }))).status, 403);
    assert.equal((await POST(hosted(wav(), { origin: 'https://example.test', host: 'example.test' }))).status, 200, 'same host without Sec-Fetch-Site is allowed');
    seen.length = 0;
    assert.equal((await POST(hosted(Buffer.from('not audio')))).status, 400);
    assert.equal((await POST(hosted(Buffer.alloc(800_000, 1)))).status, 413);
    assert.equal(seen.length, 0, 'nothing was passed on for refused requests');
  });
});

test('limits: one caller cannot make more than the allowed number of checks a minute', () => {
  resetLimits();
  const cap = { perCaller: 3, all: 5 };
  const t = 1_000_000;
  assert.deepEqual([1, 2, 3, 4].map(() => allow('a', cap, t)), [true, true, true, false]);
  assert.equal(allow('b', cap, t), true, 'another caller is not affected');
  assert.equal(allow('b', cap, t), true);
  assert.equal(allow('c', cap, t), false, 'the limit for everyone together');
  assert.equal(allow('a', cap, t + 61_000), true, 'a minute later the caller may go on');
  assert.deepEqual(limits({}), { perCaller: 30, all: 240 });
  assert.deepEqual(limits({ SPEECH_MAX_PER_MINUTE: '5', SPEECH_MAX_PER_MINUTE_ALL: 'x' }), { perCaller: 5, all: 240 });
  resetLimits();
});

test('limits on the hosted function: the 31st check in a minute from one address is refused, and nothing is passed on', async () => {
  const { POST } = await import('../../api/speech-check.js');
  resetLimits();
  await withEnv({ AZURE_SPEECH_KEY: 'hosted-key-9', AZURE_SPEECH_ENDPOINT: fakeUrl }, async () => {
    mode = 'ok';
    const from = (ip) => hosted(wav(), { 'sec-fetch-site': 'same-origin', 'x-forwarded-for': ip });
    process.env.SPEECH_MAX_PER_MINUTE = '2';
    try {
      assert.deepEqual([(await POST(from('203.0.113.5'))).status, (await POST(from('203.0.113.5'))).status], [200, 200]);
      seen.length = 0;
      assert.equal((await POST(from('203.0.113.5'))).status, 429);
      assert.equal(seen.length, 0);
      assert.equal((await POST(from('203.0.113.6'))).status, 200, 'a different address still works');
    } finally { delete process.env.SPEECH_MAX_PER_MINUTE; }
  });
  resetLimits();
});

test('sound format: only what the app sends is accepted', () => {
  assert.equal(isAppWav(wav()), true);
  const rate = wav(); rate.writeUInt32LE(44100, 24);
  assert.equal(isAppWav(rate), false);
  assert.equal(isAppWav(Buffer.from('RIFFxxxxWAVE')), false);
});
