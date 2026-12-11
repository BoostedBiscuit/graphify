// The field west of the farm (episode 2, "Just Lost"), built from the
// low-poly kit in scenery.js like the farm: faceted ground, grass and trees
// that sway in the wind. It is lit by the farm's sky (setDusk(2) for night).
// Layout (metres, same world as the village; the square is around x 0):
//   fence + gate   along x = GATE.x, from z -4.5 to 7.5, opening at GATE.z
//   field          west of the fence, tall grass, a lone tree
//   thorn bush     BUSH, the Lamb is caught at its east side (BUSH.lamb)
//   ground         faceted terrain to the horizon, with a plain skirt under it
// The bush's front branches (tangle) can be swung open: setTangle(0..1).
import * as THREE from 'three';
import { Bucket, std } from './village.js';
import { terrain, tuft, tree, pine, bush, rock, hill, swayMesh, LP } from './scenery.js';
import { rng } from '../kit.js';

export const GATE = { x: -8.8, z: 1.0, w: 1.2 };
export const BUSH = { pos: [-18.8, -2.1], lamb: [-18.12, -1.78] };

export function buildField(scene, { seed = 21 } = {}) {
  const R = rng(seed);
  const solid = new Bucket();
  const glass = new Bucket();

  // ---- ground: the farm's faceted terrain ends at x -14; this one runs west
  // from there to the horizon (flat where the story happens, rolling beyond)
  const swayTree = new Bucket();   // tree crowns and bushes (wind)
  const swayGrass = new Bucket();  // field grass (wind)
  solid.geos.push(terrain({
    w: 72, d: 76, cx: -50, cz: -4, cell: 1.3, seed: seed + 3, noise: 0,
    height: (x, z) => {
      const far = Math.max(0, Math.hypot(x + 18, z + 1) - 13);
      const rise = Math.min(1, Math.max(0, -x - 14) / 1.5); // meets the farm ground at y 0
      return rise * (far * 0.09 * (0.6 + 0.4 * Math.sin(x * 0.13 + z * 0.09)) + (R() - 0.5) * 0.05 * Math.min(1, 0.3 + far));
    },
    palette: LP.grass, colorAt: (x, z) => (Math.hypot(x + 18, z + 1) > 30 ? LP.grassFar : null), shade: 0.07,
  }));
  // a plain skirt far below the horizon so the ground never ends in a gap
  {
    const g = new THREE.PlaneGeometry(400, 400, 8, 8).toNonIndexed(); g.rotateX(-Math.PI / 2); g.translate(-60, -0.25, 0);
    const cols = []; const c = new THREE.Color(LP.grassFar[1]);
    for (let i = 0; i < g.attributes.position.count; i++) cols.push(c.r, c.g, c.b);
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); g.deleteAttribute('uv'); g.deleteAttribute('normal');
    solid.geos.push(g);
  }
  // rolling hills on the western horizon
  for (const [x, z, r, h] of [[-62, -26, 18, 5.5], [-70, 12, 22, 7], [-55, 34, 16, 4.5], [-48, -48, 20, 6]]) hill(solid, x, z, r, h, R);
  for (const [x, z, r, h] of [[-100, -20, 34, 12], [-112, 30, 38, 14], [-90, 60, 28, 9]]) hill(solid, x, z, r, h, R, { far: true });

  // ---- tall grass, swaying; the places where people stand or walk stay clear
  const near = (x, z, [px, pz], r) => Math.hypot(x - px, z - pz) < r;
  const clear = (x, z) => near(x, z, BUSH.lamb, 0.9) || near(x, z, [-17.3, -1.5], 1.2) || (Math.abs(z - 0.2) < 0.9 && x > -16 && x < -8.5);
  const FIELD = ['#7cb046', '#83b94b', '#6fa33f', '#8cc152', '#5f9338'];
  for (let i = 0; i < 1100; i++) {
    const x = -27 + R() * 19, z = -6 + R() * 11.5;
    if (clear(x, z)) continue;
    const d = Math.hypot(x + 17, z + 1);
    tuft(swayGrass, x, z, 0.22 + R() * 0.28 + Math.min(0.25, d * 0.03), R, { n: 5, colors: FIELD });
  }
  // a few low tufts by the bush so it sits in the grass
  for (let i = 0; i < 40; i++) {
    const a = R() * Math.PI * 2, r = 0.8 + R() * 0.9;
    const x = BUSH.pos[0] + Math.cos(a) * r, z = BUSH.pos[1] + Math.sin(a) * r;
    if (!near(x, z, BUSH.lamb, 0.55)) tuft(swayGrass, x, z, 0.16 + R() * 0.14, R, { n: 4, colors: FIELD });
  }
  // stones
  for (const [x, z, s] of [[-15.4, -2.6, 0.2], [-20.6, -0.6, 0.26], [-13.2, 1.9, 0.16], [-22.5, -3.4, 0.32], [-17.9, 1.4, 0.14], [-11.6, -1.8, 0.18], [-24.8, 1.2, 0.4], [-26.5, -5.2, 0.5]]) rock(solid, x, z, s, R);
  // the lone tree behind the bush, then a ragged edge of trees and pines further off
  tree(solid, swayTree, -21.2, -3.9, 1.15, R, { crowns: [[0, 2.0, 0, 0.9], [0.55, 2.35, 0.15, 0.6], [-0.4, 2.55, -0.1, 0.62]] });
  for (const [x, z, s, kind] of [[-28.5, -7.5, 1.3, 'pine'], [-30.5, -4.2, 1.1, 'tree'], [-26.0, -9.6, 1.0, 'pine'], [-33.0, -9.0, 1.4, 'pine'],
    [-31.5, 1.5, 1.2, 'tree'], [-35.0, -1.0, 1.5, 'pine'], [-24.0, -11.5, 1.2, 'tree'], [-19.5, -10.5, 1.0, 'pine'], [-15.5, -9.8, 1.15, 'tree'],
    [-29.0, 6.5, 1.1, 'pine'], [-38.0, 4.0, 1.3, 'tree'], [-12.5, -8.8, 0.95, 'pine']]) {
    (kind === 'pine' ? pine : tree)(solid, swayTree, x, z, s, R);
  }
  for (const [x, z, s] of [[-23.2, -4.6, 0.9], [-14.8, -5.2, 0.8], [-25.8, 3.2, 1.0], [-20.4, 3.6, 0.7], [-12.4, 3.4, 0.75]]) bush(swayTree, x, z, s, R);

  // ---- the thorn bush: a dark leafy mound with thorny canes arching out of it
  const thorny = new Bucket();
  const cane = (bucket, from, to, bend, r0, n = 6) => {
    // a curved cane as a chain of short cylinders, with thorns along it
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), mid = a.clone().lerp(b, 0.5).add(new THREE.Vector3(...bend));
    let prev = a.clone();
    for (let i = 1; i <= n; i++) {
      const u = i / n;
      const pnt = a.clone().multiplyScalar((1 - u) * (1 - u)).add(mid.clone().multiplyScalar(2 * u * (1 - u))).add(b.clone().multiplyScalar(u * u));
      const d = pnt.clone().sub(prev); const len = d.length();
      const g = new THREE.CylinderGeometry(r0 * (1 - u * 0.6), r0 * (1 - (u - 1 / n) * 0.6), len, 5);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
      const c = prev.clone().add(pnt).multiplyScalar(0.5);
      bucket.add(g, ['#4a3324', '#55402c', '#3f2c20'][Math.floor(R() * 3)], { pos: c.toArray(), r: R });
      for (let k = 0; k < 2; k++) { // thorns
        const side = new THREE.Vector3(R() - 0.5, R() - 0.2, R() - 0.5).normalize();
        const tg = new THREE.ConeGeometry(0.008, 0.045, 3);
        tg.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), side));
        bucket.add(tg, '#d8cdb5', { pos: c.clone().addScaledVector(side, 0.02).toArray(), r: R, shade: 0.02 });
      }
      prev = pnt;
    }
  };
  {
    const [bx, bz] = BUSH.pos;
    for (const [dx, dy, dz, r] of [[0, 0.42, 0, 0.6], [0.4, 0.3, -0.18, 0.4], [-0.5, 0.35, 0.1, 0.48], [0.1, 0.3, -0.45, 0.45], [0.3, 0.62, -0.1, 0.38], [-0.2, 0.65, 0.25, 0.36], [0.55, 0.25, -0.3, 0.32]]) {
      thorny.add(new THREE.IcosahedronGeometry(r, 0), ['#2f5a2c', '#386431', '#2a4f27'][Math.floor(R() * 3)], { pos: [bx + dx, dy, bz + dz], scale: [1.15, 0.85, 1.1], jitter: 0.12, r: R });
    }
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + R() * 0.3, r = 0.75 + R() * 0.35;
      cane(thorny, [bx + Math.cos(a) * 0.25, 0.25 + R() * 0.3, bz + Math.sin(a) * 0.25], [bx + Math.cos(a) * r, 0.05 + R() * 0.25, bz + Math.sin(a) * r], [Math.cos(a) * 0.1, 0.55 + R() * 0.3, Math.sin(a) * 0.1], 0.016);
    }
    { // a low clump on the east side, so the Lamb hiding inside is hidden down to the ground
      // (its own random numbers, so the rest of the field stays as it was)
      const R2 = rng(41);
      for (const [dx, dy, dz, r] of [[0.42, 0.14, 0.12, 0.3], [0.3, 0.12, 0.42, 0.26]]) {
        thorny.add(new THREE.IcosahedronGeometry(r, 0), '#2f5a2c', { pos: [bx + dx, dy, bz + dz], scale: [1.15, 0.85, 1.1], jitter: 0.12, r: R2 });
      }
    }
    for (let i = 0; i < 16; i++) { // dark red berries
      const a = R() * Math.PI * 2, el = R() * 1.1, r = 0.55 + R() * 0.15;
      thorny.add(new THREE.IcosahedronGeometry(0.028, 0), '#7e1f2a', { pos: [bx + Math.cos(a) * Math.cos(el) * r, 0.4 + Math.sin(el) * r * 0.7, bz + Math.sin(a) * Math.cos(el) * r], r: R });
    }
  }
  // canes across the Lamb (in front of it), on their own so they can swing open
  const tangle = new THREE.Group();
  {
    const tb = new Bucket();
    const [lx, lz] = BUSH.lamb;
    // in tangle-local space: origin at the bush edge where the canes come from
    cane(tb, [0, 0.35, 0], [0.55, 0.1, 0.42], [0.1, 0.45, -0.1], 0.015, 7);
    cane(tb, [0, 0.6, -0.1], [0.62, 0.3, 0.3], [0.15, 0.3, 0.05], 0.014, 7);
    cane(tb, [0, 0.2, 0.1], [0.5, 0.45, 0.55], [0.0, 0.35, 0.05], 0.013, 6);
    tangle.add(tb.mesh(std()));
    tangle.position.set(lx - 0.5, 0, lz - 0.32);
  }
  scene.add(tangle);
  function setTangle(open, wiggle = 0) { tangle.rotation.set(wiggle * 0.5, open * 1.25 + wiggle, 0); }

  // ---- fence with a gate, two lanterns on the gate posts
  {
    const wood = ['#6b4e35', '#5f442e', '#735339'];
    const x = GATE.x;
    const posts = [];
    for (let z = -4.5; z <= 7.5 + 1e-6; z += 1.5) posts.push(z);
    const g0 = GATE.z - GATE.w / 2, g1 = GATE.z + GATE.w / 2;
    for (const z of [...posts.filter((z) => z < g0 - 0.3 || z > g1 + 0.3), g0, g1]) {
      const gp = z === g0 || z === g1;
      solid.add(new THREE.BoxGeometry(0.11, gp ? 1.35 : 1.0, 0.11), wood[Math.floor(R() * 3)], { pos: [x, gp ? 0.67 : 0.5, z], jitter: 0.012, r: R });
    }
    // rails, skipping the opening
    const rail = (z0, z1) => { for (const y of [0.42, 0.78]) solid.add(new THREE.BoxGeometry(0.05, 0.07, z1 - z0), wood[Math.floor(R() * 3)], { pos: [x, y, (z0 + z1) / 2], jitter: 0.01, r: R }); };
    rail(-4.5, g0); rail(g1, 7.5);
    // the gate, swung open toward the field
    const gate = new THREE.Group();
    const gb = new Bucket();
    for (const y of [0.35, 0.75]) gb.add(new THREE.BoxGeometry(0.05, 0.08, GATE.w - 0.12), '#6b4e35', { pos: [0, y, -(GATE.w - 0.12) / 2], r: R });
    gb.add(new THREE.BoxGeometry(0.05, 0.6, 0.08), '#5f442e', { pos: [0, 0.55, -(GATE.w - 0.12)], rot: [0.6, 0, 0], r: R });
    gb.add(new THREE.BoxGeometry(0.05, 0.62, 0.06), '#5f442e', { pos: [0, 0.55, -0.06], r: R });
    gate.add(gb.mesh(std())); gate.position.set(x, 0, g1 - 0.06); gate.rotation.y = -1.25; scene.add(gate);
    // lanterns on the gate posts: the "village lights" seen from the field
    for (const z of [g0, g1]) {
      solid.add(new THREE.BoxGeometry(0.16, 0.03, 0.16), '#2f2c34', { pos: [x, 1.37, z] });
      solid.add(new THREE.ConeGeometry(0.12, 0.1, 4), '#2f2c34', { pos: [x, 1.62, z], rot: [0, Math.PI / 4, 0] });
      glass.add(new THREE.BoxGeometry(0.11, 0.19, 0.11), '#ffd890', { pos: [x, 1.48, z], shade: 0 });
    }
  }

  const group = new THREE.Group();
  group.add(solid.mesh(std()));
  // the bush on a pivot at its foot, so it can shake (something caught inside)
  const bushPivot = new THREE.Group(); bushPivot.position.set(BUSH.pos[0], 0, BUSH.pos[1]);
  const bushMesh = thorny.mesh(std()); bushMesh.position.set(-BUSH.pos[0], 0, -BUSH.pos[1]);
  bushPivot.add(bushMesh); group.add(bushPivot);
  // shake(k, t): k 0..1 how hard, t the time (a quick, uneven rustle)
  function shake(k, t) {
    bushPivot.rotation.set(k * 0.035 * Math.sin(t * 23), 0, k * 0.03 * Math.sin(t * 17 + 1.3));
    bushPivot.scale.setScalar(1 + k * 0.012 * Math.sin(t * 29));
  }
  group.add(swayMesh(swayTree, { amp: 0.06, freq: 1.1, base: 0.15, span: 3.2 }));
  group.add(swayMesh(swayGrass, { amp: 0.05, freq: 1.7, base: 0.0, span: 0.6, cast: false }));
  const glassMat = std({ emissive: new THREE.Color('#ffcf7a'), emissiveIntensity: 1.8, roughness: 0.4 });
  group.add(glass.mesh(glassMat, { cast: false }));
  scene.add(group);
  const gateLight = new THREE.PointLight('#ffc773', 1.6, 5, 1.6); gateLight.position.set(GATE.x - 0.25, 1.5, GATE.z); scene.add(gateLight);

  // ---- fireflies: soft additive specks drifting over the grass
  const flies = new THREE.Group();
  {
    const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d');
    const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,250,200,1)'); gr.addColorStop(0.3, 'rgba(230,240,140,0.55)'); gr.addColorStop(1, 'rgba(200,230,120,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    for (let i = 0; i < 46; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
      const base = [-25 + R() * 15, 0.3 + R() * 1.3, -5 + R() * 9], ph = R() * 10, sp_ = 0.3 + R() * 0.5;
      sp.userData.update = (t) => {
        sp.position.set(base[0] + Math.sin(t * 0.31 * sp_ + ph) * 0.6, base[1] + Math.sin(t * 0.53 * sp_ + ph * 2) * 0.25, base[2] + Math.cos(t * 0.27 * sp_ + ph) * 0.6);
        const tw = 0.5 + 0.5 * Math.sin(t * 1.7 * sp_ + ph * 3);
        sp.material.opacity = flies.userData.on * (0.25 + 0.75 * tw * tw);
        sp.scale.setScalar(0.06 + 0.03 * tw);
      };
      flies.add(sp);
    }
    flies.userData.on = 0;
  }
  scene.add(flies);

  return { group, tangle, setTangle, shake, flies, gateLight, BUSH, GATE };
}
