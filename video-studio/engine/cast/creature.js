// Shared helpers for non-human cast members (lamb, sparrow, ...):
// a lofted head from a vertical profile with an adjustable snout/muzzle, head
// surface sampling (so the shared face sits correctly), lumpy shells for wool
// or feathers, and small rigid props parented to bones.
import * as THREE from 'three';
import { rng } from '../lowpoly.js';

const lerp = (a, b, u) => a + (b - a) * u;
const clamp01 = (x) => Math.max(0, Math.min(1, x));

/**
 * Loft a head and return sampling tools.
 * profile rows: [u (chin->crown), rx, rz, zOffset, snout] in head-height units.
 * o: { chin, hh, w (width scale), d (depth scale), snoutW (radians), color, colorAt, n, jitter }
 */
export function headTools(B, o) {
  const hh = o.hh, w = o.w ?? 1, d = o.d ?? 1, sw = o.snoutW ?? 0.22;
  const st = o.profile.map(([u, rx, rz, zo, sn]) => ({ u, y: o.chin + u * hh, rx: rx * hh * w, rz: rz * hh * d, z: zo * hh, sn }));
  const snout = (amt) => (th) => 1 + amt * Math.exp(-(((th - Math.PI / 2) / sw) ** 2));
  B.loft(st.map((h) => ({ p: [0, h.y, h.z], r: [h.rx, h.rz], w: 'head', shape: snout(h.sn) })),
    { n: o.n ?? 14, color: o.color, colorAt: o.colorAt, capStart: true, capEnd: true, jitter: o.jitter ?? 0.05 });
  const headAt = (u) => {
    let i = 0; while (i < st.length - 2 && st[i + 1].u < u) i++;
    const a = st[i], b = st[i + 1]; const t = clamp01((u - a.u) / (b.u - a.u));
    return { y: o.chin + u * hh, rx: lerp(a.rx, b.rx, t), rz: lerp(a.rz, b.rz, t), z: lerp(a.z, b.z, t), sn: lerp(a.sn, b.sn, t) };
  };
  const headPoint = (u, th, pad = 0) => {
    const h = headAt(u); const m = snout(h.sn)(th);
    return [Math.cos(th) * (h.rx * m + pad), h.y, h.z + Math.sin(th) * (h.rz * m + pad)];
  };
  /**
   * Lumpy shell over the head (wool caps, feather crests).
   * s: { from(th)->u, to, rows, n, pad(u,th,f) | number, noise, color, colorAt, capEnd, capLift, seed, jitter }
   */
  const shell = (s) => {
    const rows = s.rows ?? 5, n = s.n ?? 16; const R = rng(s.seed ?? 7);
    const to = typeof s.to === 'function' ? s.to : () => s.to ?? 1;
    const out = [];
    for (let j = 0; j <= rows; j++) {
      const f = j / rows; const row = [];
      for (let k = 0; k < n; k++) {
        const th = Math.PI / 2 + (2 * Math.PI * k) / n;
        const u = lerp(s.from(th), to(th), f);
        const pad = typeof s.pad === 'function' ? s.pad(u, th, f) : s.pad ?? 0.03 * hh;
        row.push({ v: headPoint(u, th, pad + (s.noise ?? 0) * hh * (R() - 0.5) * 2), w: 'head' });
      }
      out.push(row);
    }
    B.grid(out, { color: s.color, colorAt: s.colorAt, closed: true, capEnd: s.capEnd ?? true, capLift: s.capLift, jitter: s.jitter ?? 0.1 });
  };
  return { headAt, headPoint, shell, st, cloud: (c) => cloudShell(B, headPoint, c) };
}

/**
 * Rounded lumpy cloud over the head (curly hair, wool puffs). Row 0 sits on
 * the scalp at the hairline; the rest lies on a noisy ellipsoid that closes
 * at the top.
 * c: { hairline(th)->u, center:[x,y,z], rx, ry, rzFront, rzBack, pad, noise, rows, n, color, colorAt, R, w }
 */
export function cloudShell(B, headPoint, c) {
  const rows = c.rows ?? 8, n = c.n ?? 22, R = c.R || rng(c.seed ?? 3), out = [];
  for (let j = 0; j <= rows; j++) {
    const f = j / rows; const row = [];
    for (let k = 0; k < n; k++) {
      const th = Math.PI / 2 + (2 * Math.PI * k) / n;
      const b0 = headPoint(c.hairline(th), th, c.pad ?? 0);
      const hd = Math.hypot(b0[0] - c.center[0], b0[2] - c.center[2]);
      const phi = lerp(Math.atan2(b0[1] - c.center[1], hd), Math.PI / 2, f * 0.97);
      const rz = Math.sin(th) > 0 ? lerp(c.rx, c.rzFront ?? c.rx, Math.sin(th)) : lerp(c.rx, c.rzBack ?? c.rx, -Math.sin(th));
      const nz = 1 + (R() - 0.5) * 2 * (c.noise ?? 0.08);
      const cp = [c.center[0] + Math.cos(phi) * Math.cos(th) * c.rx * nz, c.center[1] + Math.sin(phi) * c.ry * nz, c.center[2] + Math.cos(phi) * Math.sin(th) * rz * nz];
      const m = j === 0 ? 0 : j === 1 ? 0.75 : 1;
      row.push({ v: [lerp(b0[0], cp[0], m), lerp(b0[1], cp[1], m), lerp(b0[2], cp[2], m)], w: c.w || 'head' });
    }
    out.push(row);
  }
  B.grid(out, { color: c.color, colorAt: c.colorAt, closed: true, capEnd: true, capLift: c.capLift, jitter: c.jitter ?? 0.12 });
}

// Per-station lumpy shape (wool, down feathers): call once per station.
export function lumps(R, amp = 0.07, freq = 5) {
  const p1 = R() * 6.28, p2 = R() * 6.28, a2 = 0.4 + R() * 0.4;
  return (th) => 1 + amp * (Math.sin(freq * th + p1) * 0.6 + Math.sin((freq + 2) * th + p2) * 0.4 * a2 + (R() - 0.5) * 0.5);
}

// A small rigid prop parented to a bone, placed in world-rest coordinates.
export function prop(ch, bone, mesh, pos, rot) {
  const j = ch.skel.joints[bone].pos;
  mesh.position.set(pos[0] - j[0], pos[1] - j[1], pos[2] - j[2]);
  if (rot) mesh.rotation.set(rot[0], rot[1], rot[2]);
  mesh.castShadow = true;
  ch.bones[bone].add(mesh);
  return mesh;
}

export const flatMat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.9, ...extra });

// y-banded weights for a vertical body: bands = [[y, weights], ...] ascending.
export function bandWeights(bands) {
  return (y) => {
    if (y <= bands[0][0]) return bands[0][1];
    for (let i = 0; i < bands.length - 1; i++) {
      const [y0, w0] = bands[i], [y1, w1] = bands[i + 1];
      if (y <= y1) {
        const t = (y - y0) / (y1 - y0);
        const A = typeof w0 === 'string' ? { [w0]: 1 } : Object.fromEntries(w0);
        const Bm = typeof w1 === 'string' ? { [w1]: 1 } : Object.fromEntries(w1);
        const out = {};
        for (const k of new Set([...Object.keys(A), ...Object.keys(Bm)])) out[k] = (A[k] || 0) * (1 - t) + (Bm[k] || 0) * t;
        return Object.entries(out).filter(([, x]) => x > 1e-4);
      }
    }
    return bands.at(-1)[1];
  };
}
