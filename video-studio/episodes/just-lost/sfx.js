// "JUST LOST" — sound effects: which sounds play, which piece of each, and when.
//
// Mixed under the dialogue by tools/sfx.mjs (see its header for how to run it).
// Times are worked out from the episode's schedule (beat and line times) and
// from the motion episode.js animates: footsteps fall where the walk cycle puts
// a foot down, the canes rustle as they swing open, and so on. If the motion in
// episode.js changes, change the matching numbers here.
//
// The sounds are Epidemic Sound effects, chosen and downloaded through the
// Higgsfield connector into out/just-lost/sfx/<name>.mp3 for this video. They
// are licensed per video and are not committed (out/ is ignored); their catalog
// ids are kept here so the same sounds can be fetched again.

const clamp01 = (x) => Math.max(0, Math.min(1, x));
// inverses of kit.js's ease.out and ease.in, for "when has the walker covered this distance"
const unOut = (y) => (2 / Math.PI) * Math.asin(clamp01(y));
const unIn = (y) => (2 / Math.PI) * Math.acos(1 - clamp01(y));
const inOut = (x) => 0.5 - 0.5 * Math.cos(Math.PI * clamp01(x));

export const sounds = {
  village: { id: 'epidemic_sound:afcf4a24-3968-4e2e-8efe-2b7dc43bbed1', title: 'Ambience, Town, Village, Night, Crickets' },
  night:   { id: 'epidemic_sound:d28b1acc-b284-4bd7-904f-6c03c3ef4008', title: 'Ambience, Grassland, Countryside, Crickets, Wind, Night 01' },
  owl:     { id: 'epidemic_sound:7413a929-4c93-4804-a374-63f6a7d23b37', title: 'Birds, Bird Of Prey, Tawny Owl, Song, Male, Forest Night' },
  lamb:    { id: 'epidemic_sound:f8fca222-da9d-4490-b659-2591f93703ad', title: 'Animals, Farm, Baby Sheep, Bleat' },
  grass:   { id: 'epidemic_sound:062c3450-48c6-48e1-b105-d5bbb9e3d5fc', title: 'Footsteps, Human, Grass, Dirt, Male, Leather Sole, Walk' },
  rustle:  { id: 'epidemic_sound:55e3f564-c967-4583-b454-a2e34cac3fb1', title: 'Vegetation, Leaves, Branches Being Moved By People Or Animals 01' },
  sparrow: { id: 'epidemic_sound:a5b9501d-80f2-4a47-a696-c841bb1407f9', title: 'Birds, Songbird, Hedge Sparrow Song' },
  lantern: { id: 'epidemic_sound:c3542b7c-c562-4a45-9023-7a8f6febf49e', title: 'Metal, Handle, Lantern, Squeaks, Moves' },
  cloth:   { id: 'epidemic_sound:b4ef65b4-509b-4d51-9d3f-4c4f5f6cebce', title: 'Cloth, Movement, Cotton, Varied Movement' },
  flock:   { id: 'epidemic_sound:a6b7499d-c024-4af8-86ae-1c95927448af', title: 'Ambience, Farm, Sheep & Lambs, Distant, Near' },
  door:    { id: 'epidemic_sound:9eea8935-be62-47ab-805b-9b4b78e01112', title: 'Doors, Wood, Barn, Mic Close, Metal Hinges, Squeaky, Close, Push, Exterior' },
};

// clean single steps, picked from the recordings' envelopes: [from, len] seconds
const GRASS = [[1.68, 0.4], [2.9, 0.4], [9.76, 0.4], [10.48, 0.4], [11.6, 0.4], [6.5, 0.4], [8.74, 0.4], [12.16, 0.4], [12.72, 0.4], [11.02, 0.4]];

export function cues(S) {
  const B = Object.fromEntries(S.beats.map((b) => [b.shot, b]));
  const lineIn = (shot) => S.lines.find((l) => l.beat === B[shot].index);
  const out = [];
  const add = (c) => out.push(c);
  let gi = 0;
  const grass = (at, peak, pan) => { const [from, len] = GRASS[gi++ % GRASS.length]; add({ snd: 'grass', at, from, len, peak, pan, fadeOut: 0.08 }); };

  // ---- ambience: the farm at dusk (crickets) until the cut to the field,
  // the open field at night (crickets, wind) until they are home at the barn,
  // then the farm once more, gone a second into the verse card so the
  // worship music starts clean.
  // The flock in the barn is a bed too (ducked under the lines): the sparse
  // stretches of the recording, a bleat every few seconds, in the yard until
  // the cut to the field and again from home until they are asleep.
  const field0 = B.fieldNight.start, home = B.home.start, bedEnd = S.verse.in + 1.0;
  add({ snd: 'village', bed: true, at: 0, from: 12.0, len: field0 + 0.3, lufs: -34, tame: 10, fadeIn: 0.4, fadeOut: 0.6, curve: 'power' });
  add({ snd: 'night', bed: true, at: field0 - 0.3, from: 20.0, len: home - field0 + 0.6, lufs: -32, tame: 10, fadeIn: 0.6, fadeOut: 0.9, curve: 'power' });
  add({ snd: 'village', bed: true, at: home - 0.3, from: 60.0, len: bedEnd - home + 0.3, lufs: -35, tame: 10, fadeIn: 0.9, fadeOut: 2.6, curve: 'power' });
  add({ snd: 'flock', bed: true, at: 0, from: 100.0, len: field0 + 0.3, peak: -34, pan: -0.3, fadeIn: 0.2, fadeOut: 0.6, curve: 'power' });
  // home: they greet the Lamb, then murmur and go quiet as they lie down (settle)
  add({ snd: 'flock', bed: true, at: home - 0.3, from: 124.0, len: B.stars.start - home + 0.3, peak: -35, pan: -0.3, fadeIn: 0.6, fadeOut: 1.5, curve: 'power' });

  // ---- 2 jesusLantern: He lifts the lantern (LANTERN_UP blends in over local 0.3..1.1)
  add({ snd: 'lantern', at: B.jesusLantern.start + 0.35, from: 1.85, len: 0.65, peak: -31, pan: 0.2, fadeIn: 0.02, fadeOut: 0.15 });

  // ---- 6 gate: Jesus walks the dirt path toward the camera, x 1.2 -> -2.9 at
  // a steady pace, a foot down every 0.62 m; Clay runs after Him from local 2.5
  // (1.15 m along ease.in(run), a foot down every 0.38 m).
  {
    const b = B.gate, D = 4.1, v = D / b.dur;
    for (let k = 0; 0.62 * (k + 0.5) < D; k++) grass(b.start + 0.62 * (k + 0.5) / v, -30 + k * 1.2, -0.15 - k * 0.06);
    const runDur = b.dur - 2.5;
    for (const d of [0.19, 0.57, 0.95]) grass(b.start + 2.5 + unIn(d / 1.15) * runDur, -28, 0.15);
  }

  // ---- 7 fieldNight: a far owl as we arrive; they walk in through the grass
  // (Jesus 0.8 m, Clay 0.9 m, both ease.out), He lifts the lantern high (local
  // 0.9..1.5), calls, and the lost lamb answers faintly from the bush.
  {
    const b = B.fieldNight;
    add({ snd: 'owl', at: b.start + 0.1, from: 2.1, len: 1.3, lufs: -38, pan: -0.5, fadeIn: 0.05, fadeOut: 0.3 });
    grass(b.start + unOut(0.31 / 0.8) * 1.2, -29, 0.1);
    grass(b.start + 1.05, -33, 0.1);
    grass(b.start + unOut(0.19 / 0.9) * 1.3, -32, 0.3);
    grass(b.start + unOut(0.57 / 0.9) * 1.3, -31, 0.3);
    add({ snd: 'lantern', at: b.start + 0.92, from: 3.2, len: 0.6, peak: -32, pan: -0.15, fadeIn: 0.02, fadeOut: 0.15 });
    add({ snd: 'lamb', at: lineIn('fieldNight').end + 0.12, from: 5.92, len: 0.8, peak: -31, pan: -0.45, fadeIn: 0.02, fadeOut: 0.2 });
  }

  // ---- 8 thorns: the lamb struggles in the canes (local 0..1.0); Jesus steps up
  {
    const b = B.thorns;
    add({ snd: 'rustle', at: b.start + 0.05, from: 5.9, len: 0.6, peak: -28, fadeIn: 0.02, fadeOut: 0.15 });
    add({ snd: 'rustle', at: b.start + 0.55, from: 2.7, len: 0.4, peak: -31, fadeIn: 0.02, fadeOut: 0.12 });
    grass(b.start + b.dur * 0.45, -31, 0.35);
    grass(b.start + b.dur * 0.85, -33, 0.3);
  }

  // ---- 9 jesusKneels: robe settles as He kneels; His hand draws the canes aside
  // (the tangle swings open over local 0.35..1.3)
  {
    const b = B.jesusKneels;
    add({ snd: 'cloth', at: b.start + 0.02, from: 0.2, len: 0.4, peak: -34, fadeIn: 0.03, fadeOut: 0.12 });
    add({ snd: 'rustle', at: b.start + 0.33, from: 11.28, len: 0.62, peak: -27, pan: -0.2, fadeIn: 0.02, fadeOut: 0.15 });
    add({ snd: 'rustle', at: b.start + 0.85, from: 14.52, len: 0.45, peak: -30, pan: -0.25, fadeIn: 0.02, fadeOut: 0.15 });
  }

  // ---- 10 clayPuzzled: the owl again, further off, across the cut
  add({ snd: 'owl', at: lineIn('jesusKneels').end + 0.05, from: 18.05, len: 1.4, lufs: -40, pan: 0.5, fadeIn: 0.05, fadeOut: 0.35 });

  // ---- 11 carry: He scoops the lamb up (local 0.1..0.8) and stands (0.7..1.7);
  // the lamb gives a small, happy bleat as the line ends
  {
    const b = B.carry;
    add({ snd: 'cloth', at: b.start + 0.1, from: 3.52, len: 0.5, peak: -33, fadeIn: 0.03, fadeOut: 0.15 });
    add({ snd: 'cloth', at: b.start + 0.75, from: 7.5, len: 0.9, peak: -35, fadeIn: 0.05, fadeOut: 0.25 });
    add({ snd: 'lamb', at: lineIn('carry').end + 0.04, from: 0.82, len: 0.5, peak: -30, pan: 0.1, fadeIn: 0.02, fadeOut: 0.12 });
  }

  // ---- 12..15 walking home: the same walk as episode.js's homeDist(): 0.62 m/s,
  // slowing to a stop under "I already did", standing through Clay's question,
  // walking on after "Especially then". Jesus puts a foot down every 0.6 m,
  // Clay every 0.36 m (walkPose's phase); quiet steps fade with the stride.
  {
    const t0 = B.walkHome.start, V0 = 0.62, t1 = B.twoShotWalk.start + B.twoShotWalk.dur;
    const s0 = B.jesusDown.start + 0.4, s1 = B.jesusDown.start + 1.5;
    const g0 = B.twoShotWalk.start + 1.2, g1 = B.twoShotWalk.start + 1.9;
    const v = (x) => x < s0 ? V0 : x < s1 ? V0 * (1 - inOut((x - s0) / (s1 - s0))) : x < g0 ? 0 : x < g1 ? V0 * inOut((x - g0) / (g1 - g0)) : V0;
    // a little softer while someone speaks
    const talking = (x) => S.lines.some((l) => x > l.start - 0.1 && x < l.end + 0.1) ? -3 : 0;
    let d = 0, kJ = 0, kC = 0;
    for (let x = t0; x < t1; x += 0.005) {
      d += v(x) * 0.005;
      const sp = v(x) / V0;
      if (d >= 0.6 * (kJ + 0.5)) { if (sp > 0.25) grass(x, -30 - (1 - sp) * 8 + talking(x), 0.15); kJ++; }
      if (d >= 0.36 * (kC + 0.5)) { if (sp > 0.25) grass(x, -35 - (1 - sp) * 8 + talking(x), -0.25); kC++; }
    }
  }

  // ---- 16 home: the lamb hops down (local 0.25..0.7) and scampers across the
  // yard to the Neighbor (0.7..1.45); she hugs it (1.45..2.0); the sparrow
  // starts singing (beak from local 1.6) and sings on, softly, until the verse card.
  {
    const b = B.home;
    add({ snd: 'cloth', at: b.start + 0.3, from: 4.6, len: 0.35, peak: -34, fadeIn: 0.02, fadeOut: 0.1 });
    for (const [i, l] of [[0, 0.72], [1, 0.9], [2, 1.08], [3, 1.26]]) grass(b.start + l, -35 - i, -0.3 - 0.05 * i);
    add({ snd: 'cloth', at: b.start + 1.45, from: 7.6, len: 0.7, peak: -32, pan: -0.35, fadeIn: 0.05, fadeOut: 0.2 });
    const sing = b.start + 1.6;
    // the recording is 12.6 s: he sings it through, then starts again (crossfaded)
    const end = S.verse.in + 0.5, again = sing + 10.6;
    add({ snd: 'sparrow', at: sing, from: 0.2, len: Math.min(12.2, end - sing), lufs: -32, pan: 0.45, fadeIn: 0.15, fadeOut: 1.4, curve: 'power' });
    for (let at = again; at < end - 1; at += 10.6) add({ snd: 'sparrow', at, from: 0.5, len: Math.min(11.9, end - at), lufs: -33, pan: 0.45, fadeIn: 1.2, fadeOut: 1.4, curve: 'power' });
  }

  // ---- 17 final: one last happy bleat after "And I'll be there."
  add({ snd: 'lamb', at: lineIn('final').end + 0.1, from: 47.32, len: 0.7, peak: -31, pan: -0.25, fadeIn: 0.02, fadeOut: 0.15 });

  // ---- 19 stars: off to the left, the barn door is pushed shut for the night
  // (the doors are drawn shut from this shot on; the creak runs 0.1..1.8 s of
  // the recording, the close lands at about 2.3 s)
  add({ snd: 'door', at: B.stars.start + 0.3, from: 0.1, len: 2.9, peak: -35, pan: -0.6, fadeIn: 0.05, fadeOut: 0.5 });

  return out;
}
