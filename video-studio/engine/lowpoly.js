// Realistic low-poly character system.
// A character is ONE continuous faceted mesh built by "lofting" cross-section
// rings along body paths (limbs, torso, head, hair shells, robe), coloured per
// face, and skinned to a skeleton so joints bend smoothly. Flat shading on the
// triangulated rings gives the sculpted, triangular-facet low-poly look.
//
// Conventions: Y up, character faces +Z, "L" = character's left = +X.
// Rest pose = arms hanging slightly away from the body (A-pose).
import * as THREE from 'three';

// ------------------------------------------------------------------ utils
export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0; let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const V = (a) => new THREE.Vector3(a[0], a[1], a[2]);
const UP = new THREE.Vector3(0, 1, 0), FWD = new THREE.Vector3(0, 0, 1);
export const mirrorX = (p) => [-p[0], p[1], p[2]];

// ------------------------------------------------------------------ skeleton
// joints: ordered { name: { parent, pos:[x,y,z] (rest, world space) } }
export function buildSkeleton(joints) {
  const bones = {}; const list = [];
  for (const [name, j] of Object.entries(joints)) {
    const b = new THREE.Bone(); b.name = name;
    const pw = j.parent ? joints[j.parent].pos : [0, 0, 0];
    b.position.set(j.pos[0] - pw[0], j.pos[1] - pw[1], j.pos[2] - pw[2]);
    if (j.parent) bones[j.parent].add(b);
    bones[name] = b; list.push(b);
  }
  return {
    bones, list, root: list[0], joints,
    skeleton: new THREE.Skeleton(list),
    index: Object.fromEntries(list.map((b, i) => [b.name, i])),
  };
}

// ------------------------------------------------------------------ mesh builder
function normWeights(w) {
  let arr = typeof w === 'string' ? [[w, 1]] : w.map((x) => [...x]);
  arr = arr.filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const sum = arr.reduce((s, x) => s + x[1], 0) || 1;
  arr.forEach((x) => (x[1] /= sum));
  while (arr.length < 4) arr.push([arr[0][0], 0]);
  return arr;
}

export class Builder {
  constructor(skel, seed = 7) {
    this.skel = skel; this.r = rng(seed);
    this.pos = []; this.col = []; this.si = []; this.sw = [];
  }
  vert(v, c, w) {
    this.pos.push(v.x, v.y, v.z); this.col.push(c.r, c.g, c.b);
    for (const [b, x] of normWeights(w)) {
      const i = this.skel.index[b];
      if (i === undefined) throw new Error(`unknown bone ${b}`);
      this.si.push(i); this.sw.push(x);
    }
  }
  // one flat-coloured triangle; colour gets a small per-face variation
  tri(a, b, c, color, jitter = 0.075) {
    const k = 1 + (this.r() - 0.5) * 2 * jitter;
    const col = new THREE.Color(color).multiplyScalar(k);
    this.vert(a.v, col, a.w); this.vert(b.v, col, b.w); this.vert(c.v, col, c.w);
  }

  /**
   * Loft rings along stations.
   * station: { p:[x,y,z], r:[rx,rz] | r:number, w: bone|[[bone,w]..]|fn(v,theta),
   *            color?, shape?:fn(theta,station)->radius multiplier, t?:[x,y,z] tangent override }
   * opts: { n, color, arc:[a0,a1] (open shell), capStart, capEnd, jitter, phase, ref }
   */
  loft(stations, o = {}) {
    const n = o.n ?? 8;
    const rings = stations.map((st, i) => {
      const c = V(st.p);
      let t;
      if (st.t) t = V(st.t).normalize();
      else {
        const a = V(stations[Math.max(0, i - 1)].p), b = V(stations[Math.min(stations.length - 1, i + 1)].p);
        t = b.sub(a).normalize();
      }
      const ref = o.ref ? V(o.ref) : Math.abs(t.dot(FWD)) > 0.85 ? UP : FWD;
      const s = new THREE.Vector3().crossVectors(t, ref).normalize();
      const f = new THREE.Vector3().crossVectors(s, t).normalize();
      const [rx, rz] = Array.isArray(st.r) ? st.r : [st.r, st.r];
      const cnt = o.arc ? n + 1 : n;
      const ring = [];
      for (let k = 0; k < cnt; k++) {
        const th = o.arc ? o.arc[0] + ((o.arc[1] - o.arc[0]) * k) / n : (o.phase ?? Math.PI / 2) + (2 * Math.PI * k) / n;
        const m = st.shape ? st.shape(th, st) : o.shape ? o.shape(th, st, i) : 1;
        const v = c.clone().addScaledVector(s, Math.cos(th) * rx * m).addScaledVector(f, Math.sin(th) * rz * m);
        if (st.lift) v.addScaledVector(t, st.lift(th));
        const w = typeof st.w === 'function' ? st.w(v, th) : st.w;
        ring.push({ v, w });
      }
      return { ring, c, t, st };
    });
    const segs = o.arc ? n : n;
    for (let i = 0; i < rings.length - 1; i++) {
      const A = rings[i].ring, B = rings[i + 1].ring;
      const ringColor = rings[i].st.color ?? o.color;
      for (let k = 0; k < segs; k++) {
        const k1 = o.arc ? k + 1 : (k + 1) % n;
        // optional per-face override (stripes, checks, cuffs): colorAt(ringIndex, segment)
        const color = (o.colorAt && o.colorAt(i, k)) || ringColor;
        // alternate the diagonal for a woven triangular look
        if ((i + k) % 2 === 0) { this.tri(A[k], A[k1], B[k1], color, o.jitter); this.tri(A[k], B[k1], B[k], color, o.jitter); }
        else { this.tri(A[k], A[k1], B[k], color, o.jitter); this.tri(A[k1], B[k1], B[k], color, o.jitter); }
      }
    }
    const cap = (R, sign) => {
      const tip = { v: R.c.clone().addScaledVector(R.t, sign * (o.capLen ?? 0)), w: R.ring[0].w };
      for (let k = 0; k < (o.arc ? n : n); k++) this.tri(R.ring[k], R.ring[o.arc ? k + 1 : (k + 1) % n], tip, R.st.color ?? o.color, o.jitter);
    };
    if (o.capStart) cap(rings[0], -1);
    if (o.capEnd) cap(rings.at(-1), 1);
    return this;
  }

  /**
   * Faceted surface between explicit vertex rows (hair shells, hoods, beanies).
   * rows: [[{v:[x,y,z], w}, ...], ...] all the same length.
   * opts: { color, colorAt(i,k), closed (join last column to first), capEnd (fan to centroid + capLift), jitter }
   */
  grid(rows, o = {}) {
    const R = rows.map((row) => row.map((q) => ({ v: V(q.v), w: q.w })));
    const m = R[0].length; const cols = o.closed ? m : m - 1;
    for (let i = 0; i < R.length - 1; i++) {
      const A = R[i], Bq = R[i + 1];
      for (let k = 0; k < cols; k++) {
        const k1 = (k + 1) % m;
        const color = (o.colorAt && o.colorAt(i, k)) || o.color;
        if ((i + k) % 2 === 0) { this.tri(A[k], A[k1], Bq[k1], color, o.jitter); this.tri(A[k], Bq[k1], Bq[k], color, o.jitter); }
        else { this.tri(A[k], A[k1], Bq[k], color, o.jitter); this.tri(A[k1], Bq[k1], Bq[k], color, o.jitter); }
      }
    }
    if (o.capEnd) {
      const L = R.at(-1); const c = new THREE.Vector3();
      L.forEach((q) => c.add(q.v)); c.multiplyScalar(1 / L.length);
      if (o.capLift) c.add(V(o.capLift));
      const tip = { v: c, w: L[0].w };
      for (let k = 0; k < cols; k++) this.tri(L[k], L[(k + 1) % m], tip, o.capColor || o.color, o.jitter);
    }
    return this;
  }

  // flat band along a path (sashes, straps, belts). pts: [{p, nrm, w}]
  ribbon(pts, width, color, o = {}) {
    const P = pts.map((q) => ({ p: V(q.p), nrm: V(q.nrm).normalize(), w: q.w, width: q.width }));
    const L = [], Rr = [];
    P.forEach((q, i) => {
      const a = P[Math.max(0, i - 1)].p, b = P[Math.min(P.length - 1, i + 1)].p;
      const t = b.clone().sub(a).normalize();
      const side = new THREE.Vector3().crossVectors(t, q.nrm).normalize();
      const ww = (q.width ?? width) / 2;
      L.push({ v: q.p.clone().addScaledVector(side, ww), w: q.w });
      Rr.push({ v: q.p.clone().addScaledVector(side, -ww), w: q.w });
    });
    for (let i = 0; i < P.length - 1; i++) {
      this.tri(L[i], Rr[i], Rr[i + 1], color, o.jitter); this.tri(L[i], Rr[i + 1], L[i + 1], color, o.jitter);
    }
    return this;
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4));
    g.computeVertexNormals();
    return g;
  }
}

// ------------------------------------------------------------------ assembly
export function makeMaterial(style = 'studio') {
  if (style === 'studio') {
    return new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.88, metalness: 0, side: THREE.DoubleSide });
  }
  return new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
}

// Wrap builder output + skeleton into a posable character.
export function assemble(skel, builder, o = {}) {
  const root = new THREE.Group();
  const mesh = new THREE.SkinnedMesh(builder.geometry(), o.material || makeMaterial(o.style));
  mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
  root.add(mesh);
  mesh.add(skel.root);
  mesh.updateMatrixWorld(true);
  mesh.bind(skel.skeleton);
  const rest = {};
  for (const b of skel.list) rest[b.name] = b.position.clone();
  const ch = { root, mesh, skel, bones: skel.bones, extras: {}, face: null, rest };
  ch.pose = (p) => applyPose(ch, p);
  return ch;
}

// Pose keys are shared with the block rig (engine/characters.js) so episode
// animation code works with either character system.
const MAP = {
  torso: ['spine', 0.5, 'chest', 0.5], neck: ['neck', 1], head: ['head', 1],
  shoulderL: ['upperArmL', 1], shoulderR: ['upperArmR', 1], elbowL: ['foreArmL', 1], elbowR: ['foreArmR', 1],
  handL: ['handL', 1], handR: ['handR', 1], hipL: ['upLegL', 1], hipR: ['upLegR', 1],
  kneeL: ['legL', 1], kneeR: ['legR', 1], footL: ['footL', 1], footR: ['footR', 1],
};
function applyPose(ch, p) {
  for (const b of ch.skel.list) b.rotation.set(0, 0, 0);
  for (const [k, spec] of Object.entries(MAP)) {
    const r = p[k]; if (!r) continue;
    for (let i = 0; i < spec.length; i += 2) {
      const b = ch.bones[spec[i]]; if (!b) continue;
      const f = spec[i + 1];
      b.rotation.x += r[0] * f; b.rotation.y += r[1] * f; b.rotation.z += r[2] * f;
    }
  }
  const hips = ch.bones[ch.skel.list[0].name];
  hips.position.copy(ch.rest[hips.name]);
  hips.position.y += -(p.drop || 0) + (p.bob || 0);
}

// ------------------------------------------------------------------ face parts
// Small rigid features parented to the head bone: almond eyes + brows.
export function addFace(ch, o) {
  const head = ch.bones.head;
  const hp = ch.skel.joints.head.pos;
  const eyeMat = new THREE.MeshBasicMaterial({ color: o.eye || '#1b100a' });
  const browMat = new THREE.MeshStandardMaterial({ color: o.brow || '#2a170b', flatShading: true, roughness: 0.9 });
  const parts = { eyes: {}, brows: {} };
  for (const sx of [1, -1]) {
    const side = sx > 0 ? 'L' : 'R';
    const e = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), eyeMat);
    e.scale.set(o.eyeW ?? 0.012, o.eyeH ?? 0.0065, 0.004);
    e.position.set(sx * o.eyeX - hp[0], o.eyeY - hp[1], o.eyeZ - hp[2]);
    e.rotation.y = sx * 0.35;
    head.add(e); parts.eyes[side] = e;
    const b = new THREE.Mesh(new THREE.BoxGeometry(o.browW ?? 0.03, 0.006, 0.008), browMat);
    b.position.set(sx * o.eyeX - hp[0], o.eyeY + (o.browDY ?? 0.017) - hp[1], o.eyeZ + 0.004 - hp[2]);
    b.rotation.y = sx * 0.35;
    head.add(b); parts.brows[side] = b;
  }
  const base = { eyeY: o.eyeY - hp[1], browY: o.eyeY + (o.browDY ?? 0.017) - hp[1] };
  const EX = {
    neutral: [0, 1, 0], calm: [-0.002, 0.75, 0.1], happy: [0.003, 0.45, 0.05], joy: [0.005, 0.3, 0.15],
    worried: [0.002, 1, 0.45], sad: [-0.002, 0.8, 0.35], surprised: [0.008, 1.35, 0.1], determined: [-0.003, 0.85, -0.35], closed: [-0.002, 0.15, 0.05],
  };
  ch.face = {
    parts,
    set({ expr = 'neutral', blink = 0 } = {}) {
      const [dy, open, ang] = EX[expr] || EX.neutral;
      for (const sx of [1, -1]) {
        const side = sx > 0 ? 'L' : 'R';
        parts.eyes[side].scale.y = (o.eyeH ?? 0.0065) * (blink > 0.5 ? 0.15 : open);
        parts.brows[side].position.y = base.browY + dy;
        parts.brows[side].rotation.z = -sx * ang;
      }
    },
  };
  ch.face.set({});
  return ch.face;
}
