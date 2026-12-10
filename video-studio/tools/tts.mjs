// Voice an episode's lines with ElevenLabs and measure them for the scheduler.
//
//   node tools/tts.mjs --ep episodes/just-clay/script.js [--out out/just-clay]
//                      [--only JESUS[,CLAY]] [--redo b05l0,b06l0] [--dry] [--force] [--preview]
//
// For each line it reads `say` (falls back to `text`), uses the speaker's voice
// and settings from engine/voices.js (the episode's `script.voices` may override a
// speaker's model/settings, and a line may override `stability`), and writes:
//   <out>/voice/<lineId>.mp3   what ElevenLabs returned
//   <out>/voice/<lineId>.wav   the same, with leading/trailing silence trimmed
//   <out>/timing.json          { lines: { <lineId>: { dur, env, envRate, who, file } } }
// Lines are cached by a hash of voice + settings + spoken text, so a re-run only
// pays for lines that changed; --redo re-records the listed lines anyway (a new
// take of the same text), --force re-records everything. --dry prints what would be sent without calling
// the API. --preview also writes <out>/preview-<WHO>.mp3 per speaker (lines in
// order with short gaps) for listening.
//
// The API key is added by the environment's network proxy; this script sends a
// placeholder header that the proxy replaces. Requests go through curl so they
// use the proxy settings.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { VOICES, TTS } from '../engine/voices.js';
import { lineId, schedule } from '../engine/timeline.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf('--' + k); return i < 0 ? undefined : (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true); };
if (!opt('ep')) { console.error('usage: tts.mjs --ep episodes/<name>/script.js [--out out/<name>] [--only WHO] [--redo IDS] [--dry] [--force] [--preview]'); process.exit(1); }

const epPath = path.resolve(ROOT, opt('ep'));
const { script } = await import(pathToFileURL(epPath).href);
const epName = path.basename(path.dirname(epPath));
const outDir = path.resolve(ROOT, opt('out') || `out/${epName}`);
const voiceDir = path.join(outDir, 'voice');
fs.mkdirSync(voiceDir, { recursive: true });
const only = typeof opt('only') === 'string' ? opt('only').split(',') : null;
const dry = !!opt('dry'), force = !!opt('force');
const redo = typeof opt('redo') === 'string' ? opt('redo').split(',') : [];

const timingPath = path.join(outDir, 'timing.json');
const timing = fs.existsSync(timingPath) ? JSON.parse(fs.readFileSync(timingPath, 'utf8')) : { lines: {} };

const SR = 44100;
function pcm(file) {
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', String(SR), '-f', 's16le', '-'], { maxBuffer: 1 << 28 });
  const s = new Int16Array(raw.buffer, raw.byteOffset, raw.length >> 1);
  return Float32Array.from(s, (v) => v / 32768);
}
function rmsFrames(x, win) {
  const out = [];
  for (let i = 0; i + win <= x.length; i += win) { let e = 0; for (let k = i; k < i + win; k++) e += x[k] * x[k]; out.push(Math.sqrt(e / win)); }
  return out;
}
// Clean up one recorded line, in this order:
//  1. trim silence at both ends (10 ms frames, -40 dB below peak), keeping a little air;
//  2. if maxPause is set, shorten any silence inside the line to at most maxPause seconds;
//  3. if tempo < 1, slow it down without changing pitch (rubberband).
// Then measure its length and a 30 fps mouth envelope from the final audio.
function measure(mp3, wav, { tempo = 1, maxPause = 0 } = {}) {
  const x = pcm(mp3);
  const fr = rmsFrames(x, SR / 100);
  const peak = Math.max(...fr), th = peak * 0.01;
  const a = fr.findIndex((v) => v > th), b = fr.length - 1 - [...fr].reverse().findIndex((v) => v > th);
  const s0 = Math.max(0, Math.round((a / 100 - 0.03) * SR)), s1 = Math.min(x.length, Math.round(((b + 1) / 100 + 0.08) * SR));
  let keep = [[s0, s1]];
  if (maxPause > 0) {
    keep = []; let cur = s0;
    for (let i = a; i <= b;) {
      if (fr[i] > th) { i++; continue; }
      let j = i; while (j <= b && fr[j] <= th) j++;
      if ((j - i) / 100 > maxPause) {
        keep.push([cur, Math.round((i / 100 + maxPause / 2) * SR)]);
        cur = Math.round((j / 100 - maxPause / 2) * SR);
      }
      i = j;
    }
    keep.push([cur, s1]);
  }
  const total = keep.reduce((n, [p, q]) => n + (q - p), 0);
  const out = new Int16Array(total); let o = 0;
  for (const [p, q] of keep) for (let k = p; k < q; k++) out[o++] = Math.max(-32768, Math.min(32767, Math.round(x[k] * 32767)));
  const raw = wav + '.raw'; fs.writeFileSync(raw, Buffer.from(out.buffer));
  const af = tempo !== 1 ? ['-af', `rubberband=tempo=${tempo}`] : [];
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 's16le', '-ar', String(SR), '-ac', '1', '-i', raw, ...af, '-c:a', 'pcm_s16le', wav]);
  fs.rmSync(raw);
  const seg = pcm(wav);
  const env = rmsFrames(seg, Math.round(SR / 30));
  const ref = [...env].sort((p, q) => p - q)[Math.floor(env.length * 0.9)] || 1;
  return { dur: +(seg.length / SR).toFixed(3), env: env.map((v) => +Math.min(1, v / ref).toFixed(2)) };
}

function speak(voiceId, model, settings, text, file) {
  // No settings: let ElevenLabs use the voice's own saved settings.
  const body = JSON.stringify({ text, model_id: model, ...(Object.keys(settings).length ? { voice_settings: settings } : {}) });
  const url = `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=${TTS.format}`;
  const tmp = file + '.part';
  const code = execFileSync('curl', ['-sS', '-o', tmp, '-w', '%{http_code}', '-X', 'POST', url,
    '-H', 'xi-api-key: proxy-injected', '-H', 'Content-Type: application/json', '--data-binary', '@-'], { input: body }).toString();
  if (code !== '200') {
    const msg = fs.readFileSync(tmp, 'utf8').slice(0, 400); fs.rmSync(tmp, { force: true });
    throw new Error(`ElevenLabs ${code}: ${msg}`);
  }
  fs.renameSync(tmp, file);
}

let sent = 0;
const rows = [];
script.beats.forEach((beat, bi) => (beat.lines || []).forEach((ln, li) => {
  const id = lineId(bi, li);
  if (only && !only.includes(ln.who)) return;
  // An episode may override a speaker's model or settings: script.voices = { WHO: { model, settings } }.
  const v = VOICES[ln.who] && { ...VOICES[ln.who], ...(script.voices?.[ln.who] || {}) };
  const say = ln.say ?? ln.text;
  if (!v?.id) { rows.push([id, ln.who, '-', '-', 'no voice chosen', say]); return; }
  const settings = { ...v.settings, ...(ln.stability != null ? { stability: ln.stability } : {}) };
  const model = v.model || TTS.model;
  const key = crypto.createHash('sha1').update(JSON.stringify([v.id, model, settings, say])).digest('hex').slice(0, 12);
  const mp3 = path.join(voiceDir, `${id}.mp3`), wav = path.join(voiceDir, `${id}.wav`), meta = path.join(voiceDir, `${id}.json`);
  const cached = !force && !redo.includes(id) && fs.existsSync(mp3) && fs.existsSync(meta) && JSON.parse(fs.readFileSync(meta, 'utf8')).key === key;
  if (dry) { rows.push([id, ln.who, '-', String(say.length), cached ? 'cached' : 'would send', say]); if (!cached) sent += say.length; return; }
  if (!cached) { speak(v.id, model, settings, say, mp3); sent += say.length; fs.writeFileSync(meta, JSON.stringify({ key, voice: v.id, model, settings, say }, null, 2)); }
  const m = measure(mp3, wav, { tempo: v.tempo || 1, maxPause: v.maxPause || 0 });
  timing.lines[id] = { who: ln.who, file: `voice/${id}.wav`, dur: m.dur, envRate: 30, env: m.env };
  const words = ln.text.trim().split(/\s+/).length;
  rows.push([id, ln.who, m.dur.toFixed(2) + 's', (words / m.dur).toFixed(2) + ' w/s', cached ? 'cached' : 'new', say]);
}));

for (const r of rows) console.log(r[0], r[1].padEnd(9), r[2].padStart(6), r[3].padStart(9), r[4].padEnd(15), JSON.stringify(r[5]));
console.log(`characters sent to ElevenLabs this run: ${sent}${dry ? ' (dry run, nothing sent)' : ''}`);
if (dry) process.exit(0);

fs.writeFileSync(timingPath, JSON.stringify(timing));
const sched = schedule(script, timing);
const measured = sched.lines.filter((l) => timing.lines[l.id]).length;
console.log(`timing -> ${path.relative(ROOT, timingPath)}  (${measured}/${sched.lines.length} lines measured, rest estimated)`);
console.log(`episode length: ${sched.total.toFixed(1)}s`);

if (opt('preview')) {
  const bySpeaker = {};
  for (const l of sched.lines) if (timing.lines[l.id]) (bySpeaker[l.who] ||= []).push(path.join(outDir, timing.lines[l.id].file));
  for (const [who, files] of Object.entries(bySpeaker)) {
    const gap = path.join(voiceDir, 'gap.wav');
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=mono', '-t', '0.8', '-c:a', 'pcm_s16le', gap]);
    const list = path.join(voiceDir, `preview-${who}.txt`);
    fs.writeFileSync(list, files.flatMap((f) => [`file '${f}'`, `file '${gap}'`]).join('\n'));
    const out = path.join(outDir, `preview-${who}.mp3`);
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-c:a', 'libmp3lame', '-b:a', '160k', out]);
    console.log(`preview -> ${path.relative(ROOT, out)}`);
  }
}
