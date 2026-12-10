// Browser runtime. Loads an episode module + optional timing.json, builds the
// world and exposes a deterministic window.renderFrame(t) -> PNG data URL.
import * as THREE from 'three';
import * as kit from './kit.js';
import * as chars from './characters.js';
import { schedule, beatAt, lineAt, talkEnergy } from './timeline.js';
import { Post } from './post.js';
import { Overlay, loadFonts } from './overlay.js';

const qs = new URLSearchParams(location.search);

async function boot() {
  await loadFonts();
  const ep = await import(qs.get('ep'));
  let timing = {};
  if (qs.get('timing')) {
    const r = await fetch(qs.get('timing'));
    if (r.ok) timing = await r.json();
  }
  const sched = schedule(ep.script, timing);

  // Render settings. Default: the reference look (360x640, upscaled 2x with
  // nearest neighbour, no tone mapping). An episode can ask for the clean cast
  // look instead, e.g. render: { w: 1080, h: 1920, out: [1080, 1920], msaa: 4, aces: true }.
  const RS = ep.script.render || {};
  const W = RS.w || 360, H = RS.h || 640;
  const [OW, OH] = RS.out || [720, 1280];
  const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = RS.softShadows ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  if (RS.aces) { renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = RS.exposure ?? 1.0; }

  const camera = new THREE.PerspectiveCamera(50, W / H, 0.05, 2500);
  const world = ep.build({ THREE, kit, chars, camera, sched, renderer });
  const post = new Post(renderer, W, H, { msaa: RS.msaa || 0, ...(ep.script.post || {}) });

  // mascot for the follow pill (own tiny renderer, transparent background)
  let mascot = null;
  if (ep.script.follow && world.mascot) {
    const ms_ = RS.mascotScale || 1;
    const mr = new THREE.WebGLRenderer({ antialias: ms_ > 1, alpha: true, preserveDrawingBuffer: true });
    mr.setPixelRatio(1); mr.setSize(48 * ms_, 64 * ms_, false); mr.outputColorSpace = THREE.SRGBColorSpace;
    if (RS.aces) mr.toneMapping = THREE.ACESFilmicToneMapping;
    const ms = new THREE.Scene();
    ms.add(new THREE.HemisphereLight('#dfeeff', '#6d5c48', 1.4));
    const dl = new THREE.DirectionalLight('#fff1dc', 2.2); dl.position.set(-2, 3, 4); ms.add(dl);
    const m = world.mascot(); ms.add(m.root);
    const mc = new THREE.PerspectiveCamera(30, 48 / 64, 0.1, 50);
    mc.position.set(0, 1.25, 5.2); mc.lookAt(0, 1.05, 0);
    mascot = { canvas: mr.domElement, render: (t, k) => { m.update(t, k); mr.render(ms, mc); return mr.domElement; } };
  }

  const out = document.getElementById('out');
  out.width = OW; out.height = OH;
  const overlay = new Overlay(out, ep.script, sched, { mascot, smooth: W >= OW });

  const ctxAt = (t) => {
    const beat = beatAt(sched, t);
    const local = t - beat.start;
    return {
      t, beat, local, u: kit.clamp01(local / beat.dur), sched,
      line: lineAt(sched, t),
      talk: (who) => talkEnergy(sched, who, t),
    };
  };

  // o.camera { from, look, fov } replaces the shot's camera (thumbnails);
  // o.overlay === false leaves out all type and dust (picture only).
  window.renderFrame = (t, o = {}) => {
    const ctx = ctxAt(t);
    world.update(ctx);
    if (o.camera) {
      camera.position.set(...o.camera.from); camera.lookAt(...o.camera.look);
      if (o.camera.fov) camera.fov = o.camera.fov;
      camera.updateProjectionMatrix();
    }
    kit.updateAll(world.scene, t, camera);
    post.render(world.scene, camera, t);
    if (o.overlay === false) {
      const x = out.getContext('2d');
      x.imageSmoothingEnabled = W >= OW; x.drawImage(renderer.domElement, 0, 0, out.width, out.height);
    } else overlay.draw(renderer.domElement, t);
    return out.toDataURL('image/png');
  };
  // pose the world at t without rendering (framing checks: tools/framing.mjs)
  window.poseAt = (t) => {
    world.update(ctxAt(t));
    kit.updateAll(world.scene, t, camera);
    world.scene.updateMatrixWorld(true); camera.updateMatrixWorld(true);
    return beatAt(sched, t).shot;
  };
  window.__world = world; window.__camera = camera; window.__ep = ep; window.__THREE = THREE; // for debugging tools and tools/thumb.mjs
  window.__meta = { total: sched.total, fps: ep.script.fps || 30, sched: JSON.parse(JSON.stringify(sched)) };
  window.__ready = true;
}

boot().catch((e) => { window.__error = String(e && e.stack || e); console.error(e); });
