// Character studio: clean, anti-aliased turnaround renders on a soft
// lavender backdrop (character-design review, not the video look).
//   ?char=clay            one character
//   ?char=jesus,clay      lineup (side by side, shared camera)
//   &w=720&h=1280         canvas size
import * as THREE from 'three';
import { CAST } from './cast/index.js';

const qs = new URLSearchParams(location.search);
const W = +(qs.get('w') || 720), H = +(qs.get('h') || 1280);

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

  const ids = (qs.get('char') || 'jesus').split(',');
  const lineup = ids.length > 1;
  const span = lineup ? 0.5 + 0.8 * ids.length : 3.2;

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: 0.22 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  scene.add(new THREE.HemisphereLight('#e6e4ff', '#8f86a6', 1.25));
  const key = new THREE.DirectionalLight('#fff3e6', 2.6); key.position.set(-2.2, 3.6, 3.0);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 5; key.shadow.bias = -0.0005;
  Object.assign(key.shadow.camera, { left: -span / 2, right: span / 2, top: 2.4, bottom: -0.4, near: 0.5, far: 12 });
  scene.add(key);
  const fill = new THREE.DirectionalLight('#cdd6ff', 0.8); fill.position.set(3, 1.6, 2); scene.add(fill);
  const rim = new THREE.DirectionalLight('#ffffff', 1.3); rim.position.set(1.2, 2.6, -3.2); scene.add(rim);

  const cast = ids.map((id, i) => {
    if (!CAST[id]) throw new Error(`unknown character ${id}`);
    const ch = CAST[id]({ style: 'studio' });
    ch.root.position.x = lineup ? (i - (ids.length - 1) / 2) * 0.8 : 0;
    scene.add(ch.root);
    return ch;
  });
  const RELAX = { torso: [0, 0.04, 0.025], head: [0.05, -0.08, -0.05], hipL: [-0.05, 0, 0.05], kneeL: [0.12, 0, 0], footL: [-0.06, 0, 0], hipR: [0.02, 0, -0.03], shoulderL: [0.05, 0, 0.06], shoulderR: [-0.03, 0, -0.05], elbowL: [-0.18, 0, 0], elbowR: [-0.3, 0, 0], drop: 0.01 };

  const camera = new THREE.PerspectiveCamera(28, W / H, 0.05, 100);
  window.renderView = ({ yaw = 0, mode = 'full', expr = 'neutral', pose = null, glow = 1 } = {}) => {
    for (const ch of cast) {
      ch.root.rotation.y = yaw;
      ch.pose(pose || RELAX);
      if (ch.face) ch.face.set({ expr });
      if (ch.setGlow) ch.setGlow(glow);
    }
    const main = cast[0];
    const tall = Math.max(...cast.map((c) => c.height ?? 1.83));
    if (mode === 'face') {
      const fy = main.faceY ?? 1.655; const k = (main.headSize ?? 0.24) / 0.24;
      camera.fov = 28; camera.position.set(main.root.position.x, fy + 0.065 * k, 1.15 * k); camera.lookAt(main.root.position.x, fy, 0);
    } else if (lineup) {
      const vfov = 28, aspect = W / H, t = Math.tan((vfov * Math.PI) / 360);
      const dist = Math.max((tall * 1.18) / 2 / t, (span * 0.98) / 2 / (t * aspect));
      camera.fov = vfov; camera.position.set(0, tall * 0.62, dist); camera.lookAt(0, tall * 0.5, 0);
    } else {
      const k = tall / 1.83;
      camera.fov = 28; camera.position.set(0, 1.35 * k, 4.6 * k); camera.lookAt(0, 0.93 * k, 0);
    }
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    return renderer.domElement.toDataURL('image/png');
  };
  window.__ready = true;
}
boot().catch((e) => { window.__error = String(e && e.stack || e); });
