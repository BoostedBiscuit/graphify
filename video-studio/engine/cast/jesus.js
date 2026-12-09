// JESUS — realistic low-poly build (lofted, skinned, flat-shaded).
// Traditional iconography: long dark-brown hair parted in the middle, full
// beard, off-white robe, crimson mantle over the left shoulder, gold halo.
import * as THREE from 'three';
import { buildSkeleton, Builder, assemble, addFace } from '../lowpoly.js';

export const JESUS_COLORS = {
  robe: '#e2dbcf', robeShade: '#cec5b6', mantle: '#9b1c1c', skin: '#b88461',
  hair: '#3b2414', beard: '#33200f', sandal: '#6a4222', halo: '#f4d061',
};

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const lerp = (a, b, u) => a + (b - a) * u;

export function joints() {
  const J = {
    hips: { parent: null, pos: [0, 0.95, 0] },
    spine: { parent: 'hips', pos: [0, 1.06, 0] },
    chest: { parent: 'spine', pos: [0, 1.26, 0] },
    neck: { parent: 'chest', pos: [0, 1.48, 0] },
    head: { parent: 'neck', pos: [0, 1.565, 0.005] },
  };
  for (const [s, sx] of [['L', 1], ['R', -1]]) {
    J['upperArm' + s] = { parent: 'chest', pos: [sx * 0.185, 1.43, 0] };
    J['foreArm' + s] = { parent: 'upperArm' + s, pos: [sx * 0.224, 1.15, 0.002] };
    J['hand' + s] = { parent: 'foreArm' + s, pos: [sx * 0.249, 0.93, 0.012] };
  }
  for (const [s, sx] of [['L', 1], ['R', -1]]) {
    J['upLeg' + s] = { parent: 'hips', pos: [sx * 0.095, 0.93, 0] };
    J['leg' + s] = { parent: 'upLeg' + s, pos: [sx * 0.1, 0.51, 0.012] };
    J['foot' + s] = { parent: 'leg' + s, pos: [sx * 0.1, 0.085, -0.015] };
  }
  return J;
}

export function makeJesus(o = {}) {
  const C = { ...JESUS_COLORS, ...(o.colors || {}) };
  const skel = buildSkeleton(joints());
  const B = new Builder(skel, o.seed ?? 11);
  const folds = (amp, freq = 6, ph = 1) => (th) => 1 + amp * Math.sin(freq * th + ph);

  // ---- torso (robe)
  B.loft([
    { p: [0, 1.0, 0], r: [0.158, 0.112], w: [['hips', 0.5], ['spine', 0.5]] },
    { p: [0, 1.08, 0], r: [0.152, 0.108], w: 'spine' },
    { p: [0, 1.18, 0], r: [0.158, 0.113], w: [['spine', 0.5], ['chest', 0.5]] },
    { p: [0, 1.28, 0.005], r: [0.172, 0.12], w: 'chest' },
    { p: [0, 1.37, 0], r: [0.186, 0.118], w: 'chest' },
    { p: [0, 1.43, -0.005], r: [0.19, 0.104], w: 'chest' },
    { p: [0, 1.468, -0.01], r: [0.115, 0.082], w: [['chest', 0.6], ['neck', 0.4]] },
    { p: [0, 1.485, -0.005], r: [0.068, 0.064], w: 'neck' },
  ], { n: 12, color: C.robe, shape: folds(0.022, 7) });

  // ---- neck
  B.loft([
    { p: [0, 1.47, 0], r: 0.052, w: 'neck' },
    { p: [0, 1.52, 0.006], r: [0.05, 0.051], w: 'neck' },
    { p: [0, 1.565, 0.012], r: [0.047, 0.049], w: [['neck', 0.4], ['head', 0.6]] },
  ], { n: 8, color: C.skin });

  // ---- head: rings from chin to crown, nose ridge on the front vertex
  const nose = (amt, width = 0.24) => (th) => 1 + amt * Math.exp(-(((th - Math.PI / 2) / width) ** 2));
  B.loft([
    { p: [0, 1.548, 0.035], r: [0.03, 0.03], w: 'head' },
    { p: [0, 1.566, 0.02], r: [0.058, 0.07], w: 'head' },
    { p: [0, 1.596, 0.012], r: [0.07, 0.084], w: 'head', shape: nose(0.04) },
    { p: [0, 1.628, 0.008], r: [0.077, 0.09], w: 'head', shape: nose(0.22) },
    { p: [0, 1.656, 0.004], r: [0.08, 0.094], w: 'head', shape: nose(0.13) },
    { p: [0, 1.683, 0], r: [0.083, 0.096], w: 'head', shape: nose(0.05) },
    { p: [0, 1.71, -0.004], r: [0.084, 0.097], w: 'head', shape: nose(0.04, 0.6) },
    { p: [0, 1.745, -0.008], r: [0.082, 0.094], w: 'head' },
    { p: [0, 1.778, -0.012], r: [0.068, 0.08], w: 'head' },
    { p: [0, 1.802, -0.015], r: [0.04, 0.05], w: 'head' },
  ], { n: 10, color: C.skin, capStart: true, capEnd: true });

  // ---- hair: crown cap with a centre part + locks falling past the shoulders
  const part = (amt) => (th) => amt * Math.exp(-(((th - Math.PI / 2) / 0.55) ** 2));
  B.loft([
    { p: [0, 1.735, -0.01], r: [0.091, 0.106], w: 'head', lift: part(0.045) },
    { p: [0, 1.768, -0.012], r: [0.087, 0.1], w: 'head', lift: part(0.03) },
    { p: [0, 1.797, -0.015], r: [0.072, 0.083], w: 'head', lift: part(0.012) },
    { p: [0, 1.817, -0.016], r: [0.045, 0.052], w: 'head' },
    { p: [0, 1.826, -0.016], r: [0.015, 0.018], w: 'head' },
  ], { n: 14, color: C.hair, capEnd: true, jitter: 0.09 });
  const open = 0.92;
  const lock = (th) => 1 + 0.05 * Math.sin(9 * th);
  B.loft([
    { p: [0, 1.74, -0.01], r: [0.092, 0.106], w: 'head', shape: lock },
    { p: [0, 1.7, -0.013], r: [0.093, 0.104], w: 'head', shape: lock },
    { p: [0, 1.655, -0.018], r: [0.094, 0.1], w: 'head', shape: lock },
    { p: [0, 1.605, -0.026], r: [0.098, 0.094], w: 'head', shape: lock },
    { p: [0, 1.555, -0.038], r: [0.112, 0.088], w: [['head', 0.6], ['neck', 0.4]], shape: lock },
    { p: [0, 1.505, -0.052], r: [0.13, 0.082], w: [['neck', 0.6], ['chest', 0.4]], shape: lock },
    { p: [0, 1.455, -0.066], r: [0.14, 0.072], w: 'chest', shape: lock },
    { p: [0, 1.405, -0.076], r: [0.125, 0.058], w: 'chest', shape: lock },
  ], { n: 16, color: C.hair, arc: [Math.PI / 2 + open, Math.PI / 2 + 2 * Math.PI - open], jitter: 0.1 });

  // ---- beard: open shell around the jaw, tapering to the chin
  const bArc = [Math.PI / 2 - 1.28, Math.PI / 2 + 1.28];
  B.loft([
    { p: [0, 1.622, 0.008], r: [0.082, 0.096], w: 'head' },
    { p: [0, 1.6, 0.012], r: [0.08, 0.096], w: 'head' },
    { p: [0, 1.57, 0.02], r: [0.071, 0.088], w: 'head' },
    { p: [0, 1.545, 0.032], r: [0.055, 0.072], w: 'head' },
    { p: [0, 1.518, 0.045], r: [0.031, 0.044], w: 'head' },
    { p: [0, 1.503, 0.05], r: [0.01, 0.016], w: 'head' },
  ], { n: 10, color: C.beard, arc: bArc, jitter: 0.08 });
  // moustache
  B.loft([
    { p: [-0.034, 1.618, 0.082], r: [0.009, 0.006], w: 'head' },
    { p: [0, 1.623, 0.094], r: [0.01, 0.007], w: 'head' },
    { p: [0.034, 1.618, 0.082], r: [0.009, 0.006], w: 'head' },
  ], { n: 5, color: C.beard, capStart: true, capEnd: true, ref: [0, 1, 0] });

  // ---- arms: wide sleeves + hands
  for (const [s, sx] of [['L', 1], ['R', -1]]) {
    const UA = 'upperArm' + s, FA = 'foreArm' + s, H = 'hand' + s;
    B.loft([
      { p: [sx * 0.15, 1.44, 0], r: [0.06, 0.065], w: [['chest', 0.6], [UA, 0.4]] },
      { p: [sx * 0.19, 1.415, 0], r: [0.064, 0.07], w: UA },
      { p: [sx * 0.205, 1.31, 0], r: [0.06, 0.064], w: UA },
      { p: [sx * 0.217, 1.2, 0], r: [0.058, 0.061], w: [[UA, 0.75], [FA, 0.25]] },
      { p: [sx * 0.225, 1.14, 0.004], r: [0.059, 0.062], w: [[UA, 0.35], [FA, 0.65]] },
      { p: [sx * 0.236, 1.04, 0.008], r: [0.066, 0.068], w: FA },
      { p: [sx * 0.247, 0.955, 0.012], r: [0.078, 0.082], w: FA },
      { p: [sx * 0.249, 0.938, 0.012], r: [0.073, 0.077], w: FA },
      { p: [sx * 0.247, 0.955, 0.012], r: [0.042, 0.044], w: FA, color: C.robeShade },
    ], { n: 9, color: C.robe, shape: folds(0.03, 5) });
    B.loft([
      { p: [sx * 0.247, 0.965, 0.012], r: [0.024, 0.029], w: [[FA, 0.5], [H, 0.5]] },
      { p: [sx * 0.251, 0.915, 0.014], r: [0.02, 0.035], w: H },
      { p: [sx * 0.255, 0.865, 0.016], r: [0.017, 0.039], w: H },
      { p: [sx * 0.257, 0.825, 0.016], r: [0.015, 0.036], w: H },
      { p: [sx * 0.257, 0.782, 0.014], r: [0.012, 0.03], w: H },
      { p: [sx * 0.255, 0.762, 0.012], r: [0.008, 0.018], w: H },
    ], { n: 6, color: C.skin, capEnd: true });
    B.loft([
      { p: [sx * 0.243, 0.895, 0.038], r: 0.011, w: H },
      { p: [sx * 0.241, 0.862, 0.049], r: 0.009, w: H },
      { p: [sx * 0.238, 0.838, 0.052], r: 0.006, w: H },
    ], { n: 5, color: C.skin, capEnd: true });
  }

  // ---- robe skirt with deepening folds; follows the thighs on each side
  const skirtW = (v) => {
    const a = clamp01((0.97 - v.y) / 0.55) * clamp01(Math.abs(v.x) / 0.14) * 0.85;
    return [['hips', 1 - a], [(v.x > 0 ? 'upLegL' : 'upLegR'), a]];
  };
  // Seated variant (o.seated): the skirt follows both thighs out to the knees,
  // then hangs from the knees along the shins, so it drapes over the lap
  // instead of swinging forward as one rigid sheet.
  const seatedW = (v) => {
    const side = clamp01((v.x + 0.07) / 0.14);  // 0 = right leg, 1 = left leg
    const top = clamp01((0.99 - v.y) / 0.16);   // waist -> thigh
    const shin = clamp01((0.58 - v.y) / 0.1);   // above -> below the knee
    const th = top * (1 - shin), sh = top * shin;
    return [['hips', 1 - top], ['upLegL', th * side], ['upLegR', th * (1 - side)], ['legL', sh * side], ['legR', sh * (1 - side)]];
  };
  const skirtWeights = o.seated ? seatedW : skirtW;
  const skirt = [[1.04, 0.158, 0.112], [0.95, 0.19, 0.13], [0.8, 0.214, 0.146], [0.6, 0.234, 0.16], [0.4, 0.25, 0.168], [0.22, 0.262, 0.176], [0.1, 0.27, 0.182]];
  B.loft(skirt.map(([y, rx, rz], i) => ({
    p: [0, y, 0.004], r: [rx, rz], w: skirtWeights,
    shape: (th) => 1 + lerp(0.012, 0.065, i / (skirt.length - 1)) * Math.sin(7 * th + 1.3 + i * 0.25),
  })).concat([{ p: [0, 0.125, 0.004], r: [0.25, 0.168], w: skirtWeights, color: C.robeShade }]), { n: 16, color: C.robe });

  // ---- legs (under the robe) + feet in sandals
  for (const [s, sx] of [['L', 1], ['R', -1]]) {
    const UL = 'upLeg' + s, LG = 'leg' + s, FT = 'foot' + s;
    B.loft([
      { p: [sx * 0.095, 0.95, 0], r: [0.085, 0.09], w: [['hips', 0.5], [UL, 0.5]] },
      { p: [sx * 0.098, 0.75, 0.005], r: [0.075, 0.08], w: UL },
      { p: [sx * 0.1, 0.55, 0.01], r: [0.055, 0.058], w: [[UL, 0.6], [LG, 0.4]] },
      { p: [sx * 0.1, 0.48, 0.012], r: [0.052, 0.056], w: [[UL, 0.3], [LG, 0.7]] },
      { p: [sx * 0.1, 0.32, 0], r: [0.05, 0.056], w: LG },
      { p: [sx * 0.1, 0.17, -0.01], r: [0.036, 0.038], w: LG, color: C.skin },
      { p: [sx * 0.1, 0.105, -0.015], r: [0.032, 0.034], w: [[LG, 0.5], [FT, 0.5]], color: C.skin },
      { p: [sx * 0.1, 0.085, -0.02], r: [0.03, 0.032], w: FT, color: C.skin },
    ], { n: 7, color: C.robeShade });
    B.loft([
      { p: [sx * 0.1, 0.072, -0.058], r: [0.031, 0.03], w: FT, color: C.skin },
      { p: [sx * 0.1, 0.062, -0.01], r: [0.039, 0.038], w: FT, color: C.sandal },
      { p: [sx * 0.102, 0.046, 0.06], r: [0.045, 0.028], w: FT, color: C.skin },
      { p: [sx * 0.105, 0.032, 0.115], r: [0.044, 0.021], w: FT, color: C.sandal },
      { p: [sx * 0.106, 0.026, 0.14], r: [0.04, 0.018], w: FT, color: C.skin },
      { p: [sx * 0.107, 0.022, 0.165], r: [0.026, 0.013], w: FT },
    ], { n: 7, color: C.skin, capStart: true, capEnd: true, ref: [0, 1, 0] });
    B.loft([
      { p: [sx * 0.1, 0.012, -0.07], r: [0.035, 0.009], w: FT },
      { p: [sx * 0.104, 0.012, 0.05], r: [0.048, 0.009], w: FT },
      { p: [sx * 0.107, 0.012, 0.178], r: [0.034, 0.009], w: FT },
    ], { n: 6, color: C.sandal, capStart: true, capEnd: true, ref: [0, 1, 0] });
  }

  // ---- crimson mantle: one sash wrapping over the left shoulder, diagonal front and back
  B.ribbon([
    { p: [-0.13, 0.99, 0.13], nrm: [-0.3, 0, 1], w: [['hips', 0.6], ['spine', 0.4]] },
    { p: [-0.065, 1.11, 0.128], nrm: [0, 0, 1], w: 'spine' },
    { p: [0.015, 1.24, 0.136], nrm: [0, 0, 1], w: [['spine', 0.3], ['chest', 0.7]] },
    { p: [0.09, 1.365, 0.12], nrm: [0.2, 0.3, 1], w: 'chest' },
    { p: [0.145, 1.448, 0.045], nrm: [0.3, 1, 0.3], w: 'chest' },
    { p: [0.145, 1.448, -0.045], nrm: [0.3, 1, -0.3], w: 'chest' },
    { p: [0.09, 1.36, -0.122], nrm: [0.2, 0.3, -1], w: 'chest' },
    { p: [0.015, 1.24, -0.13], nrm: [0, 0, -1], w: [['spine', 0.3], ['chest', 0.7]] },
    { p: [-0.065, 1.11, -0.124], nrm: [0, 0, -1], w: 'spine' },
    { p: [-0.13, 0.99, -0.124], nrm: [-0.3, 0, -1], w: [['hips', 0.6], ['spine', 0.4]] },
    { p: [-0.175, 0.86, -0.11], nrm: [-0.6, 0, -1], w: 'hips' },
  ], 0.14, C.mantle, { jitter: 0.07 });

  const ch = assemble(skel, B, { style: o.style || 'studio' });

  // ---- face features + halo (rigid, parented to the head bone)
  addFace(ch, { eyeX: 0.034, eyeY: 1.683, eyeZ: 0.089, eyeW: 0.0125, eyeH: 0.0062, browW: 0.032, browDY: 0.017, eye: '#1d1209', brow: '#2c190c' });
  const hp = skel.joints.head.pos;
  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(0.165, 0.0085, 6, 36),
    new THREE.MeshStandardMaterial({ color: C.halo, emissive: C.halo, emissiveIntensity: 0.55, roughness: 0.5, metalness: 0.2, flatShading: true }),
  );
  halo.position.set(0 - hp[0], 1.705 - hp[1], -0.165 - hp[2]);
  skel.bones.head.add(halo);
  ch.extras.halo = halo;
  ch.name = 'JESUS';
  return ch;
}
