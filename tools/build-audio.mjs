#!/usr/bin/env node
// DEVELOPMENT FALLBACK AUDIO.
// No narration, dialogue or sound effects were supplied with the artwork. This script renders
// every line in js/content/clips.js with the macOS `say` text-to-speech engine (Indian English
// voices where installed) and encodes it to MP3 with ffmpeg. The output is a stand-in for the
// recorded audio the curriculum requires; it is labelled as such in assets/manifest.json.
//
// Usage: node tools/build-audio.mjs [--force]
import { execFileSync } from 'node:child_process';
import { mkdirSync, existsSync, writeFileSync, rmSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CLIPS } from '../js/content/clips.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'assets', 'audio');
const FORCE = process.argv.includes('--force');
mkdirSync(OUT, { recursive: true });
const TMP = mkdtempSync(join(tmpdir(), 'seg7-tts-'));

// voice = macOS voice name; pitch = resampling factor applied after synthesis so that several
// characters can share one installed voice and still sound different.
export const VOICES = {
  narrator: { voice: 'Tara', pitch: 1.0, rate: 160 },
  ananya: { voice: 'Tara', pitch: 1.08, rate: 165 },
  meera: { voice: 'Lekha', pitch: 1.03, rate: 165 },
  sana: { voice: 'Tara', pitch: 1.15, rate: 172 },
  chemist: { voice: 'Aman', pitch: 0.88, rate: 165 }, // drawn as a man: a male voice since the review of 10 December 2026
  bankclerk: { voice: 'Tara', pitch: 0.93, rate: 165 },
  receptionist: { voice: 'Lekha', pitch: 1.08, rate: 160 },
  neighbour: { voice: 'Lekha', pitch: 0.88, rate: 148 },
  shopkeeper: { voice: 'Tara', pitch: 0.9, rate: 165 },
  conductor: { voice: 'Rishi', pitch: 1.0, rate: 170 },
  enquiry: { voice: 'Aman', pitch: 0.95, rate: 165 },
  supervisor: { voice: 'Rishi', pitch: 0.9, rate: 165 },
  delivery: { voice: 'Aman', pitch: 1.04, rate: 168 },
  autodriver: { voice: 'Rishi', pitch: 1.08, rate: 165 },
};
const STYLE = { normal: 1, fast: 1.5, slow: 0.72 };

const run = (cmd, args) => execFileSync(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
const ff = (...args) => run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args]);
const fileOf = (id) => id.replace(/[^a-z0-9.-]/gi, '_') + '.mp3';

function synth(who, text, style, outAiff) {
  const v = VOICES[who];
  if (!v) throw new Error('No voice for ' + who);
  const rate = Math.round(v.rate * (STYLE[style || 'normal']));
  // Straight quotes read more reliably than typographic ones; slow lines get a longer pause
  // between sentences so each chunk is easy to catch.
  let spoken = text.replace(/[‘’]/g, "'").replace(/[“”]/g, '"');
  if (style === 'slow') spoken = spoken.replace(/([.!?])\s+/g, '$1 [[slnc 550]] ').replace(/,\s+/g, ', [[slnc 250]] ');
  run('say', ['-v', v.voice, '-r', String(rate), '-o', outAiff, spoken]);
  return v;
}

function pitchFilter(p) {
  return p === 1 ? 'aresample=44100' : `asetrate=22050*${p},aresample=44100,atempo=${(1 / p).toFixed(4)}`;
}

function encode(inputs, filter, outMp3) {
  const args = [];
  for (const i of inputs) args.push('-i', i);
  ff(...args, '-filter_complex', filter, '-map', '[out]', '-ac', '1', '-ar', '44100', '-b:a', '80k', outMp3);
}

function duration(file) {
  const out = run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]);
  return Math.round(parseFloat(String(out)) * 1000) / 1000;
}

const index = {};
let made = 0;
for (const [id, clip] of Object.entries(CLIPS)) {
  const out = join(OUT, fileOf(id));
  const v = VOICES[clip.who];
  if (FORCE || !existsSync(out)) {
    if (clip.compose) {
      // Three parts; a scooter horn is mixed over the middle part so its words cannot be heard.
      const parts = ['before', 'masked', 'after'].map((k, i) => {
        const a = join(TMP, `c${i}.aiff`);
        synth(clip.who, clip.compose[k], clip.style, a);
        return a;
      });
      const maskDur = duration(parts[1]) + 0.25;
      const horn = `sine=f=415:d=${maskDur},volume=0.9[h1];sine=f=523:d=${maskDur},volume=0.7[h2];sine=f=830:d=${maskDur},volume=0.35[h3];[h1][h2][h3]amix=inputs=3:normalize=0,tremolo=f=28:d=0.5,afade=t=in:d=0.04,afade=t=out:st=${(maskDur - 0.08).toFixed(2)}:d=0.08,aresample=44100[horn]`;
      const pf = pitchFilter(v.pitch);
      const filter = `[0:a]${pf}[a];[1:a]${pf},volume=0.03,apad=pad_dur=0.25[m];${horn};[m][horn]amix=inputs=2:normalize=0:duration=shortest[mh];[2:a]${pf}[c];[a][mh][c]concat=n=3:v=0:a=1,loudnorm=I=-18:TP=-2[out]`;
      encode(parts, filter, out);
    } else {
      const a = join(TMP, 'line.aiff');
      synth(clip.who, clip.text, clip.style, a);
      encode([a], `[0:a]${pitchFilter(v.pitch)},loudnorm=I=-18:TP=-2,apad=pad_dur=0.15[out]`, out);
    }
    made++;
  }
  index[id] = { file: fileOf(id), duration: duration(out), voice: v.voice };
}

// Sound effects (synthesised tones, development fallback).
const sfx = {
  'sfx.ring': ['-f', 'lavfi', '-i', 'sine=f=440:d=2.4', '-f', 'lavfi', '-i', 'sine=f=480:d=2.4', '-filter_complex',
    "[0][1]amix=inputs=2:normalize=0,volume='if(lt(mod(t,1.2),0.8),0.5,0)':eval=frame,tremolo=f=20:d=0.6[out]"],
  'sfx.connect': ['-f', 'lavfi', '-i', 'sine=f=660:d=0.18', '-filter_complex', '[0]volume=0.4,afade=t=out:st=0.1:d=0.08[out]'],
};
for (const [id, args] of Object.entries(sfx)) {
  const out = join(OUT, fileOf(id));
  if (FORCE || !existsSync(out)) { ff(...args, '-map', '[out]', '-ac', '1', '-ar', '44100', '-b:a', '80k', out); made++; }
  index[id] = { file: fileOf(id), duration: duration(out), voice: 'synthesised tone' };
}

writeFileSync(join(OUT, 'index.json'), JSON.stringify(index, null, 1));
rmSync(TMP, { recursive: true, force: true });
console.log(`audio: ${Object.keys(index).length} clips (${made} rendered) -> assets/audio`);
