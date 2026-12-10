// Quote pictures for an episode, from episodes/<name>/quotes.js (`original`, `verses`).
//
//   node tools/quotes.mjs --ep episodes/just-clay/episode.js [--out out/just-clay/quotes]
//
// For every quote it writes two 1080x1920 PNGs:
//   overlay/  the quote on a transparent background, in a soft dark panel in the
//             upper part of the frame (clear of the speech captions), to lay over
//             the video in an editor
//   card/     the quote over a blurred, darkened scene from the episode, to use as
//             its own clip or as a post
// plus preview.png (a few of each, the overlays shown over a frame of the video).
// Original quotes are set in Fraunces, verses in Fraunces italic with the reference
// in gold (as on the verse card); `*...*` in a quote marks words set in gold.
// All type stays inside y 285..1635, the part a 4:5 feed crop keeps.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { openRenderer } from './render.mjs';

const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf('--' + k); return i < 0 ? undefined : args[i + 1]; };
const ep = opt('ep');
if (!ep) { console.error('usage: quotes.mjs --ep episodes/<name>/episode.js [--out out/<name>/quotes]'); process.exit(1); }
const name = path.basename(path.dirname(ep));
const outDir = path.resolve(opt('out') || `out/${name}/quotes`);
const { original = [], verses = [], backs } = await import(pathToFileURL(path.resolve(path.dirname(ep), 'quotes.js')).href);
// the two moments of the episode blurred behind the cards: quotes.js `backs`, or
// episode 1's dusk wide with the whole cast and Clay's glowing close-up
const BACKS = backs || [56.0, 45.2];
const items = [
  ...original.map((q, i) => ({ ...q, file: `q${String(i + 1).padStart(2, '0')}-${q.id}`, kind: 'original', back: i % 2 })),
  ...verses.map((q, i) => ({ ...q, file: `v${String(i + 1).padStart(2, '0')}-${q.id}`, kind: 'verse', back: 0 })),
];

const r = await openRenderer({ ep, timing: `out/${name}/timing.json` });
try {
  const backs = [];
  for (const t of BACKS) backs.push(await r.page.evaluate((tt) => window.renderFrame(tt, { overlay: false }), t));
  const pics = await r.page.evaluate(async ({ items, backs }) => {
    for (const [w, st, f] of [[600, 'normal', 'fraunces-latin-600-normal.woff2'], [800, 'normal', 'fraunces-latin-800-normal.woff2'], [600, 'italic', 'fraunces-latin-600-italic.woff2']]) {
      const ff = new FontFace('Fraunces', `url(/engine/fonts/${f})`, { weight: String(w), style: st });
      document.fonts.add(await ff.load());
    }
    await document.fonts.load('bold 26px "DejaVu Sans"');
    const imgs = await Promise.all(backs.map(async (u) => { const im = new Image(); im.src = u; await im.decode(); return im; }));
    const W = 1080, H = 1920;
    const WHITE = '#fffaf0', GOLD = '#f5d77f', REF = '#e8cf6c';

    // words, each made of runs with a gold flag ("*...*" may start or end inside a
    // word, so punctuation stays attached to the word it follows)
    const words = (text) => {
      const out = []; let gold = false, cur = null;
      for (const ch of text) {
        if (ch === '*') { gold = !gold; continue; }
        if (/\s/.test(ch)) { cur = null; continue; }
        if (!cur) { cur = { runs: [] }; out.push(cur); }
        const last = cur.runs.at(-1);
        if (last && last.gold === gold) last.t += ch; else cur.runs.push({ t: ch, gold });
      }
      return out;
    };
    // wrap into lines no wider than maxW, shrinking the size until it fits maxLines;
    // then narrow the measure as far as the line count allows, so lines come out
    // even (no single word left alone on the last line)
    const wrap = (x, ws, sp, maxW) => {
      const lines = [[]]; let lw = 0;
      for (const it of ws) {
        if (lines.at(-1).length && lw + sp + it.width > maxW) { lines.push([]); lw = 0; }
        lines.at(-1).push(it); lw += (lines.at(-1).length > 1 ? sp : 0) + it.width;
      }
      return lines;
    };
    const layout = (x, q, font, size0, minSize, maxW, maxLines) => {
      const ws = words(q.text);
      for (let size = size0; size >= minSize; size -= 2) {
        x.font = font(size);
        const sp = x.measureText(' ').width;
        for (const it of ws) { for (const run of it.runs) run.width = x.measureText(run.t).width; it.width = it.runs.reduce((a, run) => a + run.width, 0); }
        const lines = wrap(x, ws, sp, maxW);
        if (lines.length <= maxLines || size - 2 < minSize) {
          let w = maxW;
          while (w > 200 && wrap(x, ws, sp, w - 4).length === lines.length) w -= 4;
          const out = { size, sp, lines: wrap(x, ws, sp, w) };
          // one word alone on the last line: try a slightly smaller size (up to 6 px)
          const orphan = out.lines.length > 1 && out.lines.at(-1).length === 1;
          if (!orphan || size0 - size >= 6 || size - 2 < minSize) return out;
        }
      }
    };
    const drawLines = (x, L, font, cx, top, lineH) => {
      x.font = font(L.size); x.textBaseline = 'alphabetic'; x.textAlign = 'left';
      L.lines.forEach((ln, i) => {
        const total = ln.reduce((s, it) => s + it.width, 0) + L.sp * (ln.length - 1);
        let px = cx - total / 2; const y = top + (i + 0.78) * lineH;
        for (const it of ln) {
          for (const run of it.runs) {
            x.shadowColor = run.gold ? 'rgba(255,190,90,0.55)' : 'rgba(8,6,24,0.55)';
            x.shadowBlur = run.gold ? 22 : 12; x.shadowOffsetY = run.gold ? 0 : 3;
            x.fillStyle = run.gold ? GOLD : WHITE;
            x.fillText(run.t, px, y); px += run.width;
          }
          px += L.sp;
        }
      });
      x.shadowColor = 'transparent';
    };
    const drawRef = (x, text, cx, y) => {
      x.font = 'bold 26px "DejaVu Sans", sans-serif'; x.letterSpacing = '5px'; x.textAlign = 'center';
      x.shadowColor = 'rgba(8,6,24,0.6)'; x.shadowBlur = 8; x.fillStyle = REF;
      x.fillText(`${text} · KJV`.toUpperCase(), cx + 2.5, y);
      x.letterSpacing = '0px'; x.shadowColor = 'transparent';
    };
    const fontFor = (q) => (q.kind === 'verse' ? (s) => `italic 600 ${s}px Fraunces` : (s) => `600 ${s}px Fraunces`);
    const quoted = (q) => (q.kind === 'verse' ? { ...q, text: `“${q.text}”` } : q);
    const roundRect = (x, a, b, w, h, rr) => { x.beginPath(); x.roundRect(a, b, w, h, rr); };

    const res = {};
    for (const q0 of items) {
      const q = quoted(q0), font = fontFor(q0);
      // ---- overlay: panel centred at y 560
      {
        const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
        const L = layout(x, q, font, 64, 44, 820, 4), lineH = L.size * 1.24;
        const refH = q0.ref ? 58 : 0, h = L.lines.length * lineH + refH + 84, top = 560 - h / 2;
        roundRect(x, 70, top, W - 140, h, 40); x.fillStyle = 'rgba(16,12,40,0.55)'; x.fill();
        drawLines(x, L, font, W / 2, top + 42, lineH);
        if (q0.ref) drawRef(x, q0.ref, W / 2, top + 42 + L.lines.length * lineH + 40);
        res[`overlay/${q0.file}`] = c.toDataURL('image/png');
      }
      // ---- card: blurred scene, quote centred
      {
        const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
        x.filter = 'blur(24px) saturate(1.1)'; x.drawImage(imgs[q0.back], -110, -180, W + 220, H + 360); x.filter = 'none';
        const g = x.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, 'rgba(16,10,40,0.55)'); g.addColorStop(0.5, 'rgba(16,10,40,0.38)'); g.addColorStop(1, 'rgba(16,10,40,0.62)');
        x.fillStyle = g; x.fillRect(0, 0, W, H);
        const L = layout(x, q, font, 84, 54, 860, 6), lineH = L.size * 1.22;
        const h = L.lines.length * lineH, top = 930 - h / 2;
        x.fillStyle = 'rgba(242,211,121,0.9)'; x.fillRect(W / 2 - 50, top - 70, 100, 6);
        drawLines(x, L, font, W / 2, top, lineH);
        if (q0.ref) drawRef(x, q0.ref, W / 2, top + h + 70);
        x.font = 'bold 24px "DejaVu Sans", sans-serif'; x.letterSpacing = '6px'; x.textAlign = 'center';
        x.fillStyle = 'rgba(255,250,240,0.72)'; x.fillText('LITTLE CLAY STORIES', W / 2 + 3, 1560); x.letterSpacing = '0px';
        res[`card/${q0.file}`] = c.toDataURL('image/png');
      }
    }
    return res;
  }, { items, backs });

  for (const [k, u] of Object.entries(pics)) {
    const f = path.join(outDir, `${k}.png`);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64'));
  }
  // preview: 3 overlays over a frame of the video, 3 cards
  const vid = path.resolve(`out/${name}/${name}.mp4`);
  const pick = [items[0], items[4], items[13]].map((it) => it.file);
  const prev = path.join(outDir, 'preview.png');
  if (fs.existsSync(vid)) {
    const ins = ['-ss', '20.0', '-i', vid];
    for (const p of pick) ins.push('-i', path.join(outDir, 'overlay', `${p}.png`));
    for (const p of pick) ins.push('-i', path.join(outDir, 'card', `${p}.png`));
    const fc = '[0:v]scale=1080:1920,setsar=1,split=3[b0][b1][b2];'
      + [0, 1, 2].map((i) => `[b${i}][${i + 1}:v]overlay=0:0,scale=360:640[o${i}]`).join(';')
      + ';' + [0, 1, 2].map((i) => `[${i + 4}:v]scale=360:640[c${i}]`).join(';')
      + ';[o0][o1][o2][c0][c1][c2]hstack=6[out]';
    execFileSync('ffmpeg', ['-v', 'error', '-y', ...ins, '-filter_complex', fc, '-map', '[out]', '-frames:v', '1', prev]);
  }
  console.log(`${items.length} quotes -> ${path.relative(process.cwd(), outDir)}/{overlay,card}/ (+ preview.png)`);
} finally {
  const warn = r.logs.filter((l) => /error/i.test(l));
  if (warn.length) console.log(warn.slice(0, 10).join('\n'));
  await r.close();
}
