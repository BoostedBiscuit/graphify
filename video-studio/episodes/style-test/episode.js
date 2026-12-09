// STYLE TEST — an original micro-episode used to prove the look & rhythm.
// Story: a worried gardener on a seaside headland; Jesus reassures him.
// "ELI" is a temporary placeholder character, to be replaced by the
// channel's own cast.

export const script = {
  title: 'Style test — Tomorrow',
  fps: 30,
  seed: 21,
  cast: {
    ELI: { label: 'Eli', color: '#86b7de', voice: 'worried' },
    JESUS: { label: 'Jesus', color: '#e6d180', voice: 'jesus' },
  },
  hook: { text: '"Jesus, I planted\nevery seed. What if\nnothing grows?"', sub: 'turn the sound on', untilBeat: 1 },
  follow: { atBeat: 6, offset: 0.35, dur: 4.0, text: 'Follow for more' },
  verse: { text: 'Therefore do not worry about tomorrow, for tomorrow will worry about itself.', ref: 'Matthew 6:34' },
  beats: [
    { shot: 'two', lines: [{ who: 'ELI', text: 'Jesus, I planted every seed.' }] },
    { shot: 'soil', lines: [{ who: 'ELI', text: 'What if nothing grows?' }] },
    { shot: 'eliClose', lines: [{ who: 'ELI', text: 'What if it never rains?' }, { who: 'ELI', text: 'What if I did it all wrong?' }] },
    { shot: 'jesusClose', pre: 0.45, lines: [{ who: 'JESUS', text: 'You did your part today.' }] },
    { shot: 'low', lines: [{ who: 'JESUS', text: 'Let Me carry tomorrow.' }], tail: 0.25 },
    { shot: 'sprout', dur: 2.4 },
    { shot: 'eliJoy', lines: [{ who: 'ELI', text: 'Jesus... look!' }], minDur: 2.2 },
    { shot: 'jesusWarm', lines: [{ who: 'JESUS', text: 'It was growing the whole time.' }] },
    { shot: 'eliClose2', lines: [{ who: 'ELI', text: "Then I'll trust You with tomorrow." }] },
    { shot: 'final', dur: 0.5 },
  ],
};

// ------------------------------------------------------------------ world
export function build({ THREE, kit, chars, camera }) {
  const { box, tbox, cyl, blob, cone, mat, group, rng, PAL, ease, seg, lerp } = kit;
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#a9c6d2', 90, 900);

  // environment: a small garden island, open sea in every direction
  const SEA_Y = -0.75;
  scene.add(kit.makeSky());
  scene.add(kit.makeOcean({ y: SEA_Y, nearAlpha: 0.45 }));
  scene.add(kit.makeSeabed({ y: SEA_Y - 2.6, center: [0, 0], radius: 26, count: 220, seed: 12 }));
  scene.add(kit.makeIsland({ pos: [-70, SEA_Y - 1, -430], w: 130, h: 17, d: 36, seed: 4 }));
  scene.add(kit.makeIsland({ pos: [170, SEA_Y - 1, -640], w: 60, h: 8, d: 20, seed: 9, color: PAL.islandDark }));
  scene.add(kit.makeIsland({ pos: [-330, SEA_Y - 1, -420], w: 120, d: 60, h: 16, seed: 8 }));
  scene.add(kit.makeIsland({ pos: [520, SEA_Y - 1, 160], w: 40, d: 120, h: 11, seed: 2 }));
  scene.add(kit.makeIsland({ pos: [-480, SEA_Y - 1, 260], w: 50, d: 110, h: 13, seed: 6, color: PAL.islandDark }));
  kit.makeLights(scene, { sunDir: [-9, 15, 9], shadowSize: 6, sun: 3.1, hemi: 0.62 });

  const R = rng(33);
  const RAD = 5.6;
  // island terrain: faceted grass plateau that slopes through a sandy shore into the sea
  {
    const g = new THREE.PlaneGeometry(17, 17, 26, 26).toNonIndexed();
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position; const hgt = new Map();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const k = x.toFixed(2) + ',' + z.toFixed(2);
      if (!hgt.has(k)) {
        const ang = Math.atan2(z, x);
        const rr = RAD + Math.sin(ang * 3 + 1) * 0.45 + Math.sin(ang * 7) * 0.2;
        const r = Math.hypot(x, z);
        const n = (R() - 0.5) * 0.1;
        hgt.set(k, r < rr ? n : n * 2 - Math.min(2.4, (r - rr) * 1.05));
      }
      pos.setY(i, hgt.get(k));
    }
    const cols = [];
    const grass = [new THREE.Color(PAL.grass), new THREE.Color(PAL.grassDark), new THREE.Color('#79a64a')];
    const sand = [new THREE.Color('#cdb987'), new THREE.Color('#bba674')];
    for (let f = 0; f < pos.count / 3; f++) {
      const y = (pos.getY(f * 3) + pos.getY(f * 3 + 1) + pos.getY(f * 3 + 2)) / 3;
      const r = R();
      const col = y < -0.18 ? sand[r < 0.6 ? 0 : 1] : grass[r < 0.5 ? 0 : r < 0.82 ? 1 : 2];
      for (let k = 0; k < 3; k++) cols.push(col.r, col.g, col.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    g.computeVertexNormals();
    const ground = new THREE.Mesh(g, kit.addGrunge(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), 0.18, 1.2));
    ground.receiveShadow = true; scene.add(ground);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + R() * 0.3;
      const rock = blob(0.35 + R() * 0.55, i % 2 ? '#8a7b68' : '#6f6254', { detail: 0, jitter: 0.25, seed: i });
      rock.position.set(Math.cos(a) * (RAD + 0.9 + R() * 0.6), SEA_Y - 0.05, Math.sin(a) * (RAD + 0.9 + R() * 0.6)); scene.add(rock);
    }
  }

  // soil beds: three mounded rows between the two characters
  const ROWS = [-0.38, 0, 0.38];
  for (const z of ROWS) {
    // lumpy earth mound: flattened, jittered 6-sided log of soil
    const mg = new THREE.CylinderGeometry(0.16, 0.16, 2.6, 6, 9);
    mg.rotateZ(Math.PI / 2);
    kit.jitterGeometry(mg, 0.05, Math.round((z + 1) * 100));
    const mound = new THREE.Mesh(mg, mat('#5c3a22', { grunge: 0.45, grungeScale: 7 }));
    mound.scale.set(1, 0.55, 1); mound.position.set(0, 0.03, z); mound.receiveShadow = mound.castShadow = true;
    scene.add(mound);
    for (let i = 0; i < 14; i++) scene.add(blob(0.022 + R() * 0.025, R() < 0.5 ? '#4a2b16' : '#6b4429', { detail: 0, pos: [-1.2 + i * 0.18 + R() * 0.08, 0.1 + R() * 0.02, z + (R() - 0.5) * 0.18], cast: false }));
  }
  // sprouts: hero sprout + the rest of the garden for the final reveal
  const sprouts = [];
  function makeSprout(x, z, s = 1) {
    const g = new THREE.Group();
    const stem = cyl(0.011, 0.016, 0.13, 4, '#5fae36'); stem.position.y = 0.065; g.add(stem);
    for (const sx of [1, -1]) {
      const leaf = blob(0.05, '#79c945', { detail: 0 }); leaf.scale.set(1.25, 0.28, 0.75);
      leaf.position.set(sx * 0.045, 0.13, 0); leaf.rotation.z = sx * 0.45; g.add(leaf);
    }
    g.position.set(x, 0.1, z); g.scale.setScalar(0.0001); g.userData.s = s; scene.add(g); sprouts.push(g);
    return g;
  }
  const hero = makeSprout(0.32, 0.38, 1.3);
  hero.position.y = 0.1;
  for (const z of ROWS) for (let x = -1.0; x <= 1.01; x += 0.33) if (!(z === 0.38 && Math.abs(x - 0.32) < 0.15)) makeSprout(x, z, 0.85 + R() * 0.3);
  const sparks = [];
  for (let i = 0; i < 10; i++) {
    const sp = new THREE.Mesh(new THREE.OctahedronGeometry(0.018, 0), new THREE.MeshBasicMaterial({ color: '#fff7d0', toneMapped: false }));
    sp.userData.dir = new THREE.Vector3(Math.cos(i * 0.63) * 0.9, 0.7 + (i % 3) * 0.25, Math.sin(i * 0.63) * 0.9).normalize();
    sp.visible = false; scene.add(sp); sparks.push(sp);
  }

  // props
  const crate = group(box(0.56, 0.44, 0.46, PAL.wood, { bevel: 0.03 }), box(0.58, 0.04, 0.48, PAL.woodDark, { pos: [0, 0.12, 0], bevel: 0.01 }), box(0.58, 0.04, 0.48, PAL.woodDark, { pos: [0, -0.1, 0], bevel: 0.01 }));
  crate.position.set(0.55, 0.22, -1.27); scene.add(crate);
  const can = group(cyl(0.13, 0.15, 0.26, 7, '#6f8f9a'), cyl(0.018, 0.025, 0.32, 4, '#6f8f9a', { pos: [0.17, 0.06, 0], rot: [0, 0, -0.9] }));
  can.position.set(-1.3, 0.13, 1.05); scene.add(can);
  const sack = blob(0.22, '#b49f78', { detail: 1, jitter: 0.06 }); sack.scale.set(1, 1.25, 0.9); sack.position.set(1.45, 0.24, 1.15); scene.add(sack);
  const tree = group(cyl(0.12, 0.17, 1.9, 6, '#6a4528', { pos: [0, 0.95, 0] }),
    blob(0.85, '#4f8a3a', { pos: [0, 2.2, 0], jitter: 0.2 }), blob(0.65, '#5d9a42', { pos: [0.55, 1.95, 0.2], jitter: 0.2, seed: 3 }), blob(0.6, '#457a33', { pos: [-0.5, 2.0, -0.2], jitter: 0.2, seed: 6 }));
  tree.position.set(-3.0, 0, -2.3); scene.add(tree);
  for (let i = 0; i < 5; i++) scene.add(box(0.08, 0.7, 0.08, PAL.woodLight, { pos: [2.4 + i * 0.5, 0.35, 2.2 + i * 0.35] }));
  scene.add(box(2.4, 0.06, 0.05, PAL.woodLight, { pos: [3.4, 0.52, 2.9], rot: [0, -0.61, 0], bevel: 0.01 }));
  scene.add(box(2.4, 0.06, 0.05, PAL.woodLight, { pos: [3.4, 0.28, 2.9], rot: [0, -0.61, 0], bevel: 0.01 }));
  for (let i = 0; i < 90; i++) {
    const a = R() * Math.PI * 2, d = Math.sqrt(R()) * (RAD - 0.4);
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (Math.abs(x) < 1.8 && z > -2.0 && z < 1.9) continue;
    scene.add(cone(0.05 + R() * 0.04, 0.16 + R() * 0.12, 3, R() < 0.5 ? '#4b7a2c' : '#86b04f', { pos: [x, 0.07, z], rot: [0, R() * 3, 0] }));
    if (R() < 0.2) scene.add(blob(0.035, R() < 0.5 ? '#f3e27a' : '#f4f1ea', { detail: 0, pos: [x + 0.08, 0.18, z] }));
  }

  // characters
  const jesus = chars.makeJesus(); jesus.setStance('sit');
  jesus.root.position.set(0.55, 0, -1.27); jesus.root.rotation.y = -0.3;
  scene.add(jesus.root);
  const eli = chars.makeGardener();
  eli.root.position.set(0.02, 0, 1.22); eli.root.rotation.y = Math.PI - 0.22;
  scene.add(eli.root);

  // ------------------------------------------------------------ shots
  // Framing rules (STYLE_BIBLE §4): horizon ~1/3 down, main-character close-ups
  // put the head at ~50% frame width, Jesus is framed medium, right of centre.
  const SHOTS = {
    two: { from: [1.25, 2.25, 4.3], look: [-0.05, 0.95, -1.4], push: 0.05, fov: 50 },
    soil: { from: [1.3, 1.3, 1.45], look: [0.12, 0.05, -0.05], push: 0.12, fov: 48 },
    eliClose: { from: [0.92, 1.3, -0.95], look: [0.1, 1.2, 1.0], push: 0.05, fov: 40 },
    jesusClose: { from: [2.4, 1.88, 0.8], look: [0.36, 1.22, -1.1], push: 0.04, fov: 45 },
    low: { from: [0.95, 1.4, 2.7], look: [0.32, 1.22, -1.25], push: 0.05, fov: 46 },
    sprout: { from: [0.86, 0.44, 1.02], look: [0.32, 0.17, 0.38], push: 0.24, fov: 46 },
    eliJoy: { from: [0.8, 1.3, -0.85], look: [0.08, 1.22, 1.0], push: 0.06, fov: 40 },
    jesusWarm: { from: [2.15, 1.8, 0.62], look: [0.38, 1.25, -1.12], push: 0.05, fov: 45 },
    eliClose2: { from: [0.5, 1.26, -0.9], look: [0.06, 1.2, 1.0], push: 0.04, fov: 40 },
    final: { from: [-0.7, 1.8, 3.8], to: [-1.0, 4.4, 8.8], look: [0.25, 0.55, -0.3], lookTo: [0.2, 0.15, -1.1], fov: 50 },
  };

  // ------------------------------------------------------------ animation
  const KNEEL = { ...chars.POSES.kneel };
  const SIT = { ...chars.POSES.sit };
  let sproutT0 = null, gardenT0 = null;

  function update(ctx) {
    const { t, beat, u, local, sched } = ctx;
    if (sproutT0 === null) {
      const sb = sched.beats.find((b) => b.shot === 'sprout');
      sproutT0 = sb.start + 0.7;
      const fb = sched.beats.find((b) => b.shot === 'final');
      gardenT0 = fb.start + 0.6;
    }
    const s = SHOTS[beat.shot];
    kit.shot(camera, s, u);

    // --- sprouts
    const hk = seg(t, sproutT0, sproutT0 + 0.55);
    hero.scale.setScalar(Math.max(0.0001, ease.outBack(hk) * hero.userData.s));
    hero.rotation.z = Math.sin(t * 2.2) * 0.06 * hk;
    sprouts.forEach((sp, i) => {
      if (sp === hero) return;
      const k = seg(t, gardenT0 + i * 0.07, gardenT0 + i * 0.07 + 0.45);
      sp.scale.setScalar(Math.max(0.0001, ease.outBack(k) * sp.userData.s));
    });
    const sk = seg(t, sproutT0 + 0.05, sproutT0 + 0.9);
    sparks.forEach((sp) => {
      sp.visible = sk > 0 && sk < 1;
      sp.position.copy(hero.position).addScaledVector(sp.userData.dir, 0.05 + ease.out(sk) * 0.32);
      sp.position.y += 0.08;
      sp.scale.setScalar(1 - sk);
      sp.rotation.y = t * 4;
    });

    // --- Eli
    const eTalk = ctx.talk('ELI');
    const ei = chars.idle(eli, t, { seed: 2, talk: eTalk });
    let ePose = { ...KNEEL, torso: [0.3, 0, 0], shoulderL: [-0.75, 0, 0.12], shoulderR: [-0.7, 0, -0.12], elbowL: [-0.45, 0, 0], elbowR: [-0.5, 0, 0], head: [0.05, -0.15, 0] };
    let eExpr = 'worried';
    let eLook = [0, 0];
    const b = beat.shot;
    if (b === 'two') { // patting the soil, glancing up to Jesus
      const pat = Math.max(0, Math.sin(local * 6.5)) * 0.18 * (1 - seg(local, 0.6, 1.2));
      ePose.shoulderL = [-0.75 + pat, 0, 0.12]; ePose.shoulderR = [-0.7 + pat * 0.7, 0, -0.12];
      ePose.head = [lerp(0.35, -0.05, ease.inOut(seg(local, 0.4, 1.0))), lerp(0, -0.35, ease.inOut(seg(local, 0.4, 1.0))), 0];
    } else if (b === 'soil') {
      ePose.head = [0.45, 0.1, 0];
    } else if (b === 'eliClose') {
      ePose.torso = [0.12, 0, 0];
      ePose.shoulderL = [-0.25, 0, 0.15]; ePose.shoulderR = [-0.25, 0, -0.15]; ePose.elbowL = [-0.9, 0, 0]; ePose.elbowR = [-0.9, 0, 0];
      ePose.head = [lerp(0.28, 0.05, ease.inOut(seg(local, 0.0, 1.4))), -0.2, 0.06];
      eLook = [0.4, -0.3];
    } else if (b === 'jesusClose' || b === 'low') {
      ePose.torso = [0.1, 0, 0]; ePose.shoulderL = [-0.2, 0, 0.15]; ePose.shoulderR = [-0.2, 0, -0.15]; ePose.elbowL = [-0.7, 0, 0]; ePose.elbowR = [-0.7, 0, 0];
      ePose.head = [0.0, -0.15, 0]; eExpr = 'sad';
    } else if (b === 'sprout') {
      ePose.head = [0.45, 0.05, 0]; eExpr = local > 1.0 ? 'surprised' : 'sad';
    } else if (b === 'eliJoy') {
      const up = ease.outBack(seg(local, 0.0, 0.5));
      ePose.torso = [lerp(0.3, -0.05, up), 0, 0];
      ePose.shoulderL = [lerp(-0.6, -1.9, up), 0, 0.35]; ePose.shoulderR = [lerp(-0.6, -1.9, up), 0, -0.35];
      ePose.elbowL = [-0.3, 0, 0]; ePose.elbowR = [-0.3, 0, 0];
      ePose.head = [lerp(0.35, -0.12, up), -0.2, Math.sin(local * 5) * 0.05];
      ePose.bob = Math.abs(Math.sin(local * 7)) * 0.03 * (1 - seg(local, 0.8, 1.8));
      eExpr = 'joy';
    } else if (b === 'jesusWarm') {
      ePose.torso = [0.05, 0, 0]; ePose.shoulderL = [-0.3, 0, 0.15]; ePose.shoulderR = [-0.3, 0, -0.15]; ePose.elbowL = [-0.8, 0, 0]; ePose.elbowR = [-0.8, 0, 0];
      ePose.head = [-0.05, -0.15, 0]; eExpr = 'happy';
    } else if (b === 'eliClose2' || b === 'final') {
      ePose.torso = [0.08, 0, 0]; ePose.shoulderL = [-0.35, 0, 0.12]; ePose.shoulderR = [-0.35, 0, -0.12]; ePose.elbowL = [-0.9, 0, 0]; ePose.elbowR = [-0.9, 0, 0];
      ePose.head = [-0.05, -0.18, 0.04]; eExpr = 'happy';
    }
    ePose = chars.addPose(ePose, { head: [ei.drift[0] + ei.nod, ei.drift[1], ei.drift[2]], torso: [ei.breathe * 2, 0, 0], bob: ei.breathe });
    eli.pose(ePose);
    eli.face.set({ expr: eExpr, blink: ei.blink, look: eLook, talk: eTalk });

    // --- Jesus
    const jTalk = ctx.talk('JESUS');
    const ji = chars.idle(jesus, t, { seed: 7, talk: jTalk * 0.6 });
    let jPose = { ...SIT, torso: [0.06, 0, 0], shoulderL: [-0.32, 0, 0.1], shoulderR: [-0.32, 0, -0.1], elbowL: [-1.2, 0, 0], elbowR: [-1.2, 0, 0], handL: [0.3, 0, 0], handR: [0.3, 0, 0], head: [0.06, 0.05, 0] };
    let jExpr = 'calm';
    if (b === 'jesusClose' || b === 'low' || b === 'jesusWarm') {
      // gentle open-hand gesture while speaking
      const gk = ease.inOut(seg(local, 0.15, 0.8));
      jPose.shoulderR = [lerp(-0.5, -0.55, gk), lerp(0, -0.35, gk), lerp(-0.08, -0.22, gk)];
      jPose.elbowR = [lerp(-0.75, -1.35, gk), 0, 0];
      jPose.handR = [lerp(0, -0.9, gk), 0, lerp(0, 0.5, gk)];
      jPose.head = [0.02, 0.12, 0.04];
      if (b === 'jesusWarm') jExpr = 'happy';
    }
    if (b === 'sprout' || b === 'eliJoy') { jPose.head = [0.22, 0.1, 0]; jExpr = 'happy'; }
    if (b === 'final') jExpr = 'happy';
    jPose = chars.addPose(jPose, { head: [ji.drift[0] * 0.6 + ji.nod, ji.drift[1] * 0.5, ji.drift[2] * 0.5], torso: [ji.breathe * 2, 0, 0], bob: ji.breathe });
    jesus.pose(jPose);
    const gesturing = b === 'jesusClose' || b === 'low' || b === 'jesusWarm';
    jesus.parts.handR.scale.set(gesturing ? 1.15 : 1, gesturing ? 0.5 : 1, gesturing ? 1.3 : 1);
    jesus.face.set({ expr: jExpr, blink: ji.blink, look: [0, -0.2], talk: jTalk });
    // halo: faint shimmer
    jesus.extras.halo.children[1].material.opacity = 0.85 + 0.15 * Math.sin(t * 2.3);
  }

  // mascot for the "Follow for more" pill: Jesus standing, waving
  function mascot() {
    const m = chars.makeJesus(); m.setStance('stand');
    m.root.rotation.y = -0.25;
    return {
      root: m.root,
      update(t, k) {
        const wave = Math.sin(k * 11) * 0.35;
        m.pose({ shoulderR: [0, 0, -2.55], elbowR: [0, 0, -0.35 + wave], shoulderL: [0, 0, 0.12], head: [0, -0.15, 0.05 * Math.sin(k * 5)] });
        m.face.set({ expr: 'happy', blink: 0, look: [0, 0], talk: 0 });
      },
    };
  }

  return { scene, update, mascot };
}
