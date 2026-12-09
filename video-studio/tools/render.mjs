#!/usr/bin/env node
// Deterministic frame capture: serves the project, opens the renderer page in
// headless Chromium, asks for each frame by time and pipes PNGs into ffmpeg.
//
//   node tools/render.mjs --ep episodes/style-test/episode.js \
//        [--timing out/style-test/timing.json] [--out out/style-test/picture.mp4]
//        [--stills 0.5,4,9.2 --stillsDir out/style-test/stills] [--from 0 --to 5]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
function loadPlaywright() {
  try { return require('playwright'); } catch {
    return require(path.join(execSync('npm root -g').toString().trim(), 'playwright'));
  }
}

function args() {
  const a = {}; const v = process.argv.slice(2);
  for (let i = 0; i < v.length; i++) if (v[i].startsWith('--')) a[v[i].slice(2)] = v[i + 1]?.startsWith('--') || v[i + 1] === undefined ? true : v[++i];
  return a;
}

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2', '.css': 'text/css' };
export function serve(root = ROOT) {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      const f = path.join(root, u);
      if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
      fs.createReadStream(f).pipe(res);
    });
    srv.listen(0, '127.0.0.1', () => resolve(srv));
  });
}

export async function openRenderer({ ep, timing }) {
  const srv = await serve();
  const port = srv.address().port;
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 720, height: 1280 } });
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  const q = new URLSearchParams({ ep: '/' + ep.replace(/^\/+/, '') });
  if (timing && fs.existsSync(path.join(ROOT, timing))) q.set('timing', '/' + timing.replace(/^\/+/, ''));
  await page.goto(`http://127.0.0.1:${port}/engine/page.html?${q}`);
  await page.waitForFunction(() => window.__ready || window.__error, null, { timeout: 120000 });
  const err = await page.evaluate(() => window.__error);
  if (err) { console.error(logs.join('\n')); throw new Error(err); }
  const meta = await page.evaluate(() => window.__meta);
  const close = async () => { await browser.close(); srv.close(); };
  const frame = async (t) => Buffer.from((await page.evaluate((tt) => window.renderFrame(tt), t)).split(',')[1], 'base64');
  return { page, meta, frame, close, logs };
}

async function main() {
  const a = args();
  if (!a.ep) { console.error('usage: render.mjs --ep episodes/<name>/episode.js [--timing ...] [--out ...] [--stills t1,t2]'); process.exit(1); }
  const r = await openRenderer({ ep: a.ep, timing: a.timing });
  const { fps, total } = r.meta;
  console.log(`episode loaded: ${total.toFixed(2)}s @ ${fps}fps`);
  if (a.sched) { fs.mkdirSync(path.dirname(path.resolve(a.sched)), { recursive: true }); fs.writeFileSync(path.resolve(a.sched), JSON.stringify(r.meta.sched, null, 2)); }
  try {
    if (a.stills) {
      const dir = path.resolve(a.stillsDir || 'out/stills');
      fs.mkdirSync(dir, { recursive: true });
      for (const t of String(a.stills).split(',').map(Number)) {
        fs.writeFileSync(path.join(dir, `t_${t.toFixed(2)}.png`), await r.frame(t));
      }
      console.log(`stills -> ${dir}`);
    }
    if (a.out) {
      const from = Number(a.from ?? 0), to = Math.min(Number(a.to ?? total), total);
      const n = Math.round((to - from) * fps);
      fs.mkdirSync(path.dirname(path.resolve(a.out)), { recursive: true });
      const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'png', '-i', '-',
        '-c:v', 'libx264', '-preset', 'medium', '-crf', '15', '-pix_fmt', 'yuv420p', '-r', String(fps), path.resolve(a.out)], { stdio: ['pipe', 'inherit', 'inherit'] });
      const t0 = Date.now();
      for (let i = 0; i < n; i++) {
        const png = await r.frame(from + i / fps);
        if (!ff.stdin.write(png)) await new Promise((res) => ff.stdin.once('drain', res));
        if (i % 60 === 0) process.stdout.write(`frame ${i}/${n} (${((Date.now() - t0) / 1000).toFixed(0)}s)\n`);
      }
      ff.stdin.end();
      await new Promise((res, rej) => ff.on('close', (c) => (c === 0 ? res() : rej(new Error('ffmpeg exit ' + c)))));
      console.log(`picture -> ${a.out} (${n} frames in ${((Date.now() - t0) / 1000).toFixed(0)}s)`);
    }
  } finally {
    const warn = r.logs.filter((l) => /error|warn/i.test(l));
    if (warn.length) console.log(warn.slice(0, 20).join('\n'));
    await r.close();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(e); process.exit(1); });
