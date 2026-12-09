// THE CLAY PERSON — the show's recurring main character.
// "We are the clay, you are the potter" (Isaiah 64:8); "we have this treasure
// in jars of clay" (2 Corinthians 4:7).
// Design: a grey clay figure whose torso is a thrown clay jar (soft throwing
// rings, a rim at the neck), chunky coil-rolled arms and legs, a round sculpted
// head with a pinched curl on top (signature silhouette), the potter's
// fingerprints pressed into the clay, and one small crack over the heart with
// warm light inside.
import * as THREE from 'three';
import { buildSkeleton, Builder, assemble, rng } from '../lowpoly.js';
import { addHumanFace } from './human.js';

export const CLAY = {
  // Unfired grey clay: a neutral grey with a faint warm cast so the lavender
  // studio light doesn't turn it blue. The crack keeps its warm gold glow.
  base: '#8e8a85', light: '#a19d97', dark: '#77736e', feet: '#66625e',
  brow: '#4d4945', lip: '#2b2725', eye: '#1a1816', crack: '#2a2623', glow: '#ffd47e', print: '#86827c', printIn: '#9b9791',
};

const lerp = (a, b, u) => a + (b - a) * u;
const clamp01 = (x) => Math.max(0, Math.min(1, x));

// Round, full-cheeked head: [u (chin->crown), rx, rz, zOffset, nose] in head-height units.
const HEAD = [
  [0.0, 0.07, 0.08, 0.06, 0], [0.04, 0.17, 0.2, 0.05, 0], [0.1, 0.245, 0.28, 0.04, 0], [0.19, 0.29, 0.325, 0.03, 0.02],
  [0.28, 0.315, 0.345, 0.025, 0.13], [0.4, 0.325, 0.355, 0.012, 0.1], [0.5, 0.33, 0.36, 0, 0.03],
  [0.62, 0.328, 0.36, -0.012, 0.02], [0.74, 0.31, 0.345, -0.025, 0], [0.86, 0.26, 0.295, -0.035, 0],
  [0.95, 0.165, 0.2, -0.045, 0], [1.0, 0.06, 0.07, -0.045, 0],
];

// Proportions (metres). Stylised: big round head (~5 heads tall), round jar body,
// short sturdy legs.
const P = {
  chin: 1.17, hh: 0.3, eye: 1.62, nose: 0.6, headW: 1.2, headD: 1.04,
  hips: 0.63, spine: 0.76, chest: 0.9, neck: 1.1,
};
P.crown = P.chin + P.hh;

function joints() {
  const J = {
    hips: { parent: null, pos: [0, P.hips, 0] },
    spine: { parent: 'hips', pos: [0, P.spine, 0] },
    chest: { parent: 'spine', pos: [0, P.chest, 0] },
    neck: { parent: 'chest', pos: [0, P.neck, 0] },
    head: { parent: 'neck', pos: [0, P.chin + 0.008, 0.004] },
  };
  for (const [s, sx] of [['L', 1], ['R', -1]]) {
    J['upperArm' + s] = { parent: 'chest', pos: [sx * 0.175, 0.975, 0] };
    J['foreArm' + s] = { parent: 'upperArm' + s, pos: [sx * 0.252, 0.79, 0.004] };
    J['hand' + s] = { parent: 'foreArm' + s, pos: [sx * 0.27, 0.6, 0.012] };
  }
  for (const [s, sx] of [['L', 1], ['R', -1]]) {
    J['upLeg' + s] = { parent: 'hips', pos: [sx * 0.09, 0.6, 0] };
    J['leg' + s] = { parent: 'upLeg' + s, pos: [sx * 0.093, 0.33, 0.01] };
    J['foot' + s] = { parent: 'leg' + s, pos: [sx * 0.093, 0.068, -0.012] };
  }
  return J;
}

// Jar profile: [y, rx, rz] from the base up to the shoulder of the jar.
const JAR = [
  [0.555, 0.11, 0.095], [0.58, 0.155, 0.13], [0.62, 0.178, 0.148], [0.68, 0.194, 0.16], [0.75, 0.2, 0.165],
  [0.82, 0.196, 0.161], [0.89, 0.185, 0.152], [0.95, 0.168, 0.138], [1.0, 0.142, 0.118], [1.04, 0.108, 0.094],
  [1.07, 0.078, 0.07], [1.09, 0.064, 0.06],
];
export function jarAt(y) {
  if (y <= JAR[0][0]) return { rx: JAR[0][1], rz: JAR[0][2] };
  let i = 0; while (i < JAR.length - 2 && JAR[i + 1][0] < y) i++;
  const a = JAR[i], b = JAR[i + 1]; const t = clamp01((y - a[0]) / (b[0] - a[0]));
  return { rx: lerp(a[1], b[1], t), rz: lerp(a[2], b[2], t) };
}
const jarW = (y) => {
  if (y < 0.66) return 'hips';
  if (y < 0.8) { const t = (y - 0.66) / 0.14; return [['hips', 1 - t], ['spine', t]]; }
  if (y < 0.94) { const t = (y - 0.8) / 0.14; return [['spine', 1 - t], ['chest', t]]; }
  if (y < 1.07) return 'chest';
  return [['chest', 0.7], ['neck', 0.3]];
};

export function makeClay(o = {}) {
  const skel = buildSkeleton(joints());
  const B = new Builder(skel, o.seed ?? 23);
  const R = rng(o.seed ?? 23);
  const J = 0.05; // softer facet jitter than cloth: clay is smoothed by hand
  // warmer and lighter toward the head, deeper toward the feet
  const tone = (y, k = 0) => new THREE.Color(CLAY.dark).lerp(new THREE.Color(CLAY.light), clamp01((y - 0.05) / 1.25)).multiplyScalar(1 + k);

  // ---- jar torso with a few soft throwing rings
  const ys = [0.555, 0.58, 0.62];
  for (let y = 0.665; y < 1.0; y += 0.048) ys.push(+y.toFixed(3));
  ys.push(1.0, 1.04, 1.07, 1.09);
  const torso = ys.map((y, i) => {
    const { rx, rz } = jarAt(y);
    const groove = i > 2 && y < 0.99 && i % 2 === 0;
    const m = groove ? 0.988 : 1;
    return { p: [0, y, 0], r: [rx * m, rz * m], w: jarW(y), color: groove ? tone(y, -0.05) : tone(y, 0.015) };
  });
  // rim: flare out, rounded lip, then down inside the mouth of the jar
  torso.push(
    { p: [0, 1.106, 0], r: [0.069, 0.065], w: jarW(1.1), color: tone(1.1, 0.02) },
    { p: [0, 1.122, 0], r: [0.082, 0.077], w: jarW(1.1), color: tone(1.12, 0.05) },
    { p: [0, 1.133, 0], r: [0.078, 0.073], w: jarW(1.1), color: tone(1.13, 0.08) },
    { p: [0, 1.135, 0], r: [0.064, 0.06], w: jarW(1.1), color: tone(1.1, -0.28) },
    { p: [0, 1.11, 0], r: [0.058, 0.054], w: jarW(1.1), color: tone(1.1, -0.3) },
  );
  B.loft(torso, { n: 14, capStart: true, jitter: J });

  // ---- clay neck rising out of the jar mouth
  B.loft([
    { p: [0, 1.09, 0], r: 0.05, w: 'neck' },
    { p: [0, 1.14, 0.004], r: 0.049, w: 'neck' },
    { p: [0, P.chin + 0.018, 0.012], r: [0.052, 0.054], w: [['neck', 0.4], ['head', 0.6]] },
  ], { n: 9, color: tone(1.15), jitter: J });

  // ---- head: the shared head profile, made rounder and fuller
  const hh = P.hh;
  const noseShape = (amt) => (th) => 1 + amt * P.nose * Math.exp(-(((th - Math.PI / 2) / 0.22) ** 2));
  const headSt = HEAD.map(([u, rx, rz, zo, nz]) => ({ u, y: P.chin + u * hh, rx: rx * hh * P.headW, rz: rz * hh * P.headD, z: zo * hh, nz }));
  B.loft(headSt.map((h) => ({ p: [0, h.y, h.z], r: [h.rx, h.rz], w: 'head', shape: noseShape(h.nz) })), { n: 14, color: CLAY.light, capStart: true, capEnd: true, jitter: J });
  const headAt = (u) => {
    let i = 0; while (i < headSt.length - 2 && headSt[i + 1].u < u) i++;
    const a = headSt[i], b = headSt[i + 1]; const t = clamp01((u - a.u) / (b.u - a.u));
    return { y: P.chin + u * hh, rx: lerp(a.rx, b.rx, t), rz: lerp(a.rz, b.rz, t), z: lerp(a.z, b.z, t), nz: lerp(a.nz, b.nz, t) };
  };

  // ---- signature: the potter's pinch, a small clay curl on the crown
  const top = headAt(0.975);
  B.loft([
    { p: [0, top.y - 0.012, top.z], r: [0.042, 0.046], w: 'head' },
    { p: [0, top.y + 0.016, top.z - 0.004], r: [0.025, 0.027], w: 'head' },
    { p: [0.004, top.y + 0.036, top.z - 0.012], r: 0.017, w: 'head' },
    { p: [0.016, top.y + 0.05, top.z - 0.028], r: 0.012, w: 'head' },
    { p: [0.028, top.y + 0.048, top.z - 0.044], r: 0.008, w: 'head' },
    { p: [0.034, top.y + 0.036, top.z - 0.052], r: 0.004, w: 'head' },
  ], { n: 8, color: tone(1.5, 0.03), capEnd: true, jitter: J });

  // ---- arms: chunky hand-rolled coils (slightly uneven, same on both sides)
  const wob = Array.from({ length: 8 }, () => 1 + (R() - 0.5) * 0.08);
  for (const [S, sx] of [['L', 1], ['R', -1]]) {
    const UA = 'upperArm' + S, FA = 'foreArm' + S, HD = 'hand' + S;
    const arm = [
      [0.1, 0.985, 0, 0.054, [['chest', 0.7], [UA, 0.3]]],
      [0.175, 0.972, 0, 0.055, UA],
      [0.218, 0.88, 0.002, 0.052, UA],
      [0.245, 0.82, 0.003, 0.049, [[UA, 0.7], [FA, 0.3]]],
      [0.252, 0.79, 0.004, 0.048, [[UA, 0.35], [FA, 0.65]]],
      [0.262, 0.7, 0.007, 0.048, FA],
      [0.268, 0.63, 0.01, 0.042, FA],
      [0.27, 0.605, 0.012, 0.038, [[FA, 0.5], [HD, 0.5]]],
    ];
    B.loft(arm.map(([x, y, z, r, w], i) => ({ p: [sx * x, y, z], r: r * wob[i], w, color: tone(y) })), { n: 9, jitter: J });
    // mitten hand + thumb
    const hy = (u) => lerp(0.605, 0.45, u);
    B.loft([
      { p: [sx * 0.27, 0.608, 0.012], r: [0.03, 0.036], w: HD },
      { p: [sx * 0.273, hy(0.3), 0.014], r: [0.025, 0.05], w: HD },
      { p: [sx * 0.274, hy(0.6), 0.014], r: [0.022, 0.048], w: HD },
      { p: [sx * 0.273, hy(0.88), 0.012], r: [0.017, 0.038], w: HD },
      { p: [sx * 0.271, hy(1.0), 0.01], r: [0.009, 0.021], w: HD },
    ], { n: 7, color: tone(0.53), capEnd: true, jitter: J });
    B.loft([
      { p: [sx * 0.258, hy(0.15), 0.04], r: 0.016, w: HD },
      { p: [sx * 0.254, hy(0.36), 0.055], r: 0.013, w: HD },
      { p: [sx * 0.251, hy(0.52), 0.06], r: 0.008, w: HD },
    ], { n: 6, color: tone(0.53), capEnd: true, jitter: J });
  }

  // ---- legs: short sturdy coils + rounded clay feet
  const calf = (th) => 1 + 0.08 * Math.exp(-(((th - Math.PI * 1.5) / 0.7) ** 2));
  for (const [S, sx] of [['L', 1], ['R', -1]]) {
    const UL = 'upLeg' + S, LG = 'leg' + S, FT = 'foot' + S;
    const leg = [
      [0.09, 0.63, 0, [0.086, 0.09], [['hips', 0.5], [UL, 0.5]]],
      [0.092, 0.52, 0.004, [0.079, 0.082], UL],
      [0.093, 0.41, 0.008, [0.068, 0.07], UL],
      [0.093, 0.355, 0.01, [0.062, 0.064], [[UL, 0.6], [LG, 0.4]]],
      [0.093, 0.31, 0.01, [0.061, 0.063], [[UL, 0.25], [LG, 0.75]]],
      [0.093, 0.23, 0.002, [0.062, 0.065], LG, calf],
      [0.093, 0.14, -0.006, [0.053, 0.055], LG],
      [0.093, 0.095, -0.01, [0.05, 0.052], [[LG, 0.6], [FT, 0.4]]],
      [0.093, 0.07, -0.012, [0.05, 0.052], FT],
    ];
    B.loft(leg.map(([x, y, z, r, w, shape]) => ({ p: [sx * x, y, z], r, w, shape, color: tone(y) })), { n: 9, jitter: J });
    B.loft([
      { p: [sx * 0.093, 0.058, -0.056], r: [0.048, 0.045], w: FT },
      { p: [sx * 0.093, 0.048, 0], r: [0.058, 0.05], w: FT },
      { p: [sx * 0.095, 0.036, 0.06], r: [0.06, 0.035], w: FT },
      { p: [sx * 0.097, 0.026, 0.1], r: [0.052, 0.025], w: FT },
      { p: [sx * 0.097, 0.023, 0.127], r: [0.03, 0.016], w: FT },
    ], { n: 8, color: CLAY.feet, capStart: true, capEnd: true, ref: [0, 1, 0], jitter: J });
  }

  // ---- the crack over the heart (dark edges, built into the skinned mesh)
  const onJar = (a, y, pad) => { // a = angle from the front toward the character's left
    const th = Math.PI / 2 - a; const { rx, rz } = jarAt(y);
    return { p: [Math.cos(th) * (rx + pad), y, Math.sin(th) * (rz + pad)], nrm: [Math.cos(th) * rz, 0, Math.sin(th) * rx] };
  };
  const CRACK = [[0.2, 0.99], [0.27, 0.974], [0.24, 0.955], [0.32, 0.934], [0.295, 0.915]];
  const BRANCH = [[0.24, 0.955], [0.175, 0.944]];
  const path = (pts, pad, wid) => pts.map(([a, y], i) => ({ ...onJar(a, y, pad), w: 'chest', width: wid * (i === 0 || i === pts.length - 1 ? 0.3 : 1) }));
  B.ribbon(path(CRACK, 0.004, 0.013), 0.013, CLAY.crack, { jitter: 0.02 });
  B.ribbon(path(BRANCH, 0.004, 0.009), 0.009, CLAY.crack, { jitter: 0.02 });

  const ch = assemble(skel, B, { style: o.style || 'studio' });

  // glowing core of the crack (unlit, so it reads as light from inside)
  const glowMat = new THREE.MeshBasicMaterial({ color: CLAY.glow, side: THREE.DoubleSide });
  const chestJ = skel.joints.chest.pos;
  const glowStrip = (pts, wid) => {
    const g = new Builder(skel, 1);
    g.ribbon(path(pts, 0.0065, wid), wid, '#ffffff', { jitter: 0 });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(g.pos, 3));
    const m = new THREE.Mesh(geo, glowMat); m.position.set(-chestJ[0], -chestJ[1], -chestJ[2]);
    ch.bones.chest.add(m); return m;
  };
  ch.extras.glow = [glowStrip(CRACK, 0.0048), glowStrip(BRANCH, 0.003)];
  // k = 0 (no light) .. 1 (normal) .. 2 (bright, e.g. when the character is moved by Jesus' words)
  ch.setGlow = (k = 1) => { glowMat.color.set(CLAY.glow).multiplyScalar(0.55 + 0.45 * k); for (const m of ch.extras.glow) m.visible = k > 0; };

  // ---- the potter's fingerprints: shallow oval presses, close to the clay colour
  const printMat = new THREE.MeshStandardMaterial({ color: CLAY.print, flatShading: true, roughness: 0.95 });
  const printIn = new THREE.MeshStandardMaterial({ color: CLAY.printIn, flatShading: true, roughness: 0.95 });
  const press = (bone, pos, nrm, size = 1, spin = 0) => {
    const j = skel.joints[bone].pos; const g = new THREE.Group();
    const outer = new THREE.Mesh(new THREE.CircleGeometry(1, 9), printMat); outer.scale.set(0.02 * size, 0.027 * size, 1);
    const inner = new THREE.Mesh(new THREE.CircleGeometry(1, 7), printIn); inner.scale.set(0.012 * size, 0.017 * size, 1); inner.position.z = 0.0006;
    g.add(outer, inner); g.rotation.z = spin;
    const holder = new THREE.Group(); holder.add(g);
    holder.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...nrm).normalize());
    holder.position.set(pos[0] - j[0], pos[1] - j[1], pos[2] - j[2]);
    ch.bones[bone].add(holder); return holder;
  };
  const jarPress = (a, y, size, spin) => { const q = onJar(a, y, 0.0035); return press(y > 0.94 ? 'chest' : y > 0.8 ? 'spine' : 'hips', q.p, q.nrm, size, spin); };
  ch.extras.prints = [
    jarPress(Math.PI - 0.4, 0.74, 1.1, -0.3), // lower back
  ];
  { // left upper arm, back side, where a thumb would hold it
    const th = -Math.PI / 2 + 0.35; const c = [0.205, 0.905, 0.002]; const r = 0.053;
    ch.extras.prints.push(press('upperArmL', [c[0] + Math.cos(th) * (r + 0.003), c[1], c[2] + Math.sin(th) * (r + 0.003)], [Math.cos(th), 0.15, Math.sin(th)], 0.8, 0.3));
  }
  { // one on the back of the head, where the potter held it
    const h = headAt(0.68); const th = -Math.PI / 2 - 0.5;
    const nrm = [Math.cos(th) * h.rz, 0.3, Math.sin(th) * h.rx];
    ch.extras.prints.push(press('head', [Math.cos(th) * (h.rx + 0.0035), h.y, h.z + Math.sin(th) * (h.rz + 0.0035)], nrm, 1, 0.2));
  }

  // ---- face: the cast's shared face design, in clay tones
  const headPoint = (u, th, pad = 0) => {
    const h = headAt(u); const m = noseShape(h.nz)(th);
    return [Math.cos(th) * (h.rx * m + pad), h.y, h.z + Math.sin(th) * (h.rz * m + pad)];
  };
  const ctx = { P: { hh, eye: P.eye }, skel, headAt, headPoint, def: { skin: CLAY.light } };
  addHumanFace(ch, ctx, { eye: CLAY.eye, brow: CLAY.brow, lip: CLAY.lip, browT: 1.15, spread: 1.12, eyeU: 0.47, mouthU: 0.215, mouthW: 1.05, mouthT: 0.85 });

  ch.name = 'CLAY';
  ch.height = P.crown + 0.05;
  ch.faceY = P.chin + 0.5 * hh;
  ch.headSize = hh;
  return ch;
}
