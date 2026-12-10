#!/usr/bin/env node
// Shot finder: the closest static camera that frames the chosen characters
// over a whole beat, from a chosen direction, height and lens.
//
//   node tools/frameshot.mjs --ep episodes/just-lost/episode.js --timing out/just-lost/timing.json \
//        --beat jesusClose --who jesus[,clay] [--mode full|waist] [--az 20] [--h 1.3] [--fov 40]
//        [--push 0.04] [--side 0.05] [--top 0.06] [--bottom 0.735] [--x 0.5]
//
//   --az      direction the camera stands in, seen from the characters, in degrees
//             (0 = toward +z, 90 = toward +x)
//   --h       camera height in metres
//   --mode    full:  whole figures, head to feet, between --top and --bottom
//             waist: waist-up at most: everything above each character's hips
//                    between --top and --bottom (default bottom 0.9: the frame
//                    then crops below the hips)
//   --push    the shot's push-in (kit.shot), so the end of the beat still fits
//   --x       where the group's centre sits across the frame (0.5 = middle)
//   --follow  a character the camera travels with (a tracking shot): the shot is
//             solved around that character and printed as offsets from its
//             position, x and z (heights stay absolute)
// --top defaults to just below the hook title while it shows (0.42), else 0.06;
// full shots keep feet above the caption (--bottom 0.735) by default.
// Prints a SHOTS entry to paste. Check the result with tools/framing.mjs: other
// characters near the edges are not considered here.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openRenderer } from './render.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(ROOT);
const a = {}; { const v = process.argv.slice(2); for (let i = 0; i < v.length; i++) if (v[i].startsWith('--')) a[v[i].slice(2)] = v[i + 1]?.startsWith('--') || v[i + 1] === undefined ? true : v[++i]; }
const mode = a.mode || 'full';
const o = {
  beat: a.beat, who: String(a.who || '').split(',').filter(Boolean), mode,
  az: Number(a.az ?? 0) * Math.PI / 180, h: Number(a.h ?? 1.3), fov: Number(a.fov ?? 42), push: Number(a.push ?? 0),
  side: Number(a.side ?? 0.05), top: a.top !== undefined ? Number(a.top) : null,
  bottom: Number(a.bottom ?? (mode === 'waist' ? 0.9 : 0.735)), cx: Number(a.x ?? 0.5), step: Number(a.step ?? 0.25), follow: a.follow || null,
};

const r = await openRenderer({ ep: a.ep, timing: a.timing });
const res = await r.page.evaluate((o) => {
  const THREE = window.__THREE, w = window.__world, cam = window.__camera, sched = window.__meta.sched;
  const beat = sched.beats.find((b) => b.shot === o.beat);
  if (!beat) return { error: `no beat ${o.beat}` };
  const cast = {};
  for (const [name, v] of Object.entries(w.cast || {})) {
    if (Array.isArray(v)) v.forEach((c, i) => { cast[`${name}${i}`] = c; }); else if (v) cast[name] = v;
  }
  const shown = (x) => { for (let p = x; p; p = p.parent) if (!p.visible) return false; return true; };
  const pts = []; const v = new THREE.Vector3(), hp = new THREE.Vector3();
  const hook = !!(sched.hook && beat.start < sched.hook.out);
  for (let t = beat.start + 0.02; t <= beat.end - 0.02; t += o.step) {
    window.poseAt(t);
    const anchor = o.follow ? cast[o.follow].root.position.clone().setY(0) : new THREE.Vector3();
    for (const name of o.who) {
      const ch = cast[name]; if (!ch?.root || !shown(ch.root)) continue;
      let hipY = -1e9;
      if (o.mode === 'waist' && ch.bones?.hips) { ch.bones.hips.getWorldPosition(hp); hipY = hp.y; }
      ch.root.traverse((m) => {
        if (!m.isMesh || !shown(m) || !m.geometry?.attributes?.position) return;
        const pos = m.geometry.attributes.position, n = pos.count, k = Math.max(1, Math.floor(n / (m.isSkinnedMesh ? 300 : 30)));
        for (let i = 0; i < n; i += k) {
          if (m.isSkinnedMesh) m.getVertexPosition(i, v); else v.fromBufferAttribute(pos, i);
          v.applyMatrix4(m.matrixWorld);
          if (v.y >= hipY) pts.push(v.clone().sub(anchor));
        }
      });
    }
  }
  if (!pts.length) return { error: 'no points (who is hidden in this beat?)' };
  const top = o.top ?? (hook ? 0.42 : 0.06), bottom = o.bottom;
  const box = new THREE.Box3().setFromPoints(pts), C = box.getCenter(new THREE.Vector3());
  const dir = new THREE.Vector3(Math.sin(o.az), 0, Math.cos(o.az));
  cam.fov = o.fov; cam.updateProjectionMatrix();
  const right = new THREE.Vector3(), up = new THREE.Vector3(), fwd = new THREE.Vector3();
  // frame from distance d (measured at the END of the push); returns screen bounds and the look point
  const frameAt = (d) => {
    const look = C.clone();
    const pos = new THREE.Vector3(C.x + dir.x * d, o.h, C.z + dir.z * d);
    let b;
    for (let it = 0; it < 6; it++) {
      cam.position.copy(pos); cam.lookAt(look); cam.updateMatrixWorld(true);
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, bad = false;
      for (const p of pts) {
        v.copy(p).project(cam); if (v.z > 1 || v.z < -1) { bad = true; break; }
        const x = (v.x + 1) / 2, y = (1 - v.y) / 2;
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
      if (bad) return null;
      b = { x0, x1, y0, y1 };
      // move the look point so the group sits at --x and in the middle of the band
      const ex = (x0 + x1) / 2 - o.cx, ey = (y0 + y1) / 2 - (top + bottom) / 2;
      const depth = look.distanceTo(pos), halfH = Math.tan(o.fov * Math.PI / 360) * depth, halfW = halfH * cam.aspect;
      cam.matrixWorld.extractBasis(right, up, fwd);
      look.addScaledVector(right, ex * 2 * halfW).addScaledVector(up, -ey * 2 * halfH);
    }
    return { b, look: look.clone(), pos: pos.clone() };
  };
  const fits = (f) => f && f.b.x1 - f.b.x0 <= 1 - 2 * o.side && f.b.y1 - f.b.y0 <= bottom - top;
  let lo = 0.6, hi = 40;
  if (!fits(frameAt(hi))) return { error: 'does not fit even 40 m away: try another angle or a wider lens' };
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (fits(frameAt(m))) hi = m; else lo = m; }
  const f = frameAt(hi * 1.02);
  // the push moves the camera toward the look point by `push` of the way: start further back
  const from = f.look.clone().add(f.pos.clone().sub(f.look).divideScalar(1 - o.push));
  const r2 = (n) => +n.toFixed(2);
  return {
    shot: { from: from.toArray().map(r2), look: f.look.toArray().map(r2), fov: o.fov, ...(o.push ? { push: o.push } : {}) },
    end: Object.fromEntries(Object.entries(f.b).map(([k, n]) => [k, +n.toFixed(3)])), dist: r2(f.pos.distanceTo(f.look)), band: [top, bottom], hook,
  };
}, o);
await r.close();
if (res.error) { console.error(res.error); process.exit(1); }
const s = res.shot;
if (o.follow) console.log(`${o.beat} (offsets from ${o.follow}): from: [x + ${s.from[0]}, ${s.from[1]}, z + ${s.from[2]}], look: [x + ${s.look[0]}, ${s.look[1]}, z + ${s.look[2]}], fov: ${s.fov}`);
else console.log(`${o.beat}: { from: [${s.from.join(', ')}], look: [${s.look.join(', ')}], fov: ${s.fov}${s.push ? `, push: ${s.push}` : ''} },`);
console.log(`   ${mode}  group at end of beat: x ${res.end.x0}..${res.end.x1}  y ${res.end.y0}..${res.end.y1}  (band ${res.band.join('..')}${res.hook ? ', under the hook title' : ''})  distance ${res.dist} m`);
