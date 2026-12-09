// Lay an episode's sound effects under its dialogue.
//
//   node tools/sfx.mjs --ep episodes/just-clay/script.js [--out out/just-clay] [--mux]
//
// Reads the cue sheet next to the script (episodes/<name>/sfx.js: `sounds` and
// `cues(schedule)`), the sound files in <out>/sfx/<sound>.mp3 and the dialogue
// from tools/mix.mjs (<out>/dialogue.wav), and writes, at 48 kHz stereo:
//   <out>/sfx.wav   the effects alone (ambience + spot effects), for re-mixing
//   <out>/mix.wav   dialogue + effects (+ mix.mp3 to listen to)
// With --mux it also puts mix.wav under the picture: <out>/<name>.mp4 (picture.mp4's
// video, untouched) and <out>/<name>-share.mp4 (smaller, for uploading; its video
// is encoded once and kept as picture-share.mp4).
//
// Each cue cuts a piece out of one sound (`from`/`len` seconds, or `hit`: the
// n-th separate hit the tool finds in a sound marked `hits`, such as one footstep
// from a walk), sets its level (`peak` dBFS per channel, or `lufs`), pans it
// (`pan` -1..1), fades it (`fadeIn`/`fadeOut`; `curve: 'power'` for crossfades,
// `'slow'` to stay low for most of a fade)
// and places it at `at` seconds. `tame: dB` holds brief loud moments to that much
// above the piece's typical level. Cues marked `bed` (ambience) are turned down
// by DUCK_DB while anyone speaks. The dialogue keeps its level (-16 LUFS).
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync, spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { schedule } from '../engine/timeline.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf('--' + k); return i < 0 ? undefined : args[i + 1]; };
if (!opt('ep')) { console.error('usage: sfx.mjs --ep episodes/<name>/script.js [--out out/<name>] [--mux]'); process.exit(1); }

const SR = 48000;
const HIT_GAP = 0.4;
const DUCK_DB = -4, DUCK_GATE_DB = -42, DUCK_ATTACK = 0.06, DUCK_RELEASE = 0.5, DUCK_HOLD = 0.15;

const epPath = path.resolve(ROOT, opt('ep'));
const epDir = path.dirname(epPath);
const { script } = await import(pathToFileURL(epPath).href);
const { sounds, cues } = await import(pathToFileURL(path.join(epDir, 'sfx.js')).href);
const outDir = path.resolve(ROOT, opt('out') || `out/${path.basename(epDir)}`);
const name = path.basename(outDir);
const timing = JSON.parse(fs.readFileSync(path.join(outDir, 'timing.json'), 'utf8'));
const S = schedule(script, timing);
const N = Math.round(S.total * SR);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sfx-'));
const dB = (g) => 20 * Math.log10(g + 1e-12), gain = (d) => Math.pow(10, d / 20);

// ---------------------------------------------------------------- audio io
function decode(file, mono = false) {
  const ch = +execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=channels', '-of', 'csv=p=0', file]).toString().trim();
  const af = mono ? ['-ac', '1'] : ch === 1 ? ['-af', 'pan=stereo|c0=c0|c1=c0'] : ['-ac', '2'];
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', file, ...af, '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 30 });
  const x = new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4);
  if (mono) return Float32Array.from(x);
  const n = x.length / 2, L = new Float32Array(n), R = new Float32Array(n);
  for (let i = 0; i < n; i++) { L[i] = x[2 * i]; R[i] = x[2 * i + 1]; }
  return { L, R };
}
function interleave({ L, R }) {
  const x = new Float32Array(L.length * 2);
  for (let i = 0; i < L.length; i++) { x[2 * i] = L[i]; x[2 * i + 1] = R[i]; }
  return Buffer.from(x.buffer);
}
function lufsOf(st) {
  const f = path.join(tmp, 'm.f32'); fs.writeFileSync(f, interleave(st));
  const log = spawnSync('ffmpeg', ['-nostats', '-f', 'f32le', '-ar', String(SR), '-ac', '2', '-i', f, '-af', 'ebur128', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  const m = [...log.matchAll(/I:\s+(-?[\d.]+) LUFS/g)].pop();
  return m ? +m[1] : -70;
}
function write(st, file, limit = true) {
  const f = path.join(tmp, 'w.f32'); fs.writeFileSync(f, interleave(st));
  const af = limit ? ['-af', 'alimiter=limit=0.89:level=false'] : [];
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(SR), '-ac', '2', '-i', f, ...af, '-c:a', 'pcm_s16le', file]);
}

// ---------------------------------------------------------------- sounds
const lib = {};
const missing = Object.keys(sounds).filter((k) => !fs.existsSync(path.join(outDir, 'sfx', `${k}.mp3`)));
if (missing.length) {
  console.error(`missing in ${path.relative(ROOT, path.join(outDir, 'sfx'))}/:`);
  for (const k of missing) console.error(`  ${k}.mp3  ${sounds[k].id}  "${sounds[k].title}"`);
  process.exit(1);
}
for (const k of Object.keys(sounds)) lib[k] = decode(path.join(outDir, 'sfx', `${k}.mp3`));

// separate hits (footsteps, taps): onsets of the 5 ms envelope, at least HIT_GAP apart
// (long enough that a heel and toe of one step count as one hit)
function findHits(st) {
  const hop = SR * 0.005, n = Math.floor(st.L.length / hop), env = new Float32Array(n);
  for (let j = 0; j < n; j++) {
    let e = 0; for (let i = j * hop; i < (j + 1) * hop; i++) e += st.L[i] * st.L[i] + st.R[i] * st.R[i];
    env[j] = dB(Math.sqrt(e / (2 * hop)));
  }
  const sorted = [...env].sort((a, b) => a - b);
  const thr = Math.max(sorted[Math.floor(n * 0.1)] + 15, sorted[n - 1] - 35);
  const hits = []; let last = -1e9;
  for (let j = 1; j < n; j++) if (env[j] >= thr && env[j - 1] < thr && (j - last) * 0.005 >= HIT_GAP) { hits.push(Math.max(0, j * 0.005 - 0.01)); last = j; }
  return hits.map((s, i) => [s, Math.min(0.45, (hits[i + 1] ?? s + 0.45) - s - 0.02)]);
}
const hits = {};
for (const k of Object.keys(sounds)) if (sounds[k].hits) hits[k] = findHits(lib[k]);

// Hold brief loud moments of a piece (a bird's sharp call in an ambience that is
// turned up) to at most `over` dB above its typical (median) level: a 5 ms
// envelope, 10 ms look-ahead, 120 ms release.
function tame(st, over) {
  const hop = SR * 0.005, n = Math.ceil(st.L.length / hop), env = new Float32Array(n);
  for (let j = 0; j < n; j++) {
    let e = 0, c = 0;
    for (let i = j * hop; i < Math.min(st.L.length, (j + 1) * hop); i++) { e += st.L[i] * st.L[i] + st.R[i] * st.R[i]; c++; }
    env[j] = Math.sqrt(e / Math.max(1, 2 * c));
  }
  const ceil = [...env].sort((a, b) => a - b)[n >> 1] * gain(over);
  const want = env.map((e) => Math.min(1, ceil / (e || 1)));
  const g = new Float32Array(n), rel = Math.exp(-0.005 / 0.12);
  let cur = 1;
  for (let j = 0; j < n; j++) {
    let m = 1; for (let k = j; k < Math.min(n, j + 3); k++) m = Math.min(m, want[k]); // look ahead
    cur = m < cur ? m : rel * cur + (1 - rel) * m;
    g[j] = cur;
  }
  for (let i = 0; i < st.L.length; i++) {
    const f = i / hop, j = Math.min(n - 1, Math.floor(f)), u = f - j, k = g[j] + (g[Math.min(n - 1, j + 1)] - g[j]) * u;
    st.L[i] *= k; st.R[i] *= k;
  }
}

// ---------------------------------------------------------------- cues
const bed = { L: new Float32Array(N), R: new Float32Array(N) };
const spot = { L: new Float32Array(N), R: new Float32Array(N) };
const list = cues(S);
const rows = [];
for (const c of list) {
  const src = lib[c.snd];
  let from = c.from ?? 0, len = c.len;
  if (c.hit != null) {
    const h = hits[c.snd]?.[c.hit];
    if (!h) throw new Error(`${c.snd} has no hit #${c.hit} (found ${hits[c.snd]?.length ?? 0})`);
    [from, len] = [h[0], c.len ?? h[1]];
  }
  len = len ?? src.L.length / SR - from;
  const i0 = Math.round(from * SR), n = Math.round(len * SR);
  if (i0 + n > src.L.length) throw new Error(`${c.snd}: ${from}+${len}s runs past the end (${(src.L.length / SR).toFixed(2)}s)`);
  // pan (equal power, normalised so the centre is unity)
  const p = Math.max(-1, Math.min(1, c.pan ?? 0)), a = (p + 1) * Math.PI / 4;
  const gl = Math.cos(a) / Math.SQRT1_2, gr = Math.sin(a) / Math.SQRT1_2;
  const piece = { L: new Float32Array(n), R: new Float32Array(n) };
  const fi = Math.round((c.fadeIn ?? 0.003) * SR), fo = Math.round((c.fadeOut ?? 0.01) * SR);
  const shape = c.curve === 'power' ? (u) => Math.sin(u * Math.PI / 2) : c.curve === 'slow' ? (u) => u * u : (u) => u;
  for (let i = 0; i < n; i++) {
    let g = 1;
    if (i < fi) g *= shape(i / fi);
    if (i > n - fo) g *= shape((n - i) / fo);
    piece.L[i] = src.L[i0 + i] * gl * g; piece.R[i] = src.R[i0 + i] * gr * g;
  }
  if (c.tame != null) tame(piece, c.tame);
  // level
  let k;
  if (c.lufs != null) k = gain(c.lufs - lufsOf(piece));
  else { let m = 0; for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(piece.L[i]), Math.abs(piece.R[i])); k = gain(c.peak ?? -24) / (m || 1); }
  const dst = c.bed ? bed : spot, at = Math.round(c.at * SR);
  for (let i = 0; i < n; i++) {
    const j = at + i; if (j < 0 || j >= N) continue;
    dst.L[j] += piece.L[i] * k; dst.R[j] += piece.R[i] * k;
  }
  rows.push([c.at.toFixed(2), c.snd + (c.hit != null ? `#${c.hit}` : ''), `${from.toFixed(2)}+${len.toFixed(2)}s`, c.lufs != null ? `${c.lufs} LUFS` : `${c.peak ?? -24} dBFS`, c.bed ? 'bed' : '']);
}

// ---------------------------------------------------------------- duck + mix
const dlg = decode(path.join(outDir, 'dialogue.wav'), true);
const duck = new Float32Array(N);
{
  const hop = SR * 0.01, frames = Math.ceil(N / hop); let g = 1, hold = 0;
  const aA = Math.exp(-0.01 / DUCK_ATTACK), aR = Math.exp(-0.01 / DUCK_RELEASE);
  for (let f = 0; f < frames; f++) {
    let e = 0, c = 0; for (let i = f * hop; i < Math.min(dlg.length, (f + 1) * hop); i++) { e += dlg[i] * dlg[i]; c++; }
    const active = c && dB(Math.sqrt(e / c)) > DUCK_GATE_DB;
    hold = active ? DUCK_HOLD : Math.max(0, hold - 0.01);
    const target = hold > 0 ? gain(DUCK_DB) : 1;
    g = target < g ? aA * g + (1 - aA) * target : aR * g + (1 - aR) * target;
    for (let i = f * hop; i < Math.min(N, (f + 1) * hop); i++) duck[i] = g;
  }
}
const sfx = { L: new Float32Array(N), R: new Float32Array(N) };
const mix = { L: new Float32Array(N), R: new Float32Array(N) };
for (let i = 0; i < N; i++) {
  const l = bed.L[i] * duck[i] + spot.L[i], r = bed.R[i] * duck[i] + spot.R[i];
  const d = (dlg[i] ?? 0) * Math.SQRT1_2; // mono voice, same loudness as dialogue.wav
  sfx.L[i] = l; sfx.R[i] = r; mix.L[i] = d + l; mix.R[i] = d + r;
}
write(sfx, path.join(outDir, 'sfx.wav'));
write(mix, path.join(outDir, 'mix.wav'));
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', path.join(outDir, 'mix.wav'), '-c:a', 'libmp3lame', '-b:a', '192k', path.join(outDir, 'mix.mp3')]);

for (const r of rows) console.log(r[0].padStart(6), r[1].padEnd(10), r[2].padEnd(13), r[3].padEnd(10), r[4]);
// how far the effects sit under each line, over the 20 ms frames where the voice is sounding
const fr = SR * 0.02;
const gaps = S.lines.map((l) => {
  let sum = 0, n = 0, worst = 1e9;
  for (let a = Math.round(l.start * SR); a + fr <= Math.round(l.end * SR); a += fr) {
    let v = 0, e = 0;
    for (let i = a; i < a + fr; i++) { v += dlg[i] * dlg[i] * 0.5; e += (sfx.L[i] * sfx.L[i] + sfx.R[i] * sfx.R[i]) / 2; }
    v = dB(Math.sqrt(v / fr)); e = dB(Math.sqrt(e / fr));
    if (v > -40) { sum += v - e; n++; worst = Math.min(worst, v - e); }
  }
  return [sum / Math.max(1, n), worst, l];
}).sort((p, q) => p[0] - q[0]);
const g0 = gaps[0];
console.log(`voice over effects while speaking: lowest ${g0[0].toFixed(1)} dB ("${g0[2].text}", worst moment ${g0[1].toFixed(1)} dB), median ${gaps[gaps.length >> 1][0].toFixed(1)} dB`);
console.log(`effects ${lufsOf(sfx).toFixed(1)} LUFS, mix ${lufsOf(mix).toFixed(1)} LUFS -> ${path.relative(ROOT, path.join(outDir, 'mix.wav'))} (+ sfx.wav, mix.mp3)`);

// ---------------------------------------------------------------- mux
if (args.includes('--mux')) {
  const pic = path.join(outDir, 'picture.mp4'), share = path.join(outDir, 'picture-share.mp4');
  if (!fs.existsSync(pic)) { console.error('no picture.mp4 yet: render it with tools/render.mjs'); process.exit(1); }
  const aac = ['-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart'];
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', pic, '-i', path.join(outDir, 'mix.wav'), '-map', '0:v', '-map', '1:a', '-c:v', 'copy', ...aac, path.join(outDir, `${name}.mp4`)]);
  if (!fs.existsSync(share) || fs.statSync(share).mtimeMs < fs.statSync(pic).mtimeMs) {
    console.log('encoding the smaller picture for uploading (about 2 minutes)...');
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', pic, '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-level', '4.2', share]);
  }
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', share, '-i', path.join(outDir, 'mix.wav'), '-map', '0:v', '-map', '1:a', '-c:v', 'copy', ...aac, path.join(outDir, `${name}-share.mp4`)]);
  console.log(`-> ${path.relative(ROOT, path.join(outDir, `${name}.mp4`))}, ${path.relative(ROOT, path.join(outDir, `${name}-share.mp4`))}`);
}
fs.rmSync(tmp, { recursive: true, force: true });
