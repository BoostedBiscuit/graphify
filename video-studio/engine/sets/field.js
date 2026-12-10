// The field west of the village square (episode 2, "Just Lost"), in the same
// flat-shaded low-poly style as engine/sets/village.js and lit by its sky
// (call village.setDusk(2) for night).
// Layout (metres, same world as the village; the square is around x 0):
//   fence + gate   along x = GATE.x, from z -4.5 to 7.5, opening at GATE.z
//   field          west of the fence, tall grass, a lone tree
//   thorn bush     BUSH, the Lamb is caught at its east side (BUSH.lamb)
//   ground         a big plane under everything so the field runs to the horizon
// The bush's front branches (tangle) can be swung open: setTangle(0..1).
import * as THREE from 'three';
import { Bucket, std } from './village.js';
import { rng } from '../kit.js';

export const GATE = { x: -8.8, z: 1.0, w: 1.2 };
export const BUSH = { pos: [-18.8, -2.1], lamb: [-18.12, -1.78] };

export function buildField(scene, { seed = 21 } = {}) {
  const R = rng(seed);
  const solid = new Bucket();
  const glass = new Bucket();

  // ---- ground beyond the village grass (sits just under the existing ground)
  {
    const g = new THREE.PlaneGeometry(170, 170, 34, 34).toNonIndexed(); g.rotateX(-Math.PI / 2); g.translate(-90, -0.06, 0);
    const p = g.attributes.position; const h = new Map();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i); const k = x.toFixed(1) + ',' + z.toFixed(1);
      // flat near the village and the field, rolling further out
      const far = Math.max(0, Math.hypot(x + 18, z) - 22);
      if (!h.has(k)) h.set(k, -0.06 + far * 0.05 * (0.6 + 0.4 * Math.sin(x * 0.11 + z * 0.07)) + (R() - 0.5) * 0.04 * Math.min(1, far));
      p.setY(i, h.get(k));
    }
    const tones = ['#6f9450', '#6a8f4c', '#749a54', '#678b49'];
    const cols = []; const c = new THREE.Color();
    for (let f = 0; f < p.count / 3; f++) { c.set(tones[Math.floor(R() * tones.length)]); for (let k = 0; k < 3; k++) cols.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); g.deleteAttribute('uv'); g.deleteAttribute('normal');
    solid.geos.push(g);
  }
  // rolling hills on the western horizon
  for (const [x, z, r, h, col] of [[-95, -30, 30, 8, '#5d7d4a'], [-110, 15, 36, 10, '#58784a'], [-80, 45, 26, 7, '#62824e'], [-70, -60, 30, 9, '#5d7d4a']]) {
    solid.add(new THREE.IcosahedronGeometry(r, 1), col, { pos: [x, -r + h, z], scale: [1.3, 1, 0.9], jitter: 1.4, r: R, shade: 0.03 });
  }

  // ---- tall grass tufts: thin three-sided blades leaning out from a centre
  const tuft = (x, z, hgt, n = 6) => {
    for (let i = 0; i < n; i++) {
      const a = R() * Math.PI * 2, lean = 0.18 + R() * 0.3, hh = hgt * (0.65 + R() * 0.45);
      solid.add(new THREE.ConeGeometry(0.022 + R() * 0.012, hh, 3), ['#5f8a3f', '#6d9848', '#557d39', '#7aa152', '#8aa65a'][Math.floor(R() * 5)],
        { pos: [x + Math.cos(a) * 0.04, hh / 2 - 0.02, z + Math.sin(a) * 0.04], rot: [Math.sin(a) * lean, R() * 3, -Math.cos(a) * lean], r: R, shade: 0.08 });
    }
  };
  const near = (x, z, [px, pz], r) => Math.hypot(x - px, z - pz) < r;
  // keep the places where people stand or walk a little clearer
  const clear = (x, z) => near(x, z, BUSH.lamb, 0.9) || near(x, z, [-17.3, -1.5], 1.2) || (Math.abs(z - 0.2) < 0.9 && x > -16 && x < -8.5);
  for (let i = 0; i < 1100; i++) {
    const x = -27 + R() * 19, z = -6 + R() * 11.5;
    if (clear(x, z)) continue;
    const d = Math.hypot(x + 17, z + 1);
    tuft(x, z, 0.22 + R() * 0.28 + Math.min(0.25, d * 0.03));
  }
  // a few low tufts by the bush so it sits in the grass
  for (let i = 0; i < 40; i++) {
    const a = R() * Math.PI * 2, r = 0.8 + R() * 0.9;
    const x = BUSH.pos[0] + Math.cos(a) * r, z = BUSH.pos[1] + Math.sin(a) * r;
    if (!near(x, z, BUSH.lamb, 0.55)) tuft(x, z, 0.16 + R() * 0.14, 5);
  }
  // stones
  for (const [x, z, s] of [[-15.4, -2.6, 0.2], [-20.6, -0.6, 0.26], [-13.2, 1.9, 0.16], [-22.5, -3.4, 0.32], [-17.9, 1.4, 0.14], [-11.6, -1.8, 0.18]]) {
    solid.add(new THREE.IcosahedronGeometry(s, 0), ['#8d877d', '#7d776e', '#968f84'][Math.floor(R() * 3)], { pos: [x, s * 0.35, z], scale: [1.3, 0.7, 1], jitter: s * 0.25, r: R });
  }
  // a lone, crooked tree behind the bush
  {
    const [x, z] = [-21.2, -3.9];
    solid.add(new THREE.CylinderGeometry(0.09, 0.16, 2.0, 6, 3), '#4e3826', { pos: [x, 1.0, z], rot: [0.06, 0, -0.1], jitter: 0.05, r: R });
    solid.add(new THREE.CylinderGeometry(0.04, 0.07, 1.0, 5), '#4e3826', { pos: [x + 0.4, 1.95, z + 0.1], rot: [0.2, 0, -0.9], jitter: 0.02, r: R });
    for (const [dx, dy, dz, r] of [[0.1, 2.45, 0, 0.75], [0.75, 2.2, 0.15, 0.55], [-0.45, 2.3, -0.1, 0.6], [0.2, 2.9, -0.15, 0.5]]) {
      solid.add(new THREE.IcosahedronGeometry(r, 1), ['#4f7a3c', '#5a8744', '#466f36'][Math.floor(R() * 3)], { pos: [x + dx, dy, z + dz], jitter: 0.14, r: R });
    }
  }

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
      thorny.add(new THREE.IcosahedronGeometry(r, 1), ['#2f4f2a', '#38592f', '#2a4626'][Math.floor(R() * 3)], { pos: [bx + dx, dy, bz + dz], scale: [1.15, 0.85, 1.1], jitter: 0.12, r: R });
    }
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + R() * 0.3, r = 0.75 + R() * 0.35;
      cane(thorny, [bx + Math.cos(a) * 0.25, 0.25 + R() * 0.3, bz + Math.sin(a) * 0.25], [bx + Math.cos(a) * r, 0.05 + R() * 0.25, bz + Math.sin(a) * r], [Math.cos(a) * 0.1, 0.55 + R() * 0.3, Math.sin(a) * 0.1], 0.016);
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
  function setTangle(open) { tangle.rotation.y = open * 1.25; }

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
  group.add(thorny.mesh(std()));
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

  return { group, tangle, setTangle, flies, gateLight, BUSH, GATE };
}
