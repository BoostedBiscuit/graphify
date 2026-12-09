// Brand stills (logo, cover photo): the cast staged in the studio light on a
// transparent canvas, so the page in brand.html can put a backdrop, glow and
// type around them.
//   window.render3d({ w, h, fov, cam: [x,y,z], look: [x,y,z], chars: [...] })
//     chars: { id, x, z, yaw, scale, expr, pose, glow }
//   -> { png, anchors: [{ id, head: [px,py], top: [px,py], glow: [px,py]|null }] }
import * as THREE from 'three';
import { CAST } from './cast/index.js';

const RELAX = { torso: [0, 0.04, 0.025], head: [0.05, -0.08, -0.05], hipL: [-0.05, 0, 0.05], kneeL: [0.12, 0, 0], footL: [-0.06, 0, 0], hipR: [0.02, 0, -0.03], shoulderL: [0.05, 0, 0.06], shoulderR: [-0.03, 0, -0.05], elbowL: [-0.18, 0, 0], elbowR: [-0.3, 0, 0], drop: 0.01 };

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setClearColor(0x000000, 0);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;

window.render3d = (spec) => {
  const { w, h, fov = 28, cam, look, chars, shadow = 0.22 } = spec;
  renderer.setSize(w, h, false);
  const scene = new THREE.Scene();

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: shadow }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  scene.add(new THREE.HemisphereLight('#e6e4ff', '#8f86a6', 1.25));
  const key = new THREE.DirectionalLight('#fff3e6', 2.6); key.position.set(-2.2, 3.6, 3.0);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 5; key.shadow.bias = -0.0005;
  const xs = chars.map((c) => c.x ?? 0);
  const span = Math.max(1.6, Math.max(...xs) - Math.min(...xs) + 1.6), cx = (Math.max(...xs) + Math.min(...xs)) / 2;
  Object.assign(key.shadow.camera, { left: cx - span / 2 - 1, right: cx + span / 2 + 1, top: 2.6, bottom: -0.8, near: 0.5, far: 14 });
  key.target.position.set(cx, 0, 0); scene.add(key.target);
  key.position.x += cx;
  scene.add(key);
  const fill = new THREE.DirectionalLight('#cdd6ff', 0.8); fill.position.set(3 + cx, 1.6, 2); scene.add(fill);
  const rim = new THREE.DirectionalLight('#ffffff', 1.3); rim.position.set(1.2 + cx, 2.6, -3.2); scene.add(rim);

  const cast = chars.map((c) => {
    if (!CAST[c.id]) throw new Error(`unknown character ${c.id}`);
    const ch = CAST[c.id]({ style: 'studio' });
    ch.root.position.set(c.x ?? 0, 0, c.z ?? 0);
    ch.root.rotation.y = c.yaw ?? 0;
    if (c.scale) ch.root.scale.setScalar(c.scale);
    ch.pose(c.pose ? { ...RELAX, ...c.pose } : RELAX);
    if (ch.face) ch.face.set({ expr: c.expr || 'neutral' });
    if (ch.setGlow) ch.setGlow(c.glow ?? 1);
    scene.add(ch.root);
    return ch;
  });

  const camera = new THREE.PerspectiveCamera(fov, w / h, 0.05, 100);
  camera.position.set(...cam); camera.lookAt(...look); camera.updateProjectionMatrix();
  scene.updateMatrixWorld(true);
  renderer.render(scene, camera);

  // screen positions the page uses to place glows and keep type clear of heads
  const px = (v) => { const p = v.clone().project(camera); return [Math.round((p.x + 1) / 2 * w), Math.round((1 - p.y) / 2 * h)]; };
  const anchors = cast.map((ch, i) => {
    const s = chars[i].scale ?? 1;
    const wp = (y) => ch.root.localToWorld(new THREE.Vector3(0, y, 0));
    let glow = null;
    if (ch.extras?.glow?.length) glow = px(new THREE.Box3().setFromObject(ch.extras.glow[0]).getCenter(new THREE.Vector3()));
    return { id: chars[i].id, head: px(wp(ch.faceY ?? 1.6)), top: px(wp((ch.height ?? 1.8) + 0.02 / s)), glow };
  });
  const png = renderer.domElement.toDataURL('image/png');
  scene.traverse((o) => { o.geometry?.dispose?.(); });
  return { png, anchors };
};
window.__ready = true;
