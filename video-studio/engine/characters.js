// Rigid-puppet characters in the reference style: blocky low-poly parts that
// rotate at pivots (no skinning), big readable heads, emotion carried by
// simple eye shapes + brows. Characters face +Z. "L" = the character's own
// left = +X when facing the camera.
import * as THREE from 'three';
import { box, tbox, cyl, blob, mat, basic, group, rng, lerp } from './kit.js';

// ------------------------------------------------------------------ rig
export function makeRig(spec = {}) {
  const S = {
    thigh: 0.43, shin: 0.42, hipW: 0.12, torsoH: 0.62, shoulderW: 0.27, shoulderY: 0.56,
    upperArm: 0.3, forearm: 0.28, neckH: 0.07, ...spec,
  };
  const P = {};
  const g = () => new THREE.Group();
  P.root = g();
  P.hips = g(); P.hips.position.y = S.thigh + S.shin + 0.06; P.root.add(P.hips);
  P.torso = g(); P.hips.add(P.torso);
  P.neck = g(); P.neck.position.y = S.torsoH; P.torso.add(P.neck);
  P.head = g(); P.head.position.y = S.neckH; P.neck.add(P.head);
  for (const side of ['L', 'R']) {
    const sx = side === 'L' ? 1 : -1;
    const sh = g(); sh.position.set(sx * S.shoulderW, S.shoulderY, 0); P.torso.add(sh);
    const el = g(); el.position.y = -S.upperArm; sh.add(el);
    const hand = g(); hand.position.y = -S.forearm; el.add(hand);
    const hp = g(); hp.position.set(sx * S.hipW, 0, 0); P.hips.add(hp);
    const kn = g(); kn.position.y = -S.thigh; hp.add(kn);
    const ft = g(); ft.position.y = -S.shin; kn.add(ft);
    P['shoulder' + side] = sh; P['elbow' + side] = el; P['hand' + side] = hand;
    P['hip' + side] = hp; P['knee' + side] = kn; P['foot' + side] = ft;
  }
  const rig = { parts: P, spec: S, root: P.root, face: null, extras: {} };
  rig.pose = (p) => applyPose(rig, p);
  return rig;
}

export const POSES = {
  stand: {},
  sit: { hipL: [-1.5, 0, 0.06], hipR: [-1.5, 0, -0.06], kneeL: [1.5, 0, 0], kneeR: [1.5, 0, 0], shoulderL: [-0.35, 0, 0.1], shoulderR: [-0.35, 0, -0.1], elbowL: [-0.75, 0, 0], elbowR: [-0.75, 0, 0], drop: 0.43 },
  kneel: { hipL: [-1.0, 0, 0.1], hipR: [-1.0, 0, -0.1], kneeL: [2.45, 0, 0], kneeR: [2.45, 0, 0], footL: [-1.2, 0, 0], footR: [-1.2, 0, 0], torso: [0.3, 0, 0], drop: 0.47 },
};

const PARTS = ['torso', 'neck', 'head', 'shoulderL', 'shoulderR', 'elbowL', 'elbowR', 'handL', 'handR', 'hipL', 'hipR', 'kneeL', 'kneeR', 'footL', 'footR'];
function applyPose(rig, p) {
  const P = rig.parts;
  for (const k of PARTS) {
    const r = p[k] || [0, 0, 0];
    P[k].rotation.set(r[0], r[1], r[2]);
  }
  const baseY = rig.spec.thigh + rig.spec.shin + 0.06;
  P.hips.position.y = baseY - (p.drop || 0) + (p.bob || 0);
}

// blend two pose objects (arrays of euler triplets + scalars)
export function mixPose(a, b, u) {
  const out = {};
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) {
    const va = a[k] ?? (Array.isArray(b[k]) ? [0, 0, 0] : 0);
    const vb = b[k] ?? (Array.isArray(a[k]) ? [0, 0, 0] : 0);
    out[k] = Array.isArray(va) ? va.map((x, i) => lerp(x, vb[i], u)) : lerp(va, vb, u);
  }
  return out;
}
export function addPose(base, delta) {
  const out = { ...base };
  for (const [k, v] of Object.entries(delta)) {
    const b = out[k] ?? (Array.isArray(v) ? [0, 0, 0] : 0);
    out[k] = Array.isArray(v) ? v.map((x, i) => b[i] + x) : b + v;
  }
  return out;
}

function at(mesh, pos, rot) {
  mesh.position.set(...pos);
  if (rot) mesh.rotation.set(...rot);
  return mesh;
}

// ------------------------------------------------------------------ face
// Eyes are swappable shape-sets; brows rotate/shift; optional mouth slit.
export function makeFace(o = {}) {
  const F = {
    eyeColor: '#0b0b0f', glint: '#ffffff', brow: '#2a1a10', spacing: 0.075, eyeY: 0.03, z: 0.001,
    eyeW: 0.05, eyeH: 0.065, browW: 0.085, browH: 0.022, browY: 0.085, mouth: null, mouthY: -0.1, ...o,
  };
  const root = new THREE.Group();
  const eyeMat = basic(F.eyeColor), glintMat = basic(F.glint), browMat = mat(F.brow);
  const eyes = {};
  for (const side of ['L', 'R']) {
    const sx = side === 'L' ? 1 : -1;
    const e = new THREE.Group(); e.position.set(sx * F.spacing, F.eyeY, F.z);
    const open = group(
      new THREE.Mesh(new THREE.BoxGeometry(F.eyeW, F.eyeH, 0.012), eyeMat),
      at(new THREE.Mesh(new THREE.BoxGeometry(F.eyeW * 0.38, F.eyeW * 0.38, 0.014), glintMat), [F.eyeW * 0.18, F.eyeH * 0.2, 0.002]),
    );
    const happy = group(
      at(new THREE.Mesh(new THREE.BoxGeometry(F.eyeW * 0.85, F.eyeW * 0.3, 0.012), eyeMat), [-F.eyeW * 0.26, 0, 0], [0, 0, 0.75]),
      at(new THREE.Mesh(new THREE.BoxGeometry(F.eyeW * 0.85, F.eyeW * 0.3, 0.012), eyeMat), [F.eyeW * 0.26, 0, 0], [0, 0, -0.75]),
    );
    const closed = new THREE.Mesh(new THREE.BoxGeometry(F.eyeW * 1.15, F.eyeW * 0.28, 0.012), eyeMat);
    closed.position.y = -F.eyeH * 0.15;
    const sad = group(
      new THREE.Mesh(new THREE.BoxGeometry(F.eyeW, F.eyeH * 0.8, 0.012), eyeMat),
      at(new THREE.Mesh(new THREE.BoxGeometry(F.eyeW * 0.34, F.eyeW * 0.34, 0.014), glintMat), [F.eyeW * 0.18, F.eyeH * 0.12, 0.002]),
    );
    sad.rotation.z = sx * 0.12;
    e.add(open, happy, closed, sad);
    e.userData.shapes = { open, happy, closed, sad };
    root.add(e); eyes[side] = e;
  }
  const brows = {};
  for (const side of ['L', 'R']) {
    const sx = side === 'L' ? 1 : -1;
    const b = new THREE.Mesh(new THREE.BoxGeometry(F.browW, F.browH, 0.02), browMat);
    b.position.set(sx * F.spacing, F.browY, F.z + 0.004);
    root.add(b); brows[side] = b;
  }
  let mouth = null;
  if (F.mouth) {
    mouth = new THREE.Mesh(new THREE.BoxGeometry(F.mouth.w, F.mouth.h, 0.014), basic(F.mouth.color || '#2a0c08'));
    mouth.position.set(0, F.mouthY, F.z + 0.002);
    root.add(mouth);
  }
  const face = { root, eyes, brows, mouth, F, state: { expr: 'neutral', blink: 0, look: [0, 0], talk: 0 } };
  face.set = (s) => { Object.assign(face.state, s); updateFace(face); };
  updateFace(face);
  return face;
}

// expression -> eye shape + brow (dy, inner-raise angle)
const EXPR = {
  neutral: { eye: 'open', dy: 0, ang: 0 },
  calm: { eye: 'open', dy: -0.006, ang: 0.08, squint: 0.75 },
  happy: { eye: 'happy', dy: 0.014, ang: 0.05 },
  joy: { eye: 'happy', dy: 0.022, ang: 0.18 },
  worried: { eye: 'sad', dy: 0.006, ang: 0.38 },
  sad: { eye: 'sad', dy: -0.004, ang: 0.3 },
  surprised: { eye: 'open', dy: 0.03, ang: 0.1, big: 1.25 },
  determined: { eye: 'open', dy: -0.01, ang: -0.28 },
  closed: { eye: 'closed', dy: -0.004, ang: 0.05 },
};
function updateFace(face) {
  const { expr, blink, look, talk } = face.state;
  const E = EXPR[expr] || EXPR.neutral;
  const blinking = blink > 0.5 && E.eye !== 'happy';
  for (const side of ['L', 'R']) {
    const e = face.eyes[side];
    const sx = side === 'L' ? 1 : -1;
    const shapes = e.userData.shapes;
    for (const [k, m] of Object.entries(shapes)) m.visible = blinking ? k === 'closed' : k === E.eye;
    const s = E.big || 1;
    e.scale.set(s, s * (E.squint || 1), 1);
    e.position.x = sx * face.F.spacing + (look?.[0] || 0) * 0.012;
    e.position.y = face.F.eyeY + (look?.[1] || 0) * 0.01;
    const b = face.brows[side];
    b.position.y = face.F.browY + E.dy;
    b.rotation.z = -sx * E.ang;
  }
  if (face.mouth) {
    const open = Math.max(0, Math.min(1, talk || 0));
    face.mouth.scale.set(1 - open * 0.25, 0.35 + open * 1.4, 1);
    face.mouth.visible = open > 0.08 || !face.F.mouth.hideIdle;
  }
}

// ------------------------------------------------------------------ halo
function haloGlowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  const gr = x.createRadialGradient(64, 64, 30, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,230,150,0)');
  gr.addColorStop(0.62, 'rgba(255,226,140,0.35)');
  gr.addColorStop(0.75, 'rgba(255,226,140,0.12)');
  gr.addColorStop(1, 'rgba(255,226,140,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function makeHalo(o = {}) {
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(o.r ?? 0.27, o.tube ?? 0.019, 6, 30),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(o.color || '#f4d462'), toneMapped: false }),
  );
  const glow = new THREE.Mesh(new THREE.PlaneGeometry((o.r ?? 0.27) * 2.9, (o.r ?? 0.27) * 2.9),
    new THREE.MeshBasicMaterial({ map: haloGlowTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  glow.position.z = -0.01;
  return group(ring, glow);
}

// ------------------------------------------------------------------ JESUS
// Original build in the low-poly style; traditional iconography:
// long dark-brown hair, beard, white robe, crimson mantle, gold halo.
export function makeJesus(o = {}) {
  const C = {
    skin: '#9a6a4a', hair: '#2b1507', beard: '#22110a', robe: '#f1ede6',
    mantle: '#8e1414', sandal: '#5a3a1e', halo: '#f4d462', ...o,
  };
  const rig = makeRig({ thigh: 0.44, shin: 0.43, torsoH: 0.62, shoulderW: 0.27 });
  const P = rig.parts;
  // torso: tapered robe, crimson cape behind and over both shoulders, one front fall
  P.torso.add(tbox(0.46, 0.5, 0.64, 0.28, 0.33, C.robe, { pos: [0, 0.32, 0], bevel: 0.05 }));
  P.torso.add(box(0.5, 0.05, 0.35, '#6b4a2a', { pos: [0, 0.06, 0] })); // rope belt
  P.torso.add(tbox(0.5, 0.56, 0.66, 0.07, 0.07, C.mantle, { pos: [0, 0.3, -0.17], bevel: 0.02 }));
  P.torso.add(box(0.12, 0.62, 0.06, C.mantle, { pos: [-0.15, 0.31, 0.155], rot: [0.04, 0, 0.06] }));
  for (const sx of [1, -1]) P.torso.add(box(0.2, 0.09, 0.36, C.mantle, { pos: [sx * 0.17, 0.62, -0.01], rot: [0, 0, sx * -0.28] }));
  // neck + head
  P.neck.add(box(0.11, 0.1, 0.11, C.skin, { pos: [0, 0.02, 0] }));
  const headG = new THREE.Group(); headG.position.y = 0.2; P.head.add(headG);
  headG.add(box(0.28, 0.34, 0.29, C.skin, { bevel: 0.035 }));
  headG.add(tbox(0.035, 0.06, 0.08, 0.04, 0.07, C.skin, { pos: [0, -0.01, 0.165] })); // nose
  // hair: crown, long back fall past the shoulders, side locks framing the face
  headG.add(box(0.32, 0.11, 0.34, C.hair, { pos: [0, 0.17, -0.01], bevel: 0.04 }));
  headG.add(tbox(0.34, 0.4, 0.62, 0.13, 0.11, C.hair, { pos: [0, -0.1, -0.15], bevel: 0.02 }));
  for (const sx of [1, -1]) headG.add(tbox(0.055, 0.075, 0.5, 0.15, 0.11, C.hair, { pos: [sx * 0.16, -0.07, -0.1] }));
  headG.add(box(0.3, 0.05, 0.07, C.hair, { pos: [0, 0.14, 0.12], rot: [0.35, 0, 0] })); // hairline
  // beard tapering to the chin + moustache
  headG.add(tbox(0.3, 0.17, 0.25, 0.1, 0.08, C.beard, { pos: [0, -0.15, 0.115], bevel: 0.015 }));
  headG.add(box(0.15, 0.035, 0.03, C.beard, { pos: [0, -0.055, 0.155], bevel: 0.008 }));
  const face = makeFace({ eyeColor: '#1a0d06', brow: '#24120a', spacing: 0.066, eyeY: 0.045, eyeW: 0.042, eyeH: 0.05, browW: 0.078, browH: 0.022, browY: 0.097, z: 0.149, mouth: { w: 0.06, h: 0.018, color: '#140804', hideIdle: true }, mouthY: -0.095 });
  headG.add(face.root);
  rig.face = face;
  // halo behind the head
  const halo = makeHalo({ color: C.halo });
  halo.position.set(0, 0.07, -0.25);
  headG.add(halo);
  rig.extras.halo = halo;
  // arms: wide white sleeves, skin hands; legs in robe; sandals
  for (const side of ['L', 'R']) {
    P['shoulder' + side].add(tbox(0.13, 0.17, 0.33, 0.14, 0.17, C.robe, { pos: [0, -0.15, 0], bevel: 0.02 }));
    P['elbow' + side].add(tbox(0.16, 0.19, 0.29, 0.16, 0.19, C.robe, { pos: [0, -0.14, 0], bevel: 0.02 }));
    P['hand' + side].add(box(0.075, 0.1, 0.085, C.skin, { pos: [0, -0.03, 0] }));
    P['hip' + side].add(box(0.17, 0.47, 0.19, C.robe, { pos: [0, -0.21, 0] }));
    P['knee' + side].add(tbox(0.16, 0.19, 0.44, 0.17, 0.2, C.robe, { pos: [0, -0.2, 0], bevel: 0.02 }));
    P['foot' + side].add(box(0.12, 0.05, 0.22, C.sandal, { pos: [0, -0.02, 0.04] }));
  }
  // long skirt used when standing (hidden when seated / kneeling)
  const skirt = tbox(0.5, 0.66, 0.88, 0.36, 0.46, C.robe, { pos: [0, -0.43, 0], bevel: 0.04 });
  P.hips.add(skirt);
  rig.extras.skirt = skirt;
  rig.setStance = (st) => { skirt.visible = st === 'stand'; };
  rig.name = 'JESUS';
  return rig;
}

// ------------------------------------------------------------------ placeholder test character
// A temporary stand-in used only to prove the style. Replace with the
// channel's own cast (see STYLE_BIBLE.md §6 for the character recipe).
export function makeGardener(o = {}) {
  const C = {
    skin: '#d8a27a', cheek: '#d9806a', hair: '#5a3a22', cap: '#3f6f3a', shirt: '#c9962f',
    overall: '#2f5f72', boot: '#4a2e18', brow: '#4a2e18', ...o,
  };
  const rig = makeRig({ thigh: 0.38, shin: 0.36, torsoH: 0.56, shoulderW: 0.29, upperArm: 0.27, forearm: 0.26 });
  const P = rig.parts;
  P.torso.add(tbox(0.48, 0.54, 0.58, 0.3, 0.34, C.shirt, { pos: [0, 0.29, 0], bevel: 0.05 }));
  const bib = box(0.36, 0.36, 0.05, C.overall); bib.position.set(0, 0.2, 0.17); P.torso.add(bib);
  for (const sx of [1, -1]) P.torso.add(box(0.06, 0.3, 0.04, C.overall, { pos: [sx * 0.13, 0.46, 0.17] }));
  P.torso.add(box(0.05, 0.05, 0.02, '#d9c06a', { pos: [0.13, 0.33, 0.2] }));
  P.torso.add(box(0.05, 0.05, 0.02, '#d9c06a', { pos: [-0.13, 0.33, 0.2] }));
  P.hips.add(box(0.48, 0.16, 0.31, C.overall, { pos: [0, 0.0, 0] }));
  P.neck.add(box(0.12, 0.08, 0.12, C.skin));
  const headG = new THREE.Group(); headG.position.y = 0.2; P.head.add(headG);
  headG.add(box(0.36, 0.34, 0.33, C.skin, { bevel: 0.05 }));
  headG.add(box(0.08, 0.09, 0.07, C.skin, { pos: [0, -0.03, 0.18] })); // nose
  headG.add(box(0.06, 0.04, 0.02, C.cheek, { pos: [0.11, -0.06, 0.168] }));
  headG.add(box(0.06, 0.04, 0.02, C.cheek, { pos: [-0.11, -0.06, 0.168] }));
  headG.add(box(0.06, 0.16, 0.2, C.hair, { pos: [0.18, 0.02, -0.04] }));
  headG.add(box(0.06, 0.16, 0.2, C.hair, { pos: [-0.18, 0.02, -0.04] }));
  headG.add(box(0.36, 0.16, 0.08, C.hair, { pos: [0, 0.02, -0.15] }));
  const cap = cyl(0.2, 0.21, 0.13, 8, C.cap); cap.position.set(0, 0.2, -0.01); headG.add(cap);
  headG.add(box(0.3, 0.025, 0.14, C.cap, { pos: [0, 0.15, 0.2], rot: [0.12, 0, 0] }));
  const face = makeFace({ brow: C.brow, spacing: 0.085, eyeY: 0.04, eyeW: 0.055, eyeH: 0.07, browW: 0.1, browH: 0.026, browY: 0.105, z: 0.167, mouth: { w: 0.08, h: 0.02, color: '#3a1410' }, mouthY: -0.105 });
  headG.add(face.root);
  rig.face = face;
  for (const side of ['L', 'R']) {
    const up = box(0.13, 0.28, 0.13, C.shirt); up.position.y = -0.12; P['shoulder' + side].add(up);
    const fo = box(0.11, 0.25, 0.11, C.skin); fo.position.y = -0.12; P['elbow' + side].add(fo);
    P['hand' + side].add(box(0.1, 0.1, 0.1, C.skin, { pos: [0, -0.02, 0] }));
    const th = box(0.18, 0.4, 0.2, C.overall); th.position.y = -0.18; P['hip' + side].add(th);
    const sn = box(0.16, 0.36, 0.18, C.overall); sn.position.y = -0.17; P['knee' + side].add(sn);
    P['foot' + side].add(box(0.15, 0.09, 0.26, C.boot, { pos: [0, -0.03, 0.05] }));
  }
  rig.setStance = () => {};
  rig.name = 'PLACEHOLDER';
  return rig;
}

// ------------------------------------------------------------------ motion helpers
// Idle life: breathing bob, slow head drift, periodic blinks, talk nods.
export function idle(rig, t, o = {}) {
  const seed = o.seed ?? 1;
  const r = rng(seed); const ph = r() * 10;
  const breathe = Math.sin(t * 1.9 + ph) * 0.006;
  const drift = [Math.sin(t * 0.7 + ph) * 0.025, Math.sin(t * 0.43 + ph * 2) * 0.05, Math.sin(t * 0.55 + ph) * 0.02];
  // blinks every ~3-4s, 0.12s long
  const period = 3.3 + r() * 1.2;
  const blink = ((t + ph) % period) < 0.12 ? 1 : 0;
  const talk = o.talk || 0;
  const nod = talk * (Math.sin(t * 9.0 + ph) * 0.035 + 0.02);
  return { breathe, drift, blink, nod, talk };
}
