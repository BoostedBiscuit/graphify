// Character studio: clean, anti-aliased turnaround renders on a soft
// lavender backdrop (character-design review, not the video look).
import * as THREE from 'three';
import { CAST } from './cast/index.js';

const qs = new URLSearchParams(location.search);
const W = 720, H = 1280;

async function boot() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(W, H, false);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  document.body.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const bg = document.createElement('canvas'); bg.width = 4; bg.height = 256;
  const g = bg.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#d9d7ee'); gr.addColorStop(0.6, '#b9b6da'); gr.addColorStop(1, '#a29fc8');
  g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(bg); tex.colorSpace = THREE.SRGBColorSpace;
  scene.background = tex;

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: 0.22 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  scene.add(new THREE.HemisphereLight('#e6e4ff', '#8f86a6', 1.25));
  const key = new THREE.DirectionalLight('#fff3e6', 2.6); key.position.set(-2.2, 3.6, 3.0);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 5; key.shadow.bias = -0.0005;
  Object.assign(key.shadow.camera, { left: -1.6, right: 1.6, top: 2.4, bottom: -0.4, near: 0.5, far: 12 });
  scene.add(key);
  const fill = new THREE.DirectionalLight('#cdd6ff', 0.8); fill.position.set(3, 1.6, 2); scene.add(fill);
  const rim = new THREE.DirectionalLight('#ffffff', 1.3); rim.position.set(1.2, 2.6, -3.2); scene.add(rim);

  const ch = CAST[qs.get('char') || 'jesus']({ style: 'studio' });
  scene.add(ch.root);
  const RELAX = { torso: [0, 0.04, 0.025], head: [0.05, -0.08, -0.05], hipL: [-0.05, 0, 0.05], kneeL: [0.12, 0, 0], footL: [-0.06, 0, 0], hipR: [0.02, 0, -0.03], shoulderL: [0.05, 0, 0.06], shoulderR: [-0.03, 0, -0.05], elbowL: [-0.18, 0, 0], elbowR: [-0.3, 0, 0], drop: 0.01 };
  ch.pose(RELAX);

  const camera = new THREE.PerspectiveCamera(28, W / H, 0.05, 100);
  window.renderView = ({ yaw = 0, mode = 'full', expr = 'neutral', pose = null } = {}) => {
    ch.root.rotation.y = yaw;
    ch.pose(pose || RELAX);
    if (ch.face) ch.face.set({ expr });
    if (mode === 'face') {
      camera.fov = 28; camera.position.set(0, 1.72, 1.15); camera.lookAt(0, 1.655, 0);
    } else {
      camera.fov = 28; camera.position.set(0, 1.35, 4.6); camera.lookAt(0, 0.93, 0);
    }
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    return renderer.domElement.toDataURL('image/png');
  };
  window.__ready = true;
}
boot().catch((e) => { window.__error = String(e && e.stack || e); });
