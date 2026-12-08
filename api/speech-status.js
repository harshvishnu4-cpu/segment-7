// Hosted version (Vercel) of GET /api/speech-status: is the speech check switched on?
// It is on when AZURE_SPEECH_KEY and AZURE_SPEECH_REGION are set in the project's environment
// variables. The key itself is never sent to the browser.
import { speechSettings } from '../lib/speech-check.mjs';

export function GET() {
  return Response.json({ cloud: speechSettings(process.env).on }, { headers: { 'Cache-Control': 'no-store' } });
}
