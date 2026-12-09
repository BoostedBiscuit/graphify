// THE SPARROW — side character ("you are worth more than many sparrows",
// Matthew 10:31). A plump little bird who worries a lot. House-sparrow
// markings: grey crown, chestnut stripe behind the eye, pale cheeks, buff
// belly, streaky brown back and wings with a pale wing bar. (No black bib: on
// a cartoon face it reads as a beard or an open mouth.)
// Wings double as hands (same arm bones as the rest of the cast), a beak that
// opens when it talks, and a messy crest that sticks up (signature silhouette).
import * as THREE from 'three';
import { buildSkeleton, Builder, assemble, rng } from '../lowpoly.js';
import { addHumanFace } from './human.js';
import { headTools, lumps, prop, flatMat, bandWeights } from './creature.js';

export const SPARROW = {
  belly: '#d9cfbf', flank: '#b59c80', back: '#8a5a36', backLight: '#9a6c42', streak: '#64422a',
  crown: '#857d78', chestnut: '#8b4a26', cheek: '#e3dccf', nape: '#7d6a5c',
  wingBar: '#ebe5da', tip: '#3f2a1c', tail: '#4e3523', leg: '#b48b74', beak: '#5d4e42', beakLow: '#6d5c4e',
  brow: '#3b2c22', eye: '#140c08',
};

const lerp = (a, b, u) => a + (b - a) * u;
const fromFront = (th) => { let d = th - Math.PI / 2; d = ((d + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; return Math.abs(d); };
const P = { chin: 0.4, hh: 0.22, eye: 1.85, hips: 0.2, spine: 0.27, chest: 0.34, neck: 0.41 };

function joints() {
  const J = {
    hips: { parent: null, pos: [0, P.hips, 0] },
    spine: { parent: 'hips', pos: [0, P.spine, 0] },
    chest: { parent: 'spine', pos: [0, P.chest, 0] },
    neck: { parent: 'chest', pos: [0, P.neck, 0] },
    head: { parent: 'neck', pos: [0, P.chin + 0.01, 0.004] },
  };
  for (const [s, sx] of [['L', 1], ['R', -1]]) {
    J['upperArm' + s] = { parent: 'chest', pos: [sx * 0.1, 0.39, -0.005] };
    J['foreArm' + s] = { parent: 'upperArm' + s, pos: [sx * 0.168, 0.31, -0.03] };
    J['hand' + s] = { parent: 'foreArm' + s, pos: [sx * 0.17, 0.22, -0.07] };
  }
  for (const [s, sx] of [['L', 1], ['R', -1]]) {
    J['upLeg' + s] = { parent: 'hips', pos: [sx * 0.046, 0.16, 0.01] };
    J['leg' + s] = { parent: 'upLeg' + s, pos: [sx * 0.05, 0.1, 0.012] };
    J['foot' + s] = { parent: 'leg' + s, pos: [sx * 0.05, 0.034, 0.012] };
  }
  return J;
}

// Round bird head: [u, rx, rz, zOffset, snout]
const HEAD = [
  [0.0, 0.12, 0.13, 0.04, 0], [0.08, 0.24, 0.26, 0.03, 0], [0.2, 0.31, 0.33, 0.02, 0.02], [0.35, 0.345, 0.36, 0.01, 0.04],
  [0.5, 0.36, 0.37, 0, 0.03], [0.65, 0.35, 0.36, -0.01, 0], [0.78, 0.31, 0.32, -0.02, 0], [0.89, 0.24, 0.25, -0.03, 0],
  [0.96, 0.14, 0.15, -0.035, 0], [1.0, 0.05, 0.05, -0.035, 0],
];
// Plump body: [y, rx, rz, zOffset]
const BODY = [
  [0.085, 0.04, 0.04, -0.01], [0.11, 0.09, 0.095, 0], [0.15, 0.128, 0.135, 0.005], [0.2, 0.15, 0.155, 0.008], [0.26, 0.155, 0.158, 0.01],
  [0.32, 0.148, 0.15, 0.008], [0.37, 0.132, 0.132, 0.004], [0.41, 0.118, 0.115, 0.002], [0.44, 0.1, 0.098, 0.002], [0.47, 0.075, 0.076, 0], [0.485, 0.05, 0.05, -0.004],
];

export function makeSparrow(o = {}) {
  const skel = buildSkeleton(joints());
  const B = new Builder(skel, o.seed ?? 41);
  const R = rng(o.seed ?? 41);
  const N = 16;
  const thC = (k) => Math.PI / 2 + (2 * Math.PI * (k + 0.5)) / N;

  // ---- body with plumage pattern
  const bodyW = bandWeights([[0.16, 'hips'], [0.24, [['hips', 0.5], ['spine', 0.5]]], [0.31, [['spine', 0.5], ['chest', 0.5]]], [0.38, 'chest'], [0.43, [['chest', 0.6], ['neck', 0.4]]], [0.48, [['neck', 0.6], ['head', 0.4]]]]);
  const bodyColor = (i, k) => {
    const d = fromFront(thC(k)); const y = (BODY[i][0] + BODY[i + 1][0]) / 2;
    if (d < 1.15) return SPARROW.belly;
    if (y > 0.4) return d > 2.2 ? SPARROW.nape : SPARROW.chestnut;
    if (d < 1.6) return SPARROW.flank;
    if (y < 0.13) return SPARROW.flank;
    return k % 4 === 1 && y > 0.18 ? SPARROW.streak : k % 2 ? SPARROW.backLight : SPARROW.back;
  };
  B.loft(BODY.map(([y, rx, rz, z]) => ({ p: [0, y, z], r: [rx, rz], w: bodyW(y), shape: lumps(R, 0.025, 6) })), { n: N, capStart: true, color: SPARROW.belly, colorAt: bodyColor, jitter: 0.06 });

  // ---- head with sparrow markings
  const hh = P.hh;
  const headColor = (i, k) => {
    const d = fromFront(thC(k)); const um = (HEAD[i][0] + HEAD[i + 1][0]) / 2;
    if (um > (d < 1.0 ? 0.64 : 0.76)) return SPARROW.crown;
    if (d >= 2.4) return SPARROW.nape;
    if (d > 0.95 && um > 0.3) return SPARROW.chestnut;
    return SPARROW.cheek;
  };
  const H = headTools(B, { chin: P.chin, hh, profile: HEAD, snoutW: 0.3, color: SPARROW.crown, colorAt: headColor, n: N, jitter: 0.05 });

  // ---- signature: a messy crest that sticks up (it never quite settles)
  for (const [x, z, h, lean] of [[0.0, -0.012, 0.05, 0.35], [-0.018, -0.03, 0.038, -0.25], [0.02, -0.035, 0.034, 0.6]]) {
    const b = H.headPoint(0.96, Math.PI / 2, 0); const y0 = b[1] - 0.004;
    B.loft([
      { p: [x, y0, z], r: 0.016, w: 'head' },
      { p: [x + lean * h * 0.4, y0 + h * 0.6, z - h * 0.25], r: 0.009, w: 'head' },
      { p: [x + lean * h * 0.8, y0 + h, z - h * 0.55], r: 0.002, w: 'head' },
    ], { n: 5, color: SPARROW.crown, capEnd: true, jitter: 0.06 });
  }

  // ---- wings (= arms): folded against the body, tips act as hands
  const wingColor = (i, k) => (i <= 1 ? SPARROW.chestnut : i === 2 ? SPARROW.wingBar : i >= 5 ? SPARROW.tip : k % 2 ? SPARROW.streak : SPARROW.back);
  for (const [S, sx] of [['L', 1], ['R', -1]]) {
    const UA = 'upperArm' + S, FA = 'foreArm' + S, HD = 'hand' + S;
    B.loft([
      { p: [sx * 0.1, 0.392, -0.005], r: [0.018, 0.05], w: [['chest', 0.6], [UA, 0.4]] },
      { p: [sx * 0.15, 0.372, -0.012], r: [0.02, 0.075], w: UA },
      { p: [sx * 0.165, 0.33, -0.024], r: [0.019, 0.088], w: [[UA, 0.6], [FA, 0.4]] },
      { p: [sx * 0.168, 0.315, -0.03], r: [0.019, 0.09], w: [[UA, 0.4], [FA, 0.6]] },
      { p: [sx * 0.172, 0.25, -0.055], r: [0.017, 0.09], w: FA },
      { p: [sx * 0.168, 0.19, -0.085], r: [0.014, 0.072], w: [[FA, 0.4], [HD, 0.6]] },
      { p: [sx * 0.155, 0.14, -0.12], r: [0.009, 0.045], w: HD },
      { p: [sx * 0.14, 0.11, -0.15], r: [0.004, 0.018], w: HD },
    ], { n: 8, color: SPARROW.tip, colorAt: wingColor, capEnd: true, jitter: 0.06 });
  }

  // ---- tail
  B.loft([
    { p: [0, 0.16, -0.11], r: [0.045, 0.024], w: 'hips' },
    { p: [0, 0.115, -0.18], r: [0.06, 0.02], w: 'hips' },
    { p: [0, 0.075, -0.225], r: [0.07, 0.014], w: 'hips' },
  ], { n: 8, color: SPARROW.tail, capEnd: true, ref: [0, 1, 0], jitter: 0.06 });

  // ---- legs + three-forward-one-back toes
  for (const [S, sx] of [['L', 1], ['R', -1]]) {
    const UL = 'upLeg' + S, LG = 'leg' + S, FT = 'foot' + S;
    B.loft([
      { p: [sx * 0.048, 0.15, 0.012], r: 0.014, w: UL },
      { p: [sx * 0.05, 0.1, 0.012], r: 0.0105, w: [[UL, 0.4], [LG, 0.6]] },
      { p: [sx * 0.05, 0.036, 0.012], r: 0.009, w: [[LG, 0.5], [FT, 0.5]] },
    ], { n: 6, color: SPARROW.leg });
    const ank = [sx * 0.05, 0.03, 0.012];
    for (const [a, len] of [[-0.5, 0.05], [0, 0.058], [0.5, 0.05], [Math.PI, 0.034]]) {
      const dx = Math.sin(a) * len, dz = Math.cos(a) * len;
      B.loft([
        { p: ank, r: 0.0065, w: FT },
        { p: [ank[0] + dx * 0.6, 0.012, ank[2] + dz * 0.6], r: 0.0055, w: FT },
        { p: [ank[0] + dx, 0.007, ank[2] + dz], r: 0.0025, w: FT },
      ], { n: 5, color: SPARROW.leg, capEnd: true });
    }
  }

  const ch = assemble(skel, B, { style: o.style || 'studio' });

  // ---- beak: upper + hinged lower half
  const bp = H.headPoint(0.4, Math.PI / 2, -0.006);
  const cone = (r, len, color) => {
    const g = new THREE.ConeGeometry(r, len, 6, 1); g.translate(0, len / 2, 0); g.rotateX(Math.PI / 2);
    return new THREE.Mesh(g, flatMat(color));
  };
  const upper = cone(0.023, 0.05, SPARROW.beak); upper.scale.set(1, 0.72, 1);
  const lower = cone(0.019, 0.04, SPARROW.beakLow); lower.scale.set(1, 0.55, 1);
  prop(ch, 'head', upper, [bp[0], bp[1] + 0.005, bp[2]]);
  prop(ch, 'head', lower, [bp[0], bp[1] - 0.006, bp[2] - 0.002]);
  ch.extras.beak = { upper, lower };

  // ---- face: shared design (no human ears, beak instead of a mouth)
  const ctx = { P: { hh, eye: P.eye }, skel, headAt: H.headAt, headPoint: H.headPoint, def: { skin: SPARROW.cheek } };
  addHumanFace(ch, ctx, {
    eye: SPARROW.eye, brow: SPARROW.brow, ears: false, mouth: false, eyeU: 0.56, spread: 1.32, browT: 0.9, browW: 0.9,
    onSet: ({ open, smile }) => {
      lower.rotation.x = 0.08 + open * 0.5;
      upper.rotation.x = -open * 0.12 - Math.max(0, smile) * 0.05;
    },
  });

  if (o.scale) ch.root.scale.setScalar(o.scale);
  ch.name = 'SPARROW';
  ch.height = (P.chin + hh + 0.06) * (o.scale ?? 1);
  ch.faceY = (P.chin + 0.5 * hh) * (o.scale ?? 1);
  ch.headSize = hh * (o.scale ?? 1);
  return ch;
}
