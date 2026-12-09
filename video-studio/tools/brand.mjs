#!/usr/bin/env node
// Page branding from the real cast: profile logo, wordmark and cover photo.
//   node tools/brand.mjs [--name "Little Clay Stories"] [--only logo,wordmark,cover] [--out out/brand]
// The 3D cast is rendered on a transparent canvas (engine/brand.js); the
// backdrop, glow and type are laid out in HTML and screenshotted at exact size.
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './render.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const pw = (() => { try { return require('playwright'); } catch { return require(path.join(execSync('npm root -g').toString().trim(), 'playwright')); } })();
const a = {}; { const v = process.argv.slice(2); for (let i = 0; i < v.length; i++) if (v[i].startsWith('--')) a[v[i].slice(2)] = v[++i]; }

const NAME = a.name || 'Little Clay Stories';
const VERSE = { text: 'We are the clay, and thou our potter.', ref: 'Isaiah 64:8 · KJV' };
const OUT = path.resolve(a.out || 'out/brand');
const ONLY = a.only ? a.only.split(',') : ['logo', 'wordmark', 'cover'];
fs.mkdirSync(OUT, { recursive: true });

// house palette: the studio backdrop plus Clay's gold
const C = { top: '#e2e0f3', mid: '#bdb9de', low: '#a29fc8', deep: '#6f68a6', ink: '#3a3260', gold: '#d9a441', goldHi: '#f3cf7a', glow: '255,212,126' };
const studioBg = `linear-gradient(180deg, ${C.top} 0%, ${C.mid} 62%, ${C.low} 100%)`;
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Jesus' right hand resting on Clay's shoulder (cover group)
const HAND_ON_SHOULDER = { shoulderR: [-0.42, 0, 0.02], elbowR: [-0.18, 0, 0], head: [0.16, -0.3, 0] };

const glowSpot = ([x, y], r, k = 1) => `<div style="position:absolute;left:${x - r}px;top:${y - r}px;width:${2 * r}px;height:${2 * r}px;border-radius:50%;
  background:radial-gradient(circle, rgba(255,246,214,${0.95 * k}) 0%, rgba(${C.glow},${0.75 * k}) 14%, rgba(${C.glow},${0.28 * k}) 42%, rgba(${C.glow},0) 70%);mix-blend-mode:screen"></div>`;

const JOBS = {
  // Square profile picture. Platforms crop it to a circle, so everything that
  // matters sits inside the gold ring.
  logo: {
    w: 1024, h: 1024,
    scene: { w: 880, h: 880, fov: 28, cam: [0.17, 1.26, 1.36], look: [0.02, 1.16, 0],
      chars: [{ id: 'clay', yaw: -0.32, expr: 'happy', glow: 1, pose: { head: [0.02, 0.1, -0.04] } }] },
    html: ({ png, anchors }) => {
      const R = 440, O = 512 - R, g = anchors[0].glow;
      return `<div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 45%, ${C.deep} 0%, #4d4683 100%)"></div>
      <div style="position:absolute;left:${O - 16}px;top:${O - 16}px;width:${2 * R + 32}px;height:${2 * R + 32}px;border-radius:50%;
        background:conic-gradient(from 210deg, ${C.goldHi}, ${C.gold}, #b07d24, ${C.gold}, ${C.goldHi}, ${C.gold}, ${C.goldHi});box-shadow:0 0 40px rgba(${C.glow},0.35)"></div>
      <div style="position:absolute;left:${O}px;top:${O}px;width:${2 * R}px;height:${2 * R}px;border-radius:50%;overflow:hidden;background:${studioBg}">
        <div style="position:absolute;left:${R - 330}px;top:40px;width:660px;height:660px;border-radius:50%;background:radial-gradient(circle, rgba(255,248,228,0.85) 0%, rgba(255,248,228,0) 65%)"></div>
        <img src="${png}" style="position:absolute;left:0;top:0;width:${2 * R}px;height:${2 * R}px">
        ${g ? glowSpot(g, 150, 1) : ''}
      </div>`;
    },
  },
  // Horizontal lockup: badge + name, on a transparent background.
  wordmark: {
    w: 1540, h: 560, needs: 'logo',
    html: ({ logo }) => {
      const [l1, ...rest] = NAME.split(' '); const l2 = rest.join(' ');
      return `<img src="${logo}" style="position:absolute;left:30px;top:30px;width:500px;height:500px;border-radius:50%">
      <div style="position:absolute;left:580px;top:0;height:560px;display:flex;flex-direction:column;justify-content:center">
        <div style="font-family:Fraunces;font-weight:800;font-size:150px;line-height:0.95;letter-spacing:-2px;color:${C.ink}">${esc(l1)}<br>${esc(l2)}</div>
        <div style="margin-top:26px;font-family:Fraunces;font-style:italic;font-weight:600;font-size:44px;color:${C.deep}">${esc(VERSE.text)}</div>
      </div>`;
    },
  },
  // Facebook page cover. Upload size 1640x624; phones show roughly the middle
  // 16:9 (x 265..1375), so type and cast both stay inside that band.
  cover: {
    w: 1640, h: 624,
    scene: { w: 1640, h: 624, fov: 22, cam: [0.15, 1.12, 6.3], look: [0.15, 0.98, 0],
      chars: [
        { id: 'lamb', x: 0.18, z: 0.45, yaw: 0.45, expr: 'happy' },
        { id: 'clay', x: 0.58, z: 0.12, yaw: 0.3, expr: 'happy', glow: 1, pose: { head: [-0.22, 0.22, 0] } },
        { id: 'jesus', x: 1.02, z: -0.1, yaw: -0.18, expr: 'happy', pose: HAND_ON_SHOULDER },
        { id: 'sparrow', x: 1.5, z: 0.55, yaw: -0.35, expr: 'happy' },
        { id: 'neighbor', x: 1.72, z: -0.02, yaw: -0.4, expr: 'happy' },
      ] },
    html: ({ png, anchors }) => {
      const jesus = anchors.find((x) => x.id === 'jesus'); const clay = anchors.find((x) => x.id === 'clay');
      return `<div style="position:absolute;inset:0;background:${studioBg}"></div>
      <div style="position:absolute;left:${jesus.head[0] - 420}px;top:${jesus.head[1] - 420}px;width:840px;height:840px;border-radius:50%;
        background:radial-gradient(circle, rgba(255,247,226,0.95) 0%, rgba(255,240,205,0.45) 32%, rgba(255,240,205,0) 66%)"></div>
      <img src="${png}" style="position:absolute;left:0;top:0;width:1640px;height:624px">
      ${clay.glow ? glowSpot(clay.glow, 60, 0.9) : ''}
      <div style="position:absolute;left:300px;top:0;width:520px;height:560px;display:flex;flex-direction:column;justify-content:center">
        <div style="font-family:Fraunces;font-weight:800;font-size:88px;line-height:0.98;letter-spacing:-1.5px;color:${C.ink}">${esc(NAME.replace(/ (\S+)$/, ' $1')).replace(/^(\S+) /, '$1<br>')}</div>
        <div style="width:90px;height:5px;border-radius:3px;margin:26px 0 22px;background:linear-gradient(90deg, ${C.gold}, ${C.goldHi})"></div>
        <div style="font-family:Fraunces;font-style:italic;font-weight:600;font-size:34px;line-height:1.2;color:${C.ink}">“${esc(VERSE.text).replace(/, /, ",<br>")}”</div>
        <div style="margin-top:12px;font-family:Inter, 'DejaVu Sans', sans-serif;font-weight:600;font-size:19px;letter-spacing:3px;text-transform:uppercase;color:${C.deep}">${esc(VERSE.ref)}</div>
      </div>`;
    },
  },
};

const srv = await serve(ROOT);
const browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 1800, height: 1100 }, deviceScaleFactor: 1 });
  const logs = []; page.on('console', (m) => logs.push(m.text())); page.on('pageerror', (e) => logs.push(e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/engine/brand.html`);
  await page.waitForFunction(() => window.__ready, null, { timeout: 120000 }).catch(() => { throw new Error(logs.join('\n')); });
  await page.evaluate(() => document.fonts.load('800 40px Fraunces').then(() => document.fonts.load('italic 600 40px Fraunces')));
  const done = {};
  const order = ['logo', 'wordmark', 'cover'].filter((k) => ONLY.includes(k) || ONLY.some((o) => JOBS[o]?.needs === k));
  for (const k of order) {
    const job = JOBS[k];
    const r3 = job.scene ? await page.evaluate((s) => window.render3d(s), job.scene) : {};
    const inner = job.html({ ...r3, logo: done.logo && `data:image/png;base64,${done.logo.toString('base64')}` });
    await page.evaluate(([w, h, html]) => { const s = document.getElementById('stage'); s.style.width = w + 'px'; s.style.height = h + 'px'; s.innerHTML = html; }, [job.w, job.h, inner]);
    await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode().catch(() => {}))).then(() => document.fonts.ready));
    const buf = await page.locator('#stage').screenshot({ omitBackground: true });
    done[k] = buf;
    if (ONLY.includes(k)) { const f = path.join(OUT, `${k}.png`); fs.writeFileSync(f, buf); console.log(`${k} -> ${path.relative(ROOT, f)} (${job.w}x${job.h})`); }
  }
  const errs = logs.filter((l) => /error/i.test(l)); if (errs.length) console.log(errs.join('\n'));
} finally { await browser.close(); srv.close(); }
