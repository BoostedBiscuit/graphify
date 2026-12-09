// Post thumbnail for an episode: one clean frame of the episode (no captions or
// dust), shot with the camera in the episode's `thumb` spec, with a kicker line
// and the title set over the sky in Fraunces (the page's brand type).
//
//   node tools/thumb.mjs --ep episodes/just-clay/episode.js [--timing out/just-clay/timing.json] [--out out/just-clay]
//
// Writes <out>/thumbnail.png and thumbnail.jpg at the episode's output size
// (1080x1920). The spec (see episodes/just-clay/episode.js):
//   { t, camera: { from, look, fov }, kicker, title: [lines], accent: line index
//     in gold, glow: name of a point from build()'s points() to lift a little }
// Type stays between y 285 and 1635 of 1920, the part a 4:5 feed crop keeps.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { openRenderer } from './render.mjs';

const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf('--' + k); return i < 0 ? undefined : args[i + 1]; };
const ep = opt('ep');
if (!ep) { console.error('usage: thumb.mjs --ep episodes/<name>/episode.js [--timing out/<name>/timing.json] [--out out/<name>]'); process.exit(1); }
const name = path.basename(path.dirname(ep));
const outDir = path.resolve(opt('out') || `out/${name}`);
const r = await openRenderer({ ep, timing: opt('timing') || `out/${name}/timing.json` });

try {
  const url = await r.page.evaluate(async () => {
    const spec = window.__ep.thumb;
    if (!spec) throw new Error('the episode exports no `thumb` spec');
    const frame = window.renderFrame(spec.t, { camera: spec.camera, overlay: false });
    let glow = null;
    if (spec.glow && window.__world.points) {
      const v = window.__world.points()[spec.glow].clone().project(window.__camera);
      glow = [(v.x + 1) / 2, (1 - v.y) / 2];
    }
    for (const [w, st, f] of [[800, 'normal', 'fraunces-latin-800-normal.woff2'], [600, 'normal', 'fraunces-latin-600-normal.woff2']]) {
      const ff = new FontFace('Fraunces', `url(/engine/fonts/${f})`, { weight: String(w), style: st });
      document.fonts.add(await ff.load());
    }
    await document.fonts.load('bold 30px "DejaVu Sans"');
    const img = new Image(); img.src = frame; await img.decode();
    const W = img.width, H = img.height, S = W / 1080;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d');
    x.drawImage(img, 0, 0);

    // a soft warm lift on the glow point (additive), so it reads small
    if (glow) {
      const [gx, gy] = [glow[0] * W, glow[1] * H], R = 150 * S;
      const g = x.createRadialGradient(gx, gy, 0, gx, gy, R);
      g.addColorStop(0, 'rgba(255,236,180,0.55)'); g.addColorStop(0.25, 'rgba(255,200,110,0.28)'); g.addColorStop(1, 'rgba(255,180,90,0)');
      x.save(); x.globalCompositeOperation = 'lighter'; x.fillStyle = g; x.fillRect(gx - R, gy - R, 2 * R, 2 * R); x.restore();
    }
    // a little shade behind the type
    const sh = x.createLinearGradient(0, 0, 0, 950 * S);
    sh.addColorStop(0, 'rgba(18,12,48,0.3)'); sh.addColorStop(1, 'rgba(18,12,48,0)');
    x.fillStyle = sh; x.fillRect(0, 0, W, 950 * S);

    x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    // kicker
    x.font = `bold ${28 * S}px "DejaVu Sans", sans-serif`;
    x.letterSpacing = `${5 * S}px`;
    x.shadowColor = 'rgba(10,6,30,0.6)'; x.shadowBlur = 10 * S; x.shadowOffsetY = 2 * S;
    x.fillStyle = '#f2d379';
    x.fillText(spec.kicker.toUpperCase(), W / 2, 365 * S);
    // title
    x.letterSpacing = '0px';
    const size = 172 * S, lineH = 164 * S, base0 = 545 * S;
    x.font = `800 ${size}px Fraunces`;
    spec.title.forEach((line, i) => {
      const y = base0 + i * lineH;
      if (i === spec.accent) {
        x.shadowColor = 'rgba(255,190,90,0.75)'; x.shadowBlur = 34 * S; x.shadowOffsetY = 0;
        const g = x.createLinearGradient(0, y - size * 0.8, 0, y);
        g.addColorStop(0, '#fff0c2'); g.addColorStop(1, '#f2be55');
        x.fillStyle = g;
      } else {
        x.shadowColor = 'rgba(12,8,34,0.55)'; x.shadowBlur = 18 * S; x.shadowOffsetY = 6 * S;
        x.fillStyle = '#fffaf0';
      }
      x.fillText(line, W / 2, y);
    });
    // thin gold rule under the title
    x.shadowColor = 'transparent';
    x.fillStyle = 'rgba(242,211,121,0.9)';
    x.fillRect(W / 2 - 60 * S, base0 + (spec.title.length - 1) * lineH + 48 * S, 120 * S, 6 * S);
    return c.toDataURL('image/png');
  });
  fs.mkdirSync(outDir, { recursive: true });
  const png = path.join(outDir, 'thumbnail.png'), jpg = path.join(outDir, 'thumbnail.jpg');
  fs.writeFileSync(png, Buffer.from(url.split(',')[1], 'base64'));
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', png, '-q:v', '2', jpg]);
  console.log(`thumbnail -> ${path.relative(process.cwd(), png)} (+ .jpg)`);
} finally {
  const warn = r.logs.filter((l) => /error/i.test(l));
  if (warn.length) console.log(warn.slice(0, 10).join('\n'));
  await r.close();
}
