// "JUST CLAY" — episode 1: picture.
// Script and voice lines live in script.js (shared with tools/tts.mjs);
// this file builds the village square, places the cast and animates the
// 16 shots described in story.md.
import * as THREE from 'three';
import { CAST } from '../../engine/cast/index.js';
import { buildVillage, SEAT, LAMP } from '../../engine/sets/village.js';
import { RELAX, sitPose, walkPose, reach } from '../../engine/rig.js';
import { script as base } from './script.js';

export const script = {
  ...base,
  // clean cast look at full phone resolution (not the pixel-upscaled reference look)
  render: { w: 1080, h: 1920, out: [1080, 1920], msaa: 4, aces: true, softShadows: true, mascotScale: 3, exposure: 1.0 },
  post: { vignette: 0.32, desat: 0.12, contrast: 1.0, saturation: 1.04, grain: 0.018 },
};

// Post thumbnail (tools/thumb.mjs): the last shot after Jesus' final line, glow
// full, from low in front so the dusk sky leaves room for the title.
export const thumb = {
  t: 50.2,
  camera: { from: [0.37, 0.66, 3.0], look: [0.37, 1.32, 0], fov: 46 },
  kicker: 'Little Clay Stories · Episode 1',
  title: ['Why the', 'crack?'],
  accent: 1, // the line set in gold
  glow: 'crack', // a soft extra glow on this point so it reads at phone size
};

const PI = Math.PI;

export function build({ kit, chars, camera, sched }) {
  const { ease, seg, lerp } = kit;
  const { addPose, mixPose, idle } = chars;
  const scene = new THREE.Scene();
  const set = buildVillage(scene, { seed: 7 });

  const mk = (id, o = {}) => { const ch = CAST[id]({ style: 'studio', ...o }); scene.add(ch.root); return ch; };
  const clay = mk('clay'), jesus = mk('jesus', { seated: true }), nb = mk('neighbor'), lamb = mk('lamb'), sparrow = mk('sparrow', { scale: 0.55 });
  const place = (ch, x, z, yaw = 0, y = 0) => { ch.root.position.set(x, y, z); ch.root.rotation.y = yaw; };

  // seats on the wall (x), everyone facing the square (+z)
  const SEATS = { clay: [0, -0.02, 0], jesus: [0.74, -0.04, -0.12], nb: [-0.64, -0.03, 0.2] };
  const SIT = { clay: sitPose(clay, SEAT), jesus: sitPose(jesus, SEAT), nb: sitPose(nb, SEAT, { spread: 0.03 }), lamb: sitPose(lamb, 0.02) };
  const NB_SPOT = [0.5, 3.3];       // where the Neighbor stands by the Lamb
  const LAMB_SPOT = [1.2, 3.25];
  const LAMB_FEET = [0.32, 0.8];    // the Lamb settles at Clay's feet (beat 14)
  const SPARROW_WALL = [0.37, SEAT - 0.005, 0.02]; // in the gap between Clay and Jesus

  const B = Object.fromEntries(sched.beats.map((b) => [b.shot, b]));
  // "See this?": Clay's left arm turns out so the thumbprint faces Jesus
  // ("See this?": the print sits on the back of his left upper arm; the arm eases out a little)
  const PRINT_ARM = { shoulderL: [0.08, -0.15, 0.28], elbowL: [-0.4, 0, 0] };

  // ---- Clay's glow: emissive crack (built in), a warm point light and a soft additive halo
  const glowLight = new THREE.PointLight('#ffc56e', 0, 3.0, 1.6); scene.add(glowLight);
  const halo = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,246,214,1)'); gr.addColorStop(0.18, 'rgba(255,214,130,0.8)'); gr.addColorStop(0.5, 'rgba(255,190,100,0.22)'); gr.addColorStop(1, 'rgba(255,190,100,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
    sp.scale.setScalar(0.34); scene.add(sp); return sp;
  })();
  const crack = () => { // world centre + outward normal of the crack
    const c = new THREE.Box3().setFromObject(clay.extras.glow[0]).getCenter(new THREE.Vector3());
    const chest = clay.bones.chest.getWorldPosition(new THREE.Vector3());
    const n = c.clone().sub(chest); n.y = 0; n.normalize();
    return { c, n };
  };

  // ------------------------------------------------------------ shots
  const SHOTS = {
    // opening shots keep faces below the hook title (top ~40% of the frame)
    two: { from: [0.15, 1.2, 3.2], look: [0.38, 1.55, 0], fov: 46, push: 0.05 },
    neighborPass: { from: [-1.7, 1.3, 7.2], to: [0.25, 1.3, 7.2], look: [-2.0, 1.5, 3.3], lookTo: [0.45, 1.5, 3.3], fov: 44, ease: ease.out },
    sparrowLamb: { from: [1.08, 1.5, 7.7], look: [1.22, 1.45, 3.3], fov: 46, push: 0.05 },
    clayClose: { from: [-0.32, 1.12, 1.45], look: [0.0, 1.0, 0.0], fov: 40, push: 0.06 },
    jesusClose: { from: [0.3, 1.33, 1.15], look: [0.74, 1.27, -0.02], fov: 34, push: 0.05 },
    overShoulder: { from: [0.32, 1.85, -1.9], look: [0.6, 0.7, 4.2], fov: 50, push: 0.04 },
    thumbprint: null, // computed from the print's position (see shotFor)
    jesusLow: { from: [0.45, 0.78, 1.45], look: [0.74, 1.28, -0.02], fov: 42, push: 0.04 },
    clayDoubt: { from: [0.45, 1.2, 1.2], look: [0.0, 1.12, 0], fov: 36, push: 0.06 },
    jesusNod: { from: [0.38, 1.3, 1.3], look: [0.74, 1.25, -0.02], fov: 38, push: 0.04 },
    neighborSits: { from: [-0.3, 1.0, 2.75], look: [-0.35, 0.85, 0.2], fov: 44, push: 0.04 },
    clayGlow: { from: [-1.42, 1.4, 0.6], look: [-0.12, 1.08, -0.02], fov: 42, push: 0.06 },  // over her shoulder onto Clay
    jesusWarm: { from: [0.3, 1.3, 1.2], look: [0.74, 1.26, -0.02], fov: 36, push: 0.05 },
    glowFaces: { from: [-0.12, 0.95, 2.5], look: [-0.12, 0.85, 0.1], fov: 48, push: 0.05 },
    clayFinal: { from: [-0.05, 1.2, 1.05], look: [0.0, 1.13, 0], fov: 38, push: 0.06 },
    // pulls back and tilts up: the group settles in the lower half, the verse card sits in the sky
    final: { from: [-0.05, 1.05, 2.9], to: [-0.05, 1.45, 6.6], look: [0.05, 1.1, 0], lookTo: [0.05, 2.05, 0], fov: 42 },
  };

  // ------------------------------------------------------------ helpers
  const ORDER = sched.beats.map((b) => b.shot);
  const idx = (shot) => ORDER.indexOf(shot);
  const after = (beat, shot) => beat.index >= idx(shot);
  const face = (ch, expr, blink, talk) => ch.face && ch.face.set({ expr, blink, talk });
  const withIdle = (p, id, k = 1) => addPose(p, { head: [(id.drift[0] + id.nod) * k, id.drift[1] * 0.6 * k, id.drift[2] * 0.6 * k], torso: [id.breathe * 2, 0, 0], bob: id.breathe * 0.5 });

  // fixed solves (cached by key): Clay covering his crack, Jesus' finger on the thumbprint, ...
  function coverCrack(p) {
    place(clay, ...SEATS.clay); clay.pose(p); clay.root.updateMatrixWorld(true);
    const { c, n } = crack();
    // the arm hangs from the chest, like the crack, so one solve holds for any torso pose
    return reach(clay, p, 'R', [c.x + n.x * 0.045, c.y + 0.0, c.z + n.z * 0.045], { key: 'cover', tip: 0.05, guess: [-0.9, 0.2, 0.4, -1.4, 0] });
  }

  // the thumbprint on Clay's left upper arm, with the arm turned out (cached)
  let spot = null;
  function printSpot() {
    if (!spot) {
      place(clay, ...SEATS.clay); clay.pose({ ...RELAX, ...SIT.clay, torso: [0.1, 0, 0], ...PRINT_ARM }); clay.root.updateMatrixWorld(true);
      const pr = clay.extras.prints[1];
      spot = { w: pr.getWorldPosition(new THREE.Vector3()), n: new THREE.Vector3(0, 0, 1).applyQuaternion(pr.getWorldQuaternion(new THREE.Quaternion())) };
    }
    return spot;
  }
  // close insert on the thumbprint: framed from where the print actually ends up
  let printShot = null;
  function shotFor(b) {
    if (b !== 'thumbprint') return SHOTS[b];
    if (!printShot) {
      const { w, n } = printSpot();
      // from behind the wall, in the gap between them: the print faces back this way
      const from = w.clone().add(new THREE.Vector3(0.26, 0.24, -0.78));
      printShot = { from: from.toArray(), look: [w.x + 0.01, w.y + 0.05, w.z], fov: 42, push: 0.12 };
    }
    return printShot;
  }

  // ------------------------------------------------------------ update
  function update(ctx) {
    const { t, beat, local, u } = ctx;
    const b = beat.shot;
    kit.shot(camera, shotFor(b), u);

    // light: afternoon until the twist, dusk by the time Clay answers her
    const dusk = ease.inOut(seg(t, B.neighborSits.start + 0.2, B.clayGlow.start + 1.0));
    set.setDusk(dusk);
    const glow = ease.inOut(seg(t, B.clayGlow.start + 0.75, B.clayGlow.start + 1.9));

    // ======================= CLAY
    {
      const talk = ctx.talk('CLAY'); const id = idle(clay, t, { seed: 3, talk: talk * 0.7 });
      place(clay, ...SEATS.clay);
      const rest = { ...RELAX, ...SIT.clay, torso: [0.05, 0, 0], shoulderL: [-0.1, 0, 0.18], shoulderR: [-0.1, 0, -0.18], elbowL: [-0.3, 0, 0], elbowR: [-0.3, 0, 0], head: [0.03, 0, 0] };
      let p = { ...rest }; let expr = 'neutral'; let cover = 0;
      if (b === 'two') {
        const k = ease.inOut(seg(local, 0.25, 0.75));
        p.shoulderR = [lerp(-0.1, -1.25, k), 0, lerp(-0.18, -0.35, k)]; p.elbowR = [lerp(-0.3, -0.2, k), 0, 0];
        p.head = [0.0, lerp(0.45, -0.15, ease.inOut(seg(local, 0.5, 1.0))), 0];
        p.shoulderR[0] += Math.sin(local * 5) * 0.05 * k;
        expr = 'determined';
      } else if (b === 'neighborPass' || b === 'sparrowLamb') {
        p.head = [0.05, -0.2, 0]; expr = 'worried';
      } else if (b === 'clayClose') {
        p.head = [lerp(0.1, 0.42, ease.inOut(seg(local, 0.3, 1.1))), 0.05, 0]; p.torso = [0.12, 0, 0];
        cover = ease.inOut(seg(local, 0.9, 1.5)); expr = 'determined';
      } else if (idx(b) >= idx('jesusClose') && idx(b) <= idx('jesusNod')) {
        p.torso = [0.1, 0, 0]; cover = 1; expr = 'sad';
        p.head = [0.15, 0.35, 0];
        if (b === 'thumbprint') {
          const k = ease.inOut(seg(local, 0.0, 0.5));
          p.shoulderL = mixPose({ a: p.shoulderL }, { a: PRINT_ARM.shoulderL }, k).a; p.elbowL = mixPose({ a: p.elbowL }, { a: PRINT_ARM.elbowL }, k).a;
          p.head = [0.42, 0.7, 0.1]; expr = local < 1.0 ? 'surprised' : 'worried';
        }
        if (b === 'jesusLow') { p.head = [-0.08, 0.45, 0]; expr = 'worried'; }
        if (b === 'clayDoubt') { p.torso = [0.14, 0.12, 0]; p.head = [0.02, 0.4, Math.sin(local * 6) * 0.05]; expr = 'worried'; }
        if (b === 'jesusNod') { p.head = [0.05, lerp(0.4, -0.3, ease.inOut(seg(local, 0.8, 1.6))), 0]; expr = 'worried'; }
      } else if (b === 'neighborSits') {
        cover = 1; p.torso = [0.08, 0, 0]; p.head = [0.05, lerp(-0.3, -0.7, ease.inOut(seg(local, 0.2, 1.2))), 0]; expr = local < 1.6 ? 'surprised' : 'sad';
      } else if (b === 'clayGlow') {
        cover = 1 - ease.inOut(seg(local, 0.35, 1.1));
        p.torso = [0.06, lerp(0, -0.38, ease.inOut(seg(local, 0.0, 1.0))), 0]; p.head = [0.12, -0.35, 0];
        expr = local < 1.2 ? 'sad' : 'calm';
      } else if (b === 'jesusWarm' || b === 'glowFaces') {
        p.torso = [0.02, -0.38, 0]; p.head = [0.05, -0.32, 0]; expr = b === 'glowFaces' ? 'happy' : 'calm';
      } else if (b === 'clayFinal') {
        const k = ease.inOut(seg(local, 0.1, 0.8));
        p.torso = [lerp(0.02, -0.06, k), lerp(-0.38, -0.05, k), 0]; p.head = [lerp(0.05, -0.08, k), lerp(-0.32, 0.0, k), 0]; expr = 'happy';
      } else if (b === 'final') {
        p.torso = [-0.04, 0, 0]; p.head = [-0.02, 0.18, 0.04]; expr = 'happy';
      }
      if (cover > 0) {
        const c = coverCrack({ ...p, shoulderR: undefined, elbowR: undefined, handR: undefined });
        p = mixPose(p, { ...p, shoulderR: c.shoulderR, elbowR: c.elbowR, handR: c.handR }, cover);
      }
      p = withIdle(p, id);
      clay.pose(p);
      face(clay, expr, id.blink, talk);
      clay.setGlow(glow);
      // the thumbprint reads a little deeper in its own close-up
      const pm = clay.extras.prints[1].children[0].children;
      pm[0].material.color.set(b === 'thumbprint' ? '#726e68' : '#86827c'); pm[1].material.color.set(b === 'thumbprint' ? '#a9a59f' : '#9b9791');
      clay.root.updateMatrixWorld(true);
      const { c, n } = crack();
      glowLight.position.copy(c).addScaledVector(n, 0.32); glowLight.position.y += 0.08;
      glowLight.intensity = glow * 0.65;
      halo.position.copy(c).addScaledVector(n, 0.03);
      halo.material.opacity = glow * 0.45;
      halo.scale.setScalar(0.2 + 0.025 * Math.sin(t * 2.4) * glow);
    }

    // ======================= JESUS
    {
      const talk = ctx.talk('JESUS'); const id = idle(jesus, t, { seed: 7, talk: talk * 0.5 });
      place(jesus, ...SEATS.jesus);
      let p = { ...RELAX, ...SIT.jesus, torso: [0.06, 0, 0], shoulderL: [-0.42, 0, 0.08], shoulderR: [-0.42, 0, -0.08], elbowL: [-0.6, 0, 0], elbowR: [-0.6, 0, 0], head: [0.1, -0.35, 0] };
      let expr = 'calm';
      if (b === 'two' || b === 'neighborPass' || b === 'sparrowLamb') { p.head = [0.12, -0.32, 0]; }
      else if (b === 'clayClose') { p.head = [0.25, -0.45, 0]; }
      else if (b === 'jesusClose') {
        p.head = [0.12, -0.5, 0.04];
        const g = ease.inOut(seg(local, 0.5, 1.2));
        p.shoulderR = [lerp(-0.42, -0.7, g), lerp(0, 0.25, g), lerp(-0.08, -0.2, g)]; p.elbowR = [lerp(-0.6, -1.25, g), 0, 0]; p.handR = [lerp(0, -0.6, g), 0, lerp(0, 0.4, g)];
      } else if (b === 'overShoulder') {
        p.head = [0.05, -0.12, 0];
        const g = ease.inOut(seg(local, 0.3, 0.9));
        p.shoulderR = [lerp(-0.42, -0.95, g), 0, lerp(-0.08, -0.25, g)]; p.elbowR = [lerp(-0.6, -0.35, g), 0, 0];
      } else if (b === 'thumbprint') {
        p.head = [0.35, -0.55, 0];
      } else if (b === 'jesusLow') {
        p.head = [0.12, -0.42, 0]; expr = 'happy';
        // cupped hands in front of the chest, turning slowly as if shaping clay
        const g = ease.inOut(seg(local, 0.3, 1.0)), w = Math.sin(local * 2.0) * 0.1 * g;
        p.shoulderL = [lerp(-0.42, -0.62, g), lerp(0, -0.2, g), lerp(0.08, -0.05, g)]; p.elbowL = [lerp(-0.6, -1.45, g) + w, 0, 0];
        p.shoulderR = [lerp(-0.42, -0.62, g), lerp(0, 0.2, g), lerp(-0.08, 0.05, g)]; p.elbowR = [lerp(-0.6, -1.45, g) - w, 0, 0];
        p.handL = [0, 0, lerp(0, -0.5, g)]; p.handR = [0, 0, lerp(0, 0.5, g)];
      } else if (b === 'clayDoubt') { p.head = [0.15, -0.5, 0]; }
      else if (b === 'jesusNod') {
        const nod = Math.sin(seg(local, 0.6, 1.3) * PI) * 0.22;
        p.head = [0.06 + nod, lerp(-0.45, -0.15, ease.inOut(seg(local, 0.3, 1.0))), 0]; expr = 'happy';
      } else if (b === 'neighborSits') { p.head = [0.08, -0.42, 0]; }
      else if (b === 'clayGlow' || b === 'jesusWarm' || b === 'glowFaces' || b === 'clayFinal') { p.head = [0.22, -0.42, 0]; expr = b === 'clayGlow' ? 'calm' : 'happy'; }
      else if (b === 'final') { p.head = [0.15, -0.38, 0]; expr = 'happy'; }
      // touches
      if (b === 'thumbprint') {
        const { w, n: nrm } = printSpot();
        const k = ease.inOut(seg(local, 0.25, 0.8));
        const r = reach(jesus, p, 'R', [w.x + nrm.x * 0.02, w.y + nrm.y * 0.02, w.z + nrm.z * 0.02], { key: 'print', tip: 0.1, guess: [-0.5, 0.3, -0.3, -0.8, 0] });
        p = mixPose(p, { ...p, shoulderR: r.shoulderR, elbowR: r.elbowR, handR: r.handR }, k);
      }
      if (b === 'final') {
        clay.root.updateMatrixWorld(true);
        const s = clay.bones.upperArmL.getWorldPosition(new THREE.Vector3());
        const r = reach(jesus, p, 'R', [s.x + 0.0, s.y + 0.06, s.z + 0.0], { key: 'shoulder', tip: 0.08, guess: [-0.5, 0.2, -0.4, -0.7, 0] });
        p = mixPose(p, { ...p, shoulderR: r.shoulderR, elbowR: r.elbowR, handR: r.handR }, ease.inOut(seg(local, 0.6, 1.6)));
      }
      p = withIdle(p, id, 0.6);
      jesus.pose(p);
      face(jesus, expr, id.blink, talk);
      if (jesus.extras.halo) jesus.extras.halo.rotation.z = 0;
    }

    // ======================= LAMB
    {
      const id = idle(lamb, t, { seed: 19 });
      const stand = { ...RELAX };
      let p = { ...stand }; let expr = 'neutral';
      if (beat.index < idx('glowFaces')) {
        place(lamb, LAMB_SPOT[0], LAMB_SPOT[1], -PI / 2);
        const pat = b === 'sparrowLamb' ? ease.inOut(seg(local, 1.8, 2.4)) : beat.index > idx('sparrowLamb') ? 1 : 0;
        p.head = [-0.1 * pat, 0, 0.22 * pat]; p.torso = [0, 0, 0.06 * pat];
        expr = pat > 0.5 ? 'joy' : 'happy';
      } else if (b === 'glowFaces') {
        const w = seg(local, 0.6, 2.3), s = ease.inOut(seg(local, 2.2, 2.8));
        const x = lerp(1.15, LAMB_FEET[0], ease.out(w)), z = lerp(1.25, LAMB_FEET[1], ease.out(w));
        place(lamb, x, z, lerp(-2.3, -0.3, ease.inOut(seg(local, 2.0, 2.6))));
        p = mixPose(addPose(stand, walkPose(w * 9, 0.8 * (1 - ease.inOut(seg(w, 0.8, 1))))), { ...RELAX, ...SIT.lamb, torso: [-0.1, 0, 0], head: [-0.2, 0.2, 0] }, s);
        expr = 'happy';
      } else {
        place(lamb, LAMB_FEET[0], LAMB_FEET[1], -0.3);
        p = { ...RELAX, ...SIT.lamb, torso: [-0.1, 0, 0], head: [-0.2, 0.2, 0.05] }; expr = 'happy';
      }
      lamb.pose(withIdle(p, id));
      face(lamb, expr, id.blink, 0);
    }

    // ======================= NEIGHBOR
    {
      const talk = ctx.talk('NEIGHBOR'); const id = idle(nb, t, { seed: 11, talk: talk * 0.6 });
      const stand = { ...RELAX, head: [0.0, 0, 0] };
      let p = { ...stand }; let expr = 'happy';
      if (beat.index < idx('neighborPass')) { place(nb, -3.4, NB_SPOT[1], PI / 2); }
      else if (b === 'neighborPass') {
        const w = seg(local, 0.0, beat.dur - 0.15); // brisk, settling at the end
        const x = lerp(-2.9, NB_SPOT[0], ease.out(w));
        place(nb, x, NB_SPOT[1], PI / 2);
        const amp = 1 - ease.inOut(seg(w, 0.78, 1));
        p = addPose(stand, walkPose((x + 2.9) / 0.62 * PI, amp));
        p.head = [-0.06, 0, 0]; p.torso = [-0.02, 0, 0]; expr = 'happy';
      } else if (beat.index < idx('neighborSits')) {
        place(nb, NB_SPOT[0], NB_SPOT[1], PI / 2);
        p.head = [0.32, 0, 0.05]; expr = 'happy';
        nb.root.updateMatrixWorld(true); lamb.root.updateMatrixWorld(true);
        const lh = lamb.bones.head.getWorldPosition(new THREE.Vector3());
        const r = reach(nb, p, 'L', [lh.x - 0.03, lh.y + 0.13, lh.z + 0.0], { key: 'pat', tip: 0.07, guess: [-1.0, 0, 0.2, -0.5, 0] });
        const k = b === 'sparrowLamb' ? ease.inOut(seg(local, 1.6, 2.1)) : 1;
        const pat = Math.sin(t * 7) * 0.05 * k;
        p = mixPose(p, { ...p, shoulderL: [r.shoulderL[0] + pat, r.shoulderL[1], r.shoulderL[2]], elbowL: r.elbowL, handL: r.handL }, k);
      } else if (b === 'neighborSits') {
        const walkK = seg(local, 0.0, 0.75), sitK = ease.inOut(seg(local, 0.7, 1.2));
        const x = lerp(-1.95, SEATS.nb[0], ease.out(walkK));
        const z = lerp(lerp(0.95, 0.58, ease.out(walkK)), SEATS.nb[1], sitK);
        const yaw = lerp(PI / 2, SEATS.nb[2], ease.inOut(seg(local, 0.45, 0.95)));
        place(nb, x, z, yaw);
        const walk = addPose(stand, walkPose((x + 1.95) / 0.55 * PI, 1 - walkK));
        const sat = { ...RELAX, ...SIT.nb, torso: [0.34, 0, 0], head: [0.5, 0.08, 0], shoulderL: [-0.35, 0, 0.1], elbowL: [-0.9, 0, 0] };
        sat.drop += Math.sin(seg(local, 1.1, 1.45) * PI) * 0.025; // lands heavily
        p = mixPose(walk, sat, sitK);
        expr = local < 0.8 ? 'worried' : 'sad';
        const fk = ease.inOut(seg(local, 1.3, 1.9)) * (1 - ease.inOut(seg(local, beat.dur - 0.5, beat.dur + 0.4)));
        if (fk > 0) {
          place(nb, ...SEATS.nb);
          const fp = { ...p, ...sat };
          nb.pose(fp); nb.root.updateMatrixWorld(true);
          const hd = nb.bones.head.localToWorld(new THREE.Vector3(-0.02, (nb.faceY - nb.skel.joints.head.pos[1]) + 0.025, 0.11)); // over her eyes
          const r = reach(nb, fp, 'R', [hd.x, hd.y, hd.z], { key: 'forehead', tip: 0.06, guess: [-1.6, 0.4, -0.3, -1.9, 0] });
          p = mixPose(p, { ...p, shoulderR: r.shoulderR, elbowR: r.elbowR, handR: r.handR }, fk);
          place(nb, x, z, yaw);
        }
      } else {
        place(nb, ...SEATS.nb);
        p = { ...RELAX, ...SIT.nb, torso: [0.28, 0, 0], head: [0.3, 0.2, 0], shoulderL: [-0.35, 0, 0.1], elbowL: [-0.9, 0, 0], shoulderR: [-0.35, 0, -0.1], elbowR: [-0.9, 0, 0] };
        expr = 'sad';
        if (b === 'clayGlow') { const k = ease.inOut(seg(local, 0.6, 1.6)); p.head = [lerp(0.35, 0.12, k), lerp(0.05, 0.55, k), 0]; p.torso = [lerp(0.3, 0.2, k), 0, 0]; expr = local > 1.4 ? 'surprised' : 'sad'; }
        if (b === 'jesusWarm') { p.head = [0.1, 0.55, 0]; p.torso = [0.18, 0, 0]; expr = 'calm'; }
        if (idx(b) >= idx('glowFaces')) {
          const k = b === 'glowFaces' ? ease.inOut(seg(local, 0.4, 1.4)) : 1;
          p.torso = [lerp(0.18, 0.04, k), 0, 0]; p.head = [lerp(0.1, -0.02, k), lerp(0.55, 0.35, k), 0]; expr = k > 0.5 ? 'happy' : 'calm';
          if (b === 'final') p.head = [-0.03, 0.25, 0.03];
        }
      }
      p = withIdle(p, id, 0.8);
      nb.pose(p);
      face(nb, expr, id.blink, talk);
    }

    // ======================= SPARROW
    {
      const id = idle(sparrow, t, { seed: 23 });
      let p = { ...RELAX }; let expr = 'happy'; let talk = 0;
      if (beat.index < idx('glowFaces')) {
        sparrow.root.position.set(LAMP.perch[0], LAMP.perch[1] + 0.012, LAMP.perch[2]); sparrow.root.rotation.y = -0.35;
        if (b === 'sparrowLamb') {
          const sing = 1 - seg(local, 1.9, 2.2);
          talk = sing * (0.5 + 0.5 * Math.sin(t * 17)) * (0.6 + 0.4 * Math.sin(t * 5.3));
          p.head = [-0.35 * sing, Math.sin(t * 3) * 0.2, 0];
          expr = sing > 0.5 ? 'joy' : 'happy';
        }
      } else if (b === 'glowFaces') {
        const f = seg(local, 0.15, 1.0);
        const from = new THREE.Vector3(1.1, 1.8, 1.0), to = new THREE.Vector3(...SPARROW_WALL);
        const pos = from.clone().lerp(to, ease.inOut(f)); pos.y += Math.sin(f * PI) * 0.25;
        sparrow.root.position.copy(pos); sparrow.root.rotation.y = lerp(-1.4, -0.3, f);
        const flap = f < 1 ? Math.sin(t * 38) * 0.9 + 0.6 : 0;
        p.shoulderL = [0, 0, 0.2 + flap]; p.shoulderR = [0, 0, -0.2 - flap];
        p.head = [-0.1, 0.3, 0];
      } else {
        sparrow.root.position.set(...SPARROW_WALL); sparrow.root.rotation.y = -0.3;
        p.head = [0.05, -0.2 + Math.sin(t * 0.8) * 0.1, 0];
      }
      sparrow.pose(withIdle(p, id));
      face(sparrow, expr, id.blink, talk);
    }
  }

  // mascot for the "Follow for more" pill: Jesus waving
  function mascot() {
    const m = CAST.jesus({ style: 'studio' });
    m.root.rotation.y = -0.25;
    return {
      root: m.root,
      update(t, k) {
        const wave = Math.sin(k * 11) * 0.35;
        m.pose({ ...RELAX, shoulderR: [0, 0, -2.55], elbowR: [0, 0, -0.35 + wave], shoulderL: [0, 0, 0.12], head: [0, -0.15, 0.05 * Math.sin(k * 5)] });
        m.face.set({ expr: 'happy', blink: 0, talk: 0 });
      },
    };
  }

  // screen anchors for tools/thumb.mjs
  const points = () => ({ crack: crack().c.clone().addScaledVector(crack().n, 0.03) });

  return { scene, update, mascot, points };
}
