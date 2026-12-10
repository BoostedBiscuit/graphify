// Low-poly scenery kit (episode 2 on): crisp faceted shapes in bright flat
// colours, and gentle background motion that is a pure function of time
// (renders stay deterministic). Everything that moves has userData.update(t),
// which kit.updateAll calls every frame.
//   swayMesh(bucket, o)      wind: vertices bend with height (grass, tree crowns)
//   tree / pine / bush / rock(...)   add faceted shapes to Buckets
//   terrain(o)               faceted ground with per-face colour
//   makeClouds(o)            faceted clouds drifting across the sky
//   makeSmoke(tops, o)       puffs rising from chimneys
//   makeWindmill(o)          a windmill with turning sails
//   makeBirds(o)             a few birds gliding and flapping far off
import * as THREE from 'three';
import { Bucket, std } from './village.js';
import { rng } from '../kit.js';

// ---------------------------------------------------------------- wind
// A standard flat-shaded material whose vertices sway: the bend grows with the
// height above `base` (0 at base, full at base + span). The same bend is used
// for the shadow pass, so shadows move with the shapes.
export function windMaterial({ amp = 0.05, freq = 1.4, base = 0, span = 1, gust = 0.35, ...mat } = {}) {
  const uniforms = { uTime: { value: 0 }, uAmp: { value: amp }, uFreq: { value: freq }, uBase: { value: base }, uSpan: { value: span }, uGust: { value: gust } };
  const chunk = /* glsl */`
    #include <begin_vertex>
    {
      vec4 wp = modelMatrix * vec4(transformed, 1.0);
      float w = clamp((wp.y - uBase) / uSpan, 0.0, 1.0); w *= w;
      float ph = wp.x * 0.37 + wp.z * 0.23;
      float g = 1.0 + uGust * sin(uTime * 0.31 + wp.x * 0.05);
      transformed.x += (sin(uTime * uFreq + ph) * 0.7 + sin(uTime * uFreq * 2.3 + ph * 1.7) * 0.3) * uAmp * w * g;
      transformed.z += cos(uTime * uFreq * 0.8 + ph * 1.3) * uAmp * 0.45 * w * g;
    }`;
  const patch = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = 'uniform float uTime, uAmp, uFreq, uBase, uSpan, uGust;\n' + shader.vertexShader.replace('#include <begin_vertex>', chunk);
  };
  const key = `wind-${amp}-${freq}-${base}-${span}`;
  const material = std(mat); material.onBeforeCompile = patch; material.customProgramCacheKey = () => key;
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); depth.onBeforeCompile = patch; depth.customProgramCacheKey = () => key + '-d';
  return { material, depth, uniforms };
}
export function swayMesh(bucket, o = {}) {
  const w = windMaterial(o);
  const m = bucket.mesh(w.material, { cast: o.cast ?? true, receive: true });
  m.customDepthMaterial = w.depth;
  m.userData.update = (t) => { w.uniforms.uTime.value = t; };
  m.userData.wind = w.uniforms;
  return m;
}

// ---------------------------------------------------------------- palette
export const LP = {
  grass: ['#8cc152', '#83b94b', '#96c95b', '#7cb046', '#9ccf63'],
  grassFar: ['#7fae4e', '#76a548', '#88b756'],
  leaf: ['#6fbf4a', '#62b043', '#7fcb55', '#58a33f'],
  pine: ['#3f8f5a', '#358150', '#4a9c63'],
  trunk: ['#7a5234', '#6e4a2f'],
  rock: ['#9aa0a6', '#8b9198', '#a7adb2'],
  dirt: ['#c9a36c', '#c09865', '#d2ad76', '#b88f5d'],
  hill: ['#7eb35a', '#73a852', '#89bd63', '#6a9e4c'],
  hillFar: ['#94b7a0', '#8aae98', '#a0c0a9'],
};
const pick = (R, a) => a[Math.floor(R() * a.length)];

// ---------------------------------------------------------------- shapes
// round tree: a five-sided trunk and one or two big faceted crowns
export function tree(solid, sway, x, z, s, R, o = {}) {
  const y0 = o.y ?? 0;
  solid.add(new THREE.CylinderGeometry(0.09 * s, 0.15 * s, 1.5 * s, 5), pick(R, LP.trunk), { pos: [x, y0 + 0.75 * s, z], jitter: 0.03 * s, r: R });
  const crowns = o.crowns || [[0, 2.05, 0, 0.95], [0.35, 2.7, 0.1, 0.62]];
  for (const [dx, dy, dz, r] of crowns.slice(0, o.n ?? crowns.length)) {
    sway.add(new THREE.IcosahedronGeometry(r * s, 0), o.color || pick(R, LP.leaf), { pos: [x + dx * s, y0 + dy * s, z + dz * s], rot: [R() * 3, R() * 3, R() * 3], jitter: 0.12 * s, r: R, shade: 0.1 });
  }
}
// pine: stacked six-sided cones
export function pine(solid, sway, x, z, s, R, o = {}) {
  const y0 = o.y ?? 0;
  solid.add(new THREE.CylinderGeometry(0.07 * s, 0.11 * s, 0.7 * s, 5), pick(R, LP.trunk), { pos: [x, y0 + 0.35 * s, z], r: R });
  const tiers = [[0.62, 0.95, 1.0], [0.5, 0.85, 1.6], [0.36, 0.75, 2.15]];
  for (const [r, h, y] of tiers) sway.add(new THREE.ConeGeometry(r * s, h * s, 6), o.color || pick(R, LP.pine), { pos: [x, y0 + y * s, z], rot: [0, R() * 3, 0], jitter: 0.05 * s, r: R, shade: 0.1 });
}
export function bush(sway, x, z, s, R, o = {}) {
  for (let i = 0; i < (o.n ?? 3); i++) {
    const a = R() * 6.28, d = (i ? 0.35 : 0) * s;
    sway.add(new THREE.IcosahedronGeometry((0.32 + R() * 0.12) * s, 0), o.color || pick(R, LP.leaf), { pos: [x + Math.cos(a) * d, (o.y ?? 0) + 0.26 * s, z + Math.sin(a) * d], scale: [1.15, 0.8, 1.05], rot: [R() * 3, R() * 3, 0], jitter: 0.08 * s, r: R, shade: 0.1 });
  }
}
export function rock(solid, x, z, s, R, o = {}) {
  solid.add(new THREE.DodecahedronGeometry(s, 0), o.color || pick(R, LP.rock), { pos: [x, (o.y ?? 0) + s * 0.3, z], scale: [1.25, 0.72, 1.05], rot: [R() * 0.4, R() * 3, R() * 0.4], jitter: s * 0.22, r: R, shade: 0.12 });
}
// a tuft of grass blades (three-sided cones leaning out)
export function tuft(sway, x, z, hgt, R, o = {}) {
  const n = o.n ?? 5;
  for (let i = 0; i < n; i++) {
    const a = R() * Math.PI * 2, lean = 0.15 + R() * 0.3, hh = hgt * (0.65 + R() * 0.45);
    sway.add(new THREE.ConeGeometry(0.024 + R() * 0.012, hh, 3), pick(R, o.colors || LP.grass),
      { pos: [x + Math.cos(a) * 0.04, (o.y ?? 0) + hh / 2 - 0.02, z + Math.sin(a) * 0.04], rot: [Math.sin(a) * lean, R() * 3, -Math.cos(a) * lean], r: R, shade: 0.1 });
  }
}
// a distant hill: one big faceted blob, two-tone
export function hill(solid, x, z, r, h, R, o = {}) {
  solid.add(new THREE.IcosahedronGeometry(r, 1), o.color || pick(R, o.far ? LP.hillFar : LP.hill), { pos: [x, -r + h, z], scale: o.scale || [1.4, 1, 0.85], jitter: r * 0.07, r: R, shade: o.shade ?? 0.07 });
}

// ---------------------------------------------------------------- terrain
// A faceted ground: a grid of `cell`-sized triangles whose corners are lifted
// by height(x, z) plus a little noise, each face coloured from a palette.
// colorAt(x, z, R) may return a palette (array) or null for the default one.
export function terrain({ w, d, cx = 0, cz = 0, cell = 1.0, height = () => 0, noise = 0.05, palette = LP.grass, colorAt = null, seed = 5, shade = 0.05 }) {
  const R = rng(seed);
  const g = new THREE.PlaneGeometry(w, d, Math.round(w / cell), Math.round(d / cell)).toNonIndexed();
  g.rotateX(-Math.PI / 2); g.translate(cx, 0, cz);
  const p = g.attributes.position; const h = new Map();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i); const k = x.toFixed(2) + ',' + z.toFixed(2);
    if (!h.has(k)) h.set(k, height(x, z) + (R() - 0.5) * noise);
    p.setY(i, h.get(k));
  }
  const cols = []; const c = new THREE.Color();
  for (let f = 0; f < p.count / 3; f++) {
    const mx = (p.getX(f * 3) + p.getX(f * 3 + 1) + p.getX(f * 3 + 2)) / 3, mz = (p.getZ(f * 3) + p.getZ(f * 3 + 1) + p.getZ(f * 3 + 2)) / 3;
    const pal = (colorAt && colorAt(mx, mz, R)) || palette;
    c.set(pick(R, pal)).offsetHSL(0, 0, (R() - 0.5) * shade);
    for (let k = 0; k < 3; k++) cols.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  g.deleteAttribute('uv'); g.deleteAttribute('normal');
  return g;
}

// ---------------------------------------------------------------- clouds
// Faceted cloud clusters on a ring around `center`, drifting along +x.
// setLook({ color, emissive }) retints them for dusk and night.
export function makeClouds({ center = [0, 0], count = 14, radius = [50, 95], height = [14, 30], speed = 0.55, seed = 31, arc = [0, Math.PI * 2] } = {}) {
  const R = rng(seed);
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', flatShading: true, roughness: 1, metalness: 0, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0.35, fog: false });
  const group = new THREE.Group();
  for (let i = 0; i < count; i++) {
    const b = new Bucket(); const s = 2.2 + R() * 2.6;
    const n = 3 + Math.floor(R() * 3);
    for (let k = 0; k < n; k++) {
      const dx = (k - (n - 1) / 2) * s * 0.85 + (R() - 0.5) * s * 0.4, r = s * (0.75 + R() * 0.5) * (k === Math.floor(n / 2) ? 1.25 : 1);
      b.add(new THREE.IcosahedronGeometry(r, 0), '#ffffff', { pos: [dx, r * 0.35, (R() - 0.5) * s * 0.6], scale: [1.2, 0.78, 0.9], rot: [R() * 3, R() * 3, R() * 3], jitter: r * 0.12, r: R, shade: 0.06 });
    }
    const m = b.mesh(mat, { cast: false, receive: false });
    const a = arc[0] + R() * (arc[1] - arc[0]), rad = radius[0] + R() * (radius[1] - radius[0]);
    const base = [center[0] + Math.cos(a) * rad, height[0] + R() * (height[1] - height[0]), center[1] + Math.sin(a) * rad];
    const sp = speed * (0.7 + R() * 0.6);
    m.userData.update = (t) => { m.position.set(base[0] + t * sp, base[1] + Math.sin(t * 0.07 + i) * 0.4, base[2]); };
    m.lookAt(center[0], base[1], center[1]);
    m.renderOrder = -5;
    group.add(m);
  }
  group.userData.setLook = ({ color, emissive, intensity }) => {
    if (color) mat.color.set(color);
    if (emissive) mat.emissive.set(emissive);
    if (intensity !== undefined) mat.emissiveIntensity = intensity;
  };
  return group;
}

// ---------------------------------------------------------------- chimney smoke
// Each top gets a column of faceted puffs that rise, grow, drift with the wind and fade.
export function makeSmoke(tops, { puffs = 7, rate = 0.16, rise = 2.6, drift = [0.9, 0.15], size = [0.14, 0.55], color = '#e9e6ef', opacity = 0.55, seed = 41 } = {}) {
  const R = rng(seed);
  const group = new THREE.Group();
  const geo = new THREE.IcosahedronGeometry(1, 0);
  const mats = [];
  for (const [x, y, z] of tops) {
    for (let i = 0; i < puffs; i++) {
      const mat = new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 1, transparent: true, opacity: 0, depthWrite: false, emissive: new THREE.Color(color), emissiveIntensity: 0.15 });
      mats.push(mat);
      const m = new THREE.Mesh(geo, mat); m.castShadow = false; m.receiveShadow = false;
      const ph = i / puffs + R() * 0.05, wob = R() * 6.28, spin = (R() - 0.5) * 1.2;
      m.userData.update = (t) => {
        const p = ((t * rate + ph) % 1 + 1) % 1;
        m.position.set(x + drift[0] * p * rise * 0.5 + Math.sin(t * 0.9 + wob) * 0.06 * p, y + p * rise, z + drift[1] * p * rise * 0.5);
        m.scale.setScalar(size[0] + (size[1] - size[0]) * Math.sqrt(p));
        m.rotation.set(wob + t * spin * 0.3, wob * 2 + t * spin * 0.2, 0);
        mat.opacity = opacity * Math.min(1, p * 6) * (1 - p) * group.userData.on;
      };
      group.add(m);
    }
  }
  group.userData.on = 1;
  group.userData.setLook = ({ color: c, emissive, intensity }) => { for (const m of mats) { if (c) m.color.set(c); if (emissive) m.emissive.set(emissive); if (intensity !== undefined) m.emissiveIntensity = intensity; } };
  return group;
}

// ---------------------------------------------------------------- windmill
export function makeWindmill({ pos = [0, 0, 0], yaw = 0, s = 1, speed = 0.45, seed = 51 } = {}) {
  const R = rng(seed);
  const root = new THREE.Group(); root.position.set(...pos); root.rotation.y = yaw;
  const b = new Bucket();
  b.add(new THREE.CylinderGeometry(1.05 * s, 1.6 * s, 6.2 * s, 8, 2), '#efe5d2', { pos: [0, 3.1 * s, 0], jitter: 0.06 * s, r: R, shade: 0.06 });
  b.add(new THREE.ConeGeometry(1.45 * s, 1.7 * s, 8), '#9b5a3f', { pos: [0, 7.05 * s, 0], jitter: 0.05 * s, r: R });
  b.add(new THREE.BoxGeometry(0.7 * s, 1.2 * s, 0.1 * s), '#6e4a2f', { pos: [0, 0.6 * s, 1.5 * s], r: R });
  b.add(new THREE.BoxGeometry(0.45 * s, 0.55 * s, 0.1 * s), '#ffd890', { pos: [0, 3.9 * s, 1.27 * s], r: R, shade: 0 });
  root.add(b.mesh(std()));
  const hub = new THREE.Group(); hub.position.set(0, 6.3 * s, 1.35 * s); root.add(hub);
  const sb = new Bucket();
  sb.add(new THREE.CylinderGeometry(0.22 * s, 0.22 * s, 0.4 * s, 6), '#6e4a2f', { rot: [Math.PI / 2, 0, 0], r: R });
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2, c = Math.cos(a), sn = Math.sin(a);
    const arm = new THREE.BoxGeometry(0.16 * s, 4.6 * s, 0.08 * s); arm.translate(0, 2.4 * s, 0.12 * s); arm.rotateZ(a);
    sb.add(arm, '#7a5234', { r: R });
    const sail = new THREE.BoxGeometry(0.95 * s, 3.4 * s, 0.04 * s); sail.translate(0.55 * s, 2.85 * s, 0.16 * s); sail.rotateZ(a);
    sb.add(sail, '#f6f0e2', { r: R, shade: 0.04 });
    void c; void sn;
  }
  const sails = sb.mesh(std()); hub.add(sails);
  sails.userData.update = (t) => { sails.rotation.z = -t * speed; };
  return root;
}

// ---------------------------------------------------------------- birds
// Small dark V shapes gliding in slow loops, wings flapping now and then.
export function makeBirds({ center = [0, 18, -40], count = 5, radius = 9, seed = 61, color = '#2c2a36' } = {}) {
  const R = rng(seed);
  const group = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, fog: false });
  for (let i = 0; i < count; i++) {
    const bird = new THREE.Group();
    const wing = (sx) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.12, 0, 0, -0.12, sx * 0.55, 0, -0.05], 3));
      const m = new THREE.Mesh(g, mat); bird.add(m); return m;
    };
    const L = wing(1), Rw = wing(-1);
    const ph = R() * 6.28, rr = radius * (0.6 + R() * 0.5), h = (R() - 0.5) * 3, sp = 0.09 + R() * 0.05, flapPh = R() * 6.28;
    bird.scale.setScalar(1.4);
    bird.userData.update = (t) => {
      const a = ph + t * sp;
      bird.position.set(center[0] + Math.cos(a) * rr, center[1] + h + Math.sin(t * 0.4 + ph) * 0.6, center[2] + Math.sin(a) * rr * 0.45);
      bird.rotation.y = -a;
      const flap = Math.sin(t * 9 + flapPh) * (0.5 + 0.5 * Math.sin(t * 0.5 + ph) > 0.4 ? 0.55 : 0.08);
      L.rotation.z = flap; Rw.rotation.z = -flap;
    };
    group.add(bird);
  }
  return group;
}
