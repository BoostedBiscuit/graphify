#!/usr/bin/env node
// Render a character turnaround + face close-ups in the studio page.
//   node tools/turnaround.mjs --char jesus [--out out/characters/jesus]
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
const out = path.resolve(a.out || `out/characters/${char}`);
fs.mkdirSync(out, { recursive: true });

const VIEWS = [
  ['1-front', { yaw: 0 }], ['2-three-quarter', { yaw: -0.65 }], ['3-side', { yaw: -Math.PI / 2 }], ['4-back', { yaw: Math.PI }],
  ['5-face', { mode: 'face', yaw: -0.35 }], ['6-face-happy', { mode: 'face', yaw: 0.2, expr: 'happy' }],
];

const srv = await serve(ROOT);
const browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 720, height: 1280 } });
  const logs = []; page.on('console', (m) => logs.push(m.text())); page.on('pageerror', (e) => logs.push(e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/engine/studio.html?char=${char}`);
  await page.waitForFunction(() => window.__ready || window.__error, null, { timeout: 120000 });
  const err = await page.evaluate(() => window.__error);
  if (err) throw new Error(err + '\n' + logs.join('\n'));
  const files = [];
  for (const [name, view] of VIEWS) {
    const url = await page.evaluate((v) => window.renderView(v), view);
    const f = path.join(out, `${name}.png`);
    fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64')); files.push(f);
  }
  execFileSync('python3', ['-I', path.join(ROOT, 'tools/sheet.py'), path.join(out, 'sheet.png'), ...files, '--cols', '6', '--w', '300']);
  console.log(`turnaround -> ${out}`);
  const errs = logs.filter((l) => /error/i.test(l)); if (errs.length) console.log(errs.join('\n'));
} finally { await browser.close(); srv.close(); }
