// Character sheet: turnaround + expressions for each cast member.
const ANGLES = [['front', 0], ['three-quarter', 0.75], ['side', 1.5708], ['back', 3.1416]];
const EXPRS = ['neutral', 'happy', 'worried', 'surprised', 'calm', 'joy'];
const CAST = ['jesus', 'gardener'];

const beats = [];
for (const who of CAST) {
  for (const [name, ang] of ANGLES) beats.push({ shot: 'turn', who, ang, name, dur: 1 });
  for (const e of EXPRS) beats.push({ shot: 'face', who, expr: e, name: e, dur: 1 });
}
export const script = { title: 'Character sheet', fps: 30, seed: 3, cast: {}, beats, post: { vignette: 0.45 } };

export function build({ THREE, kit, chars, camera }) {
  const scene = new THREE.Scene();
  scene.add(kit.makeSky());
  scene.add(kit.makeOcean({ y: -0.75 }));
  scene.add(kit.makeIsland({ pos: [-70, -1.7, -430], w: 130, h: 17, d: 36, seed: 4 }));
  kit.makeLights(scene, { sunDir: [-6, 12, 10], shadowSize: 3, sun: 3.0, hemi: 0.75 });
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.25, 0.3, 10), kit.mat('#6c9a42'));
  pad.position.y = -0.15; pad.receiveShadow = true; scene.add(pad);

  const rigs = { jesus: chars.makeJesus(), gardener: chars.makeGardener() };
  rigs.jesus.setStance('stand');
  for (const r of Object.values(rigs)) scene.add(r.root);

  function update({ t, beat }) {
    for (const [k, r] of Object.entries(rigs)) r.root.visible = k === beat.who;
    const r = rigs[beat.who];
    const tall = beat.who === 'jesus' ? 1.85 : 1.6;
    r.root.rotation.y = 0;
    const i = chars.idle(r, t, { seed: 4 });
    r.pose({ shoulderL: [0, 0, 0.12], shoulderR: [0, 0, -0.12], elbowL: [-0.2, 0, 0], elbowR: [-0.2, 0, 0], head: [i.drift[0], 0, 0], bob: i.breathe });
    if (beat.shot === 'turn') {
      const a = beat.ang, d = 3.6;
      camera.position.set(Math.sin(a) * d, tall * 0.62, Math.cos(a) * d);
      camera.lookAt(0, tall * 0.5, 0);
      camera.fov = 45; camera.updateProjectionMatrix();
      r.face.set({ expr: 'neutral', blink: 0, look: [0, 0], talk: 0 });
    } else {
      const hy = tall - 0.2;
      camera.position.set(0.35, hy + 0.08, 1.35);
      camera.lookAt(0, hy - 0.02, 0);
      camera.fov = 40; camera.updateProjectionMatrix();
      r.face.set({ expr: beat.expr, blink: 0, look: [0, 0], talk: beat.expr === 'surprised' ? 0.6 : 0 });
    }
  }
  return { scene, update };
}
