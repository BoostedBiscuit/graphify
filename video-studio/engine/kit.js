// Low-poly scene kit: materials, primitives, environment (sky, ocean, island,
// seabed + coral, lighting) and small helpers. Everything is deterministic:
// randomness only comes from seeded generators, animation only from `t`.
import * as THREE from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';

// ---------------------------------------------------------------- palette
// Base colours tuned so that, after lighting + grading, renders land on the
// colours sampled from the reference frames (see STYLE_BIBLE.md §3).
export const PAL = {
  skyTop: '#2c5a8e', skyMid: '#6f9fc4', skyHorizon: '#a9c6d2', cloud: '#e9eef0', cloudShade: '#9fb2bd',
  waterNear: '#5fb3ba', waterMid: '#6cc3cc', waterFar: '#4f88a6', haze: '#9cbcc9',
  sand: '#6f8f86', island: '#4f7a5e', islandDark: '#3f6150',
  wood: '#7a4a24', woodDark: '#5a3418', woodLight: '#9a6433',
  grass: '#6c9a42', grassDark: '#557f34', soil: '#6a4226', soilDark: '#4a2b16',
  coral: ['#6b5b9a', '#4f9a8f', '#a89a4f', '#7a4f8f', '#3f7f9a', '#9a5f7a'],
  gold: '#f2d063', white: '#f2efe8', red: '#8c1212',
};

// ---------------------------------------------------------------- rng
export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- easing
export const ease = {
  linear: (x) => x,
  inOut: (x) => 0.5 - 0.5 * Math.cos(Math.PI * clamp01(x)),
  out: (x) => Math.sin((Math.PI / 2) * clamp01(x)),
  in: (x) => 1 - Math.cos((Math.PI / 2) * clamp01(x)),
  outBack: (x) => { x = clamp01(x); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2; },
  outElastic: (x) => { x = clamp01(x); if (x === 0 || x === 1) return x; return 2 ** (-10 * x) * Math.sin((x * 10 - 0.75) * (2 * Math.PI) / 3) + 1; },
};
export function clamp01(x) { return Math.max(0, Math.min(1, x)); }
export function lerp(a, b, u) { return a + (b - a) * u; }
export function seg(t, a, b) { return clamp01((t - a) / (b - a)); } // 0..1 progress of t within [a,b]

// ---------------------------------------------------------------- materials
// Lambert, flat-shaded, with a mottled object-space "grunge" that breaks up
// large faces the way the reference surfaces are smudged (STYLE_BIBLE §3).
const NOISE3 = /* glsl */`
float h31(vec3 p){ p = fract(p*0.3183099 + .1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vnoise3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x), mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x), mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y), f.z); }
float fbm3(vec3 p){ float s=0., a=.5; for(int i=0;i<4;i++){ s+=a*vnoise3(p); p=p*2.07+vec3(3.1,1.7,5.3); a*=.5; } return s; }
`;
export const GRUNGE = { amount: 0.34, scale: 5.5 };
export function addGrunge(m, amount = GRUNGE.amount, scale = GRUNGE.scale) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uGrunge = { value: amount };
    sh.uniforms.uGrungeScale = { value: scale };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGrungeP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGrungeP = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vGrungeP; uniform float uGrunge, uGrungeScale;\n${NOISE3}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float gBlot = smoothstep(0.38, 0.78, fbm3(vGrungeP*uGrungeScale));
        float gFine = vnoise3(vGrungeP*uGrungeScale*5.0);
        diffuseColor.rgb *= 1.0 + uGrunge*(0.22 - 0.75*gBlot - 0.3*gFine);`);
  };
  m.customProgramCacheKey = () => `grunge:${amount}:${scale}`;
  return m;
}
const matCache = new Map();
export function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!matCache.has(key)) {
    const m = new THREE.MeshLambertMaterial({ color: new THREE.Color(color), flatShading: opts.smooth ? false : true, ...opts.extra });
    if (opts.grunge !== 0) addGrunge(m, opts.grunge ?? GRUNGE.amount, opts.grungeScale ?? GRUNGE.scale);
    matCache.set(key, m);
  }
  return matCache.get(key);
}
export function basic(color, extra = {}) {
  return new THREE.MeshBasicMaterial({ color: new THREE.Color(color), ...extra });
}

// ---------------------------------------------------------------- primitives
function finish(mesh, { cast = true, receive = true } = {}) {
  mesh.castShadow = cast; mesh.receiveShadow = receive; return mesh;
}
// Chamfered box (bevelled edges + cut corners) - the default building block.
export function chamferGeometry(w, h, d, c) {
  const x = w / 2, y = h / 2, z = d / 2;
  c = Math.min(c, x * 0.9, y * 0.9, z * 0.9);
  const pts = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    pts.push(new THREE.Vector3(sx * x, sy * (y - c), sz * (z - c)));
    pts.push(new THREE.Vector3(sx * (x - c), sy * y, sz * (z - c)));
    pts.push(new THREE.Vector3(sx * (x - c), sy * (y - c), sz * z));
  }
  return new ConvexGeometry(pts);
}
// Tapered box: top/bottom width & depth differ (beards, robes, helmets, torsos).
export function taperGeometry(wTop, wBot, h, dTop, dBot = dTop, c = 0) {
  const pts = [];
  for (const [yy, w, d] of [[h / 2, wTop, dTop], [-h / 2, wBot, dBot]]) {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      if (c > 0) {
        const cc = Math.min(c, w * 0.45, d * 0.45);
        pts.push(new THREE.Vector3(sx * (w / 2 - cc), yy, sz * d / 2), new THREE.Vector3(sx * w / 2, yy, sz * (d / 2 - cc)));
      } else pts.push(new THREE.Vector3(sx * w / 2, yy, sz * d / 2));
    }
  }
  return new ConvexGeometry(pts);
}
export function box(w, h, d, color, opts = {}) {
  const bevel = opts.bevel ?? Math.min(w, h, d) * 0.22;
  const g = bevel > 0 ? chamferGeometry(w, h, d, bevel) : new THREE.BoxGeometry(w, h, d);
  const m = finish(new THREE.Mesh(g, opts.material || mat(color, opts)), opts);
  if (opts.pos) m.position.set(...opts.pos);
  if (opts.rot) m.rotation.set(...opts.rot);
  return m;
}
export function tbox(wTop, wBot, h, dTop, dBot, color, opts = {}) {
  const m = finish(new THREE.Mesh(taperGeometry(wTop, wBot, h, dTop, dBot, opts.bevel ?? 0), opts.material || mat(color, opts)), opts);
  if (opts.pos) m.position.set(...opts.pos);
  if (opts.rot) m.rotation.set(...opts.rot);
  return m;
}
export function cyl(rTop, rBot, h, segs, color, opts = {}) {
  const m = finish(new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, segs, 1, opts.open || false), opts.material || mat(color, opts)), opts);
  if (opts.pos) m.position.set(...opts.pos);
  if (opts.rot) m.rotation.set(...opts.rot);
  return m;
}
// faceted "ball" - the signature chunky rounded shape (pauldrons, foliage, rocks)
export function blob(r, color, opts = {}) {
  const g = new THREE.IcosahedronGeometry(r, opts.detail ?? 1);
  if (opts.jitter) jitterGeometry(g, opts.jitter, opts.seed ?? 7);
  const m = finish(new THREE.Mesh(g, opts.material || mat(color, opts)), opts);
  if (opts.scale) m.scale.set(...opts.scale);
  if (opts.pos) m.position.set(...opts.pos);
  return m;
}
export function cone(r, h, segs, color, opts = {}) {
  const m = finish(new THREE.Mesh(new THREE.ConeGeometry(r, h, segs), opts.material || mat(color, opts)), opts);
  if (opts.pos) m.position.set(...opts.pos);
  if (opts.rot) m.rotation.set(...opts.rot);
  return m;
}
export function jitterGeometry(g, amount, seed = 1) {
  const r = rng(seed);
  const pos = g.attributes.position;
  const seen = new Map();
  for (let i = 0; i < pos.count; i++) {
    const k = `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`;
    if (!seen.has(k)) seen.set(k, [(r() - 0.5) * amount, (r() - 0.5) * amount, (r() - 0.5) * amount]);
    const d = seen.get(k);
    pos.setXYZ(i, pos.getX(i) + d[0], pos.getY(i) + d[1], pos.getZ(i) + d[2]);
  }
  g.computeVertexNormals();
  return g;
}
export function group(...children) {
  const g = new THREE.Group();
  children.forEach((c) => c && g.add(c));
  return g;
}

// ---------------------------------------------------------------- shader chunks
const NOISE = /* glsl */`
float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),u.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),u.x), u.y); }
float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*vnoise(p); p=p*2.03+vec2(1.7,9.2); a*=.5; } return s; }
`;

// ---------------------------------------------------------------- sky
// Painted gradient dome with long, horizontally streaked clouds.
export function makeSky(opts = {}) {
  const P = { ...PAL, ...opts };
  const uniforms = {
    cTop: { value: new THREE.Color(P.skyTop) },
    cMid: { value: new THREE.Color(P.skyMid) },
    cHor: { value: new THREE.Color(P.skyHorizon) },
    cCloud: { value: new THREE.Color(P.cloud) },
    cCloudShade: { value: new THREE.Color(P.cloudShade) },
    uTime: { value: 0 },
    uCover: { value: opts.cover ?? 0.52 },
  };
  const m = new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: /* glsl */`varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position.z = gl_Position.w; }`,
    fragmentShader: /* glsl */`
      varying vec3 vDir; uniform vec3 cTop,cMid,cHor,cCloud,cCloudShade; uniform float uTime,uCover;
      ${NOISE}
      void main(){
        vec3 d = normalize(vDir); float y = d.y;
        vec3 col = mix(cHor, cMid, smoothstep(-0.02, 0.16, y));
        col = mix(col, cTop, smoothstep(0.16, 0.75, y));
        // clouds projected on a high plane, stretched horizontally (streaks)
        vec2 cp = d.xz / max(y + 0.06, 0.03);
        vec2 q = cp * vec2(0.22, 1.15) + vec2(uTime*0.004, 0.0);
        float c = fbm(q*1.3) + 0.35*fbm(q*4.1 + 3.0);
        float band = smoothstep(uCover, uCover+0.28, c);
        float shade = smoothstep(uCover+0.1, uCover+0.55, c);
        vec3 cc = mix(cCloudShade, cCloud, shade);
        float fadeLow = smoothstep(0.0, 0.05, y) * (1.0 - smoothstep(0.55, 0.95, y)*0.6);
        col = mix(col, cc, band*0.85*fadeLow);
        // thin bright haze line right at the horizon
        col = mix(col, cHor*1.06, (1.0-smoothstep(0.0,0.035,abs(y)))*0.6);
        gl_FragColor = vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), m);
  mesh.frustumCulled = false; mesh.renderOrder = -10;
  mesh.userData.update = (t) => { uniforms.uTime.value = t; };
  return mesh;
}

// ---------------------------------------------------------------- ocean
// Flat turquoise water: distance colour ramp, twinkling horizontal sparkles,
// slow ripple shading, see-through near the camera (reveals the seabed).
export function makeOcean(opts = {}) {
  const P = { ...PAL, ...opts };
  const uniforms = {
    cNear: { value: new THREE.Color(P.waterNear) }, cMid: { value: new THREE.Color(P.waterMid) },
    cFar: { value: new THREE.Color(P.waterFar) }, cHaze: { value: new THREE.Color(P.haze) },
    uCam: { value: new THREE.Vector3() }, uTime: { value: 0 },
    uNearAlpha: { value: opts.nearAlpha ?? 0.42 },
    uSparkle: { value: opts.sparkle ?? 1.0 },
  };
  const m = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: true, fog: false,
    vertexShader: /* glsl */`varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */`
      varying vec3 vW; uniform vec3 cNear,cMid,cFar,cHaze,uCam; uniform float uTime,uNearAlpha,uSparkle;
      ${NOISE}
      void main(){
        float dist = length(vW.xz - uCam.xz);
        vec3 col = mix(cNear, cMid, smoothstep(4., 30., dist));
        col = mix(col, cFar, smoothstep(45., 320., dist));
        // broad ripple bands
        float rip = vnoise(vec2(vW.x*0.12 + uTime*0.05, vW.z*0.45 - uTime*0.08));
        col *= 0.93 + 0.12*rip;
        // sparkles: small horizontal glints that twinkle
        vec2 p = vW.xz * vec2(0.9, 2.6);
        vec2 cell = floor(p), f = fract(p);
        float r = h21(cell);
        float tw = 0.5 + 0.5*sin(uTime*(2.0+r*3.0) + r*60.0);
        float shape = smoothstep(0.5, 0.0, length((f-0.5)*vec2(1.0, 2.2)));
        float spark = step(0.83, r) * shape * tw;
        float sFade = 1.0 - smoothstep(25., 260., dist)*0.75;
        col = mix(col, vec3(0.93,0.98,1.0), clamp(spark*1.4*uSparkle*sFade, 0., 0.9));
        col = mix(col, cHaze, smoothstep(180., 820., dist));
        float a = mix(uNearAlpha, 1.0, smoothstep(5., 38., dist));
        gl_FragColor = vec4(col, a);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000, 1, 1), m);
  mesh.rotation.x = -Math.PI / 2; mesh.position.y = opts.y ?? 0;
  mesh.renderOrder = 2;
  mesh.userData.update = (t, camera) => { uniforms.uTime.value = t; uniforms.uCam.value.copy(camera.position); };
  return mesh;
}

// ---------------------------------------------------------------- island
export function makeIsland(opts = {}) {
  const g = new THREE.IcosahedronGeometry(1, 2);
  jitterGeometry(g, 0.28, opts.seed ?? 3);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) { if (pos.getY(i) < 0) pos.setY(i, 0); }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat(opts.color || PAL.island));
  m.scale.set(opts.w ?? 90, opts.h ?? 14, opts.d ?? 30);
  m.position.set(...(opts.pos || [-40, -1, -420]));
  return m;
}

// ---------------------------------------------------------------- seabed + coral
export function makeSeabed(opts = {}) {
  const r = rng(opts.seed ?? 11);
  const root = new THREE.Group();
  const y = opts.y ?? -4;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400, 1, 1), mat(opts.sand || PAL.sand));
  floor.rotation.x = -Math.PI / 2; floor.position.y = y; floor.receiveShadow = false;
  root.add(floor);
  const n = opts.count ?? 160, R = opts.radius ?? 28;
  const cx = opts.center?.[0] ?? 0, cz = opts.center?.[1] ?? 0;
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * R;
    const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
    const col = PAL.coral[Math.floor(r() * PAL.coral.length)];
    const kind = r();
    let c;
    if (kind < 0.45) { // brain / boulder coral
      c = blob(0.5 + r() * 0.9, col, { detail: 1, jitter: 0.25, seed: i, cast: false });
      c.scale.y = 0.55 + r() * 0.3;
    } else if (kind < 0.75) { // fan coral: flat triangle
      c = new THREE.Mesh(new THREE.ConeGeometry(0.8 + r() * 0.6, 1.6 + r(), 3, 1, true), mat(col, { extra: { side: THREE.DoubleSide } }));
      c.scale.z = 0.08; c.rotation.y = r() * Math.PI; c.position.y = 0.8;
    } else { // branching coral
      c = new THREE.Group();
      for (let k = 0; k < 4; k++) {
        const b = cyl(0.06, 0.1, 0.9 + r() * 0.9, 4, col, { cast: false });
        b.position.y = 0.45; b.rotation.set((r() - 0.5) * 0.9, 0, (r() - 0.5) * 0.9);
        c.add(b);
      }
    }
    const holder = group(c);
    holder.position.set(x, y, z);
    root.add(holder);
  }
  return root;
}

// ---------------------------------------------------------------- lighting
export function makeLights(scene, opts = {}) {
  const hemi = new THREE.HemisphereLight(opts.sky || '#cfe2f5', opts.ground || '#6d5c48', opts.hemi ?? 1.15);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(opts.sunColor || '#fff1dc', opts.sun ?? 2.6);
  sun.position.set(...(opts.sunDir || [-14, 22, 10]));
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  const s = opts.shadowSize ?? 9;
  Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: 80 });
  sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.02;
  sun.target.position.set(...(opts.target || [0, 0, 0]));
  scene.add(sun, sun.target);
  return { hemi, sun };
}

// ---------------------------------------------------------------- camera helpers
const _a = new THREE.Vector3(), _b = new THREE.Vector3();
/**
 * Position the camera for a shot.
 *   from/to      camera position at u=0 / u=1
 *   look/lookTo  target at u=0 / u=1
 *   push         instead of `to`: dolly this fraction of the distance toward `look`
 *   fov
 */
export function shot(camera, s, u) {
  const k = (s.ease || ease.inOut)(u);
  const from = _a.set(...s.from);
  const look = _b.set(...s.look);
  let to = s.to ? new THREE.Vector3(...s.to) : from.clone().lerp(look, s.push ?? 0);
  const lookTo = s.lookTo ? new THREE.Vector3(...s.lookTo) : look.clone();
  camera.position.copy(from.clone().lerp(to, k));
  camera.lookAt(look.clone().lerp(lookTo, k));
  if (s.roll) camera.rotateZ(s.roll);
  const fov = s.fovTo ? lerp(s.fov ?? 50, s.fovTo, k) : (s.fov ?? 50);
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
}

export function updateAll(root, t, camera) {
  root.traverse((o) => { if (o.userData.update) o.userData.update(t, camera); });
}
