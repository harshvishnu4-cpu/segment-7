// The local server: static files, hidden files, and the optional speech check, against a
// stand-in speech service on this machine. No request leaves the computer in these tests.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SERVER = fileURLToPath(new URL('../../server.mjs', import.meta.url));
const wav = () => { const b = Buffer.alloc(44 + 3200); b.write('RIFF', 0, 'latin1'); b.write('WAVE', 8, 'latin1'); return b; };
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

const post = (base, body, headers = { 'Sec-Fetch-Site': 'same-origin' }) => fetch(base + '/api/speech/check', { method: 'POST', headers: { 'Content-Type': 'audio/wav', ...headers }, body });

test('no key: the speech check is off and the server makes no outbound request', async () => {
  const s = await start({ AZURE_SPEECH_KEY: '', AZURE_SPEECH_REGION: '', AZURE_SPEECH_ENDPOINT: fakeUrl });
  assert.match(s.banner, /speech check: off/);
  assert.deepEqual(await (await fetch(s.url + '/api/speech')).json(), { cloud: false });
  assert.equal((await post(s.url, wav())).status, 404);
  assert.equal(seen.length, 0);
});

test('with a key: static files still work, hidden files and the key are never served', async () => {
  const s = await start({ AZURE_SPEECH_KEY: 'test-key-123', AZURE_SPEECH_ENDPOINT: fakeUrl });
  assert.equal((await fetch(s.url + '/')).status, 200);
  assert.equal((await fetch(s.url + '/.env')).status, 404);
  assert.equal((await fetch(s.url + '/.vscode/settings.json')).status, 404);
  const status = await (await fetch(s.url + '/api/speech')).text();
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
  assert.equal((await post(s.url, Buffer.alloc(1_600_000, 1))).status, 413, 'recordings that are too long are refused');
  assert.equal((await fetch(s.url + '/api/speech/check')).status, 405);
  assert.equal(seen.length, 0, 'nothing was passed on for refused requests');
});
