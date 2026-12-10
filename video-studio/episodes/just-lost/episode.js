// "JUST LOST" — episode 2: picture.
// Script and voice lines live in script.js (shared with tools/tts.mjs); this
// file builds the village square at dusk, the field outside it at night, places
// the cast and animates the 18 shots described in story.md.
import * as THREE from 'three';
import { CAST } from '../../engine/cast/index.js';
import { buildVillage, SEAT, LAMP } from '../../engine/sets/village.js';
import { buildField, BUSH, GATE } from '../../engine/sets/field.js';
import { makeLantern } from '../../engine/props.js';
import { RELAX, sitPose, walkPose, reach } from '../../engine/rig.js';
import { script as base } from './script.js';

export const script = {
  ...base,
  render: { w: 1080, h: 1920, out: [1080, 1920], msaa: 4, aces: true, softShadows: true, mascotScale: 3, exposure: 1.0 },
  post: { vignette: 0.32, desat: 0.1, contrast: 1.0, saturation: 1.04, grain: 0.018 },
};

const PI = Math.PI;
const V = (...a) => new THREE.Vector3(...a);
const yawTo = (from, to) => Math.atan2(to[0] - from[0], to[1] - from[1]);

export function build({ kit, chars, camera, sched, renderer }) {
  const { ease, seg, lerp } = kit;
  const { addPose, mixPose, idle } = chars;
  const scene = new THREE.Scene();
  const set = buildVillage(scene, { seed: 7 });
  const field = buildField(scene, { seed: 21 });

  const mk = (id, o = {}) => { const ch = CAST[id]({ style: 'studio', ...o }); scene.add(ch.root); return ch; };
  const clay = mk('clay'), jesus = mk('jesus'), nb = mk('neighbor'), lamb = mk('lamb'), sparrow = mk('sparrow', { scale: 0.55 });
  // "the little one": a smaller lamb than in episode 1, so it fits in His arms
  const LS = 0.82; lamb.root.scale.setScalar(LS);
  const place = (ch, x, z, yaw = 0, y = 0) => { ch.root.position.set(x, y, z); ch.root.rotation.y = yaw; };
  const lantern = makeLantern({ light: 2.6, distance: 6.5 }); scene.add(lantern.root);
  // soft cool fill from just above the camera, so faces read at night
  const fill = new THREE.DirectionalLight('#aab9ff', 0); scene.add(fill, fill.target);
  const _dir = new THREE.Vector3();

  // the Lamb's empty bed by the wall: a woven mat with a bit of straw
  {
    const g = new THREE.Group();
    const m = (c) => new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.95 });
    const mat = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.04, 9), m('#b08a55')); mat.scale.set(1, 1, 0.75); mat.position.y = 0.02; mat.receiveShadow = true; g.add(mat);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.035, 4, 12), m('#9a7445')); rim.rotation.x = PI / 2; rim.scale.set(1, 0.75, 1); rim.position.y = 0.04; g.add(rim);
    for (let i = 0; i < 9; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.008, 0.012), m('#e2c27a')); s.position.set(Math.sin(i * 2.4) * 0.25, 0.045, Math.cos(i * 1.7) * 0.16); s.rotation.y = i * 0.9; g.add(s); }
    g.position.set(-1.55, 0, 0.55); scene.add(g);
  }
  const MAT = [-1.55, 0.55];

  const B = Object.fromEntries(sched.beats.map((b) => [b.shot, b]));
  const ORDER = sched.beats.map((b) => b.shot);
  const idx = (shot) => ORDER.indexOf(shot);
  const FIELD0 = idx('fieldNight'), HOME = idx('square');
  const inField = (beat) => beat.index >= FIELD0 && beat.index < HOME;

  const face = (ch, expr, blink, talk) => ch.face && ch.face.set({ expr, blink, talk });
  const withIdle = (p, id, k = 1) => addPose(p, { head: [(id.drift[0] + id.nod) * k, id.drift[1] * 0.6 * k, id.drift[2] * 0.6 * k], torso: [id.breathe * 2, 0, 0], bob: id.breathe * 0.5 });
  const J = (ch, n) => ch.skel.joints[n].pos;

  // one knee down (the right), the other foot planted; drop computed from the legs
  function kneelPose(ch) {
    const hipY = J(ch, 'upLegL')[1], kneeY = J(ch, 'legL')[1];
    const Lt = hipY - kneeY;
    return { hipR: [-0.25, 0, -0.06], kneeR: [1.75, 0, 0], footR: [0.4, 0, 0], hipL: [-1.62, 0, 0.12], kneeL: [1.62, 0, 0], footL: [0, 0, 0], drop: hipY - (Lt * Math.cos(0.25) + 0.045), torso: [0.18, 0, 0] };
  }
  // where a hand holds something: just past the wrist, along the forearm
  const _a = new THREE.Vector3(), _b = new THREE.Vector3();
  function grip(ch, side, d = 0.055) {
    ch.root.updateMatrixWorld(true);
    ch.bones['hand' + side].getWorldPosition(_a); ch.bones['foreArm' + side].getWorldPosition(_b);
    return _a.clone().add(_a.clone().sub(_b).normalize().multiplyScalar(d));
  }

  // ------------------------------------------------------------------ places
  // the square (dusk): Clay on the wall, Jesus standing by it, the Neighbor in the square
  const SQ = {
    clay: [0, -0.02], jesus: [1.05, 0.62], nb: [-0.85, 1.55],
    clayStand: [0.12, 0.78],
  };
  const SIT_CLAY = sitPose(clay, SEAT);
  // the field (night)
  const F = {
    jesusCall: [-15.7, -0.75], clayCall: [-15.1, -1.3],
    jesusApproach: [[-16.4, -1.1], [-16.9, -1.35]], clayPoint: [-16.25, -0.78],
    jesusKneel: [-17.52, -1.62], lanternGround: [-17.2, -1.12], clayWatch: [-16.55, -0.95],
  };
  // walking home: Jesus heads east (+x) toward the gate, Clay on His right (+z)
  const HOMEWARD = { from: [-15.6, -0.75], speed: 0.62, clayOff: [-0.05, 0.72] };
  // back in the square (night)
  // the Neighbor kneels facing us; the Lamb runs into her arms with its back to the camera
  const SQ2 = { jesus: [0.3, 2.3], clay: [-0.25, 2.45], nb: [-0.95, 2.5], lambDrop: [-0.4, 2.78], lambHug: [-0.88, 2.84] };

  // ------------------------------------------------------------------ shots
  const SHOTS = {
    // opening shots keep faces below the hook title (top ~40% of the frame)
    squareDusk: { from: [0.05, 1.3, 6.3], look: [0.05, 1.55, 0.9], fov: 50, push: 0.04 },
    emptySpot: { from: [-2.45, 0.75, 1.75], look: [-1.25, 0.35, 0.6], fov: 46, push: 0.05 },
    jesusLantern: { from: [0.2, 1.5, 2.55], look: [1.05, 1.45, 0.62], fov: 36, push: 0.05 },
    clayWorried: { from: [0.95, 1.12, 1.95], look: [0.12, 1.22, 0.78], fov: 36, push: 0.06 },
    clayGroup: { from: [1.6, 1.35, 3.3], look: [-0.4, 1.05, 1.1], fov: 46, push: 0.04 },
    jesusClose: { from: [0.35, 1.55, 2.0], look: [1.05, 1.5, 0.62], fov: 32, push: 0.05 },
    // from the west end of the square: Jesus walks toward us, Clay calls after Him
    gate: { from: [-4.2, 1.2, 0.1], look: [-0.3, 1.1, 0.75], fov: 44, push: 0.03 },
    fieldNight: { from: [-14.85, 0.75, 2.15], look: [-16.6, 2.0, -1.9], fov: 50, push: 0.04 },
    thorns: { from: [-16.75, 1.05, -0.7], look: [-18.1, 0.5, -1.78], fov: 34, push: 0.06 },
    // a profile two-shot from the lantern side: Jesus kneeling, the Lamb in the thorns
    jesusKneels: { from: [-18.47, 1.0, 1.0], look: [-17.8, 0.72, -1.7], fov: 44, push: 0.14 },
    // Clay, three-quarter front, the gate lights far behind him
    clayPuzzled: { from: [-18.22, 1.15, -1.24], look: [-16.55, 1.25, -0.95], fov: 40, push: 0.05 },
    // from Clay's side: Jesus scoops the Lamb up, stands and turns to us; the camera tilts up with Him
    carry: { from: [-15.5, 1.3, -1.25], look: [-17.45, 1.0, -1.62], lookTo: [-17.4, 1.38, -1.6], push: 0.08, fov: 44, ease: (x) => ease.inOut(Math.min(1, x / 0.5)) },
    // walkHome .. twoShotWalk follow the walkers: computed in shotFor()
    square: { from: [-0.55, 1.35, 6.5], look: [-0.38, 1.05, 2.6], fov: 50, push: 0.04 },
    // pulls back and tilts up: the group settles in the lower half, the verse card sits in the sky
    final: { from: [-0.45, 1.15, 5.9], to: [-0.45, 1.6, 9.6], look: [-0.38, 1.0, 2.6], lookTo: [-0.38, 2.3, 2.6], fov: 48, fovTo: 44 },
  };

  // ------------------------------------------------------------------ walking home
  // distance walked since walkHome started: walking, slowing to a stop under
  // "I already did", standing through Clay's question, walking on after "Especially then".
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
    if (b === 'walkHome') return { from: [x + 2.4, 1.3, z + 1.6], look: [x, 1.2, z + 0.35], fov: 46 };
    // Clay's eye line: low, just ahead of him, up at Jesus and the Lamb
    if (b === 'jesusDown') return { from: [x + 0.6, 1.05, z + 0.75], look: [x + 0.08, 1.5, z - 0.05], fov: 52 };
    if (b === 'clayStops') return { from: [x + 1.5, 1.25, z + 1.3], look: [x - 0.05, 1.08, z + 0.7], fov: 40 };
    if (b === 'twoShotWalk') return { from: [x + 2.7, 1.25, z + 0.55], look: [x - 0.2, 1.15, z + 0.35], fov: 44 };
    return SHOTS.square;
  }

  // ------------------------------------------------------------------ carrying the Lamb
  // The Lamb sits on Jesus's left forearm, against His chest, turned a little
  // toward His right so its face shows. Offsets are in Jesus's chest frame.
  const CARRY = { off: [0.16, -0.32, 0.29], yaw: -0.55 };
  const LAMB_CARRIED = { ...RELAX, hipL: [-1.35, 0, 0.32], hipR: [-1.35, 0, -0.28], kneeL: [1.15, 0, 0], kneeR: [1.25, 0, 0], torso: [-0.08, 0, 0], head: [0.05, 0.25, 0.05] };
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
  function carryLamb() {
    jesus.root.updateMatrixWorld(true);
    jesus.bones.chest.updateWorldMatrix(true, false);
    _m.copy(jesus.bones.chest.matrixWorld); _m.decompose(_p, _q, _s);
    const pos = V(...CARRY.off).applyQuaternion(jesus.root.quaternion).add(_p);
    // the Lamb's hips (0.5 m above its root) go to the carry point
    lamb.root.position.set(pos.x, pos.y - J(lamb, 'hips')[1] * LS, pos.z);
    lamb.root.rotation.y = jesus.root.rotation.y + CARRY.yaw;
  }
  function carryArms(p) {
    // left forearm under the Lamb's thighs, right hand on its back
    lamb.pose(LAMB_CARRIED); lamb.root.updateMatrixWorld(true);
    const knee = lamb.bones.legL.getWorldPosition(V()), hip = lamb.bones.upLegL.getWorldPosition(V());
    const under = knee.clone().lerp(hip, 0.45); under.y -= 0.07;
    const back = lamb.bones.chest.localToWorld(V(-0.05, 0.0, -0.17));
    const l = reach(jesus, p, 'L', under.toArray(), { key: 'carryL', tip: 0.06, guess: [-0.9, 0.3, 0.3, -1.4, 0] });
    const r = reach(jesus, p, 'R', back.toArray(), { key: 'carryR', tip: 0.07, guess: [-1.0, 0.5, -0.4, -1.4, 0] });
    return { ...p, shoulderL: l.shoulderL, elbowL: l.elbowL, handL: l.handL, shoulderR: r.shoulderR, elbowR: r.elbowR, handR: r.handR };
  }
  // the Lamb sitting caught at the bush, facing where Jesus kneels
  const LAMB_SITTING = { ...RELAX, ...sitPose(lamb, 0.05 / LS, { spread: 0.12 }), torso: [0.12, 0, 0], shoulderL: [-0.4, 0, 0.3], shoulderR: [-0.4, 0, -0.3], elbowL: [-0.9, 0, 0], elbowR: [-0.9, 0, 0] };
  const LAMB_YAW = yawTo(BUSH.lamb, F.jesusKneel);
  function lambAtBush(extra = {}) { place(lamb, BUSH.lamb[0], BUSH.lamb[1], LAMB_YAW); lamb.pose({ ...LAMB_SITTING, ...extra }); lamb.root.updateMatrixWorld(true); }
  // the Neighbor kneeling at home with open arms (before her hug is solved)
  const NB_KNEEL = () => ({ ...RELAX, head: [0.1, 0, 0], ...kneelPose(nb), torso: [0.12, 0, 0], shoulderL: [-0.7, 0.3, 0.55], elbowL: [-0.4, 0, 0], shoulderR: [-0.7, -0.3, -0.55], elbowR: [-0.4, 0, 0] });
  function nbHomeBase() { place(nb, SQ2.nb[0], SQ2.nb[1], yawTo(SQ2.nb, SQ2.lambHug)); const p = NB_KNEEL(); nb.pose(p); nb.root.updateMatrixWorld(true); return p; }
  function lambHugsJesus(p) {
    lamb.root.updateMatrixWorld(true); jesus.root.updateMatrixWorld(true);
    const neck = jesus.bones.neck.localToWorld(V(-0.06, 0.04, -0.03));
    const r = reach(lamb, p, 'R', neck.toArray(), { key: 'hugJ', tip: 0.05, guess: [-1.3, 0.3, -0.5, -1.0, 0] });
    return { ...p, shoulderR: r.shoulderR, elbowR: r.elbowR, handR: r.handR, shoulderL: [-0.6, 0, 0.35], elbowL: [-0.9, 0, 0] };
  }

  // ------------------------------------------------------------------ update
  function update(ctx) {
    const { t, beat, local, u } = ctx;
    const b = beat.shot;
    const night = beat.index >= FIELD0;
    const fieldNow = inField(beat);

    kit.shot(camera, shotFor(beat, t), u);
    // light: dusk deepening in the square, night from the field on
    set.setShadowFocus(...(fieldNow ? [-16.6, -1.0] : b === 'square' || b === 'final' ? [-0.3, 1.6] : [0, 1.2]));
    set.setDusk(night ? 2 : lerp(0.82, 1.0, seg(t, 0, B.gate.end)));
    renderer.toneMappingExposure = night ? 1.18 : 1.0;
    camera.getWorldDirection(_dir);
    fill.position.copy(camera.position).add(V(0, 0.6, 0));
    fill.target.position.copy(camera.position).addScaledVector(_dir, 4);
    fill.intensity = night ? 0.6 : 0.15;
    field.flies.userData.on = fieldNow ? 1 : 0;
    // the canes over the Lamb swing open while Jesus frees it
    field.setTangle(beat.index < idx('jesusKneels') ? 0 : b === 'jesusKneels' ? ease.inOut(seg(local, 0.35, 1.3)) : 1);

    // ======================= JESUS
    let jesusP;
    {
      const talk = ctx.talk('JESUS'); const id = idle(jesus, t, { seed: 7, talk: talk * 0.5 });
      const stand = { ...RELAX, torso: [0.02, 0, 0], head: [0.04, 0, 0] };
      const LANTERN_SIDE = { shoulderL: [0.02, 0, 0.13], elbowL: [-0.32, 0, 0], handL: [0, 0, 0] };
      const LANTERN_UP = { shoulderL: [-0.95, 0.1, 0.22], elbowL: [-0.75, 0, 0], handL: [0.2, 0, 0] };
      const LANTERN_HIGH = { shoulderL: [-2.0, 0.1, 0.32], elbowL: [-0.25, 0, 0], handL: [0.3, 0, 0] };
      let p = { ...stand, ...LANTERN_SIDE }; let expr = 'calm'; let holds = 'lantern'; let carrying = false;
      if (beat.index <= idx('jesusClose')) {
        place(jesus, SQ.jesus[0], SQ.jesus[1], yawTo(SQ.jesus, SQ.nb) + 0.2);
        p.head = [0.08, -0.05, 0];
        if (b === 'squareDusk' || b === 'emptySpot') { expr = 'calm'; p.head = [0.1, b === 'emptySpot' ? -0.35 : 0.0, 0]; }
        if (b === 'jesusLantern') {
          const k = ease.inOut(seg(local, 0.3, 1.1));
          p = mixPose(p, { ...p, ...LANTERN_UP }, k);
          // looks out toward the field (west), then back to them
          const look = ease.inOut(seg(local, 2.2, 3.0)) * (1 - ease.inOut(seg(local, 4.0, 4.7)));
          p.head = [0.02, lerp(0.15, -0.75, look), 0]; p.torso = [0.02, lerp(0, -0.25, look), 0];
          expr = look > 0.5 ? 'determined' : 'calm';
        }
        if (b === 'clayWorried' || b === 'clayGroup') { p = { ...p, ...LANTERN_UP }; p.head = [0.12, 0.55, 0]; expr = 'calm'; }
        if (b === 'jesusClose') {
          p = { ...p, ...LANTERN_UP }; p.head = [0.1, 0.5, 0.04]; expr = 'happy';
          // turns to go at the end of the line
          const turn = ease.inOut(seg(local, beat.dur - 0.6, beat.dur));
          jesus.root.rotation.y = lerp(jesus.root.rotation.y, -PI / 2, turn);
          p.head[1] = lerp(0.5, 0.2, turn);
        }
      } else if (b === 'gate') {
        const w = local / beat.dur, x = lerp(0.7, -2.6, w);
        place(jesus, x, lerp(0.5, 0.55, w), -PI / 2 - 0.03);
        p = addPose(stand, walkPose((0.7 - x) / 0.62 * PI, 0.85)); p = { ...p, ...LANTERN_UP };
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
          // right hand draws the canes aside, then the left cups the Lamb's cheek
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
          // still kneeling, the Lamb free in front of Him, glancing up at Clay
          lambAtBush();
          const cheek = lamb.bones.head.localToWorld(V(0.12, 0.12, 0.12));
          const l = reach(jesus, kneel, 'L', cheek.toArray(), { key: 'cheek', tip: 0.05, guess: [-1.1, 0.3, 0.2, -0.7, 0] });
          p = { ...p, shoulderL: l.shoulderL, elbowL: l.elbowL, handL: l.handL };
          p.head = [0.2, lerp(0, 0.9, ease.inOut(seg(local, 1.6, 2.3))), 0]; expr = 'happy';
        } else { // carry: scoops the Lamb up, stands and turns toward Clay
          const rise = ease.inOut(seg(local, 0.7, 1.7)), turn = ease.inOut(seg(local, 0.9, 2.1));
          jesus.root.rotation.y = lerp(jesus.root.rotation.y, yawTo(F.jesusKneel, F.clayWatch), turn);
          // looks at the Lamb in His arms, then up at Clay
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
      } else { // square, final
        holds = null;
        place(jesus, SQ2.jesus[0], SQ2.jesus[1], -0.6);
        p = { ...stand }; expr = 'happy';
        carrying = b === 'square' && local < 0.55;
        p.head = [0.1, 0.1, 0];
        if (b === 'square') p.head = [0.12, lerp(-0.6, 0.15, ease.inOut(seg(local, 1.0, 1.8))), 0];
        else p.head = [0.12, 0.25, 0.03];
      }
      if (carrying) {
        p = withIdle(p, id, 0.6);
        jesus.pose(p); carryLamb();
        // carry arms solved against the standing carry; the scoop blends in
        const held = carryArms({ ...p });
        let k = 1;
        if (b === 'carry') k = ease.inOut(seg(local, 0.1, 0.8));
        if (b === 'square') k = 1 - ease.inOut(seg(local, 0.25, 0.55));
        p = mixPose(p, held, k);
      } else {
        p = withIdle(p, id, 0.6);
      }
      // hand on Clay's shoulder ("Especially then" and the last shot)
      if (b === 'twoShotWalk' || b === 'final') {
        jesus.pose(p); jesus.root.updateMatrixWorld(true);
        place(clay, ...(b === 'final' ? [SQ2.clay[0], SQ2.clay[1], yawTo(SQ2.clay, SQ2.jesus)] : [homePos(t).j[0] + HOMEWARD.clayOff[0], homePos(t).j[1] + HOMEWARD.clayOff[1], PI / 2]));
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
      if (beat.index <= idx('jesusLantern')) {
        place(clay, SQ.clay[0], SQ.clay[1], 0);
        p = { ...RELAX, ...SIT_CLAY, torso: [0.05, 0, 0], shoulderL: [-0.1, 0, 0.18], shoulderR: [-0.1, 0, -0.18], elbowL: [-0.3, 0, 0], elbowR: [-0.3, 0, 0] };
        p.head = [0.05, b === 'emptySpot' ? -0.55 : -0.35, 0]; expr = 'worried';
        if (b === 'jesusLantern') { p.head = [0.0, lerp(-0.2, 0.6, ease.inOut(seg(local, 0.4, 1.2))), 0]; expr = 'worried'; }
      } else if (beat.index <= idx('jesusClose')) {
        place(clay, SQ.clayStand[0], SQ.clayStand[1], yawTo(SQ.clayStand, SQ.jesus) - 0.25);
        expr = 'worried';
        if (b === 'clayWorried') {
          // glances up at the darkening sky, then back to Jesus
          const up = Math.sin(seg(local, 0.3, 1.5) * PI);
          p.head = [lerp(0.05, -0.35, up), lerp(0.1, -0.5, up), 0];
          p.shoulderL = [-0.25, 0, 0.25]; p.elbowL = [-1.1, 0, 0]; p.shoulderR = [-0.25, 0, -0.25]; p.elbowR = [-1.1, 0, 0];
        } else if (b === 'clayGroup') {
          const k = ease.inOut(seg(local, 0.3, 0.9)) * (1 - ease.inOut(seg(local, 2.9, 3.5)));
          p.shoulderL = [lerp(0.05, -0.55, k), lerp(0, 0.5, k), lerp(0.06, 0.95, k)]; p.elbowL = [lerp(-0.18, -0.25, k), 0, 0];
          p.shoulderR = [lerp(-0.03, -0.55, k), lerp(0, -0.5, k), lerp(-0.05, -0.95, k)]; p.elbowR = [lerp(-0.3, -0.25, k), 0, 0];
          p.head = [0.0, Math.sin(local * 2.2) * 0.25, 0]; p.torso = [0, Math.sin(local * 2.2) * 0.12, 0];
        } else { p.head = [-0.05, 0.05, 0]; expr = 'sad'; }
      } else if (b === 'gate') {
        // calls after Him, then runs
        const run = seg(local, 2.7, beat.dur);
        const x = lerp(0.0, -1.3, ease.in(run));
        place(clay, x, lerp(1.15, 1.0, run), -PI / 2 + 0.15 * (1 - run));
        p = addPose(stand, walkPose((0.0 - x) / 0.38 * PI, 1.1 * Math.min(1, run * 3)));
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
      } else { // square, final
        clayHolds = true;
        place(clay, SQ2.clay[0], SQ2.clay[1], yawTo(SQ2.clay, SQ2.jesus));
        p.shoulderR = [-0.12, 0, -0.12]; p.elbowR = [-0.35, 0, 0];
        p.head = [-0.3, 0.1, 0]; expr = 'happy';
        if (b === 'square') expr = local < 1.6 ? 'joy' : 'happy';
        if (b === 'final') { p.head = [-0.15, -0.15, 0.04]; }
      }
      p = withIdle(p, id);
      clay.pose(p);
      clay.setGlow(0);
      face(clay, expr, id.blink, talk);
    }

    // ======================= LANTERN
    {
      lantern.setLit(1, t);
      if (jesusP.holds === 'lantern') lantern.hold(grip(jesus, 'L'), jesus.root.rotation.y);
      else if (clayHolds) lantern.hold(grip(clay, 'R', 0.04), clay.root.rotation.y);
      else lantern.hold(V(F.lanternGround[0], 0.31, F.lanternGround[1]), 0.4);
    }

    // ======================= LAMB
    {
      const id = idle(lamb, t, { seed: 19 });
      let p = { ...RELAX }; let expr = 'sad';
      lamb.root.visible = beat.index >= FIELD0;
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
          // from sitting in the grass up into His arms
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
        p.head = [0.05, 0.4, 0.22]; expr = b === 'walkHome' ? 'calm' : 'happy';
        if (b === 'walkHome') expr = 'closed';
      } else if (b === 'square' || b === 'final') {
        // hops down, scampers to the Neighbor and hugs her
        const hop = ease.inOut(seg(local, 0.25, 0.7)), run = seg(local, 0.7, 1.45);
        const toNb = yawTo(SQ2.lambHug, SQ2.nb);
        if (b === 'square' && local < 0.7) {
          carryLamb();
          const from = lamb.root.position.clone(), fy = lamb.root.rotation.y;
          const to = V(SQ2.lambDrop[0], 0, SQ2.lambDrop[1]);
          const pos = from.lerp(to, hop); pos.y += Math.sin(hop * PI) * 0.12;
          lamb.root.position.copy(pos); lamb.root.rotation.y = lerp(fy, toNb, hop);
          p = mixPose(LAMB_CARRIED, { ...RELAX }, hop); expr = 'joy';
        } else if (b === 'square' && local < 1.45) {
          const x = lerp(SQ2.lambDrop[0], SQ2.lambHug[0], ease.inOut(run)), z = lerp(SQ2.lambDrop[1], SQ2.lambHug[1], ease.inOut(run));
          place(lamb, x, z, toNb);
          p = addPose({ ...RELAX }, walkPose(run * 4 * PI, 0.9 * (1 - ease.inOut(seg(run, 0.8, 1))))); expr = 'joy';
        } else {
          nbHomeBase();
          place(lamb, SQ2.lambHug[0], SQ2.lambHug[1], toNb);
          lamb.root.updateMatrixWorld(true);
          const neck = nb.bones.neck.getWorldPosition(V());
          const l = reach(lamb, RELAX, 'L', [neck.x, neck.y - 0.02, neck.z], { key: 'hugNbL', tip: 0.05, guess: [-1.4, 0.4, 0.4, -0.8, 0] });
          const r = reach(lamb, RELAX, 'R', [neck.x, neck.y - 0.02, neck.z], { key: 'hugNbR', tip: 0.05, guess: [-1.4, -0.4, -0.4, -0.8, 0] });
          const k = b === 'square' ? ease.inOut(seg(local, 1.4, 1.9)) : 1;
          p = mixPose({ ...RELAX }, { ...RELAX, shoulderL: l.shoulderL, elbowL: l.elbowL, handL: l.handL, shoulderR: r.shoulderR, elbowR: r.elbowR, handR: r.handR, head: [-0.15, 0.3, 0.1] }, k);
          expr = 'joy';
          if (b === 'final') expr = 'closed';
        }
      }
      lamb.pose(withIdle(p, id));
      face(lamb, expr, id.blink, 0);
    }

    // ======================= NEIGHBOR
    {
      const talk = ctx.talk('NEIGHBOR'); const id = idle(nb, t, { seed: 11, talk: talk * 0.6 });
      const stand = { ...RELAX, head: [0.0, 0, 0] };
      let p = { ...stand }; let expr = 'worried';
      nb.root.visible = !fieldNow;
      if (beat.index <= idx('gate')) {
        place(nb, SQ.nb[0], SQ.nb[1], yawTo(SQ.nb, [0.45, 0.3]));
        // hands clasped in front
        const clasp = { shoulderL: [-0.45, -0.3, 0.05], elbowL: [-1.3, 0, 0], shoulderR: [-0.45, 0.3, -0.05], elbowR: [-1.3, 0, 0] };
        p = { ...p, ...clasp };
        if (b === 'squareDusk') { p.head = [0.05, Math.sin(seg(local, 0, 2.6) * PI * 2) * 0.45, 0]; }
        else if (b === 'emptySpot') {
          // turns to the empty mat and points at it
          const tr = ease.inOut(seg(local, 0.0, 0.5));
          nb.root.rotation.y = lerp(nb.root.rotation.y, yawTo(SQ.nb, MAT), tr);
          const pt = ease.inOut(seg(local, 0.3, 0.8));
          p.shoulderL = [lerp(-0.45, -0.75, pt), lerp(-0.3, 0.1, pt), lerp(0.05, 0.2, pt)]; p.elbowL = [lerp(-1.3, -0.15, pt), 0, 0];
          p.head = [0.42, 0, 0];
        } else { p.head = [0.15, 0.2, 0]; expr = b === 'jesusClose' ? 'calm' : 'worried'; }
      } else {
        // home again: kneels with open arms, then hugs the Lamb
        p = nbHomeBase(); expr = 'joy';
        const hugK = b === 'square' ? ease.inOut(seg(local, 1.45, 2.0)) : 1;
        if (hugK > 0) {
          nb.pose(p); nb.root.updateMatrixWorld(true); lamb.root.updateMatrixWorld(true);
          const back = lamb.bones.chest.localToWorld(V(0, 0.02, -0.16));
          const l = reach(nb, p, 'L', [back.x, back.y, back.z], { key: 'hugL', tip: 0.06, guess: [-1.2, 0.5, 0.3, -1.2, 0] });
          const r = reach(nb, p, 'R', [back.x, back.y + 0.05, back.z], { key: 'hugR', tip: 0.06, guess: [-1.2, -0.5, -0.3, -1.2, 0] });
          p = mixPose(p, { ...p, shoulderL: l.shoulderL, elbowL: l.elbowL, handL: l.handL, shoulderR: r.shoulderR, elbowR: r.elbowR, handR: r.handR, head: [0.25, 0.25, 0.12] }, hugK);
          expr = hugK > 0.5 ? 'closed' : 'joy';
          if (b === 'final') expr = local > 4 ? 'happy' : 'closed';
        }
      }
      p = withIdle(p, id, 0.8);
      nb.pose(p);
      face(nb, expr, id.blink, talk);
    }

    // ======================= SPARROW (on the lamppost; sings when they come home)
    {
      const id = idle(sparrow, t, { seed: 23 });
      let p = { ...RELAX }; let expr = 'worried'; let talk = 0;
      sparrow.root.visible = !fieldNow;
      sparrow.root.position.set(LAMP.perch[0], LAMP.perch[1] + 0.012, LAMP.perch[2]); sparrow.root.rotation.y = -0.6;
      if (b === 'square' || b === 'final') {
        const sing = b === 'square' ? seg(local, 1.6, 2.0) : 1;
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

  return { scene, update, mascot, points, cast: { clay, jesus, nb, lamb, sparrow } };
}
