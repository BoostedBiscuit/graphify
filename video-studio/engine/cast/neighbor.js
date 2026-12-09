// THE NEIGHBOR — side character: the person the main character compares
// themselves to. A distinctive human built on the shared human generator:
// a big cloud of dark curls (signature silhouette), round glasses, an
// oversized hand-knit mustard scarf with cream stripes, a slate-blue
// double-breasted coat, a patched tan satchel, charcoal jeans, oxblood boots.
import * as THREE from 'three';
import { makeHuman, around } from './human.js';
import { prop, flatMat } from './creature.js';

export const NEIGHBOR = {
  skin: '#a8704c', coat: '#4b6283', coatDark: '#3c4f6b', button: '#2a2522', scarf: '#d6a32e', stripe: '#efe6d2',
  jeans: '#33363d', boot: '#5a2a24', sole: '#22191a', hair: '#2a1a12', hairHi: '#3b2619', glasses: '#1e1a18',
  bag: '#9a6b3f', bagDark: '#7a5230', patches: ['#b8423a', '#3f6fa8', '#d2a23a', '#5d8a4e'], brow: '#1e140e', lip: '#6a3428',
};

export function makeNeighbor(o = {}) {
  const C = NEIGHBOR;
  return makeHuman({
    name: 'NEIGHBOR', body: 'woman', height: 1.68, skin: C.skin, seed: 51, style: o.style,
    zones: {
      hips: { color: C.coat }, waist: { color: C.coat },
      torso: { color: C.coat, inflate: 1.12 }, collar: { color: C.coat, inflate: 1.1 },
      upperArm: { color: C.coat, inflate: 1.13 }, forearm: { color: C.coat, inflate: 1.2 }, wrist: { color: C.coatDark, inflate: 1.34 },
      thigh: { color: C.jeans, inflate: 1.03 }, knee: { color: C.jeans, inflate: 1.04 }, shin: { color: C.jeans, inflate: 1.04 },
      ankle: { color: C.boot, inflate: 1.24 }, foot: { color: C.boot, inflate: 1.16, sole: C.sole },
    },
    face: { brow: C.brow, lip: C.lip, eye: '#1a100a', browT: 1.1 },

    extras(B, c) {
      const { P, lerp, wrap } = c; const s = P.s; const hh = P.hh;
      const R = c.rand;

      // coat skirt to mid-thigh, flaring, following the legs on each side
      const hemY = lerp(P.hipJ, P.knee, 0.45);
      const skirtW = (v) => {
        const a = c.clamp01((P.hips - v.y) / (P.hips - hemY)) * c.clamp01(Math.abs(v.x) / (0.1 * s)) * 0.8;
        return [['hips', 1 - a], [v.x > 0 ? 'upLegL' : 'upLegR', a]];
      };
      wrap('torso', P.waist - 0.02 * s, hemY, { inflate: (u) => 1.06 + 0.3 * u, rings: 4, n: 14, color: C.coat, w: skirtW,
        colorAt: (i, k, u) => (u > 0.74 ? C.coatDark : null) });
      // darker cuffs
      for (const S of ['L', 'R']) wrap('arm' + S, P.wrist + 0.07 * s, P.wrist + 0.004 * s, { inflate: 1.08, rings: 1, color: C.coatDark });
      // boot shafts
      for (const S of ['L', 'R']) wrap('leg' + S, P.foot + 0.12 * s, P.foot + 0.01 * s, { inflate: 1.1, rings: 2, color: C.boot });

      // hair: a big rounded cloud of curls. Row 0 sits on the scalp at the
      // hairline; the rest lies on a lumpy ellipsoid around the head (narrower
      // at the front so it doesn't overhang the face), closing at the top.
      {
        const hairline = around(0.74, 0.4, 0.17);
        const Cc = [0, P.chin + 0.6 * hh, -0.07 * hh];
        const rows = 8, n = 24, out = [];
        for (let j = 0; j <= rows; j++) {
          const f = j / rows; const row = [];
          for (let k = 0; k < n; k++) {
            const th = Math.PI / 2 + (2 * Math.PI * k) / n;
            const b0 = c.headPoint(hairline(th), th, 0.015 * hh);
            const hd = Math.hypot(b0[0] - Cc[0], b0[2] - Cc[2]);
            const phi0 = Math.atan2(b0[1] - Cc[1], hd);
            const phi = lerp(phi0, Math.PI / 2, f * 0.97);
            const Rz = Math.sin(th) > 0 ? lerp(0.62, 0.46, Math.sin(th)) : 0.64;
            const noise = 1 + (R() - 0.5) * 0.16;
            const cp = [Cc[0] + Math.cos(phi) * Math.cos(th) * 0.64 * hh * noise, Cc[1] + Math.sin(phi) * 0.6 * hh * noise, Cc[2] + Math.cos(phi) * Math.sin(th) * Rz * hh * noise];
            const m = j === 0 ? 0 : j === 1 ? 0.75 : 1;
            row.push({ v: [lerp(b0[0], cp[0], m), lerp(b0[1], cp[1], m), lerp(b0[2], cp[2], m)], w: 'head' });
          }
          out.push(row);
        }
        B.grid(out, { color: C.hair, colorAt: () => (R() < 0.3 ? C.hairHi : C.hair), closed: true, capEnd: true, capLift: [0, 0.03 * hh, 0], jitter: 0.12 });
      }

      // oversized scarf: a chunky striped roll around the neck + one long tail in front
      const stripe = (i) => (i % 2 === 1 ? C.stripe : C.scarf);
      const lumpy = () => { const p = R() * 6; return (th) => 1 + 0.07 * Math.sin(4 * th + p) + 0.04 * Math.sin(7 * th + p * 2); };
      B.loft([
        { p: [0, P.neck - 0.06 * s, -0.005 * s], r: [0.122 * s, 0.104 * s], w: 'chest', shape: lumpy() },
        { p: [0, P.neck - 0.03 * s, 0.0], r: [0.13 * s, 0.115 * s], w: [['chest', 0.6], ['neck', 0.4]], shape: lumpy() },
        { p: [0, P.neck + 0.005 * s, 0.006 * s], r: [0.122 * s, 0.112 * s], w: [['chest', 0.3], ['neck', 0.7]], shape: lumpy() },
        { p: [0, P.neck + 0.04 * s, 0.01 * s], r: [0.104 * s, 0.098 * s], w: 'neck', shape: lumpy() },
        { p: [0, P.neck + 0.062 * s, 0.012 * s], r: [0.08 * s, 0.076 * s], w: 'neck', shape: lumpy() },
        { p: [0, P.neck + 0.066 * s, 0.012 * s], r: [0.049 * s, 0.048 * s], w: 'neck' },
      ], { n: 12, color: C.scarf, colorAt: (i) => (i === 0 || i === 2 ? C.stripe : C.scarf), capStart: true, jitter: 0.08 });
      const tail = [];
      for (let i = 0; i <= 7; i++) {
        const y = lerp(P.neck - 0.05 * s, P.waist - 0.06 * s, i / 7);
        const front = c.surf('torso', y, Math.PI / 2 - 0.42, 0.028 * s);
        tail.push({ p: [front[0], y, front[2]], r: [0.034 * s, 0.014 * s], w: y > P.chest ? 'chest' : y > P.waist ? [['spine', 0.5], ['chest', 0.5]] : 'spine', shape: lumpy() });
      }
      B.loft(tail, { n: 8, color: C.scarf, colorAt: (i) => stripe(i), capEnd: true, ref: [0, 0, 1], jitter: 0.08 });

      // satchel strap: over the left shoulder, across the chest to the right hip
      // [angle from the front toward the character's left, height, extra pad]
      const strap = [
        [2.0, P.shoulder - 0.06 * s, 0.004], [1.45, P.shoulder - 0.01 * s, 0.006], [0.85, P.chest + 0.1 * s, 0.006],
        [0.25, P.chest - 0.02 * s, 0.006], [-0.35, P.waist + 0.03 * s, 0.008], [-0.85, P.hips - 0.02 * s, 0.03],
      ].map(([a, y, pad]) => {
        const q = c.surf('torso', y, Math.PI / 2 - a, pad * s);
        return { p: q, nrm: [q[0], y > P.shoulder - 0.04 * s ? 0.6 : 0.05, q[2]], w: y > P.chest ? 'chest' : y > P.waist ? 'spine' : 'hips' };
      });
      B.ribbon(strap, 0.032 * s, C.bagDark, { jitter: 0.03 });
    },

    attach(ch, c) {
      const { P } = c; const s = P.s; const hh = P.hh;
      // double-breasted buttons
      const bm = flatMat(C.button, { roughness: 0.6 });
      for (const y of [P.chest - 0.03 * s, P.waist + 0.06 * s, P.waist - 0.04 * s]) {
        for (const x of [0.042, -0.042]) {
          const q = c.sample('torso', y); const th = Math.acos(Math.max(-1, Math.min(1, (x * s) / q.r[0])));
          const p = c.surf('torso', y, th, 0.004 * s);
          const b = new THREE.Mesh(new THREE.CylinderGeometry(0.009 * s, 0.009 * s, 0.006 * s, 7), bm);
          b.geometry.rotateX(Math.PI / 2);
          prop(ch, y > P.chest - 0.08 * s ? 'chest' : 'spine', b, p, [0, x * 4, 0]);
        }
      }
      // round glasses
      const gm = flatMat(C.glasses, { roughness: 0.4 });
      const er = c.headAt(0.5); const ex = (0.112 + 0.024 * P.eye) * hh;
      const eth = Math.acos(ex / er.rx); const eye = c.headPoint(0.5, eth, 0);
      const lensR = 0.085 * hh;
      for (const sx of [1, -1]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(lensR, 0.0075 * hh, 5, 14), gm);
        prop(ch, 'head', ring, [sx * ex * 1.02, eye[1] + 0.004 * hh, eye[2] + 0.04 * hh], [0, sx * 0.22, 0]);
        const tmp = c.headPoint(0.5, sx > 0 ? 0.2 : Math.PI - 0.2, 0.012 * hh);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.008 * hh, 0.012 * hh, 0.3 * hh), gm);
        prop(ch, 'head', arm, [sx * (er.rx + 0.01 * hh), eye[1] + 0.01 * hh, (eye[2] + tmp[2]) / 2 - 0.02 * hh], [0, sx * 0.08, 0]);
      }
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(ex * 2 - lensR * 2.05, 0.01 * hh, 0.01 * hh), gm);
      prop(ch, 'head', bridge, [0, eye[1] + 0.03 * hh, eye[2] + 0.07 * hh]);

      // patched satchel at the right hip
      const bag = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.22 * s, 0.17 * s, 0.06 * s), flatMat(C.bag));
      const flap = new THREE.Mesh(new THREE.BoxGeometry(0.224 * s, 0.085 * s, 0.064 * s), flatMat(C.bagDark));
      flap.position.y = 0.045 * s;
      bag.add(body, flap);
      C.patches.forEach((col, i) => {
        const shape = i % 2 ? new THREE.CircleGeometry(0.022 * s, 6) : new THREE.PlaneGeometry(0.04 * s, 0.032 * s);
        const m = new THREE.Mesh(shape, flatMat(col, { side: THREE.DoubleSide }));
        m.position.set((-0.07 + i * 0.047) * s, (i % 2 ? -0.035 : -0.045) * s, 0.031 * s); m.rotation.z = (i - 1.5) * 0.25;
        bag.add(m);
      });
      bag.traverse((m) => { m.castShadow = true; });
      prop(ch, 'hips', bag, [-0.215 * s, P.hips - 0.05 * s, 0.055 * s], [0, -0.75, 0.04]);
    },
  });
}
