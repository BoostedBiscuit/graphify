// Village square set, in the cast's flat-shaded low-poly style.
// Layout (metres, characters sit on the wall facing +z, toward the square):
//   low stone wall   x -3.4..3.4, z -0.26..0.18, seat (cap top) at SEAT
//   square           cobbles from the wall out to the house fronts at z ~9
//   lamppost         (1.95, 0, 3.4), sparrow perch on its crossbar
//   behind the wall  grass, a big tree, bushes, distant houses and hills
// setDusk(k): 0 = warm late afternoon, 1 = dusk (lamps and windows on),
//             2 = night (moonlight, a moon in the sky; episode 2).
// setShadowFocus(x, z): centre of the sun/moon shadow box (it covers ~9 m).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, lerp } from '../kit.js';

export const SEAT = 0.48;
export const LAMP = { pos: [1.95, 0, 3.4], perch: [2.17, 2.52, 3.4], light: [1.95, 2.78, 3.4] };

// one merged, vertex-coloured, flat-shaded mesh per material
export class Bucket {
  constructor() { this.geos = []; }
  add(g, color, { jitter = 0, seed = 1, pos, rot, scale, shade = 0.06, r } = {}) {
    g = g.index ? g.toNonIndexed() : g;
    if (scale) g.scale(...scale);
    if (rot) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)));
    if (pos) g.translate(...pos);
    const R = r || rng(seed);
    if (jitter) {
      const p = g.attributes.position; const seen = new Map();
      for (let i = 0; i < p.count; i++) {
        const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
        if (!seen.has(k)) seen.set(k, [(R() - 0.5) * jitter, (R() - 0.5) * jitter, (R() - 0.5) * jitter]);
        const d = seen.get(k); p.setXYZ(i, p.getX(i) + d[0], p.getY(i) + d[1], p.getZ(i) + d[2]);
      }
    }
    const base = new THREE.Color(color); const cols = []; const c = new THREE.Color();
    const n = g.attributes.position.count;
    for (let f = 0; f < n / 3; f++) {
      c.copy(base).offsetHSL(0, 0, (R() - 0.5) * shade);
      for (let k = 0; k < 3; k++) cols.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    for (const key of Object.keys(g.attributes)) if (!['position', 'color'].includes(key)) g.deleteAttribute(key);
    this.geos.push(g);
    return this;
  }
  mesh(material, { cast = true, receive = true } = {}) {
    const g = mergeGeometries(this.geos); g.computeVertexNormals();
    const m = new THREE.Mesh(g, material); m.castShadow = cast; m.receiveShadow = receive; return m;
  }
}

export const std = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.92, metalness: 0, ...o });

export function skyDome() {
  const u = {
    top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, horizon: { value: new THREE.Color() },
    sunDir: { value: new THREE.Vector3(-0.3, 0.25, 0.9).normalize() }, sunCol: { value: new THREE.Color() }, sunAmt: { value: 0.5 },
  };
  const m = new THREE.ShaderMaterial({
    uniforms: u, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `varying vec3 vDir; uniform vec3 top, mid, horizon, sunCol, sunDir; uniform float sunAmt;
      void main(){ float h = vDir.y;
        vec3 c = h > 0.18 ? mix(mid, top, smoothstep(0.18, 0.75, h)) : mix(horizon, mid, smoothstep(-0.02, 0.18, h));
        float s = max(0., dot(normalize(vDir), sunDir)); c += sunCol * (pow(s, 24.) * 0.6 + pow(s, 4.) * 0.18) * sunAmt;
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(180, 32, 16), m);
  mesh.renderOrder = -10; mesh.frustumCulled = false;
  return { mesh, u };
}

export function buildVillage(scene, { seed = 7 } = {}) {
  const R = rng(seed);
  const solid = new Bucket();       // everything opaque and lit
  const glass = new Bucket();       // windows + lantern glass (emissive at dusk)

  // ---- cobbled square: faceted plane, warm stone tones, slightly uneven
  {
    const g = new THREE.PlaneGeometry(16, 10.4, 64, 42).toNonIndexed(); g.rotateX(-Math.PI / 2); g.translate(0, 0, 5.4);
    const p = g.attributes.position; const h = new Map();
    for (let i = 0; i < p.count; i++) {
      const k = p.getX(i).toFixed(2) + ',' + p.getZ(i).toFixed(2);
      if (!h.has(k)) h.set(k, (R() - 0.5) * 0.018);
      p.setY(i, h.get(k));
    }
    const tones = ['#b9a68e', '#ab9881', '#c4b39b', '#a08d77', '#b3a089', '#9a8874'];
    const cols = []; const c = new THREE.Color();
    for (let f = 0; f < p.count / 3; f++) {
      // pairs of triangles share a tone so each cell reads as one stone
      if (f % 2 === 0) c.set(tones[Math.floor(R() * tones.length)]).offsetHSL(0, 0, (R() - 0.5) * 0.04);
      for (let k = 0; k < 3; k++) cols.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    g.deleteAttribute('uv'); g.deleteAttribute('normal');
    solid.geos.push(g);
  }
  // ---- grass behind the wall, rising gently into a hill
  {
    const g = new THREE.PlaneGeometry(60, 40, 40, 26).toNonIndexed(); g.rotateX(-Math.PI / 2); g.translate(0, 0, -19.8);
    const p = g.attributes.position; const h = new Map();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i); const k = x.toFixed(2) + ',' + z.toFixed(2);
      if (!h.has(k)) { const back = Math.max(0, -z - 3); h.set(k, back * 0.09 + Math.sin(x * 0.25) * back * 0.03 + (R() - 0.5) * 0.08 - 0.01); }
      p.setY(i, h.get(k));
    }
    const tones = ['#7fa35a', '#7a9e56', '#83a75d', '#779b53'];
    const cols = []; const c = new THREE.Color();
    for (let f = 0; f < p.count / 3; f++) { c.set(tones[Math.floor(R() * tones.length)]); for (let k = 0; k < 3; k++) cols.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); g.deleteAttribute('uv'); g.deleteAttribute('normal');
    solid.geos.push(g);
  }
  // sides of the square beyond the cobbles
  solid.add(new THREE.BoxGeometry(30, 0.02, 14), '#8fa46a', { pos: [-23, -0.012, 5.4] });
  solid.add(new THREE.BoxGeometry(30, 0.02, 14), '#8fa46a', { pos: [23, -0.012, 5.4] });

  // ---- the low stone wall: three courses of rough blocks + cap slabs
  const WALL = { x0: -3.4, x1: 3.4, zf: 0.18, zb: -0.26 };
  const stoneT = ['#aaa196', '#9b9388', '#b6ada1', '#8f877c', '#a39a8e'];
  for (let course = 0; course < 3; course++) {
    const y0 = course * 0.14, hgt = 0.14;
    let x = WALL.x0 + (course % 2 ? 0.18 : 0);
    while (x < WALL.x1 - 0.05) {
      const w = Math.min(0.32 + R() * 0.24, WALL.x1 - x);
      solid.add(new THREE.BoxGeometry(w - 0.02, hgt - 0.018, WALL.zf - WALL.zb, 1, 1, 1), stoneT[Math.floor(R() * stoneT.length)],
        { pos: [x + w / 2, y0 + hgt / 2, (WALL.zf + WALL.zb) / 2], jitter: 0.022, r: R });
      x += w;
    }
  }
  solid.add(new THREE.BoxGeometry(WALL.x1 - WALL.x0, 0.42, WALL.zf - WALL.zb - 0.06), '#6f685f', { pos: [0, 0.21, (WALL.zf + WALL.zb) / 2] }); // mortar core
  {
    let x = WALL.x0 - 0.04;
    while (x < WALL.x1) {
      const w = Math.min(0.5 + R() * 0.25, WALL.x1 + 0.04 - x);
      solid.add(new THREE.BoxGeometry(w - 0.012, 0.06, WALL.zf - WALL.zb + 0.06, 2, 1, 1), ['#bdb5a8', '#b0a89b', '#c6beb1'][Math.floor(R() * 3)],
        { pos: [x + w / 2, SEAT - 0.03, (WALL.zf + WALL.zb) / 2], jitter: 0.012, r: R });
      x += w;
    }
  }
  for (const sx of [WALL.x0 - 0.18, WALL.x1 + 0.18]) { // end pillars with a stone ball
    solid.add(new THREE.BoxGeometry(0.38, 0.66, 0.52, 1, 2, 1), '#a0978b', { pos: [sx, 0.33, (WALL.zf + WALL.zb) / 2], jitter: 0.03, r: R });
    solid.add(new THREE.BoxGeometry(0.46, 0.06, 0.6), '#bdb5a8', { pos: [sx, 0.69, (WALL.zf + WALL.zb) / 2], jitter: 0.01, r: R });
    solid.add(new THREE.IcosahedronGeometry(0.13, 0), '#b4ab9e', { pos: [sx, 0.84, (WALL.zf + WALL.zb) / 2], jitter: 0.03, r: R });
  }
  // flowers in pots at the wall ends
  for (const [x, z] of [[-3.05, 0.55], [3.15, 0.5]]) {
    solid.add(new THREE.CylinderGeometry(0.19, 0.14, 0.3, 7), '#b5653f', { pos: [x, 0.15, z], jitter: 0.015, r: R });
    for (let i = 0; i < 6; i++) solid.add(new THREE.IcosahedronGeometry(0.09, 0), ['#5f8f43', '#6d9c4a'][i % 2], { pos: [x + (R() - 0.5) * 0.22, 0.36 + R() * 0.08, z + (R() - 0.5) * 0.22], jitter: 0.03, r: R });
    for (let i = 0; i < 5; i++) solid.add(new THREE.IcosahedronGeometry(0.045, 0), ['#f1c84f', '#e9867a', '#f3efe6'][i % 3], { pos: [x + (R() - 0.5) * 0.25, 0.45 + R() * 0.06, z + (R() - 0.5) * 0.25], r: R });
  }

  // ---- behind the wall: bushes, a big tree, distant cottages and hills
  for (let i = 0; i < 14; i++) {
    const x = -3.3 + i * 0.5 + (R() - 0.5) * 0.2; if (Math.abs(x - 0.35) < 0.9) continue; // keep the sitters' backs clear
    solid.add(new THREE.IcosahedronGeometry(0.28 + R() * 0.12, 0), ['#5d8a45', '#6a964c', '#557f3e'][i % 3], { pos: [x, 0.3, -0.62 - R() * 0.2], scale: [1.2, 0.85, 1], jitter: 0.08, r: R });
  }
  const tree = (x, z, s) => {
    solid.add(new THREE.CylinderGeometry(0.1 * s, 0.17 * s, 2.2 * s, 6, 2), '#6e4b31', { pos: [x, 1.1 * s, z], jitter: 0.04 * s, r: R });
    for (const [dx, dy, dz, r] of [[0, 2.55, 0, 0.95], [0.6, 2.25, 0.2, 0.7], [-0.62, 2.3, -0.1, 0.72], [0.1, 3.1, -0.2, 0.65], [-0.2, 2.2, 0.5, 0.55]]) {
      solid.add(new THREE.IcosahedronGeometry(r * s, 1), ['#5b8c43', '#679a4b', '#4f7d3b'][Math.floor(R() * 3)], { pos: [x + dx * s, dy * s, z + dz * s], jitter: 0.16 * s, r: R });
    }
  };
  tree(-2.3, -1.7, 1.05); tree(3.9, -2.6, 0.85); tree(-6.5, -6.5, 1.2); tree(7.5, -8, 1.3);
  const cottage = (x, z, w, h, wall, roof, yaw = 0) => {
    const add = (geo, col, o) => solid.add(geo, col, { ...o, pos: rotY(o.pos, yaw, x, z), rot: [0, yaw, 0], r: R });
    add(new THREE.BoxGeometry(w, h, 2.4), wall, { pos: [0, h / 2, 0], jitter: 0.04 });
    solid.add(prism(w + 0.3, 1.1, 2.7), roof, { pos: rotY([0, h + 0.55, 0], yaw, x, z), rot: [0, yaw, 0], jitter: 0.03, r: R });
    for (const wx of [-w * 0.25, w * 0.25]) glass.add(new THREE.BoxGeometry(0.42, 0.5, 0.05), '#ffd890', { pos: rotY([wx, h * 0.55, 1.22], yaw, x, z), rot: [0, yaw, 0], shade: 0 });
  };
  cottage(-5.5, -9.5, 3.2, 2.4, '#e7dcc6', '#8a4f3c', 0.15);
  cottage(-1.2, -12, 3.6, 2.8, '#d8b49a', '#6d5b75', -0.05);
  cottage(3.8, -10.5, 3.0, 2.3, '#cfd5e2', '#8d5a40', -0.2);
  cottage(9, -14, 3.4, 2.6, '#e7dcc6', '#6d5b75', -0.35);
  { // little chapel on the hill
    const x = 13, z = -24, y = 1.4;
    solid.add(new THREE.BoxGeometry(3, 3, 5), '#efe6d4', { pos: [x, y + 1.5, z], jitter: 0.05, r: R });
    solid.add(prism(3.4, 1.5, 5.4), '#7a5468', { pos: [x, y + 3.75, z], jitter: 0.04, r: R });
    solid.add(new THREE.BoxGeometry(1.2, 5.6, 1.2), '#efe6d4', { pos: [x, y + 2.8, z + 2.6], jitter: 0.03, r: R });
    solid.add(new THREE.ConeGeometry(0.95, 1.8, 4), '#7a5468', { pos: [x, y + 6.5, z + 2.6], rot: [0, Math.PI / 4, 0], r: R });
    glass.add(new THREE.BoxGeometry(0.5, 0.9, 0.05), '#ffd890', { pos: [x, y + 4.3, z + 3.22], shade: 0 });
  }
  for (const [x, z, r, h, col] of [[-30, -48, 26, 9, '#8aa26c'], [10, -60, 34, 12, '#7f9a66'], [45, -50, 26, 8, '#8aa26c'], [-55, -40, 22, 7, '#93aa73']]) {
    solid.add(new THREE.IcosahedronGeometry(r, 1), col, { pos: [x, -r + h, z], scale: [1.4, 1, 0.8], jitter: 1.5, r: R, shade: 0.03 });
  }

  // ---- lamppost
  {
    const [x, , z] = LAMP.pos;
    solid.add(new THREE.CylinderGeometry(0.11, 0.15, 0.28, 8), '#3d3a45', { pos: [x, 0.14, z] });
    solid.add(new THREE.CylinderGeometry(0.04, 0.05, 2.45, 8), '#3d3a45', { pos: [x, 1.5, z] });
    solid.add(new THREE.BoxGeometry(0.5, 0.035, 0.035), '#3d3a45', { pos: [x + 0.12, 2.47, z] }); // crossbar (sparrow perch)
    solid.add(new THREE.CylinderGeometry(0.11, 0.07, 0.07, 6), '#3d3a45', { pos: [x, 2.62, z] });
    solid.add(new THREE.ConeGeometry(0.17, 0.16, 6), '#3d3a45', { pos: [x, 2.98, z] });
    for (const [dx, dz] of [[-0.09, -0.09], [0.09, -0.09], [-0.09, 0.09], [0.09, 0.09]]) solid.add(new THREE.BoxGeometry(0.018, 0.26, 0.018), '#3d3a45', { pos: [x + dx, 2.78, z + dz] });
    glass.add(new THREE.CylinderGeometry(0.1, 0.08, 0.24, 6), '#ffe2a0', { pos: [x, 2.78, z], shade: 0 });
  }
  // ---- well on the square
  {
    const x = -3.4, z = 6.1;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      solid.add(new THREE.BoxGeometry(0.3, 0.5, 0.16), stoneT[i % stoneT.length], { pos: [x + Math.cos(a) * 0.5, 0.25, z + Math.sin(a) * 0.5], rot: [0, -a + Math.PI / 2, 0], jitter: 0.03, r: R });
    }
    solid.add(new THREE.CylinderGeometry(0.42, 0.42, 0.05, 10), '#3b4a5a', { pos: [x, 0.4, z] });
    for (const sx of [-1, 1]) solid.add(new THREE.BoxGeometry(0.07, 1.25, 0.07), '#6e4b31', { pos: [x + sx * 0.52, 0.95, z] });
    solid.add(prism(1.3, 0.42, 0.9), '#8a4f3c', { pos: [x, 1.72, z], rot: [0, Math.PI / 2, 0], jitter: 0.02, r: R });
    solid.add(new THREE.BoxGeometry(1.1, 0.05, 0.05), '#6e4b31', { pos: [x, 1.35, z] });
    solid.add(new THREE.CylinderGeometry(0.08, 0.07, 0.14, 6), '#7d5a3c', { pos: [x, 1.0, z] });
  }
  // ---- house fronts across the square (facing the wall)
  const front = (x, w, h, wall, roof, door, shutter, sd) => {
    const z = 9.6, r = rng(sd);
    solid.add(new THREE.BoxGeometry(w, h, 1.2, 2, 2, 1), wall, { pos: [x, h / 2, z + 0.6], jitter: 0.05, r });
    solid.add(prism(w + 0.35, 1.3, 1.9), roof, { pos: [x, h + 0.65, z + 0.6], rot: [0, 0, 0], jitter: 0.03, r });
    solid.add(new THREE.BoxGeometry(0.4, 1.0, 0.4), '#a79d92', { pos: [x + w * 0.28, h + 1.1, z + 0.8], jitter: 0.02, r });
    solid.add(new THREE.BoxGeometry(0.95, 1.85, 0.1), door, { pos: [x - w * 0.18, 0.93, z - 0.02], jitter: 0.01, r });
    solid.add(new THREE.BoxGeometry(1.15, 0.12, 0.16), '#e9e2d4', { pos: [x - w * 0.18, 1.92, z - 0.04] });
    solid.add(new THREE.IcosahedronGeometry(0.035, 0), '#d9b45a', { pos: [x - w * 0.18 + 0.33, 0.95, z - 0.1] });
    const wins = [[x + w * 0.22, 1.35], [x - w * 0.22, h - 0.9], [x + w * 0.22, h - 0.9]];
    for (const [wx, wy] of wins) {
      glass.add(new THREE.BoxGeometry(0.62, 0.78, 0.05), '#ffd890', { pos: [wx, wy, z - 0.01], shade: 0 });
      solid.add(new THREE.BoxGeometry(0.74, 0.07, 0.12), '#efe8dc', { pos: [wx, wy - 0.43, z - 0.05] });
      solid.add(new THREE.BoxGeometry(0.035, 0.78, 0.07), '#efe8dc', { pos: [wx, wy, z - 0.04] });
      for (const sx of [-1, 1]) solid.add(new THREE.BoxGeometry(0.3, 0.84, 0.05), shutter, { pos: [wx + sx * 0.48, wy, z - 0.04], jitter: 0.01, r });
      solid.add(new THREE.BoxGeometry(0.7, 0.16, 0.2), '#7d5a3c', { pos: [wx, wy - 0.52, z - 0.12] });
      for (let i = 0; i < 4; i++) solid.add(new THREE.IcosahedronGeometry(0.075, 0), ['#e9867a', '#f1c84f', '#f3efe6', '#b989d8'][(i + sd) % 4], { pos: [wx - 0.24 + i * 0.16, wy - 0.4, z - 0.15], r });
    }
  };
  front(-3.7, 3.4, 3.6, '#ecdfc6', '#8a4f3c', '#5f7f6a', '#6f8f7a', 3);
  front(0, 3.3, 4.3, '#dfa883', '#6d5b75', '#7a4a2c', '#4f6d8a', 4);
  front(3.5, 3.2, 3.4, '#c3cde0', '#8d5a40', '#8c3b3b', '#b08850', 5);
  front(-7.2, 3.4, 3.9, '#e3d2b4', '#6d5b75', '#4f6d8a', '#7a8f5a', 6);
  front(7.0, 3.4, 4.0, '#e9d7cf', '#8a4f3c', '#5f7f6a', '#8a6d9a', 8);
  // a couple of barrels and a bench by the houses
  for (const [x, z] of [[1.95, 8.8], [2.4, 9.05], [-5.6, 8.9]]) solid.add(new THREE.CylinderGeometry(0.26, 0.24, 0.62, 8, 2), '#8a5a35', { pos: [x, 0.31, z], jitter: 0.015, r: R });

  const world = new THREE.Group();
  world.add(solid.mesh(std()));
  const glassMat = std({ emissive: new THREE.Color('#ffcf7a'), emissiveIntensity: 0, roughness: 0.4 });
  const glassMesh = glass.mesh(glassMat, { cast: false }); world.add(glassMesh);
  scene.add(world);

  // ---- sky + light
  const sky = skyDome(); scene.add(sky.mesh);
  scene.fog = new THREE.Fog('#f0d2c2', 35, 120);
  const hemi = new THREE.HemisphereLight('#d9dcff', '#8a7560', 1.0); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#ffe0b8', 2.6);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 3;
  // no normalBias: Clay's mesh winds the other way round, and a normal offset would push his shadow lookups inward
  sun.shadow.bias = -0.0009; sun.shadow.normalBias = 0;
  Object.assign(sun.shadow.camera, { left: -4.5, right: 4.5, top: 4.5, bottom: -3.5, near: 4, far: 30 });
  sun.target.position.set(0, 0, 1.5);
  scene.add(sun, sun.target);
  const rim = new THREE.DirectionalLight('#cfd4ff', 0.55); rim.position.set(2.5, 4, -6); scene.add(rim);
  const lamp = new THREE.PointLight('#ffc773', 0, 7, 1.6); lamp.position.set(...LAMP.light); scene.add(lamp);

  const SKY = {
    day: { top: '#8f9fe0', mid: '#c3c0ec', horizon: '#f8d8c4', sun: '#ffd9a8', fog: '#eed3c8' },
    dusk: { top: '#3e3f7e', mid: '#7f6fae', horizon: '#f29a7c', sun: '#ff8a5a', fog: '#9d7f9e' },
    night: { top: '#0a0f2c', mid: '#18214d', horizon: '#34396a', sun: '#a9b8ff', fog: '#141a36' },
  };
  // the moon (night only): a pale disc far out in the sky, in the moonlight's direction
  const MOON_DIR = new THREE.Vector3(-0.32, 0.5, -0.8).normalize();
  const moon = new THREE.Mesh(new THREE.CircleGeometry(3.4, 24), new THREE.MeshBasicMaterial({ color: '#fbf5dc', fog: false, transparent: true, opacity: 0 }));
  moon.position.copy(MOON_DIR).multiplyScalar(150); moon.lookAt(0, 0, 0); moon.renderOrder = -9; scene.add(moon);
  const duskSunDir = new THREE.Vector3();
  const ca = new THREE.Color(), cb = new THREE.Color();
  const mix = (a, b, k, out) => out.copy(ca.set(a)).lerp(cb.set(b), k);
  function setDusk(k) {
    if (k > 1) return setNight(Math.min(1, k - 1));
    moon.material.opacity = 0; moon.visible = false;
    const D = SKY.day, N = SKY.dusk;
    mix(D.top, N.top, k, sky.u.top.value); mix(D.mid, N.mid, k, sky.u.mid.value); mix(D.horizon, N.horizon, k, sky.u.horizon.value);
    mix(D.sun, N.sun, k, sky.u.sunCol.value); sky.u.sunAmt.value = lerp(0.6, 1.0, k);
    mix(D.fog, N.fog, k, scene.fog.color);
    // sun sinks and reddens; sky light cools toward lavender-blue
    const el = lerp(0.62, 0.16, k);
    sun.position.set(-6.5, 12 * el + 0.6, 9).add(sun.target.position);
    sky.u.sunDir.value.set(-6.5, 12 * el + 0.6, 9).normalize();
    sun.intensity = lerp(2.7, 1.05, k); mix('#ffe0b8', '#ff9d6e', k, sun.color);
    hemi.intensity = lerp(1.05, 0.85, k); mix('#d9dcff', '#8f86d6', k, hemi.color); mix('#8a7560', '#4f4150', k, hemi.groundColor);
    rim.intensity = lerp(0.55, 0.9, k); mix('#cfd4ff', '#9fa6ff', k, rim.color);
    const on = Math.max(0, (k - 0.35) / 0.65);
    glassMat.emissiveIntensity = on * 1.6;
    lamp.intensity = on * 3.2;
  }
  // dusk (n = 0) to night (n = 1): the sun light becomes a cool moonlight from MOON_DIR
  function setNight(n) {
    const D = SKY.dusk, N = SKY.night;
    mix(D.top, N.top, n, sky.u.top.value); mix(D.mid, N.mid, n, sky.u.mid.value); mix(D.horizon, N.horizon, n, sky.u.horizon.value);
    mix(D.sun, N.sun, n, sky.u.sunCol.value); sky.u.sunAmt.value = lerp(1.0, 0.55, n);
    mix(D.fog, N.fog, n, scene.fog.color);
    duskSunDir.set(-6.5, 12 * 0.16 + 0.6, 9).normalize();
    const dir = duskSunDir.clone().lerp(MOON_DIR, n).normalize();
    sky.u.sunDir.value.copy(dir);
    sun.position.copy(dir).multiplyScalar(14).add(sun.target.position);
    sun.intensity = lerp(1.05, 0.75, n); mix('#ff9d6e', '#9fb2ff', n, sun.color);
    hemi.intensity = lerp(0.85, 0.5, n); mix('#8f86d6', '#5a68b4', n, hemi.color); mix('#4f4150', '#1c1f2e', n, hemi.groundColor);
    rim.intensity = lerp(0.9, 0.75, n); mix('#9fa6ff', '#8796ff', n, rim.color);
    glassMat.emissiveIntensity = 1.6;
    lamp.intensity = 3.2;
    moon.visible = n > 0.01; moon.material.opacity = n;
  }
  function setShadowFocus(x, z) { sun.target.position.set(x, 0, z); sun.target.updateMatrixWorld(); }
  setDusk(0);
  return { world, setDusk, setShadowFocus, sun, hemi, lamp, moon, MOON_DIR, SEAT, LAMP };
}

// triangular prism (roofs): ridge along x
export function prism(w, h, d) {
  const s = new THREE.Shape(); s.moveTo(-d / 2, 0); s.lineTo(d / 2, 0); s.lineTo(0, h); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false });
  g.translate(0, -h / 2, -w / 2); g.rotateY(Math.PI / 2);
  return g;
}
export function rotY([px, py, pz], yaw, x, z) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return [x + px * c + pz * s, py, z - px * s + pz * c];
}
