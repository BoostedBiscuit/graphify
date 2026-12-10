// An ordinary lamb of the flock: four legs, no talking, no human face. Same
// flat-shaded low-poly look as the cast (cream lumpy wool, tan face, dark
// hooves), built from rigid parts so it can graze, look about, walk, hop and
// lie down. The story's own Lamb (engine/cast/lamb.js) is the upright one.
// Local frame: +z forward, y up, the root on the ground between the hooves.
//   const s = makeSheep({ seed });  scene.add(s.root);
//   s.pose({ headYaw, headPitch, gait, stride, bob, tail, lie, blink, earUp })
import * as THREE from 'three';
import { Bucket } from '../sets/village.js';
import { rng } from '../kit.js';

export const SHEEP = { wool: '#f1eadb', woolShade: '#e3dac8', face: '#cfae95', faceDark: '#b8957c', hoof: '#3d322c', nose: '#4a3530', earIn: '#d99a92', eye: '#1e130d' };

const mat = () => new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9, metalness: 0 });
const meshOf = (b) => { const m = b.mesh(mat()); m.castShadow = true; m.receiveShadow = true; return m; };

export function makeSheep(o = {}) {
  const R = rng(o.seed ?? 3);
  const C = { ...SHEEP, ...(o.colors || {}) };
  const wool = () => (R() < 0.3 ? C.woolShade : C.wool);
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body); // bobs, and sinks when lying down

  // ---- woolly body: an egg plus lumps along the back and sides
  {
    const b = new Bucket();
    b.add(new THREE.IcosahedronGeometry(0.25, 1), C.wool, { pos: [0, 0.45, -0.02], scale: [0.95, 0.8, 1.3], jitter: 0.03, r: R, shade: 0.08 });
    for (let i = 0; i < 11; i++) {
      const u = i / 10, z = -0.26 + u * 0.5, side = i % 2 ? 1 : -1;
      b.add(new THREE.IcosahedronGeometry(0.1 + R() * 0.04, 0), wool(), { pos: [side * (0.1 + R() * 0.06), 0.56 + R() * 0.06, z], rot: [R() * 3, R() * 3, 0], jitter: 0.02, r: R, shade: 0.08 });
    }
    for (let i = 0; i < 5; i++) b.add(new THREE.IcosahedronGeometry(0.11, 0), wool(), { pos: [(R() - 0.5) * 0.08, 0.62, -0.2 + i * 0.1], rot: [R() * 3, R() * 3, 0], jitter: 0.02, r: R, shade: 0.08 });
    body.add(meshOf(b));
  }

  // ---- legs: hip/shoulder pivots, a woolly top, a slim leg, a hoof
  const legs = [];
  for (const [x, z] of [[0.1, 0.2], [-0.1, 0.2], [0.1, -0.2], [-0.1, -0.2]]) {
    const pivot = new THREE.Group(); pivot.position.set(x, 0.37, z); body.add(pivot);
    const b = new Bucket();
    b.add(new THREE.IcosahedronGeometry(0.075, 0), wool(), { pos: [0, -0.02, 0], scale: [1, 1.2, 1], r: R, shade: 0.06 });
    b.add(new THREE.CylinderGeometry(0.033, 0.027, 0.29, 5), C.faceDark, { pos: [0, -0.18, 0], r: R, shade: 0.05 });
    b.add(new THREE.CylinderGeometry(0.036, 0.04, 0.05, 6), C.hoof, { pos: [0, -0.345, 0.005], r: R, shade: 0.03 });
    pivot.add(meshOf(b));
    legs.push(pivot);
  }

  // ---- tail
  const tail = new THREE.Group(); tail.position.set(0, 0.55, -0.33); body.add(tail);
  { const b = new Bucket(); b.add(new THREE.IcosahedronGeometry(0.055, 0), C.wool, { pos: [0, -0.04, -0.03], scale: [0.9, 1.3, 0.8], r: R }); tail.add(meshOf(b)); }

  // ---- neck + head (pivot at the base of the neck)
  const neck = new THREE.Group(); neck.position.set(0, 0.56, 0.22); body.add(neck);
  const head = new THREE.Group(); head.position.set(0, 0.13, 0.1); neck.add(head);
  {
    const n = new Bucket();
    n.add(new THREE.IcosahedronGeometry(0.1, 0), C.wool, { pos: [0, 0.05, 0.04], scale: [1, 1.2, 1], r: R, shade: 0.06 });
    neck.add(meshOf(n));
    const h = new Bucket();
    h.add(new THREE.IcosahedronGeometry(0.105, 1), C.face, { pos: [0, 0.02, 0.06], scale: [0.85, 0.9, 1.15], jitter: 0.008, r: R, shade: 0.05 });
    h.add(new THREE.IcosahedronGeometry(0.07, 1), C.face, { pos: [0, -0.02, 0.16], scale: [0.85, 0.8, 1.0], r: R, shade: 0.05 });
    h.add(new THREE.IcosahedronGeometry(0.075, 0), C.wool, { pos: [0, 0.1, 0.03], scale: [1.1, 0.7, 1.0], rot: [0.3, 0.5, 0], r: R, shade: 0.06 }); // wool cap
    h.add(new THREE.IcosahedronGeometry(0.045, 0), C.wool, { pos: [0, 0.09, 0.1], rot: [0.2, 0.9, 0], r: R }); // forelock
    h.add(new THREE.OctahedronGeometry(1, 0), C.nose, { pos: [0, 0.0, 0.228], scale: [0.022, 0.012, 0.01], r: R, shade: 0 });
    head.add(meshOf(h));
  }
  // eyes (blink by squashing)
  const eyes = [];
  for (const s of [1, -1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.017, 8, 6), new THREE.MeshStandardMaterial({ color: C.eye, roughness: 0.35 }));
    e.position.set(s * 0.058, 0.045, 0.135); head.add(e); eyes.push(e);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.005, 6, 4), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    glint.position.set(0.004 * s, 0.006, 0.014); e.add(glint);
  }
  // floppy ears
  const ears = [];
  for (const s of [1, -1]) {
    const pivot = new THREE.Group(); pivot.position.set(s * 0.075, 0.07, 0.03); head.add(pivot);
    const b = new Bucket();
    b.add(new THREE.SphereGeometry(1, 6, 4), C.face, { pos: [s * 0.055, 0, 0], scale: [0.06, 0.015, 0.03], r: R, shade: 0.04 });
    b.add(new THREE.SphereGeometry(1, 6, 4), C.earIn, { pos: [s * 0.058, 0.008, 0.003], scale: [0.044, 0.007, 0.019], r: R, shade: 0 });
    pivot.add(meshOf(b)); ears.push(pivot);
  }

  if (o.scale) root.scale.setScalar(o.scale);

  // pose: headYaw/headPitch (rad, pitch > 0 looks down), gait (phase, rad) with
  // stride (0..1), bob (m), tail (wag 0..1 at time t), lie (0..1 folded down),
  // blink (0..1), earUp (0..1 perk), t (for the tail wag)
  function pose(p = {}) {
    const lie = p.lie || 0;
    body.position.y = (p.bob || 0) - lie * 0.27;
    body.rotation.x = (p.bodyPitch || 0);
    const st = (p.stride || 0) * 0.45, ph = p.gait || 0;
    // diagonal pairs move together (trot): front-left with back-right
    const swing = [Math.sin(ph), Math.sin(ph + Math.PI), Math.sin(ph + Math.PI), Math.sin(ph)];
    legs.forEach((l, i) => {
      const front = i < 2;
      l.rotation.x = swing[i] * st + lie * (front ? 1.4 : -1.4) + (p.legs?.[i] || 0);
      l.rotation.z = 0;
    });
    neck.rotation.set(-(p.neckUp || 0) + lie * 0.1, 0, 0);
    head.rotation.set(p.headPitch || 0, p.headYaw || 0, p.headRoll || 0);
    const wag = (p.tail || 0) * Math.sin((p.t || 0) * 14);
    tail.rotation.set(0.2, wag * 0.6, 0);
    const up = p.earUp ?? 0.3;
    ears.forEach((e, i) => { const s = i ? -1 : 1; e.rotation.set(0, s * 0.25, -s * (0.9 - up * 0.8) + (p.earFlick && i === 0 ? -0.4 * p.earFlick : 0)); });
    const bl = 1 - (p.blink || 0) * 0.9;
    eyes.forEach((e) => { e.scale.set(1, bl, 1); });
  }
  pose();
  return { root, body, legs, neck, head, tail, ears, eyes, pose, name: 'SHEEP' };
}
