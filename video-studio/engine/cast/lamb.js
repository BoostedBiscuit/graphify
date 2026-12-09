// THE LOST LAMB — side character (Luke 15:3-7, the parable of the lost sheep).
// A small, slightly scruffy lamb who walks upright: a lumpy cream wool body,
// a soft tan face with a short muzzle, floppy ears that droop with its mood,
// a scruffy wool cap and forelock, dark hooves, a tuft of a tail, and a twig
// with a leaf caught in its wool (it has been wandering).
import * as THREE from 'three';
import { buildSkeleton, Builder, assemble, rng } from '../lowpoly.js';
import { addHumanFace } from './human.js';
import { headTools, lumps, prop, flatMat, bandWeights } from './creature.js';

export const LAMB = {
  wool: '#eee6d4', woolShade: '#e4dbc9', woolDirty: '#d3c8b2', face: '#cfae95', hoof: '#3d322c',
  nose: '#4a3530', earIn: '#d99a92', brow: '#8a6f5c', lip: '#5e3e34', eye: '#1e130d', twig: '#6b4a2b', leaf: '#6f8f3a',
};

const P = { chin: 0.83, hh: 0.27, eye: 1.5, hips: 0.5, spine: 0.6, chest: 0.7, neck: 0.8 };

function joints() {
  const J = {
    hips: { parent: null, pos: [0, P.hips, 0] },
    spine: { parent: 'hips', pos: [0, P.spine, 0] },
    chest: { parent: 'spine', pos: [0, P.chest, 0] },
    neck: { parent: 'chest', pos: [0, P.neck, 0] },
    head: { parent: 'neck', pos: [0, P.chin + 0.008, 0.004] },
  };
  for (const [s, sx] of [['L', 1], ['R', -1]]) {
    J['upperArm' + s] = { parent: 'chest', pos: [sx * 0.165, 0.74, 0] };
    J['foreArm' + s] = { parent: 'upperArm' + s, pos: [sx * 0.235, 0.6, 0.004] };
    J['hand' + s] = { parent: 'foreArm' + s, pos: [sx * 0.25, 0.45, 0.01] };
  }
  for (const [s, sx] of [['L', 1], ['R', -1]]) {
    J['upLeg' + s] = { parent: 'hips', pos: [sx * 0.085, 0.46, 0] };
    J['leg' + s] = { parent: 'upLeg' + s, pos: [sx * 0.09, 0.26, 0.01] };
    J['foot' + s] = { parent: 'leg' + s, pos: [sx * 0.092, 0.07, 0.0] };
  }
  return J;
}

// Round head with a short muzzle: [u, rx, rz, zOffset, snout]
const HEAD = [
  [0.0, 0.08, 0.1, 0.12, 0.3], [0.07, 0.15, 0.22, 0.1, 0.45], [0.17, 0.2, 0.27, 0.07, 0.55],
  [0.29, 0.25, 0.3, 0.045, 0.5], [0.4, 0.29, 0.32, 0.02, 0.32], [0.52, 0.32, 0.335, 0.0, 0.12],
  [0.64, 0.33, 0.335, -0.015, 0.03], [0.76, 0.315, 0.32, -0.03, 0], [0.87, 0.26, 0.275, -0.04, 0],
  [0.95, 0.16, 0.18, -0.045, 0], [1.0, 0.05, 0.06, -0.045, 0],
];

export function makeLamb(o = {}) {
  const skel = buildSkeleton(joints());
  const B = new Builder(skel, o.seed ?? 31);
  const R = rng(o.seed ?? 31);
  const woolC = () => { const r = R(); return r < 0.05 ? LAMB.woolDirty : r < 0.25 ? LAMB.woolShade : LAMB.wool; };
  const woolAt = () => (i, k) => woolC();
  const bodyW = bandWeights([[0.5, 'hips'], [0.56, [['hips', 0.5], ['spine', 0.5]]], [0.66, [['spine', 0.5], ['chest', 0.5]]], [0.74, 'chest'], [0.84, [['chest', 0.6], ['neck', 0.4]]]]);

  // ---- woolly body: a lumpy egg with a ruff around the neck
  const BODY = [[0.33, 0.09, 0.085], [0.37, 0.15, 0.14], [0.43, 0.18, 0.168], [0.5, 0.19, 0.178], [0.57, 0.19, 0.178],
    [0.64, 0.183, 0.172], [0.7, 0.168, 0.158], [0.76, 0.145, 0.138], [0.81, 0.115, 0.112], [0.85, 0.09, 0.088], [0.865, 0.055, 0.055]];
  B.loft(BODY.map(([y, rx, rz]) => ({ p: [0, y, 0], r: [rx, rz], w: bodyW(y), shape: lumps(R, 0.09, 5) })),
    { n: 16, capStart: true, color: LAMB.wool, colorAt: woolAt(), jitter: 0.1 });
  // tail tuft
  B.loft([
    { p: [0, 0.46, -0.15], r: 0.02, w: 'hips' }, { p: [0, 0.47, -0.19], r: 0.05, w: 'hips', shape: lumps(R, 0.15, 3) },
    { p: [0, 0.465, -0.23], r: 0.035, w: 'hips', shape: lumps(R, 0.15, 3) },
  ], { n: 8, color: LAMB.wool, colorAt: woolAt(), capEnd: true, jitter: 0.1 });

  // ---- neck (mostly hidden in the ruff)
  B.loft([{ p: [0, 0.8, 0], r: 0.045, w: 'neck' }, { p: [0, P.chin + 0.02, 0.01], r: 0.05, w: [['neck', 0.4], ['head', 0.6]] }], { n: 8, color: LAMB.face });

  // ---- head + scruffy wool cap and forelock
  const hh = P.hh;
  const H = headTools(B, { chin: P.chin, hh, profile: HEAD, snoutW: 0.5, color: LAMB.face, n: 14 });
  const fromFront = (th) => { let d = th - Math.PI / 2; d = ((d + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; return Math.abs(d); };
  H.cloud({
    hairline: (th) => { const d = fromFront(th); return d < 0.6 ? 0.8 : d < 1.6 ? 0.8 - (d - 0.6) * 0.06 : 0.74 - (d - 1.6) * 0.06; },
    center: [0, P.chin + 0.86 * hh, -0.03 * hh], rx: 0.33 * hh, ry: 0.27 * hh, rzFront: 0.36 * hh, rzBack: 0.34 * hh,
    pad: 0.01 * hh, noise: 0.13, rows: 6, n: 18, color: LAMB.wool, colorAt: woolAt(), R, capLift: [0, 0.02 * hh, 0],
  });
  // forelock: a few curls tumbling over the brow
  for (const [a, du, r] of [[-0.3, 0.79, 0.075], [0.06, 0.83, 0.09], [0.34, 0.78, 0.065]]) {
    const c = H.headPoint(du, Math.PI / 2 - a, 0.06 * hh);
    B.loft([
      { p: [c[0], c[1] + r * hh * 0.7, c[2] - 0.03 * hh], r: r * hh * 0.5, w: 'head' },
      { p: [c[0], c[1], c[2]], r: r * hh, w: 'head', shape: lumps(R, 0.2, 3) },
      { p: [c[0], c[1] - r * hh * 0.75, c[2] + 0.01 * hh], r: r * hh * 0.4, w: 'head' },
    ], { n: 7, color: LAMB.wool, colorAt: woolAt(), capStart: true, capEnd: true, jitter: 0.1 });
  }

  // ---- front legs as arms: woolly upper "sleeves", slim tan lower legs, hooves
  for (const [S, sx] of [['L', 1], ['R', -1]]) {
    const UA = 'upperArm' + S, FA = 'foreArm' + S, HD = 'hand' + S;
    B.loft([
      { p: [sx * 0.1, 0.76, 0], r: 0.055, w: [['chest', 0.7], [UA, 0.3]] },
      { p: [sx * 0.165, 0.74, 0], r: 0.062, w: UA, shape: lumps(R, 0.1, 4) },
      { p: [sx * 0.205, 0.67, 0.002], r: 0.06, w: UA, shape: lumps(R, 0.1, 4) },
      { p: [sx * 0.232, 0.61, 0.004], r: 0.058, w: [[UA, 0.5], [FA, 0.5]], shape: lumps(R, 0.12, 4) },
      { p: [sx * 0.236, 0.585, 0.004], r: 0.03, w: FA },
    ], { n: 9, color: LAMB.wool, colorAt: woolAt(), jitter: 0.1 });
    B.loft([
      { p: [sx * 0.234, 0.61, 0.004], r: 0.027, w: FA },
      { p: [sx * 0.243, 0.52, 0.007], r: 0.025, w: FA },
      { p: [sx * 0.249, 0.47, 0.009], r: 0.026, w: [[FA, 0.5], [HD, 0.5]] },
    ], { n: 7, color: LAMB.face });
    B.loft([
      { p: [sx * 0.25, 0.465, 0.01], r: 0.03, w: HD },
      { p: [sx * 0.252, 0.44, 0.011], r: 0.035, w: HD },
      { p: [sx * 0.254, 0.405, 0.013], r: [0.035, 0.033], w: HD },
    ], { n: 8, color: LAMB.hoof, capEnd: true });
  }

  // ---- hind legs: woolly thighs, slim lower legs, hooves
  for (const [S, sx] of [['L', 1], ['R', -1]]) {
    const UL = 'upLeg' + S, LG = 'leg' + S, FT = 'foot' + S;
    B.loft([
      { p: [sx * 0.088, 0.42, 0.004], r: 0.034, w: UL },
      { p: [sx * 0.09, 0.3, 0.008], r: 0.031, w: [[UL, 0.5], [LG, 0.5]] },
      { p: [sx * 0.091, 0.18, 0.004], r: 0.027, w: LG },
      { p: [sx * 0.092, 0.085, 0.002], r: 0.029, w: [[LG, 0.5], [FT, 0.5]] },
    ], { n: 7, color: LAMB.face });
    B.loft([
      { p: [sx * 0.092, 0.08, 0.004], r: 0.034, w: FT },
      { p: [sx * 0.092, 0.05, 0.008], r: [0.042, 0.044], w: FT },
      { p: [sx * 0.092, 0.006, 0.014], r: [0.045, 0.048], w: FT },
    ], { n: 8, color: LAMB.hoof, capEnd: true });
  }

  // ---- the twig caught in its wool (left shoulder)
  B.loft([
    { p: [0.07, 0.8, 0.075], r: 0.006, w: 'chest' }, { p: [0.11, 0.835, 0.095], r: 0.005, w: 'chest' }, { p: [0.15, 0.858, 0.112], r: 0.003, w: 'chest' },
  ], { n: 5, color: LAMB.twig, capEnd: true });
  B.loft([{ p: [0.11, 0.835, 0.095], r: 0.0035, w: 'chest' }, { p: [0.125, 0.82, 0.13], r: 0.002, w: 'chest' }], { n: 4, color: LAMB.twig, capEnd: true });

  const ch = assemble(skel, B, { style: o.style || 'studio' });

  const leaf = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), flatMat(LAMB.leaf));
  leaf.scale.set(0.03, 0.008, 0.016);
  prop(ch, 'chest', leaf, [0.163, 0.866, 0.118], [0.2, -0.5, 0.5]);

  // ---- nose on the muzzle
  const nz = H.headPoint(0.31, Math.PI / 2, 0.002);
  const nose = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), flatMat(LAMB.nose));
  nose.scale.set(0.024, 0.013, 0.012);
  prop(ch, 'head', nose, nz);

  // ---- floppy ears (pivot at the base so they can droop)
  const earMat = flatMat(LAMB.face), inMat = flatMat(LAMB.earIn);
  ch.extras.ears = {};
  for (const [S, sx] of [['L', 1], ['R', -1]]) {
    const base = H.headPoint(0.64, sx > 0 ? -0.15 : Math.PI + 0.15, -0.006 * hh);
    const pivot = new THREE.Group();
    const ear = new THREE.Mesh(new THREE.SphereGeometry(1, 6, 4), earMat);
    ear.scale.set(0.068, 0.017, 0.032); ear.position.x = sx * 0.06;
    const inner = new THREE.Mesh(new THREE.SphereGeometry(1, 6, 4), inMat);
    inner.scale.set(0.05, 0.008, 0.021); inner.position.set(sx * 0.064, 0.007, 0.004);
    pivot.add(ear, inner);
    prop(ch, 'head', pivot, base);
    ch.extras.ears[S] = pivot;
  }
  // droop: 0 = perked out, 1 = hanging down (sad, lost)
  ch.setEars = (droop = 0.35) => {
    for (const [S, sx] of [['L', 1], ['R', -1]]) {
      const e = ch.extras.ears[S];
      e.rotation.set(0, sx * 0.35, -sx * (0.25 + droop * 0.95));
    }
  };
  ch.setEars(0.35);

  // ---- face: the cast's shared face design (no human ears)
  const EAR_MOOD = { sad: 0.9, worried: 0.7, joy: 0.05, happy: 0.2, surprised: 0.0, determined: 0.25 };
  const ctx = { P: { hh, eye: P.eye }, skel, headAt: H.headAt, headPoint: H.headPoint, def: { skin: LAMB.face } };
  addHumanFace(ch, ctx, {
    eye: LAMB.eye, brow: LAMB.brow, lip: LAMB.lip, ears: false, eyeU: 0.56, spread: 1.22, mouthU: 0.2, mouthW: 1.0, mouthT: 1.3, browT: 0.9,
    onSet: ({ expr }) => ch.setEars(EAR_MOOD[expr] ?? 0.35),
  });

  ch.name = 'LAMB';
  ch.height = P.chin + hh + 0.04;
  ch.faceY = P.chin + 0.5 * hh;
  ch.headSize = hh;
  return ch;
}
