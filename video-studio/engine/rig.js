// Posing helpers for the low-poly cast (engine/cast/*): sitting on a ledge,
// a walk cycle, and a small arm IK solver for touches (a hand on a shoulder,
// a hand over the crack, a finger on a thumbprint).
// All poses use the shared keys of engine/lowpoly.js (torso, head, shoulderL,
// elbowL, handL, hipL, kneeL, footL, ... + drop/bob).
import * as THREE from 'three';

export const RELAX = { torso: [0, 0.04, 0.025], head: [0.05, -0.08, -0.05], shoulderL: [0.05, 0, 0.06], shoulderR: [-0.03, 0, -0.05], elbowL: [-0.18, 0, 0], elbowR: [-0.3, 0, 0] };

const J = (ch, name) => ch.skel.joints[name].pos;

/**
 * Sit on a ledge of height `seat` (metres, top surface): thighs level, shins
 * hanging straight down, or slanted forward when they are too long to fit.
 * Returns a pose fragment.
 */
export function sitPose(ch, seat, { spread = 0.06, tuck = 0 } = {}) {
  const hipY = J(ch, 'upLegL')[1], kneeY = J(ch, 'legL')[1], ankleY = J(ch, 'footL')[1];
  const pad = Math.max(0.035, (hipY - kneeY) * 0.16); // half a thigh's thickness, roughly
  const drop = hipY - (seat + pad);
  const lower = kneeY - ankleY + ankleY * 0.9; // knee to sole
  const hang = seat + pad;                       // knee height when seated
  const a = lower > hang ? Math.acos(Math.min(1, hang / lower)) : 0;
  const knee = 1.5 - a + tuck;
  return {
    hipL: [-1.5, 0, spread], hipR: [-1.5, 0, -spread],
    kneeL: [knee, 0, 0], kneeR: [knee, 0, 0],
    footL: [a * 0.6, 0, 0], footR: [a * 0.6, 0, 0],
    drop,
  };
}

/** Walk cycle at phase p (radians). amp ~ 1 for a brisk walk. */
export function walkPose(p, amp = 1) {
  const s = Math.sin(p), c = Math.cos(p);
  return {
    hipL: [-0.42 * s * amp, 0, 0.03], hipR: [0.42 * s * amp, 0, -0.03],
    kneeL: [Math.max(0, -c) * 0.75 * amp + 0.06, 0, 0], kneeR: [Math.max(0, c) * 0.75 * amp + 0.06, 0, 0],
    footL: [0.15 * s * amp, 0, 0], footR: [-0.15 * s * amp, 0, 0],
    shoulderL: [0.32 * s * amp, 0, 0.08], shoulderR: [-0.32 * s * amp, 0, -0.08],
    elbowL: [-0.25 - 0.12 * Math.max(0, s) * amp, 0, 0], elbowR: [-0.25 - 0.12 * Math.max(0, -s) * amp, 0, 0],
    torso: [0.03, 0.05 * s * amp, 0],
    bob: Math.abs(c) * 0.025 * amp,
  };
}

// ------------------------------------------------------------------ arm IK
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _t = new THREE.Vector3();
const cache = new Map();

function tipOf(ch, side, tip, out) {
  const hand = ch.bones['hand' + side], fore = ch.bones['foreArm' + side];
  hand.getWorldPosition(out); fore.getWorldPosition(_w);
  _v.copy(out).sub(_w).normalize();
  return out.addScaledVector(_v, tip);
}

/**
 * Solve shoulder + elbow (+ a little wrist) so the hand reaches a world point.
 *   ch      character (its root must already be placed in the scene)
 *   base    the rest of the pose this frame (the arm keys are overwritten)
 *   side    'L' | 'R'
 *   target  [x, y, z] world point for the fingertips (tip metres past the wrist)
 * The result is cached by `key`: solve once per shot, reuse every frame.
 */
export function reach(ch, base, side, target, { key, tip = 0.09, guess } = {}) {
  const k = key && `${ch.name}:${key}`;
  if (k && cache.has(k)) return cache.get(k);
  const S = 'shoulder' + side, E = 'elbow' + side, H = 'hand' + side;
  const sgn = side === 'L' ? 1 : -1;
  let p = guess ? [...guess] : [-0.6, 0, sgn * 0.15, -0.6, 0];
  _t.set(...target);
  const f = (q) => {
    ch.pose({ ...base, [S]: [q[0], q[1], q[2]], [E]: [q[3], 0, 0], [H]: [q[4], 0, 0] });
    ch.root.updateMatrixWorld(true);
    const d = tipOf(ch, side, tip, _v.clone()).distanceTo(_t);
    // keep the elbow bending the natural way and the wrist quiet
    const pen = Math.max(0, q[3]) * 2 + Math.max(0, -2.5 - q[3]) * 2 + Math.abs(q[4]) * 0.02 + Math.abs(q[1]) * 0.01;
    return d + pen;
  };
  let best = f(p), step = 0.4;
  for (let it = 0; it < 200 && step > 0.002; it++) {
    let moved = false;
    for (let i = 0; i < 5; i++) {
      for (const dir of [1, -1]) {
        const q = [...p]; q[i] += dir * step;
        const v = f(q);
        if (v < best) { best = v; p = q; moved = true; }
      }
    }
    if (!moved) step *= 0.5;
  }
  const out = { [S]: [p[0], p[1], p[2]], [E]: [p[3], 0, 0], [H]: [p[4], 0, 0], err: best };
  ch.pose(base); ch.root.updateMatrixWorld(true);
  if (k) cache.set(k, out);
  return out;
}

/** World position of a point given in a bone's rest-space offset (e.g. Clay's crack). */
export function boneWorld(ch, bone, local = [0, 0, 0]) {
  ch.root.updateMatrixWorld(true);
  return ch.bones[bone].localToWorld(new THREE.Vector3(...local));
}

/** Head rotation [x, y] that turns a character's face toward a world point. */
export function lookAtAngles(ch, target, { max = 0.9 } = {}) {
  const head = ch.bones.head; const hp = head.getWorldPosition(new THREE.Vector3());
  const inv = ch.root.getWorldQuaternion(new THREE.Quaternion()).invert();
  const d = new THREE.Vector3(...target).sub(hp).applyQuaternion(inv);
  const yaw = Math.atan2(d.x, d.z), pitch = -Math.atan2(d.y, Math.hypot(d.x, d.z));
  const c = (v) => Math.max(-max, Math.min(max, v));
  return [c(pitch), c(yaw)];
}
