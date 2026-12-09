#!/usr/bin/env node
// Render a character turnaround + face close-ups in the studio page.
//   node tools/turnaround.mjs --char clay [--views turnaround|expr] [--out out/characters/clay]
//   node tools/turnaround.mjs --char jesus,clay          (lineup)
import fs from 'node:fs';
import path from 'node:path';
import { execSync, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './render.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const pw = (() => { try { return require('playwright'); } catch { return require(path.join(execSync('npm root -g').toString().trim(), 'playwright')); } })();
const a = Object.fromEntries(process.argv.slice(2).reduce((acc, v, i, arr) => (v.startsWith('--') ? [...acc, [v.slice(2), arr[i + 1]]] : acc), []));
const char = a.char || 'jesus';
const out = path.resolve(a.out || `out/characters/${char.replace(/,/g, '-')}`);
fs.mkdirSync(out, { recursive: true });

// view sets: turnaround (default), expr (face expressions), lineup (several characters, wide canvas)
const SETS = {
  turnaround: [
    ['1-front', { yaw: 0 }], ['2-three-quarter', { yaw: -0.65 }], ['3-side', { yaw: -Math.PI / 2 }], ['4-back', { yaw: Math.PI }],
    ['5-face', { mode: 'face', yaw: -0.35 }], ['6-face-happy', { mode: 'face', yaw: 0.2, expr: 'happy' }],
  ],
  expr: ['neutral', 'happy', 'joy', 'worried', 'sad', 'surprised', 'determined', 'calm'].map((e, i) => [`expr-${i + 1}-${e}`, { mode: 'face', yaw: -0.25, expr: e }]),
  lineup: [['lineup-front', { yaw: 0 }], ['lineup-three-quarter', { yaw: -0.5 }]],
};
const set = a.views || (char.includes(',') ? 'lineup' : 'turnaround');
const VIEWS = SETS[set];
const [VW, VH] = set === 'lineup' ? [1280, 1000] : [720, 1280];

const srv = await serve(ROOT);
const browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: VW, height: VH } });
  const logs = []; page.on('console', (m) => logs.push(m.text())); page.on('pageerror', (e) => logs.push(e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/engine/studio.html?char=${char}&w=${VW}&h=${VH}`);
  await page.waitForFunction(() => window.__ready || window.__error, null, { timeout: 120000 });
  const err = await page.evaluate(() => window.__error);
  if (err) throw new Error(err + '\n' + logs.join('\n'));
  const files = [];
  for (const [name, view] of VIEWS) {
    const url = await page.evaluate((v) => window.renderView(v), view);
    const f = path.join(out, `${name}.png`);
    fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64')); files.push(f);
  }
  const cols = set === 'lineup' ? 2 : set === 'expr' ? 4 : 6;
  execFileSync('python3', ['-I', path.join(ROOT, 'tools/sheet.py'), path.join(out, `sheet-${set}.png`), ...files, '--cols', String(cols), '--w', set === 'lineup' ? '640' : '300']);
  console.log(`turnaround -> ${out}`);
  const errs = logs.filter((l) => /error/i.test(l)); if (errs.length) console.log(errs.join('\n'));
} finally { await browser.close(); srv.close(); }
