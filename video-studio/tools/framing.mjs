#!/usr/bin/env node
// Framing check: every character on screen must be seen whole, head to feet.
// Poses the episode at many moments (no rendering), projects each visible
// character's mesh onto the screen and reports, per shot, anyone who is
// partly out of frame (CUT), or whose body runs under the caption, the hook
// title or the verse/quote card. A figure the edge cuts but that the set hides
// entirely (a lamb behind a barn door) is not reported: rays from the camera
// to its on-screen points are tested against the scenery.
//
// Close shots: the episode may return `crop: { <shot>: 'waist' }`. In such a
// shot the bottom edge may crop people, but no higher than the hips (waist-up
// at most): each cropped character's hips bone must stay in frame, the sides
// and top must not cut anyone, and no face may sit under the caption (legs
// under it are fine there, for everyone in the shot).
//
//   node tools/framing.mjs --ep episodes/just-lost/episode.js \
//        [--timing out/just-lost/timing.json] [--step 0.25] [--margin 0.01] [--from 0 --to 30]
//        [--cam fx,fy,fz,lx,ly,lz,fov]   (try a camera in place of the shot's own)
//
// The episode's build() must return `cast`: { name: character | [characters] }
// where a character has a `root` (THREE.Object3D). Hidden roots are skipped.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openRenderer } from './render.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(ROOT);
const a = {}; { const v = process.argv.slice(2); for (let i = 0; i < v.length; i++) if (v[i].startsWith('--')) a[v[i].slice(2)] = v[i + 1]?.startsWith('--') || v[i + 1] === undefined ? true : v[++i]; }
const step = Number(a.step ?? 0.25), margin = Number(a.margin ?? 0.01);

const r = await openRenderer({ ep: a.ep, timing: a.timing });
const meta = r.meta;
const from = Number(a.from ?? 0), to = Math.min(Number(a.to ?? meta.total), meta.total);
const times = [];
for (const b of meta.sched.beats) {
  if (b.end <= from || b.start >= to) continue;
  const s = Math.max(b.start, from) + 0.02, e = Math.min(b.end, to) - 0.02;
  for (let t = s; t < e; t += step) times.push(+t.toFixed(3));
  times.push(+e.toFixed(3));
}

// overlay zones (fractions of the frame height), from engine/overlay.js TYPE
const ZONES = { captionTop: 0.745, hook: [0.14, 0.40], cardBottom: 0.47 };

const camTry = a.cam ? String(a.cam).split(',').map(Number) : null;
const results = await r.page.evaluate(({ times, margin, ZONES, camTry }) => {
  const out = [];
  const w = window.__world, cam = window.__camera, sched = window.__meta.sched;
  const list = [];
  for (const [name, v] of Object.entries(w.cast || {})) {
    if (Array.isArray(v)) v.forEach((c, i) => list.push([`${name}${i}`, c])); else if (v) list.push([name, v]);
  }
  const shown = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
  const THREE = window.__THREE;
  const castMeshes = new Set();
  for (const [, ch] of list) ch.root?.traverse((o) => castMeshes.add(o));
  const ray = new THREE.Raycaster();
  const camPos = new THREE.Vector3(), dir = new THREE.Vector3();
  // scenery that can hide a figure: visible, opaque meshes that are not cast
  const occluders = () => {
    const o = [];
    w.scene.traverse((m) => {
      if (!m.isMesh || castMeshes.has(m) || !shown(m)) return;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      if (mats.every((x) => !x || x.visible === false || (x.transparent && x.opacity < 0.6) || x.depthWrite === false)) return;
      o.push(m);
    });
    return o;
  };
  // how many of the points the camera can see (not hidden by scenery)
  const seen = (pts, occ) => {
    camPos.setFromMatrixPosition(cam.matrixWorld);
    let n = 0;
    for (const p of pts) {
      dir.copy(p).sub(camPos); const d = dir.length(); dir.divideScalar(d);
      ray.set(camPos, dir); ray.near = 0; ray.far = d - 0.03;
      if (!ray.intersectObjects(occ, false).length) n++;
    }
    return n;
  };
  const crops = w.crop || {};
  for (const t of times) {
    const shot = window.poseAt(t);
    const waistShot = crops[shot] === 'waist';
    if (camTry) {
      cam.position.set(camTry[0], camTry[1], camTry[2]); cam.lookAt(camTry[3], camTry[4], camTry[5]);
      cam.fov = camTry[6]; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
    }
    let occ = null;
    const caption = sched.lines.some((l) => t >= l.start && t < l.end);
    const hook = sched.hook && t < sched.hook.out;
    const card = (sched.verse && t >= sched.verse.in && t < sched.verse.out + sched.verse.fadeOut) || (sched.quote && t >= sched.quote.in && t < sched.quote.out + sched.quote.fadeOut);
    const row = { t, shot, issues: [] };
    for (const [name, ch] of list) {
      const root = ch.root; if (!root || !shown(root)) continue;
      let minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9, inside = 0, total = 0, behind = 0;
      let sminx = 1e9, smaxx = -1e9; // across, counting only what is above the bottom edge
      const v = new root.position.constructor();
      const onScreen = [];
      const add = () => {
        const wpos = v.clone();
        v.project(cam);
        if (v.z > 1 || v.z < -1) { behind++; return; }
        const x = (v.x + 1) / 2, y = (1 - v.y) / 2; total++;
        if (x >= 0 && x <= 1 && y >= 0 && y <= 1) { inside++; onScreen.push(wpos); }
        minx = Math.min(minx, x); maxx = Math.max(maxx, x); miny = Math.min(miny, y); maxy = Math.max(maxy, y);
        if (y <= 1) { sminx = Math.min(sminx, x); smaxx = Math.max(smaxx, x); }
      };
      root.traverse((o) => {
        if (!o.isMesh || !shown(o) || !o.geometry?.attributes?.position) return;
        const pos = o.geometry.attributes.position;
        if (o.isSkinnedMesh) {
          const n = pos.count, k = Math.max(1, Math.floor(n / 900));
          for (let i = 0; i < n; i += k) { o.getVertexPosition(i, v); v.applyMatrix4(o.matrixWorld); add(); }
        } else {
          // rigid parts: their real corners (a box corner can float in the air)
          const n = pos.count, k = Math.max(1, Math.floor(n / 60));
          for (let i = 0; i < n; i += k) { v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld); add(); }
        }
      });
      if (!total && !behind) continue;
      if (inside === 0 && (maxx < 0 || minx > 1 || maxy < 0 || miny > 1 || !total)) continue; // fully out of frame
      const box = [minx, miny, maxx, maxy].map((n) => +n.toFixed(3));
      const tags = [];
      // screen height of a bone (hips, neck), if the character has one
      const boneY = (b) => { const bone = ch.bones?.[b]; if (!bone) return null; bone.getWorldPosition(v); v.project(cam); return (1 - v.y) / 2; };
      // in a close shot, a part the bottom edge already hides (a stride below the
      // frame) is not a side cut: only what is above the bottom edge counts across
      const sideCut = behind || miny < margin || (waistShot ? sminx < margin || smaxx > 1 - margin : minx < margin || maxx > 1 - margin);
      const bottomCut = maxy > 1 - margin;
      let waistCrop = false;
      if (waistShot && bottomCut && !sideCut) {
        const hy = boneY('hips');
        waistCrop = hy !== null && hy < 1 - margin; // cropped below the hips: allowed in a close shot
      }
      if (waistCrop) {
        const ny = boneY('neck');
        if (caption && ny !== null && ny > ZONES.captionTop - 0.02) tags.push('CAPTION');
        if (card && miny < ZONES.cardBottom) tags.push('CARD');
        if (hook && miny < ZONES.hook[1] && miny > ZONES.hook[0] - 0.12) tags.push('HOOK');
        row.issues.push({ name, box, tags, h: +(maxy - miny).toFixed(3), waist: true });
        continue;
      }
      if (sideCut || bottomCut) {
        // cut by the edge, but is any of it actually seen?
        occ ??= occluders();
        const k = Math.max(1, Math.floor(onScreen.length / 64));
        const pts = onScreen.filter((_, i) => i % k === 0);
        if (!pts.length || seen(pts, occ) === 0) continue; // hidden by the set: not on screen at all
        tags.push('CUT');
      }
      if (caption) {
        // full shots: feet above the caption. Close shots: legs under it are fine,
        // a face is not (the neck, or for a figure with no neck bone its top)
        const ny = waistShot ? boneY('neck') : null;
        if (waistShot ? (ny ?? miny) > ZONES.captionTop - 0.02 : maxy > ZONES.captionTop && maxy <= 1) tags.push('CAPTION');
      }
      if (hook && miny < ZONES.hook[1] && miny > ZONES.hook[0] - 0.12) tags.push('HOOK');
      if (card && miny < ZONES.cardBottom) tags.push('CARD');
      row.issues.push({ name, box, tags, h: +(maxy - miny).toFixed(3) });
    }
    out.push(row);
  }
  return out;
}, { times, margin, ZONES, camTry });
await r.close();

// summary per shot: who is seen, smallest/largest size, and problems with time ranges
const byShot = new Map();
for (const row of results) {
  if (!byShot.has(row.shot)) byShot.set(row.shot, []);
  byShot.get(row.shot).push(row);
}
let bad = 0;
for (const [shot, rows] of byShot) {
  const seen = new Map();
  const probs = [];
  for (const row of rows) for (const c of row.issues) {
    const s = seen.get(c.name) || { min: 9, max: 0, waist: false }; s.min = Math.min(s.min, c.h); s.max = Math.max(s.max, c.h); s.waist ||= !!c.waist; seen.set(c.name, s);
    for (const tag of c.tags) probs.push(`${tag} ${c.name} t=${row.t} box=${c.box.join(',')}`);
  }
  const who = [...seen].map(([n, s]) => `${n}(${s.waist ? 'waist-up ' : ''}${s.min.toFixed(2)}-${s.max.toFixed(2)})`).join(' ');
  console.log(`${shot.padEnd(14)} ${rows[0].t.toFixed(1)}-${rows.at(-1).t.toFixed(1)}s  ${who}`);
  const uniq = [...new Set(probs.map((p) => p.split(' t=')[0]))];
  for (const u of uniq) {
    const ts = probs.filter((p) => p.startsWith(u + ' ')).map((p) => p.match(/t=([\d.]+)/)[1]);
    const ex = probs.find((p) => p.startsWith(u + ' '));
    console.log(`    !! ${u}  at ${ts.length > 4 ? `${ts[0]}..${ts.at(-1)} (${ts.length}x)` : ts.join(', ')}   e.g. ${ex.split(' ').slice(2).join(' ')}`);
    bad++;
  }
}
console.log(bad ? `\n${bad} framing problem(s)` : '\nall characters fully in frame');
