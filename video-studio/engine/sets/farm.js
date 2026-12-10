// The farmyard (episode 2, "Just Lost"): a red barn where the flock sleeps,
// a dirt yard, a low stone wall, a lamppost, the village beyond. Built with the
// low-poly scenery kit (engine/sets/scenery.js): crisp facets, bright flat
// colours, and background motion (clouds, swaying trees and grass, chimney
// smoke, a windmill, birds at dusk).
// Layout (metres; the field set lies west of the fence at x = -8.8):
//   barn        x BARN.x0..x1, front (open doors) at z BARN.zf, facing +z
//   flock       FLOCK: nine spots on the straw inside; NEST: the little one's spot
//   wall        x WALL.x0..x1 at z ~0, seat height SEAT (Clay sits on it)
//   lamppost    LAMP (the Sparrow perches on its crossbar)
//   path        from the yard west along z ~1 to the field gate
// setDusk(k): 0 = late afternoon, 1 = dusk, 2 = night (as in village.js).
import * as THREE from 'three';
import { Bucket, std, skyDome, prism, rotY } from './village.js';
import { rng, lerp } from '../kit.js';
import { LP, swayMesh, tree, pine, bush, rock, tuft, hill, terrain, makeClouds, makeSmoke, makeWindmill, makeBirds } from './scenery.js';

export const SEAT = 0.48;
export const BARN = { x0: -5.3, x1: -0.5, zf: -1.0, zb: -5.4, d0: -4.3, d1: -1.5, doorH: 2.4, wallH: 2.8, ridge: 4.75, t: 0.14 };
export const WALL = { x0: 0.0, x1: 4.4, zf: 0.18, zb: -0.26 };
export const LAMP = { pos: [2.75, 0, 0.62], perch: [2.97, 2.52, 0.62], light: [2.75, 2.78, 0.62] };
// the little one's spot (empty straw at the front) and the nine others: [x, z, yaw]
export const NEST = [-2.5, -1.5];
export const FLOCK = [
  [-3.95, -1.7, 0.4], [-3.2, -1.55, -0.2], [-1.85, -1.85, -0.7],
  [-3.6, -2.75, 0.9], [-2.75, -2.6, 0.1], [-2.0, -2.95, -0.5],
  [-4.0, -3.85, 1.4], [-3.1, -3.75, 0.3], [-2.3, -3.95, -0.9],
];

const hash = (x, z) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };

export function buildFarm(scene, { seed = 7 } = {}) {
  const R = rng(seed);
  const solid = new Bucket();      // opaque, lit
  const glass = new Bucket();      // windows + lantern glass (glow at dusk)
  const swayTree = new Bucket();   // tree crowns and bushes (wind)
  const swayGrass = new Bucket();  // grass tufts (wind)

  // ---------------------------------------------------------------- ground
  const inYard = (x, z) => (((x + 2.6) / 3.6) ** 2 + ((z - 0.7) / 1.9) ** 2 < 1) || (z > 0.3 && z < 1.75 && x < -2 && x > -9);
  const underBarn = (x, z) => x > BARN.x0 - 0.2 && x < BARN.x1 + 0.2 && z < BARN.zf + 0.1 && z > BARN.zb - 0.2;
  solid.geos.push(terrain({
    w: 46, d: 50, cx: 9, cz: -9, cell: 1.15, seed: seed + 1, noise: 0,
    height: (x, z) => {
      if (underBarn(x, z)) return 0;
      const near = x > -9 && x < 7.5 && z > -6 && z < 7;
      const lift = Math.max(0, -z - 6) * 0.13 + Math.max(0, x - 7.5) * 0.07 + Math.max(0, z - 7) * 0.05;
      return near ? (hash(x, z) - 0.5) * 0.02 : lift * (0.8 + 0.4 * Math.sin(x * 0.31 + z * 0.17)) + (hash(x, z) - 0.5) * 0.16;
    },
    colorAt: (x, z) => (inYard(x, z) ? LP.dirt : (z < -12 || x > 14) ? LP.grassFar : null),
    palette: LP.grass, shade: 0.06,
  }));
  // a few stepping stones and pebbles on the path
  for (let i = 0; i < 14; i++) {
    const x = -8.4 + i * 0.5 + (R() - 0.5) * 0.3, z = 1.0 + (R() - 0.5) * 1.1;
    solid.add(new THREE.DodecahedronGeometry(0.05 + R() * 0.04, 0), LP.rock[i % 3], { pos: [x, 0.01, z], scale: [1.4, 0.4, 1.1], r: R, shade: 0.1 });
  }

  // ---------------------------------------------------------------- the barn
  const B = BARN, cx = (B.x0 + B.x1) / 2, W = B.x1 - B.x0, D = B.zf - B.zb, t = B.t;
  const RED = ['#c0473a', '#b84235', '#c84f40'], TRIM = '#f4ede0', ROOF = ['#5e6a80', '#566277', '#66728a'];
  const boards = (w, h, d, pos, cols = RED) => solid.add(new THREE.BoxGeometry(w, h, d, Math.max(1, Math.round(w / 0.45)), 2, 1), cols[Math.floor(R() * cols.length)], { pos, jitter: 0.02, r: R, shade: 0.07 });
  boards(W, B.wallH, t, [cx, B.wallH / 2, B.zb + t / 2]);                          // back
  boards(t, B.wallH, D, [B.x0 + t / 2, B.wallH / 2, (B.zf + B.zb) / 2]);            // left side
  boards(t, B.wallH, D, [B.x1 - t / 2, B.wallH / 2, (B.zf + B.zb) / 2]);            // right side
  boards(B.d0 - B.x0, B.wallH, t, [(B.x0 + B.d0) / 2, B.wallH / 2, B.zf - t / 2]); // front, left of the door
  boards(B.x1 - B.d1, B.wallH, t, [(B.d1 + B.x1) / 2, B.wallH / 2, B.zf - t / 2]); // front, right of the door
  boards(B.d1 - B.d0, B.wallH - B.doorH, t, [(B.d0 + B.d1) / 2, (B.wallH + B.doorH) / 2, B.zf - t / 2]); // lintel
  // gables (front and back)
  for (const z of [B.zf - t, B.zb]) {
    const s = new THREE.Shape(); s.moveTo(B.x0 - cx, 0); s.lineTo(B.x1 - cx, 0); s.lineTo(0, B.ridge - B.wallH); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false }); g.translate(cx, B.wallH, z);
    solid.add(g, RED[1], { r: R, shade: 0.05 });
  }
  // roof: two slabs and a ridge cap
  {
    const eaveY = B.wallH - 0.18, topY = B.ridge + 0.1, over = 0.32;
    for (const side of [-1, 1]) {
      const ex = side < 0 ? B.x0 - over : B.x1 + over;
      const run = cx - ex, rise = topY - eaveY, L = Math.hypot(run, rise), a = Math.atan2(rise, run);
      const g = new THREE.BoxGeometry(L + 0.12, 0.13, D + 0.7, 6, 1, 6);
      solid.add(g, ROOF[Math.floor(R() * 3)], { pos: [(ex + cx) / 2, (eaveY + topY) / 2, (B.zf + B.zb) / 2], rot: [0, 0, side < 0 ? a : -Math.atan2(rise, -run)], jitter: 0.03, r: R, shade: 0.08 });
    }
    solid.add(new THREE.BoxGeometry(0.22, 0.16, D + 0.75), '#4b5568', { pos: [cx, topY + 0.04, (B.zf + B.zb) / 2], r: R });
  }
  // white trim: corners, door frame, gable edge; hay-loft door and a round vent
  for (const [x, z] of [[B.x0, B.zf], [B.x1, B.zf], [B.x0, B.zb], [B.x1, B.zb]]) solid.add(new THREE.BoxGeometry(0.17, B.wallH, 0.17), TRIM, { pos: [x + (x < cx ? 0.06 : -0.06), B.wallH / 2, z + (z > -3 ? -0.06 : 0.06)], r: R, shade: 0.03 });
  for (const x of [B.d0, B.d1]) solid.add(new THREE.BoxGeometry(0.14, B.doorH, 0.2), TRIM, { pos: [x, B.doorH / 2, B.zf - 0.05], r: R, shade: 0.03 });
  solid.add(new THREE.BoxGeometry(B.d1 - B.d0 + 0.14, 0.14, 0.2), TRIM, { pos: [(B.d0 + B.d1) / 2, B.doorH + 0.06, B.zf - 0.05], r: R, shade: 0.03 });
  solid.add(new THREE.BoxGeometry(W + 0.1, 0.12, 0.18), TRIM, { pos: [cx, B.wallH - 0.02, B.zf - 0.03], r: R, shade: 0.03 });
  {
    const y = B.wallH + 0.85;
    solid.add(new THREE.BoxGeometry(0.95, 0.85, 0.06), '#7a3a2f', { pos: [cx, y, B.zf + 0.01], r: R });
    for (const [w, h, dx, dy] of [[1.07, 0.09, 0, 0.47], [1.07, 0.09, 0, -0.47], [0.09, 1.0, 0.5, 0], [0.09, 1.0, -0.5, 0]]) solid.add(new THREE.BoxGeometry(w, h, 0.08), TRIM, { pos: [cx + dx, y + dy, B.zf + 0.03], r: R, shade: 0.02 });
    for (const s of [-1, 1]) solid.add(new THREE.BoxGeometry(1.18, 0.07, 0.05), TRIM, { pos: [cx, y, B.zf + 0.05], rot: [0, 0, s * 0.73], r: R, shade: 0.02 });
  }
  // inside: darker planks lining the walls (the lambs read against them)
  {
    const LIN = ['#8a5a3c', '#7f5236', '#94623f'];
    solid.add(new THREE.BoxGeometry(W - 2 * t - 0.02, B.wallH - 0.05, 0.04, 8, 1, 1), LIN[0], { pos: [cx, B.wallH / 2, B.zb + t + 0.02], jitter: 0.012, r: R, shade: 0.1 });
    for (const x of [B.x0 + t + 0.02, B.x1 - t - 0.02]) solid.add(new THREE.BoxGeometry(0.04, B.wallH - 0.05, D - t - 0.06, 1, 1, 7), LIN[1], { pos: [x, B.wallH / 2, (B.zf + B.zb) / 2 - t / 2], jitter: 0.012, r: R, shade: 0.1 });
    for (const [x0, x1] of [[B.x0 + t, B.d0], [B.d1, B.x1 - t]]) solid.add(new THREE.BoxGeometry(x1 - x0, B.wallH - 0.05, 0.04, 2, 1, 1), LIN[2], { pos: [(x0 + x1) / 2, B.wallH / 2, B.zf - t - 0.02], r: R, shade: 0.1 });
    // underside of the roof
    for (const side of [-1, 1]) {
      const run = W / 2, rise = B.ridge - B.wallH, L = Math.hypot(run, rise), a = Math.atan2(rise, run);
      solid.add(new THREE.BoxGeometry(L, 0.03, D - 0.1), '#6e4a2f', { pos: [cx + side * run / 2, B.wallH + rise / 2 - 0.12, (B.zf + B.zb) / 2], rot: [0, 0, -side * a], r: R, shade: 0.06 });
    }
  }
  // inside: straw floor, hay bales, a trough along the back
  {
    const g = new THREE.PlaneGeometry(W - 2 * t, D - t, 9, 8).toNonIndexed(); g.rotateX(-Math.PI / 2); g.translate(cx, 0.012, (B.zf + B.zb) / 2 - t / 2);
    solid.add(g, '#e6c57c', { r: R, shade: 0.12 });
    for (let i = 0; i < 70; i++) { // loose straw, a little of it spilling out of the door
      const x = B.d0 + R() * (B.d1 - B.d0) + (R() - 0.5) * 0.6, z = B.zf + 0.9 - R() * 1.6;
      solid.add(new THREE.BoxGeometry(0.16 + R() * 0.1, 0.008, 0.012), ['#e9cd85', '#d9b866', '#f0d793'][i % 3], { pos: [x, 0.018, z], rot: [0, R() * 3.14, 0], r: R });
    }
    const bale = (x, y, z, yaw = 0) => solid.add(new THREE.BoxGeometry(0.95, 0.46, 0.55, 2, 1, 1), ['#e3bd5f', '#d8b257', '#ebc86d'][Math.floor(R() * 3)], { pos: [x, y + 0.23, z], rot: [0, yaw, 0], jitter: 0.03, r: R, shade: 0.08 });
    bale(B.x0 + 0.65, 0, B.zb + 0.5, 0.05); bale(B.x0 + 0.65, 0.46, B.zb + 0.5, -0.04); bale(B.x0 + 0.62, 0, B.zb + 1.1, 0.03);
    bale(B.x1 - 0.65, 0, B.zb + 0.5, -0.06);
    solid.add(new THREE.BoxGeometry(1.6, 0.32, 0.4), '#8a5a35', { pos: [cx + 0.3, 0.16, B.zb + 0.35], jitter: 0.015, r: R });
    solid.add(new THREE.BoxGeometry(1.45, 0.05, 0.3), '#e6c57c', { pos: [cx + 0.3, 0.31, B.zb + 0.35], r: R });
    // beam across the inside, with a hanging lantern
    solid.add(new THREE.BoxGeometry(W - 0.2, 0.14, 0.14), '#6e4a2f', { pos: [cx, B.wallH - 0.1, B.zf - 1.3], r: R });
    solid.add(new THREE.BoxGeometry(0.02, 0.4, 0.02), '#2f2c34', { pos: [cx + 0.2, B.wallH - 0.37, B.zf - 1.3] });
    solid.add(new THREE.BoxGeometry(0.17, 0.03, 0.17), '#2f2c34', { pos: [cx + 0.2, B.wallH - 0.58, B.zf - 1.3] });
    solid.add(new THREE.ConeGeometry(0.13, 0.1, 4), '#2f2c34', { pos: [cx + 0.2, B.wallH - 0.32 - 0.25, B.zf - 1.3], rot: [0, Math.PI / 4, 0] });
    glass.add(new THREE.BoxGeometry(0.12, 0.2, 0.12), '#ffd890', { pos: [cx + 0.2, B.wallH - 0.72, B.zf - 1.3], shade: 0 });
    solid.add(new THREE.BoxGeometry(0.17, 0.03, 0.17), '#2f2c34', { pos: [cx + 0.2, B.wallH - 0.83, B.zf - 1.3] });
  }
  // bales outside, between the barn and the wall; a trough and a cart
  {
    const bale = (x, y, z, yaw = 0) => solid.add(new THREE.BoxGeometry(0.9, 0.44, 0.52, 2, 1, 1), ['#e3bd5f', '#d8b257', '#ebc86d'][Math.floor(R() * 3)], { pos: [x, y + 0.22, z], rot: [0, yaw, 0], jitter: 0.03, r: R, shade: 0.08 });
    bale(-6.1, 0, -1.75, 0.1); bale(-6.05, 0.44, -1.7, -0.08); bale(-6.0, 0, -1.15, 0.2);
    solid.add(new THREE.BoxGeometry(1.2, 0.36, 0.42), '#8a5a35', { pos: [-6.2, 0.18, -0.2], jitter: 0.015, r: R });
    solid.add(new THREE.BoxGeometry(1.08, 0.03, 0.3), '#5d8fb6', { pos: [-6.2, 0.32, -0.2], r: R, shade: 0.02 });
    // hand cart by the barn's left side
    solid.add(new THREE.BoxGeometry(0.9, 0.3, 0.7), '#9a6a3f', { pos: [-6.2, 0.55, -2.6], rot: [0, 0.3, 0.12], jitter: 0.02, r: R });
    for (const s of [-1, 1]) solid.add(new THREE.CylinderGeometry(0.3, 0.3, 0.06, 8), '#6e4a2f', { pos: rotY([0.05, 0.3, s * 0.4], 0.3, -6.2, -2.6), rot: [Math.PI / 2, 0.3, 0], r: R });
  }

  // ---------------------------------------------------------------- the low stone wall (Clay's seat)
  const stoneT = ['#b7b0a6', '#a9a297', '#c3bcb1', '#9e978c'];
  {
    const Wl = WALL;
    for (let course = 0; course < 3; course++) {
      const y0 = course * 0.14, hgt = 0.14;
      let x = Wl.x0 + (course % 2 ? 0.18 : 0);
      while (x < Wl.x1 - 0.05) {
        const w = Math.min(0.32 + R() * 0.24, Wl.x1 - x);
        solid.add(new THREE.BoxGeometry(w - 0.02, hgt - 0.018, Wl.zf - Wl.zb), stoneT[Math.floor(R() * stoneT.length)], { pos: [x + w / 2, y0 + hgt / 2, (Wl.zf + Wl.zb) / 2], jitter: 0.024, r: R, shade: 0.06 });
        x += w;
      }
    }
    solid.add(new THREE.BoxGeometry(Wl.x1 - Wl.x0, 0.42, Wl.zf - Wl.zb - 0.06), '#77706a', { pos: [(Wl.x0 + Wl.x1) / 2, 0.21, (Wl.zf + Wl.zb) / 2] });
    let x = Wl.x0 - 0.04;
    while (x < Wl.x1) {
      const w = Math.min(0.5 + R() * 0.25, Wl.x1 + 0.04 - x);
      solid.add(new THREE.BoxGeometry(w - 0.012, 0.06, Wl.zf - Wl.zb + 0.06, 2, 1, 1), ['#c9c2b6', '#bdb6aa', '#d2cbbf'][Math.floor(R() * 3)], { pos: [x + w / 2, SEAT - 0.03, (Wl.zf + Wl.zb) / 2], jitter: 0.012, r: R });
      x += w;
    }
    const ex = Wl.x1 + 0.18;
    solid.add(new THREE.BoxGeometry(0.38, 0.66, 0.52, 1, 2, 1), '#aaa398', { pos: [ex, 0.33, (Wl.zf + Wl.zb) / 2], jitter: 0.03, r: R });
    solid.add(new THREE.BoxGeometry(0.46, 0.06, 0.6), '#c9c2b6', { pos: [ex, 0.69, (Wl.zf + Wl.zb) / 2], jitter: 0.01, r: R });
    solid.add(new THREE.IcosahedronGeometry(0.13, 0), '#bfb8ad', { pos: [ex, 0.84, (Wl.zf + Wl.zb) / 2], jitter: 0.03, r: R });
    // flowers in a pot at the wall's end
    const [px, pz] = [4.85, 0.62];
    solid.add(new THREE.CylinderGeometry(0.19, 0.14, 0.3, 7), '#c06a3f', { pos: [px, 0.15, pz], jitter: 0.015, r: R });
    for (let i = 0; i < 6; i++) swayTree.add(new THREE.IcosahedronGeometry(0.09, 0), LP.leaf[i % 4], { pos: [px + (R() - 0.5) * 0.22, 0.36 + R() * 0.08, pz + (R() - 0.5) * 0.22], jitter: 0.03, r: R });
    for (let i = 0; i < 5; i++) swayTree.add(new THREE.IcosahedronGeometry(0.045, 0), ['#ffd54f', '#ff8a80', '#fff8e7'][i % 3], { pos: [px + (R() - 0.5) * 0.25, 0.45 + R() * 0.06, pz + (R() - 0.5) * 0.25], r: R, shade: 0 });
  }

  // ---------------------------------------------------------------- lamppost
  {
    const [x, , z] = LAMP.pos, IRON = '#3d3a45';
    solid.add(new THREE.CylinderGeometry(0.11, 0.15, 0.28, 8), IRON, { pos: [x, 0.14, z] });
    solid.add(new THREE.CylinderGeometry(0.04, 0.05, 2.45, 8), IRON, { pos: [x, 1.5, z] });
    solid.add(new THREE.BoxGeometry(0.5, 0.035, 0.035), IRON, { pos: [x + 0.12, 2.47, z] });
    solid.add(new THREE.CylinderGeometry(0.11, 0.07, 0.07, 6), IRON, { pos: [x, 2.62, z] });
    solid.add(new THREE.ConeGeometry(0.17, 0.16, 6), IRON, { pos: [x, 2.98, z] });
    for (const [dx, dz] of [[-0.09, -0.09], [0.09, -0.09], [-0.09, 0.09], [0.09, 0.09]]) solid.add(new THREE.BoxGeometry(0.018, 0.26, 0.018), IRON, { pos: [x + dx, 2.78, z + dz] });
    glass.add(new THREE.CylinderGeometry(0.1, 0.08, 0.24, 6), '#ffe2a0', { pos: [x, 2.78, z], shade: 0 });
  }

  // ---------------------------------------------------------------- the village beyond
  const chimneys = [];
  const cottage = (x, z, w, h, wall, roof, yaw = 0, o = {}) => {
    const r = rng(Math.round(x * 13 + z * 7));
    const add = (geo, col, op) => solid.add(geo, col, { ...op, pos: rotY(op.pos, yaw, x, z), rot: [0, yaw, 0], r });
    add(new THREE.BoxGeometry(w, h, 2.6, 2, 2, 1), wall, { pos: [0, h / 2, 0], jitter: 0.05, shade: 0.05 });
    solid.add(prism(w + 0.35, 1.25, 3.0), roof, { pos: rotY([0, h + 0.62, 0], yaw, x, z), rot: [0, yaw, 0], jitter: 0.04, r, shade: 0.08 });
    const cxp = w * 0.28;
    add(new THREE.BoxGeometry(0.42, 1.1, 0.42), '#a79d92', { pos: [cxp, h + 1.05, -0.35], jitter: 0.02 });
    chimneys.push(rotY([cxp, h + 1.65, -0.35], yaw, x, z));
    add(new THREE.BoxGeometry(0.8, 1.6, 0.08), o.door || '#6d4a32', { pos: [-w * 0.18, 0.8, 1.31] });
    for (const wx of [w * 0.24]) glass.add(new THREE.BoxGeometry(0.55, 0.55, 0.05), '#ffd890', { pos: rotY([wx, h * 0.56, 1.32], yaw, x, z), rot: [0, yaw, 0], shade: 0 });
    glass.add(new THREE.BoxGeometry(0.45, 0.45, 0.05), '#ffd890', { pos: rotY([-w * 0.18, h * 0.8 + 0.25, 1.32], yaw, x, z), rot: [0, yaw, 0], shade: 0 });
  };
  cottage(6.2, -8.4, 3.0, 2.3, '#f3e6cc', '#c0573f', 0.15, { door: '#4f7d9a' });
  cottage(10.8, -6.2, 3.2, 2.5, '#e8c9a8', '#7b5f8f', -0.45);
  cottage(-1.2, -11.8, 3.6, 2.7, '#f1dfc0', '#4f7d9a', 0.05, { door: '#9a4b3a' });
  cottage(14.5, -12.5, 3.0, 2.4, '#d9e1ee', '#c0573f', -0.3);
  cottage(9.4, 2.4, 3.4, 2.6, '#f3e6cc', '#7b5f8f', -1.35, { door: '#4f7d9a' }); // the Neighbor's house, east of the yard
  cottage(4.2, -14.5, 2.8, 2.2, '#efd2c2', '#4f7d9a', 0.25);

  // ---------------------------------------------------------------- trees, bushes, rocks, grass
  tree(solid, swayTree, 1.6, -3.0, 1.15, R, { crowns: [[0, 2.05, 0, 1.0], [0.45, 2.75, 0.1, 0.68], [-0.5, 2.5, -0.2, 0.6]] });
  tree(solid, swayTree, 5.4, -3.8, 0.95, R);
  tree(solid, swayTree, -7.6, -6.6, 1.3, R, { crowns: [[0, 2.1, 0, 1.0], [0.5, 2.8, 0.1, 0.7], [-0.55, 2.6, 0.2, 0.65]] });
  tree(solid, swayTree, 12.8, -1.5, 1.2, R);
  tree(solid, swayTree, -10.8, -9.5, 1.25, R);
  tree(solid, swayTree, 7.8, -11.5, 1.1, R);
  for (const [x, z, s] of [[-4.2, -8.6, 1.5], [-6.0, -10.5, 1.3], [2.6, -9.0, 1.4], [17.5, -8.0, 1.6], [19.5, -3.0, 1.4], [-2.6, -15.5, 1.7], [11.5, -16.5, 1.5], [16.0, 4.5, 1.4]]) pine(solid, swayTree, x, z, s, R);
  for (const [x, z, s] of [[0.5, -0.85, 0.9], [2.4, -0.9, 1.0], [3.8, -0.8, 0.85], [-5.8, -5.9, 1.1], [7.2, -1.0, 1.0], [6.4, 3.8, 0.9]]) bush(swayTree, x, z, s, R);
  for (const [x, z, s] of [[-6.8, 1.9, 0.22], [5.6, 1.5, 0.18], [-7.6, -1.7, 0.3], [3.3, -2.2, 0.2], [8.2, -4.6, 0.35]]) rock(solid, x, z, s, R);
  const clearOf = (x, z) => inYard(x, z) || underBarn(x, z) || (x > -1.8 && x < 5.2 && z > -0.45 && z < 4.2) || (x > -9 && x < 1 && z > -0.3 && z < 3.4);
  for (let i = 0; i < 520; i++) {
    const x = -8.6 + R() * 22, z = -9 + R() * 16;
    if (clearOf(x, z) || Math.hypot(x - 9.4, z - 2.4) < 2.4) continue;
    tuft(swayGrass, x, z, 0.18 + R() * 0.22, R, { n: 4 });
  }
  // little flowers in the grass
  for (let i = 0; i < 70; i++) {
    const x = -8 + R() * 20, z = -7 + R() * 13;
    if (clearOf(x, z)) continue;
    swayGrass.add(new THREE.IcosahedronGeometry(0.035, 0), ['#ffd54f', '#ffffff', '#ff8a80', '#b39ddb'][i % 4], { pos: [x, 0.12 + R() * 0.06, z], r: R, shade: 0 });
  }

  // ---------------------------------------------------------------- hills, windmill
  for (const [x, z, r, h] of [[-30, -48, 26, 9], [10, -60, 34, 12], [45, -45, 26, 8], [-55, -30, 22, 7], [40, 10, 24, 6]]) hill(solid, x, z, r, h, R, { far: true });
  for (const [x, z, r, h] of [[-15, -22, 12, 1.6], [20, -24, 14, 2.6], [26, -8, 10, 1.4]]) hill(solid, x, z, r, h, R);
  const windmill = makeWindmill({ pos: [-15, 1.4, -22], yaw: 0.6, s: 0.85 });

  // ---------------------------------------------------------------- meshes
  const world = new THREE.Group();
  world.add(solid.mesh(std()));
  world.add(swayMesh(swayTree, { amp: 0.06, freq: 1.1, base: 0.15, span: 3.2 }));
  world.add(swayMesh(swayGrass, { amp: 0.05, freq: 1.7, base: 0.0, span: 0.45, cast: false }));
  const glassMat = std({ emissive: new THREE.Color('#ffcf7a'), emissiveIntensity: 0, roughness: 0.4 });
  world.add(glass.mesh(glassMat, { cast: false }));
  world.add(windmill);
  // barn doors, swung wide open
  const doors = [];
  for (const [hx, dir, yaw] of [[B.d0, 1, -3.0], [B.d1, -1, 3.0]]) {
    const leafW = (B.d1 - B.d0) / 2, h = B.doorH - 0.06;
    const db = new Bucket();
    db.add(new THREE.BoxGeometry(leafW - 0.04, h, 0.07, 3, 2, 1), RED[0], { pos: [dir * leafW / 2, h / 2, 0], jitter: 0.012, r: R, shade: 0.06 });
    for (const [w, hh, dx, dy] of [[leafW, 0.1, dir * leafW / 2, h - 0.05], [leafW, 0.1, dir * leafW / 2, 0.05], [0.1, h, dir * 0.05, h / 2], [0.1, h, dir * (leafW - 0.07), h / 2]]) db.add(new THREE.BoxGeometry(w, hh, 0.09), TRIM, { pos: [dx, dy, 0.01], r: R, shade: 0.02 });
    const diag = Math.hypot(leafW - 0.15, h - 0.15), a = Math.atan2(h - 0.15, leafW - 0.15);
    for (const s of [-1, 1]) db.add(new THREE.BoxGeometry(diag, 0.09, 0.09), TRIM, { pos: [dir * leafW / 2, h / 2, 0.02], rot: [0, 0, s * a], r: R, shade: 0.02 });
    const g = new THREE.Group(); g.add(db.mesh(std())); g.position.set(hx, 0.02, B.zf + 0.05); g.rotation.y = yaw; world.add(g); doors.push(g);
  }
  scene.add(world);
  const clouds = makeClouds({ center: [-6, -4], count: 16, radius: [48, 95], height: [13, 30], speed: 0.5 });
  scene.add(clouds);
  const smoke = makeSmoke(chimneys, { rise: 2.8 });
  scene.add(smoke);
  const birds = makeBirds({ center: [-4, 17, -38], count: 5, radius: 10 });
  scene.add(birds);

  // ---------------------------------------------------------------- sky + light
  const sky = skyDome(); scene.add(sky.mesh);
  scene.fog = new THREE.Fog('#f0d2c2', 40, 140);
  const hemi = new THREE.HemisphereLight('#dfe6ff', '#7f8a5a', 1.1); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#ffe3bd', 2.6);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 3;
  sun.shadow.bias = -0.0009; sun.shadow.normalBias = 0;
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -5, near: 2, far: 40 });
  sun.target.position.set(0, 0, 0);
  scene.add(sun, sun.target);
  const rim = new THREE.DirectionalLight('#d4dbff', 0.6); rim.position.set(2.5, 4, -6); scene.add(rim);
  const lamp = new THREE.PointLight('#ffc773', 0, 7, 1.6); lamp.position.set(...LAMP.light); scene.add(lamp);
  const barnLight = new THREE.PointLight('#ffc36e', 0, 7.5, 1.2); barnLight.position.set(cx + 0.2, B.wallH - 0.75, B.zf - 1.1); scene.add(barnLight);
  const barnFill = new THREE.PointLight('#ffd9a0', 1.6, 5.5, 1.2); barnFill.position.set(cx, 0.9, B.zf - 0.6); scene.add(barnFill);

  const SKY = {
    day: { top: '#79a6ee', mid: '#b8d3f4', horizon: '#ffe4c6', sun: '#ffd9a8', fog: '#f1dccb' },
    dusk: { top: '#454f9e', mid: '#8c7cc4', horizon: '#ffa77c', sun: '#ff8a5a', fog: '#a3839f' },
    night: { top: '#0d1640', mid: '#1d2a60', horizon: '#3a4884', sun: '#a9b8ff', fog: '#18204a' },
  };
  const CLOUD = {
    day: { color: '#ffffff', emissive: '#ffffff', intensity: 0.32 },
    dusk: { color: '#ffd6cf', emissive: '#ff9f86', intensity: 0.32 },
    night: { color: '#6e78a8', emissive: '#2a336a', intensity: 0.55 },
  };
  const MOON_DIR = new THREE.Vector3(-0.32, 0.5, -0.8).normalize();
  const moon = new THREE.Mesh(new THREE.CircleGeometry(3.4, 24), new THREE.MeshBasicMaterial({ color: '#fbf5dc', fog: false, transparent: true, opacity: 0 }));
  moon.position.copy(MOON_DIR).multiplyScalar(150); moon.lookAt(0, 0, 0); moon.renderOrder = -9; scene.add(moon);
  const ca = new THREE.Color(), cb = new THREE.Color();
  const mix = (a, b, k, out) => out.copy(ca.set(a)).lerp(cb.set(b), k);
  const tint = (A, Bc, k) => ({ color: '#' + mix(A.color, Bc.color, k, new THREE.Color()).getHexString(), emissive: '#' + mix(A.emissive, Bc.emissive, k, new THREE.Color()).getHexString(), intensity: lerp(A.intensity, Bc.intensity, k) });
  const duskSunDir = new THREE.Vector3();
  function setDusk(k) {
    if (k > 1) return setNight(Math.min(1, k - 1));
    moon.visible = false; birds.visible = true;
    const D = SKY.day, N = SKY.dusk;
    mix(D.top, N.top, k, sky.u.top.value); mix(D.mid, N.mid, k, sky.u.mid.value); mix(D.horizon, N.horizon, k, sky.u.horizon.value);
    mix(D.sun, N.sun, k, sky.u.sunCol.value); sky.u.sunAmt.value = lerp(0.6, 1.0, k);
    mix(D.fog, N.fog, k, scene.fog.color);
    const el = lerp(0.62, 0.17, k);
    sun.position.set(-6.5, 12 * el + 0.6, 9).add(sun.target.position);
    sky.u.sunDir.value.set(-6.5, 12 * el + 0.6, 9).normalize();
    sun.intensity = lerp(2.8, 1.25, k); mix('#ffe3bd', '#ffa070', k, sun.color);
    hemi.intensity = lerp(1.15, 0.95, k); mix('#dfe6ff', '#9a8fe0', k, hemi.color); mix('#7f8a5a', '#56485a', k, hemi.groundColor);
    rim.intensity = lerp(0.6, 0.95, k); mix('#d4dbff', '#a3aaff', k, rim.color);
    const on = Math.max(0, (k - 0.35) / 0.65);
    glassMat.emissiveIntensity = on * 1.6;
    lamp.intensity = on * 3.2; barnLight.intensity = 2.2 + on * 2.6;
    clouds.userData.setLook(tint(CLOUD.day, CLOUD.dusk, k));
    smoke.userData.setLook({ color: '#' + mix('#eeeef4', '#d9c8d6', k, new THREE.Color()).getHexString(), emissive: '#' + mix('#ffffff', '#ffb59a', k, new THREE.Color()).getHexString(), intensity: 0.15 });
  }
  function setNight(n) {
    birds.visible = n < 0.5;
    const D = SKY.dusk, N = SKY.night;
    mix(D.top, N.top, n, sky.u.top.value); mix(D.mid, N.mid, n, sky.u.mid.value); mix(D.horizon, N.horizon, n, sky.u.horizon.value);
    mix(D.sun, N.sun, n, sky.u.sunCol.value); sky.u.sunAmt.value = lerp(1.0, 0.55, n);
    mix(D.fog, N.fog, n, scene.fog.color);
    duskSunDir.set(-6.5, 12 * 0.17 + 0.6, 9).normalize();
    const dir = duskSunDir.clone().lerp(MOON_DIR, n).normalize();
    sky.u.sunDir.value.copy(dir);
    sun.position.copy(dir).multiplyScalar(16).add(sun.target.position);
    sun.intensity = lerp(1.25, 0.85, n); mix('#ffa070', '#a5b6ff', n, sun.color);
    hemi.intensity = lerp(0.95, 0.62, n); mix('#9a8fe0', '#6372c0', n, hemi.color); mix('#56485a', '#232838', n, hemi.groundColor);
    rim.intensity = lerp(0.95, 0.8, n); mix('#a3aaff', '#8a99ff', n, rim.color);
    glassMat.emissiveIntensity = 1.6;
    lamp.intensity = 3.2; barnLight.intensity = 4.4;
    moon.visible = n > 0.01; moon.material.opacity = n;
    clouds.userData.setLook(tint(CLOUD.dusk, CLOUD.night, n));
    smoke.userData.setLook({ color: '#' + mix('#d9c8d6', '#7c84a8', n, new THREE.Color()).getHexString(), emissive: '#' + mix('#ffb59a', '#39427a', n, new THREE.Color()).getHexString(), intensity: 0.2 });
  }
  function setShadowFocus(x, z) { sun.target.position.set(x, 0, z); sun.target.updateMatrixWorld(); }
  setDusk(0);
  return { world, setDusk, setShadowFocus, sun, hemi, lamp, barnLight, moon, MOON_DIR, clouds, smoke, birds, windmill, doors, SEAT, LAMP, BARN, FLOCK, NEST, WALL };
}
