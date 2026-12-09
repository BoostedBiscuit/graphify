// Lay an episode's recorded lines on its timeline as one dialogue track.
//
//   node tools/mix.mjs --ep episodes/just-clay/script.js [--out out/just-clay]
//
// Reads <out>/timing.json (from tools/tts.mjs), schedules the episode exactly as
// the renderer does, and writes <out>/dialogue.wav (+ dialogue.mp3 to listen to):
// each line starts at its scheduled time, silence everywhere else, and the file
// runs the full episode length, verse card included. No music is added.
// Each character is brought to the same loudness (TARGET_LUFS, measured over all
// their lines) and a limiter keeps peaks below about -1 dB.
// Also prints the times of the beats and the verse card, for lining up music.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { schedule } from '../engine/timeline.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf('--' + k); return i < 0 ? undefined : args[i + 1]; };
if (!opt('ep')) { console.error('usage: mix.mjs --ep episodes/<name>/script.js [--out out/<name>]'); process.exit(1); }

const epPath = path.resolve(ROOT, opt('ep'));
const { script } = await import(pathToFileURL(epPath).href);
const outDir = path.resolve(ROOT, opt('out') || `out/${path.basename(path.dirname(epPath))}`);
const timing = JSON.parse(fs.readFileSync(path.join(outDir, 'timing.json'), 'utf8'));
const sched = schedule(script, timing);
const TARGET_LUFS = -16;

// Integrated loudness of one character's lines played back to back.
function lufs(files) {
  const ins = files.flatMap((f) => ['-i', f]);
  const cat = `${files.map((_, i) => `[${i}:a]`).join('')}concat=n=${files.length}:v=0:a=1,ebur128[o]`;
  const log = spawnSync('ffmpeg', ['-nostats', ...ins, '-filter_complex', cat, '-map', '[o]', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  const m = [...log.matchAll(/I:\s+(-?[\d.]+) LUFS/g)].pop();
  return m ? +m[1] : TARGET_LUFS;
}

const missing = sched.lines.filter((l) => !timing.lines[l.id]);
if (missing.length) { console.error('not recorded yet:', missing.map((l) => l.id).join(', ')); process.exit(1); }

const gain = {};
for (const who of new Set(sched.lines.map((l) => l.who))) {
  const files = sched.lines.filter((l) => l.who === who).map((l) => path.join(outDir, timing.lines[l.id].file));
  const L = lufs(files);
  gain[who] = TARGET_LUFS - L;
  console.log(`${who.padEnd(9)} ${L.toFixed(1)} LUFS -> gain ${gain[who] >= 0 ? '+' : ''}${gain[who].toFixed(1)} dB`);
}

const inputs = [], chains = [];
sched.lines.forEach((l, i) => {
  inputs.push('-i', path.join(outDir, timing.lines[l.id].file));
  chains.push(`[${i}:a]aresample=44100,aformat=channel_layouts=mono,volume=${gain[l.who].toFixed(2)}dB,adelay=${Math.round(l.start * 1000)}[a${i}]`);
});
const n = sched.lines.length;
const filter = `${chains.join(';')};${sched.lines.map((_, i) => `[a${i}]`).join('')}amix=inputs=${n}:normalize=0:dropout_transition=0,alimiter=limit=0.89:level=false,apad=whole_dur=${sched.total.toFixed(3)}[out]`;
const wav = path.join(outDir, 'dialogue.wav');
execFileSync('ffmpeg', ['-v', 'error', '-y', ...inputs, '-filter_complex', filter, '-map', '[out]', '-t', sched.total.toFixed(3), '-c:a', 'pcm_s16le', wav]);
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', wav, '-c:a', 'libmp3lame', '-b:a', '160k', wav.replace(/\.wav$/, '.mp3')]);

const mmss = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
for (const b of sched.beats) {
  const ls = sched.lines.filter((l) => l.beat === b.index);
  console.log(mmss(b.start).padStart(6), String(b.index + 1).padStart(2), b.shot.padEnd(13), ls.map((l) => `${l.who}: ${l.text}`).join(' | '));
}
const v = sched.verse;
if (v) console.log(`verse card: ${mmss(v.in)} -> ${mmss(v.out + v.fadeOut)} (${(v.out + v.fadeOut - v.in).toFixed(1)} s on screen)`);
console.log(`total ${mmss(sched.total)}  ->  ${path.relative(ROOT, wav)} (+ .mp3)`);
