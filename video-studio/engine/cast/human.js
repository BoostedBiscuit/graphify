// Generic realistic low-poly human: body type template + outfit + hair + face.
// Outfits colour body "zones" (tight clothes) and add loose garment shells
// (sweater hems, coat skirts, boot shafts) with ctx.wrap(). Hair, hats and
// beards are shells sampled off the head surface with ctx.headShell().
// Every cast member except Jesus is built from this, so the whole cast shares
// one anatomy and one face design.
import * as THREE from 'three';
import { buildSkeleton, Builder, assemble, rng } from '../lowpoly.js';

const lerp = (a, b, u) => a + (b - a) * u;
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => { const t = clamp01(x); return t * t * (3 - 2 * t); };
// signed angular distance of theta from the front (+Z = PI/2), in [-PI, PI]
export const fromFront = (th) => { let d = th - Math.PI / 2; d = ((d + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; return d; };
// front / side / back profile around the head (hairlines, beanie edges)
export const around = (F, S, Bk) => (th) => {
  const d = Math.abs(fromFront(th));
  return d <= Math.PI / 2 ? lerp(F, S, smooth(d / (Math.PI / 2))) : lerp(S, Bk, smooth((d - Math.PI / 2) / (Math.PI / 2)));
};

// Body templates (metres). Heights are rescaled to def.height.
export const BODY = {
  woman: { H: 1.7, foot: 0.08, knee: 0.49, hipJ: 0.89, hips: 0.92, waist: 1.02, chest: 1.2, shoulder: 1.385, neck: 1.42, chin: 1.485, crown: 1.7, xSh: 0.168, xHip: 0.09, elbow: 1.1, wrist: 0.885, finger: 0.72, rT: 1, rL: 0.95, bust: 1, hipW: 1.07, waistW: 0.9, jaw: 0.9, nose: 0.75, eye: 1.05, neckR: 0.044 },
  man: { H: 1.7, foot: 0.08, knee: 0.49, hipJ: 0.89, hips: 0.92, waist: 1.02, chest: 1.2, shoulder: 1.385, neck: 1.42, chin: 1.48, crown: 1.7, xSh: 0.19, xHip: 0.088, elbow: 1.1, wrist: 0.885, finger: 0.71, rT: 1.07, rL: 1.1, bust: 0, hipW: 0.96, waistW: 1.03, jaw: 1.06, nose: 1, eye: 0.95, neckR: 0.054 },
  child: { H: 1.25, foot: 0.06, knee: 0.33, hipJ: 0.62, hips: 0.645, waist: 0.72, chest: 0.84, shoulder: 0.95, neck: 0.975, chin: 1.03, crown: 1.25, xSh: 0.118, xHip: 0.064, elbow: 0.765, wrist: 0.6, finger: 0.48, rT: 0.74, rL: 0.68, bust: 0, hipW: 1, waistW: 1.06, jaw: 1.04, nose: 0.55, eye: 1.45, neckR: 0.036 },
};

// Head profile, in head-height units: [u (chin->crown), rx, rz, zOffset, nose]
export const HEAD = [
  [0.0, 0.11, 0.12, 0.13, 0], [0.07, 0.22, 0.265, 0.075, 0], [0.18, 0.265, 0.318, 0.045, 0.04],
  [0.3, 0.29, 0.34, 0.03, 0.22], [0.41, 0.3, 0.355, 0.015, 0.13], [0.51, 0.314, 0.364, 0, 0.05],
  [0.61, 0.318, 0.367, -0.015, 0.04], [0.74, 0.31, 0.356, -0.03, 0], [0.87, 0.258, 0.303, -0.045, 0],
  [0.96, 0.152, 0.19, -0.057, 0], [1.0, 0.05, 0.06, -0.057, 0],
];

export function humanJoints(P) {
  const J = {
    hips: { parent: null, pos: [0, P.hips, 0] },
    spine: { parent: 'hips', pos: [0, P.waist + 0.02 * P.s, 0] },
    chest: { parent: 'spine', pos: [0, P.chest, 0] },
    neck: { parent: 'chest', pos: [0, P.neck, 0] },
    head: { parent: 'neck', pos: [0, P.chin + 0.008 * P.s, 0.005 * P.s] },
  };
  for (const [s, sx] of [['L', 1], ['R', -1]]) {
    J['upperArm' + s] = { parent: 'chest', pos: [sx * P.xSh, P.shoulder - 0.005 * P.s, 0] };
    J['foreArm' + s] = { parent: 'upperArm' + s, pos: [sx * (P.xSh + 0.03 * P.s), P.elbow, 0.003 * P.s] };
    J['hand' + s] = { parent: 'foreArm' + s, pos: [sx * (P.xSh + 0.05 * P.s), P.wrist, 0.011 * P.s] };
  }
  for (const [s, sx] of [['L', 1], ['R', -1]]) {
    J['upLeg' + s] = { parent: 'hips', pos: [sx * P.xHip, P.hipJ, 0] };
    J['leg' + s] = { parent: 'upLeg' + s, pos: [sx * (P.xHip + 0.005 * P.s), P.knee, 0.012 * P.s] };
    J['foot' + s] = { parent: 'leg' + s, pos: [sx * (P.xHip + 0.005 * P.s), P.foot, -0.015 * P.s] };
  }
  return J;
}

export function scaled(type, height) {
  const T = BODY[type];
  const s = (height ?? T.H) / T.H;
  const P = { ...T, s };
  for (const k of ['foot', 'knee', 'hipJ', 'hips', 'waist', 'chest', 'shoulder', 'neck', 'chin', 'crown', 'xSh', 'xHip', 'elbow', 'wrist', 'finger', 'neckR']) P[k] = T[k] * s;
  P.rT = T.rT * s; P.rL = T.rL * s; P.hh = P.crown - P.chin;
  return P;
}

// weights helpers: 'bone' | [[bone,w]..]  <->  {bone:w}
const wMap = (w) => (typeof w === 'string' ? { [w]: 1 } : Object.fromEntries(w.map(([b, x]) => [b, x])));
const wBlend = (a, b, t) => {
  const A = wMap(a), B = wMap(b), out = {};
  for (const k of new Set([...Object.keys(A), ...Object.keys(B)])) out[k] = (A[k] || 0) * (1 - t) + (B[k] || 0) * t;
  return Object.entries(out).filter(([, x]) => x > 1e-4);
};

/**
 * def = {
 *   body: 'woman'|'man'|'child', height, skin, seed, name,
 *   zones: { hips, waist, torso, collar, neck, upperArm, forearm, wrist, hand, thigh, knee, shin, ankle, foot }
 *          -> { color, inflate, pattern(i,k)->colour|null, sole (foot only) }
 *   extras(B, ctx)   garment shells, hair, accessories (built into the skinned mesh)
 *   attach(ch, ctx)  rigid bits parented to bones after assembly (buttons, studs)
 *   face: { eye, brow, browW, browT, lip, blush, spread (eye spacing), eyeU, mouthU, mouthW, mouthT }
 * }
 */
export function makeHuman(def) {
  const P = scaled(def.body || 'woman', def.height);
  const skel = buildSkeleton(humanJoints(P));
  const B = new Builder(skel, def.seed ?? 5);
  const Z = def.zones || {};
  const zc = (z) => Z[z]?.color ?? def.skin;
  const zi = (z) => Z[z]?.inflate ?? 1;
  const ctx = { P, skel, B, def, lerp, clamp01, smooth, zc, zi, chain: {}, rand: rng((def.seed ?? 5) * 7 + 3) };

  // zone-aware loft: stations carry `zone`; colour + inflation come from the outfit.
  // Returns the processed stations so garments can wrap them later.
  const zloft = (stations, o = {}) => {
    const st = stations.map((x) => {
      const inf = zi(x.zone);
      const r = Array.isArray(x.r) ? [x.r[0] * inf, x.r[1] * inf] : [x.r * inf, x.r * inf];
      return { ...x, r, color: x.color ?? zc(x.zone) };
    });
    const pat = stations.map((x) => Z[x.zone]?.pattern);
    B.loft(st, { ...o, colorAt: (i, k) => (pat[i] ? pat[i](i, k) : null) });
    return st;
  };
  ctx.zloft = zloft;

  const { rT, rL, s } = P;
  // ---- torso
  const bustShape = (amt) => (th) => 1 + amt * (Math.exp(-(((th - Math.PI / 2 - 0.5) / 0.38) ** 2)) + Math.exp(-(((th - Math.PI / 2 + 0.5) / 0.38) ** 2)));
  ctx.chain.torso = zloft([
    { p: [0, P.hips - 0.06 * s, 0], r: [0.15 * rT * P.hipW, 0.105 * rT], w: 'hips', zone: 'hips' },
    { p: [0, P.hips + 0.03 * s, 0], r: [0.155 * rT * P.hipW, 0.105 * rT], w: [['hips', 0.6], ['spine', 0.4]], zone: 'waist' },
    { p: [0, P.waist, 0], r: [0.135 * rT * P.waistW, 0.095 * rT], w: 'spine', zone: 'torso' },
    { p: [0, lerp(P.waist, P.chest, 0.45), 0.003 * s], r: [0.14 * rT, 0.099 * rT], w: [['spine', 0.5], ['chest', 0.5]], zone: 'torso' },
    { p: [0, P.chest, 0.006 * s], r: [0.152 * rT, 0.108 * rT], w: 'chest', zone: 'torso', shape: bustShape(0.12 * P.bust) },
    { p: [0, lerp(P.chest, P.shoulder, 0.5), 0.004 * s], r: [0.163 * rT, 0.106 * rT], w: 'chest', zone: 'torso', shape: bustShape(0.05 * P.bust) },
    { p: [0, P.shoulder - 0.02 * s, 0], r: [P.xSh * 1.0, 0.094 * rT], w: 'chest', zone: 'torso' },
    { p: [0, P.shoulder + 0.022 * s, -0.004 * s], r: [P.xSh * 0.62, 0.074 * rT], w: [['chest', 0.6], ['neck', 0.4]], zone: 'torso' },
    { p: [0, P.neck + 0.006 * s, -0.004 * s], r: [P.neckR * 1.3, P.neckR * 1.25], w: 'neck', zone: 'collar' },
  ], { n: 12 });
  // ---- neck
  ctx.chain.neck = zloft([
    { p: [0, P.neck - 0.012 * s, 0], r: P.neckR, w: 'neck', zone: 'neck' },
    { p: [0, lerp(P.neck, P.chin, 0.5), 0.006 * s], r: P.neckR * 0.96, w: 'neck', zone: 'neck' },
    { p: [0, P.chin + 0.012 * s, 0.012 * s], r: P.neckR * 0.92, w: [['neck', 0.4], ['head', 0.6]], zone: 'neck' },
  ], { n: 8 });

  // ---- head
  const hh = P.hh;
  const noseShape = (amt) => (th) => 1 + amt * P.nose * Math.exp(-(((th - Math.PI / 2) / 0.22) ** 2));
  const headSt = HEAD.map(([u, rx, rz, zo, nz], i) => ({ u, y: P.chin + u * hh, rx: rx * hh * (i < 3 ? P.jaw : 1), rz: rz * hh, z: zo * hh, nz }));
  B.loft(headSt.map((h) => ({ p: [0, h.y, h.z], r: [h.rx, h.rz], w: 'head', shape: noseShape(h.nz) })), { n: 12, color: def.skin, capStart: true, capEnd: true });
  ctx.headAt = (u) => { // centre + radii of the head ring at height fraction u
    let i = 0; while (i < headSt.length - 2 && headSt[i + 1].u < u) i++;
    const a = headSt[i], b = headSt[i + 1]; const t = clamp01((u - a.u) / (b.u - a.u));
    return { y: P.chin + u * hh, rx: lerp(a.rx, b.rx, t), rz: lerp(a.rz, b.rz, t), z: lerp(a.z, b.z, t), nz: lerp(a.nz, b.nz, t) };
  };
  // point on (or `pad` outside) the head surface at height u, angle th (nose included)
  ctx.headPoint = (u, th, pad = 0) => {
    const h = ctx.headAt(u); const m = noseShape(h.nz)(th);
    return [Math.cos(th) * (h.rx * m + pad), h.y, h.z + Math.sin(th) * (h.rz * m + pad)];
  };

  // ---- arms + hands
  for (const [S, sx] of [['L', 1], ['R', -1]]) {
    const UA = 'upperArm' + S, FA = 'foreArm' + S, HD = 'hand' + S;
    const x0 = P.xSh;
    ctx.chain['arm' + S] = zloft([
      { p: [sx * (x0 - 0.035 * s), P.shoulder + 0.005 * s, 0], r: [0.055 * rL, 0.06 * rL], w: [['chest', 0.6], [UA, 0.4]], zone: 'upperArm' },
      { p: [sx * x0, P.shoulder - 0.01 * s, 0], r: [0.05 * rL, 0.055 * rL], w: UA, zone: 'upperArm' },
      { p: [sx * (x0 + 0.012 * s), lerp(P.shoulder, P.elbow, 0.38), 0], r: [0.043 * rL, 0.047 * rL], w: UA, zone: 'upperArm' },
      { p: [sx * (x0 + 0.024 * s), lerp(P.shoulder, P.elbow, 0.82), 0.001 * s], r: [0.038 * rL, 0.04 * rL], w: [[UA, 0.75], [FA, 0.25]], zone: 'upperArm' },
      { p: [sx * (x0 + 0.03 * s), P.elbow, 0.003 * s], r: [0.036 * rL, 0.038 * rL], w: [[UA, 0.35], [FA, 0.65]], zone: 'forearm' },
      { p: [sx * (x0 + 0.036 * s), lerp(P.elbow, P.wrist, 0.32), 0.006 * s], r: [0.038 * rL, 0.04 * rL], w: FA, zone: 'forearm' },
      { p: [sx * (x0 + 0.044 * s), lerp(P.elbow, P.wrist, 0.75), 0.009 * s], r: [0.03 * rL, 0.033 * rL], w: FA, zone: 'forearm' },
      { p: [sx * (x0 + 0.05 * s), P.wrist + 0.005 * s, 0.011 * s], r: [0.024 * rL, 0.028 * rL], w: [[FA, 0.5], [HD, 0.5]], zone: 'wrist' },
    ], { n: 8 });
    const hy = (u) => lerp(P.wrist, P.finger, u);
    zloft([
      { p: [sx * (x0 + 0.05 * s), P.wrist, 0.011 * s], r: [0.02 * rL, 0.03 * rL], w: HD, zone: 'hand' },
      { p: [sx * (x0 + 0.053 * s), hy(0.3), 0.013 * s], r: [0.016 * rL, 0.042 * rL], w: HD, zone: 'hand' },
      { p: [sx * (x0 + 0.055 * s), hy(0.55), 0.013 * s], r: [0.014 * rL, 0.04 * rL], w: HD, zone: 'hand' },
      { p: [sx * (x0 + 0.055 * s), hy(0.85), 0.012 * s], r: [0.011 * rL, 0.032 * rL], w: HD, zone: 'hand' },
      { p: [sx * (x0 + 0.053 * s), hy(1.0), 0.01 * s], r: [0.007 * rL, 0.018 * rL], w: HD, zone: 'hand' },
    ], { n: 6, capEnd: true });
    B.loft([
      { p: [sx * (x0 + 0.04 * s), hy(0.18), 0.036 * s], r: 0.011 * rL, w: HD },
      { p: [sx * (x0 + 0.037 * s), hy(0.38), 0.047 * s], r: 0.009 * rL, w: HD },
      { p: [sx * (x0 + 0.034 * s), hy(0.52), 0.05 * s], r: 0.006 * rL, w: HD },
    ], { n: 5, color: zc('hand'), capEnd: true });
  }

  // ---- legs + feet
  const calf = (th) => 1 + 0.12 * Math.exp(-(((th - Math.PI * 1.5) / 0.7) ** 2));
  for (const [S, sx] of [['L', 1], ['R', -1]]) {
    const UL = 'upLeg' + S, LG = 'leg' + S, FT = 'foot' + S;
    const x0 = P.xHip;
    ctx.chain['leg' + S] = zloft([
      { p: [sx * x0, P.hipJ + 0.03 * s, 0], r: [0.085 * rL * P.hipW, 0.09 * rL], w: [['hips', 0.5], [UL, 0.5]], zone: 'thigh' },
      { p: [sx * (x0 + 0.003 * s), lerp(P.hipJ, P.knee, 0.35), 0.005 * s], r: [0.077 * rL, 0.081 * rL], w: UL, zone: 'thigh' },
      { p: [sx * (x0 + 0.005 * s), lerp(P.hipJ, P.knee, 0.75), 0.008 * s], r: [0.06 * rL, 0.064 * rL], w: UL, zone: 'thigh' },
      { p: [sx * (x0 + 0.005 * s), P.knee + 0.03 * s, 0.012 * s], r: [0.049 * rL, 0.053 * rL], w: [[UL, 0.6], [LG, 0.4]], zone: 'knee' },
      { p: [sx * (x0 + 0.005 * s), P.knee - 0.03 * s, 0.012 * s], r: [0.047 * rL, 0.051 * rL], w: [[UL, 0.25], [LG, 0.75]], zone: 'shin' },
      { p: [sx * (x0 + 0.004 * s), lerp(P.knee, P.foot, 0.3), 0], r: [0.049 * rL, 0.054 * rL], w: LG, zone: 'shin', shape: calf },
      { p: [sx * (x0 + 0.003 * s), lerp(P.knee, P.foot, 0.68), -0.008 * s], r: [0.036 * rL, 0.038 * rL], w: LG, zone: 'shin' },
      { p: [sx * (x0 + 0.003 * s), P.foot + 0.04 * s, -0.012 * s], r: [0.031 * rL, 0.033 * rL], w: [[LG, 0.6], [FT, 0.4]], zone: 'ankle' },
      { p: [sx * (x0 + 0.003 * s), P.foot + 0.005 * s, -0.015 * s], r: [0.03 * rL, 0.032 * rL], w: FT, zone: 'ankle' },
    ], { n: 8 });
    const fy = P.foot;
    zloft([
      { p: [sx * (x0 + 0.003 * s), fy - 0.015 * s, -0.058 * s], r: [0.031 * rL, 0.03 * rL], w: FT, zone: 'foot' },
      { p: [sx * (x0 + 0.003 * s), fy - 0.025 * s, -0.008 * s], r: [0.038 * rL, 0.037 * rL], w: FT, zone: 'foot' },
      { p: [sx * (x0 + 0.005 * s), fy - 0.04 * s, 0.058 * s], r: [0.043 * rL, 0.027 * rL], w: FT, zone: 'foot' },
      { p: [sx * (x0 + 0.008 * s), fy - 0.052 * s, 0.112 * s], r: [0.041 * rL, 0.02 * rL], w: FT, zone: 'foot' },
      { p: [sx * (x0 + 0.009 * s), fy - 0.058 * s, 0.145 * s], r: [0.026 * rL, 0.013 * rL], w: FT, zone: 'foot' },
    ], { n: 7, capStart: true, capEnd: true, ref: [0, 1, 0] });
    if (Z.foot?.sole) {
      const inf = zi('foot');
      B.loft([
        { p: [sx * (x0 + 0.003 * s), fy - 0.066 * s, -0.072 * s], r: [0.036 * rL * inf, 0.011 * s], w: FT },
        { p: [sx * (x0 + 0.006 * s), fy - 0.066 * s, 0.05 * s], r: [0.048 * rL * inf, 0.011 * s], w: FT },
        { p: [sx * (x0 + 0.009 * s), fy - 0.066 * s, 0.165 * s], r: [0.034 * rL * inf, 0.011 * s], w: FT },
      ], { n: 6, color: Z.foot.sole, capStart: true, capEnd: true, ref: [0, 1, 0] });
    }
  }

  // ---- garment helpers --------------------------------------------------
  // Interpolate a (mostly vertical) chain at height y.
  const sample = (name, y) => {
    const st = [...ctx.chain[name]].sort((a, b) => b.p[1] - a.p[1]);
    if (y >= st[0].p[1]) return { p: [st[0].p[0], y, st[0].p[2]], r: [...st[0].r], w: st[0].w, shape: st[0].shape };
    const last = st.at(-1);
    if (y <= last.p[1]) return { p: [last.p[0], y, last.p[2]], r: [...last.r], w: last.w, shape: last.shape };
    let i = 0; while (st[i + 1].p[1] > y) i++;
    const a = st[i], b = st[i + 1]; const t = (a.p[1] - y) / (a.p[1] - b.p[1]);
    return {
      p: [lerp(a.p[0], b.p[0], t), y, lerp(a.p[2], b.p[2], t)],
      r: [lerp(a.r[0], b.r[0], t), lerp(a.r[1], b.r[1], t)],
      w: wBlend(a.w, b.w, t), shape: t < 0.5 ? a.shape : b.shape,
    };
  };
  ctx.sample = sample;
  // Point on a chain's (inflated) surface at height y, angle th, plus pad.
  ctx.surf = (name, y, th, pad = 0, inflate = 1) => {
    const q = sample(name, y); const m = (q.shape ? q.shape(th) : 1) * inflate;
    return [q.p[0] + Math.cos(th) * (q.r[0] * m + pad), y, q.p[2] + Math.sin(th) * (q.r[1] * m + pad)];
  };
  /**
   * Loose garment shell around a body chain between heights yTop..yBot.
   * o: { inflate: number | fn(u 0=top..1=bottom), add, rings (count) | ys, n, color, colorAt(i,k,u), arc,
   *      w: fn(v,th) weight override, capEnd, jitter, shape: fn(th,u) }
   */
  ctx.wrap = (name, yTop, yBot, o = {}) => {
    let ys = o.ys;
    if (!ys) {
      const N = o.rings ?? 4; ys = [];
      for (let i = 0; i <= N; i++) ys.push(lerp(yTop, yBot, i / N));
    }
    const inf = typeof o.inflate === 'function' ? o.inflate : () => o.inflate ?? 1.1;
    const st = ys.map((y) => {
      const q = sample(name, y); const u = (yTop - y) / (yTop - yBot || 1);
      const k = inf(u); const add = o.add ?? 0;
      const baseShape = q.shape; const extra = o.shape;
      return {
        p: q.p, r: [q.r[0] * k + add, q.r[1] * k + add], w: o.w || q.w,
        shape: baseShape || extra ? (th) => (baseShape ? baseShape(th) : 1) * (extra ? extra(th, u) : 1) : undefined,
      };
    });
    const nDefault = { torso: 12, neck: 8 }[name] ?? 8;
    B.loft(st, {
      n: o.n ?? nDefault, color: o.color, arc: o.arc, jitter: o.jitter, capEnd: o.capEnd,
      colorAt: o.colorAt ? (i, k) => o.colorAt(i, k, (yTop - ys[i]) / (yTop - yBot || 1)) : undefined,
    });
    return st;
  };
  /**
   * Shell over the head surface (hair, beanies, beards).
   * o: { from: fn(th)->u (lower edge), to: number|fn(th) (upper edge, default crown), rows, n, arc:[a0,a1] (open),
   *      pad: number | fn(u,th,f), noise, ease(f), drop(th,f), color, colorAt(i,k), capEnd, capLift, w(v,th) }
   */
  ctx.headShell = (o) => {
    const rows = o.rows ?? 6, n = o.n ?? 16; const R = rng(o.seed ?? 99);
    const to = typeof o.to === 'function' ? o.to : () => o.to ?? 1;
    const cols = o.arc ? n + 1 : n; const out = [];
    for (let j = 0; j <= rows; j++) {
      const f = j / rows; const row = [];
      for (let k = 0; k < cols; k++) {
        const th = o.arc ? lerp(o.arc[0], o.arc[1], k / n) : Math.PI / 2 + (2 * Math.PI * k) / n;
        const u = lerp(o.from(th), to(th), o.ease ? o.ease(f) : f);
        const pad = (typeof o.pad === 'function' ? o.pad(u, th, f) : o.pad ?? 0.03 * hh);
        const nz = (o.noise ?? 0) * hh * (R() - 0.5) * 2;
        const v = ctx.headPoint(u, th, pad + nz);
        if (o.drop) v[1] -= o.drop(th, f);
        row.push({ v, w: o.w ? o.w(v, th) : 'head' });
      }
      out.push(row);
    }
    B.grid(out, { color: o.color, colorAt: o.colorAt, closed: !o.arc, capEnd: o.capEnd, capLift: o.capLift, jitter: o.jitter ?? 0.09 });
    return out;
  };

  if (def.extras) def.extras(B, ctx);

  const ch = assemble(skel, B, { style: def.style || 'studio' });
  addHumanFace(ch, ctx, def.face || {});
  if (def.attach) def.attach(ch, ctx);
  ch.name = def.name || 'HUMAN';
  ch.P = P;
  ch.height = P.crown;
  ch.faceY = P.chin + 0.5 * hh;
  ch.headSize = hh;
  return ch;
}

// Attach a rigid mesh to a bone, positioned in world-rest coordinates.
export function attachAt(ch, bone, mesh, pos, rot) {
  const j = ch.skel.joints[bone].pos;
  mesh.position.set(pos[0] - j[0], pos[1] - j[1], pos[2] - j[2]);
  if (rot) mesh.rotation.set(rot[0], rot[1], rot[2]);
  mesh.castShadow = true;
  ch.bones[bone].add(mesh);
  return mesh;
}

// ------------------------------------------------------------------ face
// Shared cast face: almond eyes with a catchlight, tapered brows, small mouth,
// low-poly ears. Expressions move brows, squash eyes and reshape the mouth.
// Creature options: ears:false, mouth:false, onSet(state) to drive beaks/ears.
export function addHumanFace(ch, ctx, o = {}) {
  const { P } = ctx; const hh = P.hh; const head = ch.bones.head;
  const hp = ctx.skel.joints.head.pos;
  const eyeRow = ctx.headAt(o.eyeU ?? 0.5);
  const es = P.eye;
  const ex = (0.112 + 0.024 * es) * hh * (o.spread ?? 1), ey = eyeRow.y;
  const eTh = Math.acos(Math.min(0.99, ex / eyeRow.rx));
  const ez = (ctx.headPoint ? ctx.headPoint(o.eyeU ?? 0.5, eTh, 0)[2] : eyeRow.z + eyeRow.rz * Math.sin(eTh)) - 0.004 * hh;
  const eyeMat = new THREE.MeshBasicMaterial({ color: o.eye || '#1c1310' });
  const hiMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const browMat = new THREE.MeshStandardMaterial({ color: o.brow || '#2a1a10', flatShading: true, roughness: 0.9 });
  const skinMat = new THREE.MeshStandardMaterial({ color: ctx.def.skin, flatShading: true, roughness: 0.9 });
  const at = (m, x, y, z) => { m.position.set(x - hp[0], y - hp[1], z - hp[2]); head.add(m); return m; };
  const parts = { eyes: {}, hi: {}, brows: {}, mouth: null };
  const bw = (o.browW ?? 1) * 0.14 * hh, bt = (o.browT ?? 1) * 0.024 * hh;
  for (const sx of [1, -1]) {
    const S = sx > 0 ? 'L' : 'R';
    const e = at(new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), eyeMat), sx * ex, ey, ez);
    e.scale.set(0.05 * hh * es, 0.03 * hh * es, 0.014 * hh); e.rotation.y = sx * 0.42;
    const h = at(new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), hiMat), sx * ex - 0.014 * hh * es, ey + 0.01 * hh * es, ez + 0.012 * hh);
    h.scale.setScalar(0.0095 * hh * es);
    // brow: a tapered wedge (thicker at the inner end)
    const bg = new THREE.CylinderGeometry(bt * 0.55, bt, bw, 4, 1); bg.rotateZ(-Math.PI / 2 * sx); bg.rotateX(Math.PI / 4);
    const brow = at(new THREE.Mesh(bg, browMat), sx * ex, ey + 0.088 * hh, ez + 0.006 * hh);
    brow.rotation.y = sx * 0.42; brow.scale.z = 0.6;
    parts.eyes[S] = e; parts.hi[S] = h; parts.brows[S] = brow;
    // ear (creatures bring their own)
    const er = ctx.headAt(0.47);
    if (o.ears !== false) {
      const ear = at(new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), skinMat), sx * (er.rx + 0.004 * hh), er.y, er.z - 0.04 * hh);
      ear.scale.set(0.03 * hh, 0.11 * hh, 0.065 * hh); ear.rotation.y = -sx * 0.25;
    }
    if (o.blush) {
      const cr = ctx.headAt(0.33);
      const th = Math.acos(Math.min(0.99, (0.19 * hh) / cr.rx));
      const bl = at(new THREE.Mesh(new THREE.CircleGeometry(1, 6), new THREE.MeshBasicMaterial({ color: o.blush, transparent: true, opacity: 0.35, depthWrite: false })),
        sx * 0.19 * hh, cr.y, cr.z + Math.sin(th) * cr.rz + 0.004 * hh);
      bl.rotation.y = sx * (Math.PI / 2 - th) * 0.9; bl.scale.set(0.06 * hh, 0.04 * hh, 1);
    }
  }
  // mouth: one curved shape laid on the face; set() bends it into a smile or
  // frown and opens it (upper lip lifts a little, lower lip drops more).
  const mU = o.mouthU ?? 0.18; const mr = ctx.headAt(mU);
  const mw = 0.068 * hh * (o.mouthW ?? 1), mt = 0.0065 * hh * (o.mouthT ?? 1), MN = 12;
  const mzAt = (x) => {
    const th = Math.acos(Math.max(-1, Math.min(1, x / mr.rx)));
    if (ctx.headPoint) return ctx.headPoint(mU, th, 0.004 * hh)[2];
    return mr.z + Math.sin(th) * (mr.rz + 0.004 * hh);
  };
  const mGeo = new THREE.BufferGeometry();
  mGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((MN + 1) * 2 * 3), 3));
  const mIdx = [];
  for (let i = 0; i < MN; i++) { const a = i * 2; mIdx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  mGeo.setIndex(mIdx);
  const mouth = new THREE.Mesh(mGeo, new THREE.MeshBasicMaterial({ color: o.lip || '#5a2418', side: THREE.DoubleSide }));
  mouth.frustumCulled = false; mouth.position.set(-hp[0], -hp[1], -hp[2]);
  if (o.mouth !== false) { head.add(mouth); parts.mouth = mouth; }
  const shapeMouth = (smile, open) => {
    const pos = mGeo.attributes.position;
    for (let i = 0; i <= MN; i++) {
      const t = -1 + (2 * i) / MN; const x = t * mw; const e = 1 - t * t;
      const yc = mr.y + smile * 0.09 * hh * (t * t - 0.4);
      const tk = mt * Math.sqrt(Math.max(0, 1 - 0.85 * t * t));
      const z = mzAt(x);
      pos.setXYZ(i * 2, x, yc + tk + open * 0.012 * hh * e, z);
      pos.setXYZ(i * 2 + 1, x, yc - tk - open * 0.05 * hh * e, z);
    }
    pos.needsUpdate = true;
  };
  const base = { by: ey + 0.088 * hh, my: mr.y };
  const EX = { // [brow dy, inner-brow raise, eye open, mouth corner (+ smile), mouth open]
    neutral: [0, 0, 1, 0.04, 0], calm: [-0.004, 0.06, 0.78, 0.12, 0], happy: [0.006, 0.05, 0.55, 0.3, 0.25],
    joy: [0.012, 0.12, 0.35, 0.42, 0.9], worried: [0.006, 0.38, 1.05, -0.16, 0], sad: [-0.004, 0.34, 0.78, -0.26, 0],
    surprised: [0.02, 0.1, 1.3, 0, 1], determined: [-0.008, -0.3, 0.85, -0.04, 0], closed: [-0.004, 0.05, 0.12, 0.1, 0],
  };
  ch.face = {
    parts,
    set({ expr = 'neutral', blink = 0, talk = 0 } = {}) {
      const [dy, ang, open, smile, mo] = EX[expr] || EX.neutral;
      for (const sx of [1, -1]) {
        const S = sx > 0 ? 'L' : 'R';
        const op = blink > 0.5 ? 0.12 : open;
        parts.eyes[S].scale.y = 0.03 * hh * es * op;
        parts.hi[S].visible = op > 0.4;
        parts.brows[S].position.y = base.by + dy * hh * 4 - hp[1];
        parts.brows[S].rotation.z = -sx * ang;
      }
      shapeMouth(smile, Math.max(mo, talk));
      if (o.onSet) o.onSet({ expr, blink, talk, smile, open: Math.max(mo, talk) });
    },
  };
  ch.face.set({});
}
