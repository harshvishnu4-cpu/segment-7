#!/usr/bin/env node
// The narrator's small movements, made from her own picture (nothing redrawn, nothing generated):
// 1. The mouth atlas at the picture's own scale (cells 192 × 128, the size the mouth is drawn at on her
//    1122 × 1402 picture). The large atlas shrunk ten times in the browser looked jagged.
// 2. A blink: her eyes, half closed and closed. Inside each eye's box the skin is filled smoothly from
//    the skin around it, then her own eye drawing (lashes, lid line, iris) is pressed flat towards the
//    lid line, so the closed eye is still her line work.
// Reads assets/img/narrator-rig-base.png and assets/img/narrator-mouths.png (tools/build-narrator-sprites.mjs).
// Writes assets/img/narrator-mouths-1x.png, assets/img/narrator-blink.png and the "blink" and "atlas"
// entries of assets/lipsync/sprites.json.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const ff = (args, input) => execFileSync('ffmpeg', ['-v', 'error', ...args], { input, maxBuffer: 64 << 20 });
const size = (path) => JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'json', path])).streams[0];
const raw = (path, vf = 'null') => ff(['-i', path, '-vf', vf, '-f', 'rawvideo', '-pix_fmt', 'rgba', 'pipe:1']);
const save = (data, w, h, path) => ff(['-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-i', 'pipe:0', '-frames:v', '1', path], data);

const meta = JSON.parse(readFileSync('assets/lipsync/sprites.json', 'utf8'));

/* ---------- 1. mouth atlas at the picture's scale ---------- */
{
  const src = 'assets/img/narrator-mouths.png';
  const { width: AW, height: AH } = size(src);
  const k = meta.placement.width / meta.cell.width; // 192 / 576
  const big = raw(src);
  // tiny specks of colour left round the lips by the generator: drop faint, isolated pixels
  for (let i = 3; i < big.length; i += 4) if (big[i] < 48) big[i] = 0;
  const w = Math.round(AW * k), h = Math.round(AH * k);
  const small = ff(['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${AW}x${AH}`, '-i', 'pipe:0', '-vf', `scale=${w}:${h}:flags=lanczos`, '-f', 'rawvideo', '-pix_fmt', 'rgba', 'pipe:1'], big);
  save(small, w, h, 'assets/img/narrator-mouths-1x.png');
  meta.atlas = { path: 'assets/img/narrator-mouths-1x.png', width: w, height: h };
}

/* ---------- 2. the blink ---------- */
const base = raw('assets/img/narrator-rig-base.png');
const { width: W, height: H } = size('assets/img/narrator-rig-base.png');
const px = (x, y) => (y * W + x) * 4;
const lum = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;
// each eye's box on the picture (lashes included, the brow and the lid crease left out)
const EYES = [{ x0: 443, y0: 299, x1: 538, y1: 347 }, { x0: 585, y0: 280, x1: 671, y1: 328 }];
// keep: how much of the eye's height is left · ink: how strongly the pressed-flat line work shows
const FRAMES = [{ name: 'half', keep: 0.5, ink: 1 }, { name: 'closed', keep: 0.15, ink: 1.8 }];
const box = { x0: Math.min(...EYES.map((e) => e.x0)) - 2, y0: Math.min(...EYES.map((e) => e.y0)) - 2, x1: Math.max(...EYES.map((e) => e.x1)) + 2, y1: Math.max(...EYES.map((e) => e.y1)) + 2 };
const BW = box.x1 - box.x0 + 1, BH = box.y1 - box.y0 + 1;
const sheet = Buffer.alloc(BW * BH * 4 * FRAMES.length);

const median = (a) => a.slice().sort((p, q) => p - q)[a.length >> 1];
for (const e of EYES) {
  const w = e.x1 - e.x0 + 1, h = e.y1 - e.y0 + 1;
  // skin: harmonic fill inside the box from a cleaned ring of skin round it
  const skin = [new Float64Array(w * h), new Float64Array(w * h), new Float64Array(w * h)];
  const ringAt = (x, y, c) => base[px(x, y) + c];
  const edge = (pts) => [0, 1, 2].map((c) => pts.map(([x, y]) => ringAt(x, y, c)));
  const smoothEdge = (vals) => vals.map((_, i) => median(vals.slice(Math.max(0, i - 6), i + 7)));
  const top = edge(Array.from({ length: w }, (_, i) => [e.x0 + i, e.y0 - 1])).map(smoothEdge);
  const bot = edge(Array.from({ length: w }, (_, i) => [e.x0 + i, e.y1 + 1])).map(smoothEdge);
  const lef = edge(Array.from({ length: h }, (_, j) => [e.x0 - 1, e.y0 + j])).map(smoothEdge);
  const rig = edge(Array.from({ length: h }, (_, j) => [e.x1 + 1, e.y0 + j])).map(smoothEdge);
  for (let c = 0; c < 3; c++) {
    const s = skin[c];
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) s[j * w + i] = (top[c][i] * (h - j) + bot[c][i] * (j + 1)) / (h + 1);
    const at = (i, j) => (i < 0 ? lef[c][j] : i >= w ? rig[c][j] : j < 0 ? top[c][i] : j >= h ? bot[c][i] : s[j * w + i]);
    for (let it = 0; it < 900; it++) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) s[j * w + i] = (at(i - 1, j) + at(i + 1, j) + at(i, j - 1) + at(i, j + 1)) / 4;
  }
  // the eye drawing: how much darker than the skin each pixel is (lashes, lid line, iris; not the white)
  const ink = new Float64Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const p = px(e.x0 + i, e.y0 + j), k = j * w + i;
    const d = lum(skin[0][k], skin[1][k], skin[2][k]) - lum(base[p], base[p + 1], base[p + 2]);
    ink[k] = Math.max(0, Math.min(1, (d - 26) / 70));
  }
  // where the lids meet, column by column: the middle of the eye's dark drawing, smoothed
  const mid = new Float64Array(w);
  for (let i = 0; i < w; i++) {
    let m = 0, s = 0;
    for (let j = 0; j < h; j++) { m += ink[j * w + i] * j; s += ink[j * w + i]; }
    mid[i] = s > 0.5 ? m / s : NaN;
  }
  const known = [...mid].map((v, i) => [i, v]).filter(([, v]) => Number.isFinite(v));
  for (let i = 0; i < w; i++) if (!Number.isFinite(mid[i])) {
    const near = known.reduce((a, b) => (Math.abs(b[0] - i) < Math.abs(a[0] - i) ? b : a));
    mid[i] = near[1];
  }
  const line = mid.map((_, i) => { let s = 0, n = 0; for (let d = -8; d <= 8; d++) { const v = mid[i + d]; if (v !== undefined) { s += v; n++; } } return s / n + h * 0.08; });

  FRAMES.forEach((f, fi) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const k = j * w + i, c = line[i];
      // the source rows that press into this pixel (a box filter, so the flattened lashes stay smooth)
      const a = c + (j - 0.5 - c) / f.keep, b = c + (j + 0.5 - c) / f.keep;
      let sr = 0, sg = 0, sb = 0, sa = 0, n = 0;
      for (let y = Math.floor(a); y <= Math.ceil(b); y++) {
        if (y < 0 || y >= h) { n++; continue; }
        const wgt = Math.max(0, Math.min(b, y + 1) - Math.max(a, y));
        const q = px(e.x0 + i, e.y0 + y), al = ink[y * w + i] * wgt;
        sr += base[q] * al; sg += base[q + 1] * al; sb += base[q + 2] * al; sa += al; n += wgt;
      }
      const cover = n > 0 ? Math.min(1, (f.ink * sa) / Math.max(1e-6, b - a)) : 0;
      const dark = f.ink > 1 ? 0.75 : 1; // the closed lid line a little darker, as drawn lids are
      const col = sa > 0 ? [dark * sr / sa, dark * sg / sa, dark * sb / sa] : [0, 0, 0];
      const out = [0, 1, 2].map((ch) => skin[ch][k] * (1 - cover) + col[ch] * cover);
      // soft join with the picture at the box's edges
      const edgeD = Math.min(i, w - 1 - i, j, h - 1 - j);
      const alpha = Math.min(1, (edgeD + 1) / 3);
      const o = ((fi * BH + (e.y0 + j - box.y0)) * BW + (e.x0 + i - box.x0)) * 4;
      sheet[o] = Math.round(out[0]); sheet[o + 1] = Math.round(out[1]); sheet[o + 2] = Math.round(out[2]); sheet[o + 3] = Math.round(alpha * 255);
    }
  });
}
save(sheet, BW, BH * FRAMES.length, 'assets/img/narrator-blink.png');
meta.blink = { path: 'assets/img/narrator-blink.png', x: box.x0, y: box.y0, width: BW, height: BH, frames: FRAMES.map((f) => f.name) };
writeFileSync('assets/lipsync/sprites.json', JSON.stringify(meta, null, 2) + '\n');
console.log(`Built the 1× mouth atlas (${meta.atlas.width} × ${meta.atlas.height}) and a ${BW} × ${BH} blink (half, closed).`);
