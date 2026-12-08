// Hosted version (Vercel) of POST /api/speech-check: one recording in, the words that were heard out.
// The same code as the local server uses (lib/speech-check.mjs). Nothing is stored or logged here.
import { speechSettings, sameOrigin, checkRecording, allow, limits, MAX_AUDIO } from '../lib/speech-check.mjs';

export const config = { maxDuration: 30 };

const json = (code, body) => Response.json(body, { status: code, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });

export async function POST(request) {
  const cfg = speechSettings(process.env);
  if (!cfg.on) return json(404, { status: 'off' });
  const h = request.headers;
  if (!sameOrigin({ site: h.get('sec-fetch-site'), origin: h.get('origin'), host: h.get('x-forwarded-host') || h.get('host') || new URL(request.url).host })) return json(403, { status: 'error' });
  if (!/^audio\/wav\b/i.test(h.get('content-type') || '')) return json(415, { status: 'error' });
  if (Number(h.get('content-length') || 0) > MAX_AUDIO) return json(413, { status: 'error' });
  // the caller's address as the host reports it (Vercel sets this header itself; a caller cannot choose it)
  const caller = (h.get('x-real-ip') || (h.get('x-forwarded-for') || '').split(',')[0] || 'unknown').trim();
  if (!allow(caller, limits(process.env))) return json(429, { status: 'error' });
  const { code, body } = await checkRecording(cfg, new Uint8Array(await request.arrayBuffer()));
  return json(code, body);
}
