#!/usr/bin/env node
// Derives assets/img/narrator.png from assets/source/narrator.png: the flat lilac background is
// made transparent, so the narrator can stand on her context screen instead of sitting in a
// card. Nothing is cropped or redrawn: the figure and the orange spark lines keep every pixel,
// and the picture keeps its size. Needs ffmpeg (only to read and write the PNG).
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, rmSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = process.argv[2] || join(ROOT, 'assets/source/narrator.png'), OUT = process.argv[3] || join(ROOT, 'assets/img/narrator.png');
const tmp = mkdtempSync(join(tmpdir(), 'narrator-'));
const ff = (...a) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...a]);
const [W, H] = String(execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', SRC])).trim().split(',').map(Number);
ff('-i', SRC, '-f', 'rawvideo', '-pix_fmt', 'rgba', join(tmp, 'in.raw'));
const d = readFileSync(join(tmp, 'in.raw'));
const N = W * H;

// Background = pale lilac (base about 240,229,245; corner shapes about 221,213,253): light, and
// clearly bluer than it is green. The cream blouse fails this test (it is warmer than it is blue).
const lilac = (i) => { const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2]; return g > 195 && b > 228 && b - g >= 8 && r > 200 && r < 250 && r - g < 20; };

// 1. Flood from the picture's edges through background-coloured pixels. The figure's dark outline stops it.
const bg = new Uint8Array(N);
const stack = [];
const seed = (x, y) => { const i = y * W + x; if (!bg[i] && lilac(i)) { bg[i] = 1; stack.push(i); } };
for (let x = 0; x < W; x++) { seed(x, 0); seed(x, H - 1); }
for (let y = 0; y < H; y++) { seed(0, y); seed(W - 1, y); }
while (stack.length) {
  const i = stack.pop(), x = i % W, y = (i / W) | 0;
  if (x > 0) seed(x - 1, y); if (x < W - 1) seed(x + 1, y); if (y > 0) seed(x, y - 1); if (y < H - 1) seed(x, y + 1);
}
// 2. Background enclosed by the figure (for example between strands of hair): pockets of 40 pixels or more.
const seen = new Uint8Array(N);
let pockets = 0;
for (let s = 0; s < N; s++) {
  if (bg[s] || seen[s] || !lilac(s)) continue;
  const comp = [s]; seen[s] = 1;
  for (let k = 0; k < comp.length; k++) {
    const i = comp[k], x = i % W, y = (i / W) | 0;
    for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1]) if (j >= 0 && !seen[j] && !bg[j] && lilac(j)) { seen[j] = 1; comp.push(j); }
  }
  if (comp.length >= 40) { pockets++; for (const i of comp) bg[i] = 1; }
}
// 3. Soft edge. A pixel on the boundary is a mix of the background and the figure: work out how
// much is figure (alpha) and take the background's share out of its colour, so no lilac fringe is left.
const out = Buffer.from(d);
const near = (i, test, rad) => { const x = i % W, y = (i / W) | 0; for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < W && yy < H && test(yy * W + xx)) return true; } return false; };
const fringe = new Uint8Array(N);
for (let i = 0; i < N; i++) if (!bg[i] && near(i, (j) => bg[j], 1)) fringe[i] = 1;
for (let i = 0; i < N; i++) {
  if (bg[i]) { out[i * 4 + 3] = 0; continue; }
  if (!fringe[i]) continue;
  const x = i % W, y = (i / W) | 0;
  let B = null, F = null, bestB = 1e9, bestF = -1;
  for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
    const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
    const j = yy * W + xx, dist = dx * dx + dy * dy;
    if (bg[j] && dist < bestB) { bestB = dist; B = j; }
  }
  if (B === null) continue;
  const b = [d[B * 4], d[B * 4 + 1], d[B * 4 + 2]];
  for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
    const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
    const j = yy * W + xx; if (bg[j] || fringe[j]) continue;
    const far = (d[j * 4] - b[0]) ** 2 + (d[j * 4 + 1] - b[1]) ** 2 + (d[j * 4 + 2] - b[2]) ** 2;
    if (far > bestF) { bestF = far; F = j; }
  }
  if (F === null || bestF < 400) continue; // no clear figure colour nearby: leave the pixel as it is
  const f = [d[F * 4], d[F * 4 + 1], d[F * 4 + 2]], c = [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]];
  let a = ((c[0] - b[0]) * (f[0] - b[0]) + (c[1] - b[1]) * (f[1] - b[1]) + (c[2] - b[2]) * (f[2] - b[2])) / bestF;
  a = Math.max(0, Math.min(1, a));
  if (a < 0.04) { out[i * 4 + 3] = 0; continue; }
  for (let k = 0; k < 3; k++) out[i * 4 + k] = Math.max(0, Math.min(255, Math.round((c[k] - (1 - a) * b[k]) / a)));
  out[i * 4 + 3] = Math.round(a * 255);
}
writeFileSync(join(tmp, 'out.raw'), out);
ff('-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-i', join(tmp, 'out.raw'), '-compression_level', '9', OUT);
rmSync(tmp, { recursive: true, force: true });
let cleared = 0; for (let i = 0; i < N; i++) cleared += bg[i];
console.log(`narrator cut-out: ${W}x${H}, ${(cleared / N * 100).toFixed(1)}% background made transparent, ${pockets} enclosed pockets -> assets/img/narrator.png`);
