// "JUST LOST" — episode 2: picture (revision 2: the barn).
// Script and voice lines live in script.js (shared with tools/tts.mjs). This
// file builds the farmyard at dusk (engine/sets/farm.js) and the field west of
// it at night (engine/sets/field.js), places the cast and the flock, and
// animates the shots described in story.md.
// Framing rule (the user's note): everyone on screen is seen whole, head to
// feet, and clear of the captions; tools/framing.mjs checks every shot.
import * as THREE from 'three';
import { CAST } from '../../engine/cast/index.js';
import { makeSheep } from '../../engine/cast/sheep.js';
import { buildFarm, SEAT, LAMP, FLOCK, NEST } from '../../engine/sets/farm.js';
import { buildField, BUSH } from '../../engine/sets/field.js';
import { makeLantern } from '../../engine/props.js';
import { RELAX, sitPose, walkPose, reach } from '../../engine/rig.js';
import { script as base } from './script.js';

export const script = {
  ...base,
  render: { w: 1080, h: 1920, out: [1080, 1920], msaa: 4, aces: true, softShadows: true, mascotScale: 3, exposure: 1.0 },
  post: { vignette: 0.3, desat: 0.06, contrast: 1.0, saturation: 1.08, grain: 0.016 },
};

const PI = Math.PI;
const V = (...a) => new THREE.Vector3(...a);
const yawTo = (from, to) => Math.atan2(to[0] - from[0], to[1] - from[1]);
const wrapA = (a) => ((a + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export function build({ kit, chars, camera, sched, renderer }) {
  const { ease, seg, lerp } = kit;
  const { addPose, mixPose, idle } = chars;
  const scene = new THREE.Scene();
  const set = buildFarm(scene, { seed: 7 });
  const field = buildField(scene, { seed: 21 });

  const mk = (id, o = {}) => { const ch = CAST[id]({ style: 'studio', ...o }); scene.add(ch.root); return ch; };
  const clay = mk('clay'), jesus = mk('jesus'), nb = mk('neighbor'), lamb = mk('lamb'), sparrow = mk('sparrow', { scale: 0.55 });
  // "the little one": the story's upright Lamb, a little smaller so it fits in His arms
  const LS = 0.82; lamb.root.scale.setScalar(LS);
  // the other nine: ordinary four-legged lambs
  const flock = FLOCK.map(([x, z, yaw], i) => {
    const s = makeSheep({ seed: 40 + i, scale: 0.8 + ((i * 7) % 4) * 0.04 });
    s.home = { x, z, yaw }; s.ph = i * 1.37; s.root.position.set(x, 0.015, z); s.root.rotation.y = yaw;
    scene.add(s.root); return s;
  });
  const place = (ch, x, z, yaw = 0, y = 0) => { ch.root.position.set(x, y, z); ch.root.rotation.y = yaw; };
  const lantern = makeLantern({ light: 2.6, distance: 6.5 }); scene.add(lantern.root);
  // soft cool fill from just above the camera, so faces read at night
  const fill = new THREE.DirectionalLight('#aab9ff', 0); scene.add(fill, fill.target);
  const _dir = new THREE.Vector3();

  const B = Object.fromEntries(sched.beats.map((b) => [b.shot, b]));
  const ORDER = sched.beats.map((b) => b.shot);
  const idx = (shot) => ORDER.indexOf(shot);
  const FIELD0 = idx('fieldNight'), HOME = idx('home');
  const lineOf = (shot) => sched.lines.find((l) => l.beat === idx(shot));

  const face = (ch, expr, blink, talk) => ch.face && ch.face.set({ expr, blink, talk });
  const withIdle = (p, id, k = 1) => addPose(p, { head: [(id.drift[0] + id.nod) * k, id.drift[1] * 0.6 * k, id.drift[2] * 0.6 * k], torso: [id.breathe * 2, 0, 0], bob: id.breathe * 0.5 });
  const J = (ch, n) => ch.skel.joints[n].pos;

  // one knee down (the right), the other foot planted; drop computed from the legs
  function kneelPose(ch) {
    const hipY = J(ch, 'upLegL')[1], kneeY = J(ch, 'legL')[1];
    const Lt = hipY - kneeY;
    return { hipR: [-0.25, 0, -0.06], kneeR: [1.75, 0, 0], footR: [0.4, 0, 0], hipL: [-1.62, 0, 0.12], kneeL: [1.62, 0, 0], footL: [0, 0, 0], drop: hipY - (Lt * Math.cos(0.25) + 0.045), torso: [0.18, 0, 0] };
  }
  const _a = new THREE.Vector3(), _b = new THREE.Vector3();
  function grip(ch, side, d = 0.055) {
    ch.root.updateMatrixWorld(true);
    ch.bones['hand' + side].getWorldPosition(_a); ch.bones['foreArm' + side].getWorldPosition(_b);
    return _a.clone().add(_a.clone().sub(_b).normalize().multiplyScalar(d));
  }

  // ------------------------------------------------------------------ places
  // the yard at dusk: Clay on the wall, Jesus by it, the Neighbor at the barn door
  const Y = { clay: [0.55, -0.02], clayStand: [0.85, 0.85], jesus: [1.55, 0.6], nb: [-1.05, -0.2], nb2: [-0.6, 0.2] };
  const SIT_CLAY = sitPose(clay, SEAT);
  const SIT_JESUS = sitPose(jesus, SEAT);
  // the three she counts: "seven" (middle left), "eight" (middle), "nine" (front right)
  const COUNT = [3, 4, 2];
  // the field (night)
  const F = {
    jesusCall: [-15.7, -0.75], clayCall: [-15.1, -1.3],
    jesusApproach: [[-16.4, -1.1], [-16.9, -1.35]], clayPoint: [-16.25, -0.78],
    jesusKneel: [-17.52, -1.62], lanternGround: [-17.2, -1.12], clayWatch: [-16.55, -0.95],
  };
  // walking home: Jesus heads east (+x) toward the gate, Clay on His right (+z)
  const HOMEWARD = { from: [-15.6, -0.75], speed: 0.62, clayOff: [-0.05, 0.72] };
  // home at the barn (night): the Neighbor kneels in front of the door, facing us;
  // the Lamb runs into her arms with its back to the camera
  const H = { jesus: [-1.25, 0.3], clay: [-1.8, 0.48], nb: [-2.55, 0.5], lambDrop: [-1.95, 0.8], lambHug: [-2.5, 0.86] };
  // the quiet ending: the Lamb asleep in its spot, the Neighbor behind it; Jesus and Clay on the wall
  const END = { lamb: [NEST[0], NEST[1] + 0.1], nb: [NEST[0] + 0.05, NEST[1] - 0.6], clay: [0.55, -0.02], jesus: [1.22, -0.02] };

  // ------------------------------------------------------------------ shots
  // every shot is wide enough for whole figures; the hook title covers the top
  // ~40% of the first two shots, the captions the band at ~75-84% of the height
  const SHOTS = {
    count: { from: [-1.55, 2.2, 6.6], look: [-2.45, 0.95, -1.4], fov: 52, push: 0.04 },
    nine: { from: [1.3, 1.9, 7.6], look: [0.9, 1.3, -0.2], fov: 52, push: 0.03 },
    jesusLantern: { from: [-0.3, 1.25, 5.2], look: [1.15, 0.75, 0.2], fov: 46, push: 0.04 },
    clayWorried: { from: [-0.9, 1.25, 4.9], look: [1.1, 0.6, 0.55], fov: 44, push: 0.04 },
    clayGroup: { from: [4.4, 1.75, 6.6], look: [-1.0, 0.75, -0.6], fov: 52, push: 0.03 },
    jesusClose: { from: [-0.5, 1.3, 5.0], look: [1.25, 0.65, 0.55], fov: 44, push: 0.04 },
    // from the west end of the path: Jesus walks toward us, Clay calls after Him
    gate: { from: [-8.2, 1.45, 3.6], look: [-1.0, 0.8, 0.7], fov: 46, push: 0.03 },
    fieldNight: { from: [-11.8, 1.7, 3.5], look: [-15.35, 0.75, -1.0], fov: 50, push: 0.04 },
    thorns: { from: [-14.4, 1.6, 3.4], look: [-17.2, 0.55, -1.3], fov: 48, push: 0.04 },
    jesusKneels: { from: [-17.1, 1.35, 3.6], look: [-17.35, 0.5, -1.4], fov: 48, push: 0.08 },
    clayPuzzled: { from: [-20.1, 1.4, 2.6], look: [-17.45, 0.55, -1.25], fov: 50, push: 0.05 },
    carry: { from: [-14.0, 1.6, 2.4], look: [-17.1, 0.62, -1.45], lookTo: [-17.1, 0.72, -1.45], push: 0.05, fov: 48, ease: (x) => ease.inOut(Math.min(1, x / 0.5)) },
    // walkHome .. twoShotWalk follow the walkers: computed in shotFor()
    home: { from: [-2.25, 1.6, 6.8], look: [-2.1, 0.85, -0.6], fov: 54, push: 0.03 },
    final: { from: [-1.0, 1.4, 5.6], look: [-2.4, 0.8, 0.0], fov: 52, push: 0.03 },
    settle: { from: [-2.4, 1.55, 3.2], look: [-2.85, 0.3, -2.4], fov: 56, push: 0.06 },
    goodnight: { from: [2.0, 1.6, 7.6], look: [-0.95, 0.85, -0.2], fov: 54, push: 0.03 },
    stars: { from: [1.7, 1.1, 6.4], look: [1.7, 1.45, 0.0], fov: 52, push: 0.03 },
    // pulls back and up: they stay whole in the lower half, the verse and the quote sit in the sky
    sky: { from: [0.75, 1.2, 6.3], to: [0.45, 1.5, 8.6], look: [0.75, 1.45, 0.0], lookTo: [0.45, 2.6, 0.0], fov: 52, fovTo: 50 },
  };

  // ------------------------------------------------------------------ walking home
  function homeDist(t) {
    const t0 = B.walkHome.start, V0 = HOMEWARD.speed;
    const s0 = B.jesusDown.start + 0.4, s1 = B.jesusDown.start + 1.5; // slow down
    const g0 = B.twoShotWalk.start + 1.2, g1 = B.twoShotWalk.start + 1.9; // walk on
    const v = (x) => x < s0 ? V0 : x < s1 ? V0 * (1 - ease.inOut((x - s0) / (s1 - s0))) : x < g0 ? 0 : x < g1 ? V0 * ease.inOut((x - g0) / (g1 - g0)) : V0;
    let d = 0; for (let x = t0; x < t; x += 0.01) d += v(x) * Math.min(0.01, t - x);
    return { d, v: v(t) / V0 };
  }
  const homePos = (t) => { const { d, v } = homeDist(Math.max(t, B.walkHome.start)); return { j: [HOMEWARD.from[0] + d, HOMEWARD.from[1] + d * 0.12], d, v }; };

  function shotFor(beat, t) {
    const b = beat.shot;
    if (SHOTS[b]) return SHOTS[b];
    const { j } = homePos(t); const [x, z] = j;
    // ahead of them on Clay's side, looking back: they walk toward us
    if (b === 'walkHome') return { from: [x + 4.2, 1.4, z + 2.9], look: [x + 0.1, 0.75, z + 0.45], fov: 46 };
    // Clay's side, a little low: Jesus answers him, the Lamb in His arms
    if (b === 'jesusDown') return { from: [x + 2.9, 1.05, z + 3.4], look: [x + 0.05, 0.75, z + 0.3], fov: 48 };
    if (b === 'clayStops') return { from: [x + 3.0, 1.2, z + 3.1], look: [x + 0.05, 0.7, z + 0.45], fov: 46 };
    if (b === 'twoShotWalk') return { from: [x + 4.2, 1.35, z + 1.7], look: [x - 0.1, 0.75, z + 0.35], fov: 46 };
    return SHOTS.home;
  }

  // ------------------------------------------------------------------ carrying the Lamb
  const CARRY = { off: [0.16, -0.32, 0.29], yaw: -0.55 };
  const LAMB_CARRIED = { ...RELAX, hipL: [-1.35, 0, 0.32], hipR: [-1.35, 0, -0.28], kneeL: [1.15, 0, 0], kneeR: [1.25, 0, 0], torso: [-0.08, 0, 0], head: [0.05, 0.25, 0.05] };
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
  function carryLamb() {
    jesus.root.updateMatrixWorld(true);
    jesus.bones.chest.updateWorldMatrix(true, false);
    _m.copy(jesus.bones.chest.matrixWorld); _m.decompose(_p, _q, _s);
    const pos = V(...CARRY.off).applyQuaternion(jesus.root.quaternion).add(_p);
    lamb.root.position.set(pos.x, pos.y - J(lamb, 'hips')[1] * LS, pos.z);
    lamb.root.rotation.y = jesus.root.rotation.y + CARRY.yaw;
  }
  function carryArms(p) {
    lamb.pose(LAMB_CARRIED); lamb.root.updateMatrixWorld(true);
    const knee = lamb.bones.legL.getWorldPosition(V()), hip = lamb.bones.upLegL.getWorldPosition(V());
    const under = knee.clone().lerp(hip, 0.45); under.y -= 0.07;
    const back = lamb.bones.chest.localToWorld(V(-0.05, 0.0, -0.17));
    const l = reach(jesus, p, 'L', under.toArray(), { key: 'carryL', tip: 0.06, guess: [-0.9, 0.3, 0.3, -1.4, 0] });
    const r = reach(jesus, p, 'R', back.toArray(), { key: 'carryR', tip: 0.07, guess: [-1.0, 0.5, -0.4, -1.4, 0] });
    return { ...p, shoulderL: l.shoulderL, elbowL: l.elbowL, handL: l.handL, shoulderR: r.shoulderR, elbowR: r.elbowR, handR: r.handR };
  }
  const LAMB_SITTING = { ...RELAX, ...sitPose(lamb, 0.05 / LS, { spread: 0.12 }), torso: [0.12, 0, 0], shoulderL: [-0.4, 0, 0.3], shoulderR: [-0.4, 0, -0.3], elbowL: [-0.9, 0, 0], elbowR: [-0.9, 0, 0] };
  const LAMB_YAW = yawTo(BUSH.lamb, F.jesusKneel);
  function lambAtBush(extra = {}) { place(lamb, BUSH.lamb[0], BUSH.lamb[1], LAMB_YAW); lamb.pose({ ...LAMB_SITTING, ...extra }); lamb.root.updateMatrixWorld(true); }
  const NB_KNEEL = () => ({ ...RELAX, head: [0.1, 0, 0], ...kneelPose(nb), torso: [0.12, 0, 0], shoulderL: [-0.7, 0.3, 0.55], elbowL: [-0.4, 0, 0], shoulderR: [-0.7, -0.3, -0.55], elbowR: [-0.4, 0, 0] });
  function nbHomeBase() { place(nb, H.nb[0], H.nb[1], yawTo(H.nb, H.lambHug)); const p = NB_KNEEL(); nb.pose(p); nb.root.updateMatrixWorld(true); return p; }
  function lambHugsJesus(p) {
    lamb.root.updateMatrixWorld(true); jesus.root.updateMatrixWorld(true);
    const neck = jesus.bones.neck.localToWorld(V(-0.06, 0.04, -0.03));
    const r = reach(lamb, p, 'R', neck.toArray(), { key: 'hugJ', tip: 0.05, guess: [-1.3, 0.3, -0.5, -1.0, 0] });
    return { ...p, shoulderR: r.shoulderR, elbowR: r.elbowR, handR: r.handR, shoulderL: [-0.6, 0, 0.35], elbowL: [-0.9, 0, 0] };
  }

  // ------------------------------------------------------------------ the flock
  // head yaw (local) toward a world point, limited to what a neck can do
  function lookAt(s, [x, z], lim = 1.0) {
    return clamp(wrapA(Math.atan2(x - s.root.position.x, z - s.root.position.z) - s.root.rotation.y), -lim, lim);
  }
  function flockUpdate(t, beat, local) {
    const b = beat.shot;
    const visible = beat.index < FIELD0 || beat.index >= HOME;
    for (const [i, s] of flock.entries()) {
      s.root.visible = visible; if (!visible) continue;
      const { x, z, yaw } = s.home;
      s.root.position.set(x, 0.015, z); s.root.rotation.y = yaw;
      const ph = s.ph;
      // blinks every ~3-4 s
      const period = 3.1 + (i % 4) * 0.37, blink = ((t + ph) % period) < 0.13 ? 1 : 0;
      const p = { t, blink, earUp: 0.35, headYaw: Math.sin(t * 0.35 + ph) * 0.3, headPitch: 0.05 + Math.sin(t * 0.27 + ph * 2) * 0.08, tail: 0 };
      // some graze now and then (yard at dusk)
      const graze = Math.max(0, Math.sin(t * 0.21 + ph * 1.7) - 0.35) / 0.65;
      if (beat.index < FIELD0) {
        const g = ease.inOut(clamp(graze * 1.6, 0, 1));
        p.headPitch = lerp(p.headPitch, 1.05, g); p.neckUp = -0.65 * g; p.earFlick = Math.max(0, Math.sin(t * 2.3 + ph * 5) - 0.92) * 10;
        if (b === 'count') {
          // each looks up at the Neighbor as she counts it
          const k = COUNT.indexOf(i);
          if (k >= 0) {
            const l = lineOf('count'), at = l.start + l.dur * [0.04, 0.4, 0.74][k] - beat.start;
            const up = ease.inOut(seg(local, at - 0.1, at + 0.3));
            p.headPitch = lerp(p.headPitch, -0.15, up); p.neckUp = lerp(p.neckUp || 0, 0.15, up);
            p.headYaw = lerp(p.headYaw, lookAt(s, Y.nb), up); p.earUp = lerp(0.35, 0.8, up);
          }
        }
        if (b === 'nine' || b === 'clayGroup') {
          // all eyes on the Neighbor and Clay
          const k = ease.inOut(seg(local, 0.3 + (i % 3) * 0.15, 1.0 + (i % 3) * 0.15));
          p.headPitch = lerp(p.headPitch, -0.05, k); p.neckUp = lerp(p.neckUp || 0, 0.1, k);
          p.headYaw = lerp(p.headYaw, lookAt(s, b === 'nine' ? Y.nb : Y.clayStand), k);
        }
      } else if (b === 'home' || b === 'final') {
        // the little one is back: they look, some hop, tails wag
        const k = b === 'home' ? ease.inOut(seg(local, 0.6 + (i % 4) * 0.12, 1.2 + (i % 4) * 0.12)) : 1;
        p.headYaw = lerp(p.headYaw, lookAt(s, H.lambHug, 1.1), k); p.headPitch = lerp(p.headPitch, -0.12, k);
        p.earUp = lerp(0.35, 0.85, k); p.tail = k;
        if (i % 3 === 1) p.bob = k * Math.max(0, Math.sin(t * 7.5 + ph)) * 0.07 * (b === 'home' ? 1 : 0.4);
      } else {
        // the quiet ending: one by one they fold down into the straw and close their eyes
        const t0 = b === 'settle' ? beat.start : B.settle.start;
        const lie = ease.inOut(seg(t - t0, 1.2 + i * 0.55, 2.6 + i * 0.55));
        p.lie = lie; p.headPitch = lerp(p.headPitch, 0.35, lie); p.neckUp = lerp(0, -0.25, lie); p.earUp = lerp(0.35, 0.0, lie);
        p.headYaw *= 1 - lie * 0.7;
        const sleep = seg(t - t0, 2.8 + i * 0.55, 3.4 + i * 0.55);
        p.blink = Math.max(p.blink, sleep);
      }
      s.pose(p);
    }
  }

  // ------------------------------------------------------------------ update
  function update(ctx) {
    const { t, beat, local, u } = ctx;
    const b = beat.shot;
    const night = beat.index >= FIELD0;
    const fieldNow = beat.index >= FIELD0 && beat.index < HOME;
    const ending = beat.index > idx('final');

    kit.shot(camera, shotFor(beat, t), u);
    set.setShadowFocus(...(fieldNow ? [-16.6, -1.0] : b === 'settle' ? [-2.8, -2.4] : (b === 'stars' || b === 'sky' || b === 'goodnight') ? [0.6, 0.2] : beat.index >= HOME ? [-1.8, 0.2] : [-0.4, 0.1]));
    set.setDusk(night ? 2 : lerp(0.82, 1.0, seg(t, 0, B.gate.end)));
    // the Neighbor shuts the barn for the night after her goodnight
    const shut = b === 'stars' || b === 'sky';
    set.doors[0].rotation.y = shut ? 0 : -3.0; set.doors[1].rotation.y = shut ? 0 : 3.0;
    if (shut) set.barnLight.intensity = 1.2;
    renderer.toneMappingExposure = night ? 1.2 : 1.0;
    camera.getWorldDirection(_dir);
    fill.position.copy(camera.position).add(V(0, 0.6, 0));
    fill.target.position.copy(camera.position).addScaledVector(_dir, 4);
    fill.intensity = night ? 0.6 : 0.15;
    field.flies.userData.on = fieldNow || ending ? 1 : 0;
    field.setTangle(beat.index < idx('jesusKneels') ? 0 : b === 'jesusKneels' ? ease.inOut(seg(local, 0.35, 1.3)) : 1);
    flockUpdate(t, beat, local);

    // ======================= JESUS
    let jesusP;
    {
      const talk = ctx.talk('JESUS'); const id = idle(jesus, t, { seed: 7, talk: talk * 0.5 });
      const stand = { ...RELAX, torso: [0.02, 0, 0], head: [0.04, 0, 0] };
      const LANTERN_SIDE = { shoulderL: [0.02, 0, 0.13], elbowL: [-0.32, 0, 0], handL: [0, 0, 0] };
      const LANTERN_UP = { shoulderL: [-0.95, 0.1, 0.22], elbowL: [-0.75, 0, 0], handL: [0.2, 0, 0] };
      const LANTERN_HIGH = { shoulderL: [-2.0, 0.1, 0.32], elbowL: [-0.25, 0, 0], handL: [0.3, 0, 0] };
      let p = { ...stand, ...LANTERN_SIDE }; let expr = 'calm'; let holds = 'lantern'; let carrying = false;
      jesus.root.visible = true;
      if (beat.index <= idx('jesusClose')) {
        place(jesus, Y.jesus[0], Y.jesus[1], yawTo(Y.jesus, Y.nb) + 0.35);
        p.head = [0.08, -0.05, 0];
        if (b === 'count') { p.head = [0.08, -0.25, 0]; }
        if (b === 'nine') { p.head = [0.1, -0.35, 0]; expr = 'calm'; }
        if (b === 'jesusLantern') {
          const k = ease.inOut(seg(local, 0.3, 1.1));
          p = mixPose(p, { ...p, ...LANTERN_UP }, k);
          // looks out toward the field (west), then back to them
          const look = ease.inOut(seg(local, 2.2, 3.0)) * (1 - ease.inOut(seg(local, 4.0, 4.7)));
          p.head = [0.02, lerp(0.1, -0.55, look), 0]; p.torso = [0.02, lerp(0, -0.25, look), 0];
          expr = look > 0.5 ? 'determined' : 'calm';
        }
        if (b === 'clayWorried' || b === 'clayGroup') { p = { ...p, ...LANTERN_UP }; jesus.root.rotation.y = yawTo(Y.jesus, Y.clayStand); p.head = [0.18, 0.0, 0]; expr = 'calm'; }
        if (b === 'jesusClose') {
          p = { ...p, ...LANTERN_UP }; jesus.root.rotation.y = yawTo(Y.jesus, Y.clayStand); p.head = [0.2, 0.0, 0.04]; expr = 'happy';
          // turns to go at the end of the line
          const turn = ease.inOut(seg(local, beat.dur - 0.6, beat.dur));
          jesus.root.rotation.y = lerp(jesus.root.rotation.y, -PI / 2, turn);
        }
      } else if (b === 'gate') {
        const w = local / beat.dur, x = lerp(1.2, -2.9, w);
        place(jesus, x, lerp(0.75, 1.0, w), -PI / 2 - 0.05);
        p = addPose(stand, walkPose((1.2 - x) / 0.62 * PI, 0.85)); p = { ...p, ...LANTERN_UP };
        p.head = [0.05, 0.1, 0]; expr = 'determined';
      } else if (b === 'fieldNight') {
        const w = ease.out(seg(local, 0, 1.2));
        const x = lerp(F.jesusCall[0] + 0.8, F.jesusCall[0], w), z = lerp(F.jesusCall[1] + 0.25, F.jesusCall[1], w);
        place(jesus, x, z, yawTo(F.jesusCall, BUSH.pos) + 0.35);
        p = addPose(stand, walkPose((F.jesusCall[0] + 0.8 - x) / 0.62 * PI, 0.8 * (1 - w)));
        const up = ease.inOut(seg(local, 0.9, 1.5));
        p = mixPose({ ...p, ...LANTERN_UP }, { ...p, ...LANTERN_HIGH }, up);
        p.head = [lerp(0.05, -0.1, up), lerp(0, -0.3, ease.inOut(seg(local, 1.8, 3.2))), 0];
        expr = 'determined';
      } else if (b === 'thorns') {
        const w = ease.inOut(seg(local, 0, beat.dur));
        const [a0, a1] = F.jesusApproach;
        const x = lerp(a0[0], a1[0], w), z = lerp(a0[1], a1[1], w);
        place(jesus, x, z, yawTo([x, z], BUSH.lamb));
        p = addPose(stand, walkPose((a0[0] - x) / 0.55 * PI, 0.55)); p = { ...p, ...LANTERN_UP };
        p.head = [0.22, 0, 0]; expr = local > 1.2 ? 'calm' : 'worried';
      } else if (b === 'jesusKneels' || b === 'clayPuzzled' || b === 'carry') {
        holds = null;
        place(jesus, F.jesusKneel[0], F.jesusKneel[1], yawTo(F.jesusKneel, BUSH.lamb));
        const kneel = { ...stand, ...kneelPose(jesus), head: [0.3, 0, 0], shoulderL: [-0.5, 0.2, 0.2], elbowL: [-0.9, 0, 0], shoulderR: [-0.5, -0.2, -0.2], elbowR: [-0.9, 0, 0] };
        p = kneel; expr = 'calm';
        if (b === 'jesusKneels') {
          jesus.root.updateMatrixWorld(true); lambAtBush();
          const pull = ease.inOut(seg(local, 0.2, 0.6)) * (1 - ease.inOut(seg(local, 1.3, 1.8)));
          const cane = field.tangle.localToWorld(V(0.32, 0.45, 0.22));
          const r = reach(jesus, kneel, 'R', cane.toArray(), { key: 'cane', tip: 0.06, guess: [-1.0, -0.2, -0.3, -0.6, 0] });
          p = mixPose(p, { ...p, shoulderR: r.shoulderR, elbowR: r.elbowR, handR: r.handR }, pull);
          const cheek = lamb.bones.head.localToWorld(V(0.12, 0.12, 0.12));
          const l = reach(jesus, kneel, 'L', cheek.toArray(), { key: 'cheek', tip: 0.05, guess: [-1.1, 0.3, 0.2, -0.7, 0] });
          p = mixPose(p, { ...p, shoulderL: l.shoulderL, elbowL: l.elbowL, handL: l.handL }, ease.inOut(seg(local, 1.4, 2.0)));
          p.head = [0.35, 0, 0.06]; expr = local > 1.6 ? 'happy' : 'calm';
        } else if (b === 'clayPuzzled') {
          lambAtBush();
          const cheek = lamb.bones.head.localToWorld(V(0.12, 0.12, 0.12));
          const l = reach(jesus, kneel, 'L', cheek.toArray(), { key: 'cheek', tip: 0.05, guess: [-1.1, 0.3, 0.2, -0.7, 0] });
          p = { ...p, shoulderL: l.shoulderL, elbowL: l.elbowL, handL: l.handL };
          p.head = [0.2, lerp(0, 0.9, ease.inOut(seg(local, 1.6, 2.3))), 0]; expr = 'happy';
        } else { // carry: scoops the Lamb up, stands and turns toward Clay
          const rise = ease.inOut(seg(local, 0.7, 1.7)), turn = ease.inOut(seg(local, 0.9, 2.1));
          jesus.root.rotation.y = lerp(jesus.root.rotation.y, yawTo(F.jesusKneel, F.clayWatch), turn);
          const standP = { ...stand, head: [0.2, lerp(0.35, 0.05, ease.inOut(seg(local, 3.0, 3.6))), 0.06], torso: [0.04, 0, 0] };
          p = mixPose(kneel, standP, rise);
          carrying = true; expr = local > 0.6 ? 'joy' : 'happy';
          if (local > 3.0) expr = 'happy';
        }
      } else if (beat.index >= idx('walkHome') && beat.index <= idx('twoShotWalk')) {
        holds = null; carrying = true;
        const { j, d, v } = homePos(t);
        place(jesus, j[0], j[1], PI / 2 - 0.12);
        p = addPose(stand, walkPose(d / 0.6 * PI, 0.75 * v));
        p.head = [0.12, -0.15, 0]; expr = 'calm';
        if (b === 'walkHome') p.head = [0.1, lerp(-0.1, -0.45, ease.inOut(seg(local, 2.4, 3.4))), 0];
        if (b === 'jesusDown') { p.head = [0.42, -0.6, 0.05]; expr = 'happy'; }
        if (b === 'clayStops') { p.head = [0.4, -0.65, 0.05]; expr = 'happy'; }
        if (b === 'twoShotWalk') { p.head = [0.35, -0.55, 0.05]; expr = 'happy'; }
      } else if (b === 'home' || b === 'final') {
        holds = null;
        place(jesus, H.jesus[0], H.jesus[1], -0.6);
        p = { ...stand }; expr = 'happy';
        carrying = b === 'home' && local < 0.55;
        if (b === 'home') p.head = [0.12, lerp(-0.6, 0.15, ease.inOut(seg(local, 1.0, 1.8))), 0];
        else p.head = [0.12, 0.25, 0.03];
      } else if (b === 'settle') {
        holds = null; jesus.root.visible = false; // outside, out of this shot
        place(jesus, 0.9, 1.6, 0);
      } else if (b === 'goodnight') {
        // walks with Clay from the barn door to the wall
        holds = null;
        const w = ease.inOut(seg(local, 0.6, beat.dur - 0.6));
        const x = lerp(-1.2, 0.95, w), z = lerp(0.9, 0.62, w);
        place(jesus, x, z, PI / 2 - 0.15 + lerp(0, -0.4, seg(local, beat.dur - 1.2, beat.dur)));
        p = addPose(stand, walkPose((x + 1.2) / 0.6 * PI, 0.7 * Math.sin(Math.min(1, w * 1.02) * PI) ** 0.4));
        p.head = [0.1, lerp(-0.6, -0.2, seg(local, 0.0, 1.5)), 0]; expr = 'happy';
        if (local < 1.5) p.head[1] = -0.9; // a last look back at the barn
      } else { // stars, sky: sitting on the wall beside Clay, under the stars
        holds = null;
        place(jesus, END.jesus[0], END.jesus[1], 0);
        p = { ...RELAX, ...SIT_JESUS, torso: [0.0, 0, 0], shoulderL: [-0.1, 0, 0.16], shoulderR: [-0.1, 0, -0.16], elbowL: [-0.35, 0, 0], elbowR: [-0.35, 0, 0] };
        const tt = b === 'stars' ? local : B.stars.dur + local;
        // points up at the stars for Clay, then rests His hand
        const pt = ease.inOut(seg(tt, 1.6, 2.4)) * (1 - ease.inOut(seg(tt, 5.6, 6.4)));
        p.shoulderL = [lerp(-0.1, -2.35, pt), lerp(0, 0.1, pt), lerp(0.16, 0.25, pt)]; p.elbowL = [lerp(-0.35, -0.15, pt), 0, 0];
        p.head = [lerp(0.05, -0.45, ease.inOut(seg(tt, 0.8, 1.8))), lerp(0, 0.25, ease.inOut(seg(tt, 6.0, 7.0))), 0];
        expr = 'happy';
      }
      if (carrying) {
        p = withIdle(p, id, 0.6);
        jesus.pose(p); carryLamb();
        const held = carryArms({ ...p });
        let k = 1;
        if (b === 'carry') k = ease.inOut(seg(local, 0.1, 0.8));
        if (b === 'home') k = 1 - ease.inOut(seg(local, 0.25, 0.55));
        p = mixPose(p, held, k);
      } else {
        p = withIdle(p, id, 0.6);
      }
      // hand on Clay's shoulder ("Especially then" and the last line)
      if (b === 'twoShotWalk' || b === 'final') {
        jesus.pose(p); jesus.root.updateMatrixWorld(true);
        place(clay, ...(b === 'final' ? [H.clay[0], H.clay[1], yawTo(H.clay, H.jesus)] : [homePos(t).j[0] + HOMEWARD.clayOff[0], homePos(t).j[1] + HOMEWARD.clayOff[1], PI / 2]));
        clay.root.updateMatrixWorld(true);
        const s = clay.bones[b === 'final' ? 'upperArmR' : 'upperArmL'].getWorldPosition(V());
        const r = reach(jesus, p, 'R', [s.x, s.y + 0.06, s.z], { key: b === 'final' ? 'shoulderF' : 'shoulderW', tip: 0.08, guess: [-0.5, 0.2, -0.4, -0.7, 0] });
        const k = b === 'final' ? ease.inOut(seg(local, 0.8, 1.8)) : ease.inOut(seg(local, 0.15, 0.75));
        p = mixPose(p, { ...p, shoulderR: r.shoulderR, elbowR: r.elbowR, handR: r.handR }, k);
      }
      jesus.pose(p);
      face(jesus, expr, id.blink, talk);
      jesusP = { holds };
    }

    // ======================= CLAY
    let clayHolds = false;
    {
      const talk = ctx.talk('CLAY'); const id = idle(clay, t, { seed: 3, talk: talk * 0.7 });
      const stand = { ...RELAX, head: [0.04, 0, 0] };
      let p = { ...stand }; let expr = 'neutral';
      clay.root.visible = true;
      if (beat.index <= idx('jesusLantern')) {
        place(clay, Y.clay[0], Y.clay[1], 0);
        p = { ...RELAX, ...SIT_CLAY, torso: [0.05, 0, 0], shoulderL: [-0.1, 0, 0.18], shoulderR: [-0.1, 0, -0.18], elbowL: [-0.3, 0, 0], elbowR: [-0.3, 0, 0] };
        p.head = [0.05, -0.75, 0]; expr = 'worried';
        if (b === 'count') expr = 'calm';
        if (b === 'jesusLantern') { p.head = [-0.1, lerp(-0.5, 0.75, ease.inOut(seg(local, 0.4, 1.2))), 0]; expr = 'worried'; }
      } else if (beat.index <= idx('jesusClose')) {
        place(clay, Y.clayStand[0], Y.clayStand[1], yawTo(Y.clayStand, Y.jesus) - 0.35);
        expr = 'worried';
        if (b === 'clayWorried') {
          // glances up at the darkening sky, then back to Jesus
          const up = Math.sin(seg(local, 0.3, 1.5) * PI);
          p.head = [lerp(-0.1, -0.4, up), lerp(0.1, -0.5, up), 0];
          p.shoulderL = [-0.25, 0, 0.25]; p.elbowL = [-1.1, 0, 0]; p.shoulderR = [-0.25, 0, -0.25]; p.elbowR = [-1.1, 0, 0];
        } else if (b === 'clayGroup') {
          // turns to the barn and opens his arms at the flock
          const tr = ease.inOut(seg(local, 0.1, 0.6)) * (1 - ease.inOut(seg(local, 3.2, 3.8)));
          clay.root.rotation.y = lerp(clay.root.rotation.y, yawTo(Y.clayStand, [-2.6, -1.8]) + 0.5, tr);
          const k = ease.inOut(seg(local, 0.3, 0.9)) * (1 - ease.inOut(seg(local, 2.9, 3.5)));
          p.shoulderL = [lerp(0.05, -0.55, k), lerp(0, 0.5, k), lerp(0.06, 0.95, k)]; p.elbowL = [lerp(-0.18, -0.25, k), 0, 0];
          p.shoulderR = [lerp(-0.03, -0.55, k), lerp(0, -0.5, k), lerp(-0.05, -0.95, k)]; p.elbowR = [lerp(-0.3, -0.25, k), 0, 0];
          p.head = [-0.05, lerp(0, -0.5, tr) + Math.sin(local * 2.2) * 0.12, 0];
        } else { p.head = [-0.15, 0.05, 0]; expr = 'sad'; }
      } else if (b === 'gate') {
        // calls after Him, then runs
        const run = seg(local, 2.5, beat.dur);
        const x = lerp(Y.clayStand[0], -0.9, ease.in(run));
        place(clay, x, lerp(Y.clayStand[1], 1.15, run), -PI / 2 + 0.25 * (1 - run));
        p = addPose(stand, walkPose((Y.clayStand[0] - x) / 0.38 * PI, 1.1 * Math.min(1, run * 3)));
        const reachOut = ease.inOut(seg(local, 0.9, 1.4)) * (1 - run);
        p.shoulderR = [lerp(p.shoulderR[0], -1.3, reachOut), 0, lerp(p.shoulderR[2], -0.25, reachOut)]; p.elbowR = [lerp(p.elbowR[0], -0.2, reachOut), 0, 0];
        p.head = [-0.08, 0, 0]; expr = 'worried';
      } else if (b === 'fieldNight') {
        const w = ease.out(seg(local, 0, 1.3));
        const x = lerp(F.clayCall[0] + 0.9, F.clayCall[0], w), z = lerp(F.clayCall[1] + 0.2, F.clayCall[1], w);
        place(clay, x, z, yawTo(F.clayCall, BUSH.pos) + 0.3);
        p = addPose(stand, walkPose((F.clayCall[0] + 0.9 - x) / 0.38 * PI, 0.9 * (1 - w)));
        p.head = [-0.05, Math.sin(local * 1.3) * 0.35, 0]; expr = 'worried';
        p.shoulderL = [-0.3, 0, 0.3]; p.elbowL = [-1.3, 0, 0];
      } else if (b === 'thorns') {
        place(clay, F.clayPoint[0], F.clayPoint[1], yawTo(F.clayPoint, BUSH.lamb));
        const pt = ease.inOut(seg(local, 0.6, 1.0));
        p.shoulderR = [lerp(-0.03, -1.45, pt), lerp(0, 0.15, pt), lerp(-0.05, -0.15, pt)]; p.elbowR = [lerp(-0.3, -0.1, pt), 0, 0];
        p.head = [0.12, 0, 0]; expr = local > 0.5 ? 'surprised' : 'worried';
        if (local > 2.2) expr = 'happy';
      } else if (b === 'jesusKneels' || b === 'clayPuzzled' || b === 'carry') {
        place(clay, F.clayWatch[0], F.clayWatch[1], yawTo(F.clayWatch, F.jesusKneel));
        p.head = [0.18, 0, 0]; expr = 'worried';
        if (b === 'jesusKneels') expr = local > 1.8 ? 'calm' : 'worried';
        if (b === 'clayPuzzled') { p.head = [0.12, 0, Math.sin(seg(local, 0.4, 1.4) * PI) * 0.18]; p.torso = [0.05, 0, 0.05]; expr = 'surprised'; if (local > 1.0) expr = 'worried'; }
        if (b === 'carry') { p.head = [lerp(0.15, -0.1, ease.inOut(seg(local, 1.2, 2.2))), 0, 0]; expr = local > 1.2 ? 'happy' : 'surprised'; }
      } else if (beat.index >= idx('walkHome') && beat.index <= idx('twoShotWalk')) {
        clayHolds = true;
        const { j, d, v } = homePos(t);
        place(clay, j[0] + HOMEWARD.clayOff[0], j[1] + HOMEWARD.clayOff[1], PI / 2);
        p = addPose(stand, walkPose(d / 0.36 * PI, 0.95 * v));
        p.shoulderR = [-0.35, 0, -0.12]; p.elbowR = [-0.55, 0, 0];
        p.head = [0.0, 0, 0]; expr = 'calm';
        if (b === 'walkHome') { const up = ease.inOut(seg(local, 0.5, 1.2)); p.head = [lerp(0, -0.42, up), lerp(0, 0.5, up), 0]; expr = up > 0.5 ? 'worried' : 'calm'; }
        if (b === 'jesusDown') { p.head = [-0.45, 0.5, 0]; expr = local > 1.6 ? 'surprised' : 'worried'; }
        if (b === 'clayStops') { p.head = [-0.5, 0.55, 0.05]; expr = 'sad'; if (local > 2.6) expr = 'calm'; }
        if (b === 'twoShotWalk') { p.head = [-0.4, 0.5, 0.05]; expr = local > 0.9 ? 'happy' : 'calm'; }
      } else if (b === 'home' || b === 'final') {
        clayHolds = true;
        place(clay, H.clay[0], H.clay[1], yawTo(H.clay, H.jesus));
        p.shoulderR = [-0.12, 0, -0.12]; p.elbowR = [-0.35, 0, 0];
        p.head = [-0.3, 0.1, 0]; expr = 'happy';
        if (b === 'home') expr = local < 1.6 ? 'joy' : 'happy';
        if (b === 'final') { p.head = [-0.15, -0.15, 0.04]; }
      } else if (b === 'settle') {
        clay.root.visible = false; place(clay, 0.4, 1.8, 0);
      } else if (b === 'goodnight') {
        clayHolds = true;
        const w = ease.inOut(seg(local, 0.45, beat.dur - 0.75));
        const x = lerp(-1.55, 0.45, w), z = lerp(1.35, 0.95, w);
        place(clay, x, z, PI / 2 - 0.2 + lerp(0, -0.5, seg(local, beat.dur - 1.3, beat.dur)));
        p = addPose(stand, walkPose((x + 1.55) / 0.36 * PI, 0.85 * Math.sin(Math.min(1, w * 1.02) * PI) ** 0.4));
        p.shoulderR = [-0.35, 0, -0.12]; p.elbowR = [-0.55, 0, 0];
        p.head = [-0.3, -0.35, 0]; expr = 'happy';
      } else { // stars, sky
        place(clay, END.clay[0], END.clay[1], 0);
        p = { ...RELAX, ...SIT_CLAY, torso: [0.05, 0, 0], shoulderL: [-0.1, 0, 0.18], shoulderR: [-0.1, 0, -0.18], elbowL: [-0.3, 0, 0], elbowR: [-0.3, 0, 0] };
        const tt = b === 'stars' ? local : B.stars.dur + local;
        const up = ease.inOut(seg(tt, 2.0, 3.0));
        const lean = ease.inOut(seg(tt, 6.4, 7.6));
        p.head = [lerp(0.0, -0.55, up), lerp(0.35, 0.15, up) + lean * 0.35, lean * -0.12]; p.torso = [0.05, 0, -lean * 0.1];
        expr = tt > 3.0 ? 'happy' : 'calm';
        if (tt > 8.0) expr = 'closed';
      }
      p = withIdle(p, id);
      clay.pose(p);
      clay.setGlow(0);
      face(clay, expr, id.blink, talk);
    }

    // ======================= LANTERN
    {
      lantern.setLit(1, t);
      lantern.root.visible = b !== 'settle';
      if (jesusP.holds === 'lantern') lantern.hold(grip(jesus, 'L'), jesus.root.rotation.y);
      else if (clayHolds) lantern.hold(grip(clay, 'R', 0.04), clay.root.rotation.y);
      else if (b === 'stars' || b === 'sky') lantern.hold(V(0.12, SEAT + 0.22, -0.04), 0.3); // set down on the wall
      else lantern.hold(V(F.lanternGround[0], 0.31, F.lanternGround[1]), 0.4);
    }

    // ======================= LAMB (the little one)
    {
      const id = idle(lamb, t, { seed: 19 });
      let p = { ...RELAX }; let expr = 'sad';
      lamb.root.visible = beat.index >= FIELD0 && !(b === 'goodnight' || b === 'stars' || b === 'sky');
      const SITTING = LAMB_SITTING, lambYaw = LAMB_YAW;
      if (b === 'fieldNight' || b === 'thorns') {
        place(lamb, BUSH.lamb[0], BUSH.lamb[1], lambYaw);
        const struggle = b === 'thorns' ? Math.sin(t * 9) * 0.08 * (1 - seg(local, 1.0, 1.6)) : 0;
        p = { ...SITTING, head: [0.35, 0.2 + struggle, 0.1], torso: [0.15, struggle, 0] };
        expr = 'sad';
        if (b === 'thorns') { const look = ease.inOut(seg(local, 1.2, 1.8)); p.head = [lerp(0.35, -0.1, look), lerp(0.2, 0, look), 0]; expr = look > 0.5 ? 'surprised' : 'sad'; }
      } else if (b === 'jesusKneels' || b === 'clayPuzzled') {
        place(lamb, BUSH.lamb[0], BUSH.lamb[1], lambYaw);
        p = { ...SITTING, head: [-0.12, 0, 0.12 * ease.inOut(seg(local, 1.4, 2.0))], torso: [0.05, 0, 0] };
        expr = b === 'jesusKneels' ? (local > 1.6 ? 'happy' : 'worried') : 'happy';
      } else if (b === 'carry') {
        const lift = ease.inOut(seg(local, 0.1, 0.8));
        if (lift < 1) {
          place(lamb, BUSH.lamb[0], BUSH.lamb[1], lambYaw);
          lamb.root.updateMatrixWorld(true);
          const from = lamb.root.position.clone(), fy = lamb.root.rotation.y;
          carryLamb();
          const to = lamb.root.position.clone(), ty = lamb.root.rotation.y;
          lamb.root.position.copy(from.lerp(to, lift)); lamb.root.rotation.y = lerp(fy, ty, lift);
          p = mixPose({ ...SITTING, head: [-0.1, 0, 0] }, LAMB_CARRIED, lift);
        } else {
          carryLamb(); p = lambHugsJesus({ ...LAMB_CARRIED });
          p.head = [0.0, 0.35, 0.18];
        }
        expr = local > 0.6 ? 'joy' : 'happy';
      } else if (beat.index >= idx('walkHome') && beat.index <= idx('twoShotWalk')) {
        carryLamb(); p = lambHugsJesus({ ...LAMB_CARRIED });
        p.head = [0.05, 0.4, 0.22]; expr = b === 'walkHome' ? 'closed' : 'happy';
      } else if (b === 'home' || b === 'final') {
        // hops down, scampers to the Neighbor and hugs her
        const hop = ease.inOut(seg(local, 0.25, 0.7)), run = seg(local, 0.7, 1.45);
        const toNb = yawTo(H.lambHug, H.nb);
        if (b === 'home' && local < 0.7) {
          carryLamb();
          const from = lamb.root.position.clone(), fy = lamb.root.rotation.y;
          const to = V(H.lambDrop[0], 0, H.lambDrop[1]);
          const pos = from.lerp(to, hop); pos.y += Math.sin(hop * PI) * 0.12;
          lamb.root.position.copy(pos); lamb.root.rotation.y = lerp(fy, toNb, hop);
          p = mixPose(LAMB_CARRIED, { ...RELAX }, hop); expr = 'joy';
        } else if (b === 'home' && local < 1.45) {
          const x = lerp(H.lambDrop[0], H.lambHug[0], ease.inOut(run)), z = lerp(H.lambDrop[1], H.lambHug[1], ease.inOut(run));
          place(lamb, x, z, toNb);
          p = addPose({ ...RELAX }, walkPose(run * 4 * PI, 0.9 * (1 - ease.inOut(seg(run, 0.8, 1))))); expr = 'joy';
        } else {
          nbHomeBase();
          place(lamb, H.lambHug[0], H.lambHug[1], toNb);
          lamb.root.updateMatrixWorld(true);
          const neck = nb.bones.neck.getWorldPosition(V());
          const l = reach(lamb, RELAX, 'L', [neck.x, neck.y - 0.02, neck.z], { key: 'hugNbL', tip: 0.05, guess: [-1.4, 0.4, 0.4, -0.8, 0] });
          const r = reach(lamb, RELAX, 'R', [neck.x, neck.y - 0.02, neck.z], { key: 'hugNbR', tip: 0.05, guess: [-1.4, -0.4, -0.4, -0.8, 0] });
          const k = b === 'home' ? ease.inOut(seg(local, 1.4, 1.9)) : 1;
          p = mixPose({ ...RELAX }, { ...RELAX, shoulderL: l.shoulderL, elbowL: l.elbowL, handL: l.handL, shoulderR: r.shoulderR, elbowR: r.elbowR, handR: r.handR, head: [-0.15, 0.3, 0.1] }, k);
          expr = 'joy';
          if (b === 'final') expr = 'closed';
        }
      } else if (b === 'settle') {
        // asleep in its own spot in the straw, facing us
        place(lamb, END.lamb[0], END.lamb[1], 0.15);
        const nod = ease.inOut(seg(local, 1.0, 3.0));
        p = { ...SITTING, head: [lerp(0.05, 0.4, nod), 0.1, lerp(0, 0.18, nod)], torso: [lerp(0.08, 0.2, nod), 0, 0] };
        expr = local > 2.2 ? 'closed' : 'calm';
      }
      lamb.pose(withIdle(p, id));
      face(lamb, expr, b === 'settle' ? 0 : id.blink, 0);
    }

    // ======================= NEIGHBOR
    {
      const talk = ctx.talk('NEIGHBOR'); const id = idle(nb, t, { seed: 11, talk: talk * 0.6 });
      const stand = { ...RELAX, head: [0.0, 0, 0] };
      let p = { ...stand }; let expr = 'worried';
      nb.root.visible = !fieldNow && b !== 'stars' && b !== 'sky';
      const clasp = { shoulderL: [-0.45, -0.3, 0.05], elbowL: [-1.3, 0, 0], shoulderR: [-0.45, 0.3, -0.05], elbowR: [-1.3, 0, 0] };
      if (beat.index <= idx('gate')) {
        const flockC = [-2.85, -2.4];
        place(nb, Y.nb[0], Y.nb[1], yawTo(Y.nb, flockC));
        p = { ...p, ...clasp };
        if (b === 'count') {
          // points at each lamb as she counts it
          expr = 'calm';
          const l = lineOf('count'), ts = [0.04, 0.4, 0.74].map((f) => l.start + l.dur * f - beat.start);
          nb.pose(p); nb.root.updateMatrixWorld(true);
          let arm = { shoulderR: [...p.shoulderR], elbowR: [...p.elbowR], handR: [0, 0, 0] };
          for (let k = 0; k < 3; k++) {
            const s = flock[COUNT[k]]; s.root.updateMatrixWorld(true);
            const hp = s.head.getWorldPosition(V());
            const r = reach(nb, { ...stand }, 'R', [hp.x, hp.y + 0.1, hp.z], { key: 'count' + k, tip: 0.09, guess: [-1.2, 0.3, -0.3, -0.2, 0] });
            const on = ease.inOut(seg(local, ts[k] - 0.3, ts[k]));
            arm = mixPose(arm, { shoulderR: r.shoulderR, elbowR: r.elbowR, handR: r.handR }, on);
          }
          const down = ease.inOut(seg(local, ts[2] + 0.7, ts[2] + 1.2));
          p = mixPose({ ...p, ...arm }, p, down);
          const look = (k) => wrapA(yawTo(Y.nb, [flock[COUNT[k]].home.x, flock[COUNT[k]].home.z]) - nb.root.rotation.y);
          const hk = local < ts[1] - 0.2 ? 0 : local < ts[2] - 0.2 ? 1 : 2;
          p.head = [0.2, look(hk) * 0.8, 0];
        } else if (b === 'nine') {
          // "Nine?" she turns to Clay and Jesus, steps toward them, then points back at the empty spot
          const tr = ease.inOut(seg(local, 0.0, 0.6)), st = ease.inOut(seg(local, 0.2, 1.0));
          // (she starts a step nearer than in the count shot so she is whole from the first frame)
          nb.root.position.set(lerp(Y.nb[0] + 0.42, Y.nb2[0], st), 0, lerp(Y.nb[1] + 0.2, Y.nb2[1], st));
          nb.root.rotation.y = lerp(nb.root.rotation.y, yawTo(Y.nb2, Y.clay) - 0.15, tr);
          p = addPose(p, walkPose(st * 2 * PI, 0.6 * Math.sin(st * PI)));
          const pt = ease.inOut(seg(local, 1.1, 1.6)) * (1 - ease.inOut(seg(local, 3.4, 3.9)));
          p.shoulderL = [lerp(-0.45, -0.55, pt), lerp(-0.3, 0.5, pt), lerp(0.05, 0.75, pt)]; p.elbowL = [lerp(-1.3, -0.2, pt), 0, 0];
          p.head = [0.08, lerp(0.0, 0.85, pt), 0];
          expr = 'worried';
        } else if (b === 'gate') {
          place(nb, Y.nb2[0], Y.nb2[1], yawTo(Y.nb2, [-3.0, 1.0]));
          p.head = [0.1, 0.3 - local * 0.1, 0]; expr = 'worried';
        } else { place(nb, Y.nb2[0], Y.nb2[1], yawTo(Y.nb2, Y.clayStand)); p.head = [0.12, 0.1, 0]; expr = b === 'jesusClose' ? 'calm' : 'worried'; }
      } else if (b === 'home' || b === 'final') {
        // kneels with open arms, then hugs the Lamb
        p = nbHomeBase(); expr = 'joy';
        const hugK = b === 'home' ? ease.inOut(seg(local, 1.45, 2.0)) : 1;
        if (hugK > 0) {
          nb.pose(p); nb.root.updateMatrixWorld(true); lamb.root.updateMatrixWorld(true);
          const back = lamb.bones.chest.localToWorld(V(0, 0.02, -0.16));
          const l = reach(nb, p, 'L', [back.x, back.y, back.z], { key: 'hugL', tip: 0.06, guess: [-1.2, 0.5, 0.3, -1.2, 0] });
          const r = reach(nb, p, 'R', [back.x, back.y + 0.05, back.z], { key: 'hugR', tip: 0.06, guess: [-1.2, -0.5, -0.3, -1.2, 0] });
          p = mixPose(p, { ...p, shoulderL: l.shoulderL, elbowL: l.elbowL, handL: l.handL, shoulderR: r.shoulderR, elbowR: r.elbowR, handR: r.handR, head: [0.25, 0.25, 0.12] }, hugK);
          expr = hugK > 0.5 ? 'closed' : 'joy';
          if (b === 'final') expr = local > 3 ? 'happy' : 'closed';
        }
      } else if (b === 'settle') {
        // kneels behind the sleeping Lamb and strokes its head
        place(nb, END.nb[0], END.nb[1], 0);
        const kn = NB_KNEEL();
        p = { ...kn, ...clasp, head: [0.45, 0, 0.08] };
        nb.pose(p); nb.root.updateMatrixWorld(true); lamb.root.updateMatrixWorld(true);
        const top = lamb.bones.head.localToWorld(V(0, 0.22, -0.02));
        const r = reach(nb, p, 'R', [top.x, top.y, top.z], { key: 'stroke', tip: 0.06, guess: [-1.0, 0.0, -0.2, -1.0, 0] });
        const k = ease.inOut(seg(local, 0.6, 1.4));
        const stroke = Math.sin(local * 2.2) * 0.08 * k;
        p = mixPose(p, { ...p, shoulderR: [r.shoulderR[0] + stroke, r.shoulderR[1], r.shoulderR[2]], elbowR: r.elbowR, handR: r.handR }, k);
        expr = 'happy'; if (local > 4) expr = 'closed';
      } else if (b === 'goodnight') {
        // in the doorway, waving them goodnight
        place(nb, -2.9, -0.55, 0.35);
        const wave = ease.inOut(seg(local, 0.8, 1.3)) * (1 - ease.inOut(seg(local, 4.2, 4.8)));
        p = { ...p, ...clasp };
        p.shoulderR = [lerp(-0.45, -0.3, wave), 0, lerp(-0.05, -2.4, wave)]; p.elbowR = [lerp(-1.3, 0, wave), 0, lerp(0, -0.35 + Math.sin(t * 9) * 0.3, wave)];
        p.head = [0.05, 0.45, 0.04]; expr = 'happy';
      }
      p = withIdle(p, id, 0.8);
      nb.pose(p);
      face(nb, expr, id.blink, talk);
    }

    // ======================= SPARROW (on the lamppost; sings when they come home)
    {
      const id = idle(sparrow, t, { seed: 23 });
      let p = { ...RELAX }; let expr = 'worried'; let talk = 0;
      sparrow.root.visible = !fieldNow && b !== 'settle';
      sparrow.root.position.set(LAMP.perch[0], LAMP.perch[1] + 0.012, LAMP.perch[2]); sparrow.root.rotation.y = -0.3;
      if (beat.index >= HOME) {
        const sing = b === 'home' ? seg(local, 1.6, 2.0) : b === 'stars' || b === 'sky' ? 0.7 : 1;
        talk = sing * (0.5 + 0.5 * Math.sin(t * 17)) * (0.6 + 0.4 * Math.sin(t * 5.3));
        p.head = [-0.35 * sing, Math.sin(t * 3) * 0.2, 0]; expr = sing > 0.5 ? 'joy' : 'happy';
      } else { p.head = [0.35, Math.sin(t * 0.6) * 0.3, 0]; }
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
  const points = () => {
    const o = { lantern: lantern.root.localToWorld(V(0, -0.22, 0)) };
    for (const [n, ch] of Object.entries({ clay, jesus, nb, lamb })) {
      if (!ch.root.visible) continue;
      o[n] = ch.bones.head.getWorldPosition(V());
      o[n + 'Feet'] = ch.root.position.clone();
    }
    return o;
  };

  return { scene, update, mascot, points, cast: { clay, jesus, nb, lamb, sparrow, flock } };
}
