// Full-resolution (720x1280) compositor: nearest-neighbour 2x upscale of the
// 3D frame, floating dust specks, and all typography (hook title, speaker
// captions, "Follow for more" pill, verse card). Typography measurements
// come from the reference (STYLE_BIBLE.md §5).
import { rng, ease, seg, clamp01 } from './kit.js';
import { lineAt } from './timeline.js';

const SANS = '"DejaVu Sans", "Verdana", sans-serif';
const SERIF = '"DejaVu Serif", "Georgia", serif';

export const TYPE = {
  caption: { size: 37, lineH: 41, lastBaseline: 1058, maxW: 600, nameSize: 25, nameGap: 39 },
  hook: { size: 52, lineH: 60, firstBaseline: 250, subSize: 28, subBaseline: 494, subColor: '#f2d379', maxW: 640 },
  verse: { size: 38, lineH: 44.5, firstBaseline: 316, refSize: 25, refGap: 34, refColor: '#e8cf6c', maxW: 520 },
  pill: { cy: 820, h: 66, w: 552, text: 32 },
  // quote card after the verse: `*...*` words in gold
  quote: { size: 44, lineH: 54, centerY: 360, maxW: 540, gold: '#f2d379' },
};

export async function loadFonts() {
  await Promise.all([
    document.fonts.load(`bold 40px ${SANS}`),
    document.fonts.load(`bold 40px ${SERIF}`),
  ]);
}

export class Overlay {
  constructor(canvas, script, sched, o = {}) {
    this.c = canvas; this.x = canvas.getContext('2d');
    this.script = script; this.sched = sched;
    this.cast = script.cast || {};
    this.mascot = o.mascot || null; // { canvas, render(t) }
    this.smooth = !!o.smooth;        // picture already at output size: no pixel upscale
    this.S = canvas.width / 720;     // typography is laid out on a 720x1280 grid
    const r = rng(script.seed ?? 5);
    this.dust = Array.from({ length: o.dust ?? 46 }, () => ({
      x: r() * 720, y: r() * 1280, s: 1.4 + r() * 2.2, a: 0.18 + r() * 0.5,
      vx: (r() - 0.5) * 9, vy: -3 - r() * 9, ph: r() * 6.28,
    }));
  }

  draw(src, t) {
    const x = this.x;
    x.save();
    x.imageSmoothingEnabled = this.smooth;
    x.drawImage(src, 0, 0, this.c.width, this.c.height);
    x.setTransform(this.S, 0, 0, this.S, 0, 0);
    this.drawDust(t);
    this.drawHook(t);
    this.drawCaption(t);
    this.drawFollow(t);
    this.drawVerse(t);
    this.drawQuote(t);
    x.restore();
  }

  drawDust(t) {
    const x = this.x;
    for (const d of this.dust) {
      const px = ((d.x + d.vx * t + Math.sin(t * 0.6 + d.ph) * 6) % 720 + 720) % 720;
      const py = ((d.y + d.vy * t) % 1280 + 1280) % 1280;
      const tw = 0.65 + 0.35 * Math.sin(t * 2.1 + d.ph * 3);
      x.fillStyle = `rgba(235,242,246,${(d.a * tw).toFixed(3)})`;
      x.beginPath(); x.arc(px, py, d.s * 0.5, 0, Math.PI * 2); x.fill();
    }
  }

  // white text, dark outline, soft drop shadow
  outlined(text, cx, y, { font, fill = '#fff', stroke = 'rgba(4,6,12,0.95)', lw = 5, shadow = 'rgba(0,0,0,0.55)', sx = 1.5, sy = 2.5, blur = 3, letter = 0 }) {
    const x = this.x;
    x.font = font; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    if ('letterSpacing' in x) x.letterSpacing = `${letter}px`;
    x.lineJoin = 'round'; x.miterLimit = 2;
    x.shadowColor = shadow; x.shadowOffsetX = sx; x.shadowOffsetY = sy; x.shadowBlur = blur;
    x.strokeStyle = stroke; x.lineWidth = lw; x.strokeText(text, cx, y);
    x.shadowColor = 'transparent';
    x.fillStyle = fill; x.fillText(text, cx, y);
    if ('letterSpacing' in x) x.letterSpacing = '0px';
  }

  wrap(text, font, maxW) {
    const x = this.x; x.font = font;
    const out = [];
    for (const para of text.split('\n')) {
      let line = '';
      for (const w of para.split(/\s+/)) {
        const test = line ? line + ' ' + w : w;
        if (x.measureText(test).width > maxW && line) { out.push(line); line = w; } else line = test;
      }
      out.push(line);
    }
    return out;
  }

  drawHook(t) {
    const h = this.sched.hook; if (!h || t < h.in || t >= h.out) return;
    const T = TYPE.hook;
    const font = `bold ${T.size}px ${SANS}`;
    const lines = this.wrap(h.text, font, T.maxW);
    lines.forEach((ln, i) => this.outlined(ln, 360, T.firstBaseline + i * T.lineH, { font, lw: 4, stroke: 'rgba(0,0,0,0.9)', shadow: 'rgba(0,0,0,0.85)', sx: 3, sy: 3.5, blur: 1 }));
    if (h.sub) this.outlined(h.sub, 360, T.subBaseline, { font: `bold ${T.subSize}px ${SANS}`, fill: T.subColor, lw: 4, shadow: 'rgba(0,0,0,0.6)', sx: 1.5, sy: 2, blur: 2 });
  }

  drawCaption(t) {
    const l = lineAt(this.sched, t); if (!l) return;
    const T = TYPE.caption;
    const font = `bold ${T.size}px ${SANS}`;
    const lines = this.wrap(l.text, font, T.maxW);
    const first = T.lastBaseline - (lines.length - 1) * T.lineH;
    const who = this.cast[l.who] || {};
    this.outlined((who.label || l.who).toUpperCase(), 360, first - T.nameGap, { font: `bold ${T.nameSize}px ${SANS}`, fill: who.color || '#86b7de', lw: 4, letter: 0.5 });
    lines.forEach((ln, i) => this.outlined(ln, 360, first + i * T.lineH, { font, lw: 5 }));
  }

  drawVerse(t) {
    const v = this.sched.verse; if (!v) return;
    const a = Math.min(seg(t, v.in, v.in + v.fadeIn), 1 - seg(t, v.out, v.out + v.fadeOut));
    if (a <= 0) return;
    const T = TYPE.verse;
    const x = this.x; x.save(); x.globalAlpha = a;
    const font = `bold ${T.size}px ${SERIF}`;
    const lines = this.wrap(`"${v.text}"`, font, T.maxW);
    lines.forEach((ln, i) => this.outlined(ln, 360, T.firstBaseline + i * T.lineH, { font, lw: 7, stroke: 'rgba(0,0,0,0.92)', shadow: 'rgba(0,0,0,0.7)', sx: 2, sy: 3, blur: 3 }));
    const refY = T.firstBaseline + (lines.length - 1) * T.lineH + T.refGap;
    this.outlined(v.ref, 360, refY, { font: `bold ${T.refSize}px ${SANS}`, fill: T.refColor, lw: 4 });
    x.restore();
  }

  // Quote card (after the verse): serif, centred in the sky, "*...*" in gold
  // with a soft glow, a short gold rule above and below.
  drawQuote(t) {
    const q = this.sched.quote; if (!q) return;
    const a = Math.min(seg(t, q.in, q.in + q.fadeIn), 1 - seg(t, q.out, q.out + q.fadeOut));
    if (a <= 0) return;
    const T = TYPE.quote, x = this.x;
    const font = `bold ${T.size}px ${SERIF}`;
    x.save(); x.globalAlpha = a; x.font = font;
    // words made of runs with a gold flag
    const words = [];
    let gold = false;
    for (const w of q.text.split(/\s+/)) {
      const runs = []; let cur = '';
      for (const ch of w) {
        if (ch === '*') { if (cur) runs.push({ t: cur, gold }); cur = ''; gold = !gold; continue; }
        cur += ch;
      }
      if (cur) runs.push({ t: cur, gold });
      if (runs.length) words.push(runs);
    }
    const sp = x.measureText(' ').width;
    const wWidth = (runs) => runs.reduce((s, r) => s + x.measureText(r.t).width, 0);
    const lines = []; let ln = [], lw = 0;
    for (const w of words) {
      const ww = wWidth(w);
      if (ln.length && lw + sp + ww > T.maxW) { lines.push({ ln, lw }); ln = []; lw = 0; }
      lw += (ln.length ? sp : 0) + ww; ln.push(w);
    }
    if (ln.length) lines.push({ ln, lw });
    const top = T.centerY - (lines.length * T.lineH) / 2;
    const items = [];
    lines.forEach(({ ln, lw }, i) => {
      let px = 360 - lw / 2; const y = top + (i + 0.78) * T.lineH;
      for (const w of ln) {
        for (const r of w) { const rw = x.measureText(r.t).width; items.push({ ...r, cx: px + rw / 2, y }); px += rw; }
        px += sp;
      }
    });
    // outlines first (so a run's stroke never covers its neighbour), then the fills
    for (const it of items) this.outlined(it.t, it.cx, it.y, { font, fill: 'rgba(0,0,0,0)', lw: 7, stroke: 'rgba(0,0,0,0.92)', shadow: 'rgba(0,0,0,0.7)', sx: 2, sy: 3, blur: 3 });
    x.textAlign = 'center';
    for (const it of items) {
      x.shadowColor = it.gold ? 'rgba(255,190,90,0.65)' : 'transparent'; x.shadowBlur = it.gold ? 14 : 0; x.shadowOffsetX = 0; x.shadowOffsetY = 0;
      x.fillStyle = it.gold ? T.gold : '#ffffff'; x.fillText(it.t, it.cx, it.y);
    }
    // short gold rules above and below
    x.fillStyle = T.gold; x.shadowColor = 'rgba(0,0,0,0.6)'; x.shadowBlur = 3; x.shadowOffsetY = 1.5;
    for (const y of [top - 22, top + lines.length * T.lineH + 16]) x.fillRect(360 - 34, y, 68, 3);
    x.restore();
  }

  // Frosted pill: grows in, types "Follow for more", mascot pops up waving,
  // the + button is "pressed" and turns into a green check, then it fades.
  drawFollow(t) {
    const f = this.sched.follow; if (!f || t < f.in || t >= f.out) return;
    const x = this.x, T = TYPE.pill;
    const k = t - f.in, total = f.out - f.in;
    const grow = ease.outBack(seg(k, 0, 0.28));
    const fade = 1 - seg(k, total - 0.22, total);
    const w = T.w * grow, h = T.h, cx = 358, cy = T.cy;
    const left = cx - w / 2;
    x.save(); x.globalAlpha = fade;
    // body
    x.shadowColor = 'rgba(0,0,0,0.25)'; x.shadowBlur = 10; x.shadowOffsetY = 3;
    roundRect(x, left, cy - h / 2, w, h, h / 2);
    x.fillStyle = 'rgba(236,239,243,0.84)'; x.fill();
    x.shadowColor = 'transparent';
    x.strokeStyle = 'rgba(255,255,255,0.7)'; x.lineWidth = 1.5; x.stroke();
    if (grow > 0.6) {
      // button
      const bx = left + 43, by = cy, br = 22;
      const pressed = k > 1.45 && k < 1.75;
      const done = k >= 1.75;
      x.beginPath(); x.arc(bx, by, br * (pressed ? 0.92 : 1), 0, Math.PI * 2);
      x.fillStyle = done ? '#22a447' : pressed ? '#7aa7e8' : '#1d6fe0'; x.fill();
      x.strokeStyle = '#fff'; x.lineWidth = 4; x.lineCap = 'round'; x.beginPath();
      if (done) { x.moveTo(bx - 9, by + 1); x.lineTo(bx - 2, by + 8); x.lineTo(bx + 10, by - 7); }
      else { x.moveTo(bx - 10, by); x.lineTo(bx + 10, by); x.moveTo(bx, by - 10); x.lineTo(bx, by + 10); }
      x.stroke();
      // typed label
      const label = f.text || 'Follow for more';
      const n = Math.floor(label.length * seg(k, 0.35, 0.75));
      x.font = `bold ${T.text}px ${SANS}`; x.textAlign = 'left'; x.textBaseline = 'middle';
      x.fillStyle = '#262626'; x.fillText(label.slice(0, n), bx + 39, cy + 1);
    }
    // mascot pops up on the right end of the pill
    if (this.mascot && k > 0.55) {
      const pop = ease.outBack(seg(k, 0.55, 0.85));
      const img = this.mascot.render(t, k);
      const mw = 96 * pop, mh = 128 * pop;
      x.imageSmoothingEnabled = this.smooth;
      x.drawImage(img, left + w - 118 + (96 - mw) / 2, cy - 92 + (128 - mh), mw, mh);
    }
    x.restore();
  }
}

function roundRect(x, l, t, w, h, r) {
  x.beginPath();
  x.moveTo(l + r, t); x.lineTo(l + w - r, t); x.arc(l + w - r, t + r, r, -Math.PI / 2, Math.PI / 2);
  x.lineTo(l + r, t + h); x.arc(l + r, t + r, r, Math.PI / 2, Math.PI * 1.5); x.closePath();
}
export { clamp01 };
