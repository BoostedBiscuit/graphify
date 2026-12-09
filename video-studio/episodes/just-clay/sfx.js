// "JUST CLAY" — sound effects: which sounds play, which piece of each, and when.
//
// Mixed under the dialogue by tools/sfx.mjs (see its header for how to run it).
// Every time below is worked out from the episode's schedule (beat starts) and
// from the same motion that episode.js animates: footsteps fall where the walk
// cycle puts a foot down, the swell rises with the glow, and so on. If the
// recording or the timing of a beat changes, the sounds move with the picture.
// If the motion in episode.js changes, change the matching numbers here.
//
// The sounds are Epidemic Sound effects, chosen and downloaded through the
// Higgsfield connector into out/just-clay/sfx/<name>.mp3. They are licensed per
// video and are not committed (out/ is ignored); their catalog ids are kept here
// so the same sounds can be fetched again.

// kit.js's easing curves (kit.js imports three, so they are repeated here)
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const ease = {
  inOut: (x) => 0.5 - 0.5 * Math.cos(Math.PI * clamp01(x)),
  out: (x) => Math.sin((Math.PI / 2) * clamp01(x)),
};
// inverse of ease.out, for "when has the walker covered this distance"
const unOut = (y) => (2 / Math.PI) * Math.asin(clamp01(y));

export const sounds = {
  day:     { id: 'epidemic_sound:b5bc9ea7-ea8d-49eb-bcf5-512ad4d57913', title: 'Ambience, Rural, Countryside, Birds, Light Wind, Calm, Afternoon, Front Of House, Campo Rauch 01, Argentina' },
  dusk:    { id: 'epidemic_sound:8f6ff65b-5327-432b-9c3e-e865f0c15135', title: 'Ambience, Insect, Crickets Ambience, Evening, Countryside' },
  steps:   { id: 'epidemic_sound:f0521c99-f605-4f69-a8da-2e87d2267b40', title: 'Footsteps, Human, Boots, Cobblestone, Walk, Close', hits: true },
  lamb:    { id: 'epidemic_sound:37bc352a-8dc8-4233-b54c-2130bd6de317', title: 'Animals, Farm, Lamb Baas' },
  sparrow: { id: 'epidemic_sound:a5b9501d-80f2-4a47-a696-c841bb1407f9', title: 'Birds, Songbird, Hedge Sparrow Song' },
  wings:   { id: 'epidemic_sound:853f20e8-5a85-4069-b844-a9e85a1410f0', title: 'Wings, Bird, Small, Fly Past, Wings Flap' },
  sit:     { id: 'epidemic_sound:89fc2062-d909-41bf-90e0-65f509491038', title: 'Cloth, Movement, Belt, Sit, Stand, Bed' },
  glow:    { id: 'epidemic_sound:913d5848-1654-436a-8b49-9d57970f73a3', title: 'Magic, Angelic, Swell, Peaceful, Shimmer, Chime 09' },
  touch:   { id: 'epidemic_sound:32af3659-9e03-4e65-86f3-7ff22bf5d063', title: 'Rocks, Handle, Stone, Stroking, Touch, Gentle, Some Taps 01' },
};

// Levels: `peak` is the loudest sample of the piece in the output (dBFS, per
// channel); `lufs` is its loudness. The dialogue sits at -16 LUFS. Beds are
// ducked under the voices by tools/sfx.mjs.
export function cues(S) {
  const B = Object.fromEntries(S.beats.map((b) => [b.shot, b]));
  const out = [];
  const add = (c) => out.push(c);

  // ---- ambience: afternoon birds, crossfading to crickets exactly as the sky
  // goes to dusk (episode.js: dusk = seg(t, neighborSits+0.2, clayGlow+1.0)),
  // and gone before the verse card so the worship music starts clean. `tame`
  // keeps the odd sharp bird call in the turned-up recording from jumping out.
  const duskIn = B.neighborSits.start + 0.2, duskFull = B.clayGlow.start + 1.0;
  const bedEnd = S.verse.in + 1.0;
  add({ snd: 'day', bed: true, at: 0, from: 42.5, len: duskFull, lufs: -33, tame: 12, fadeIn: 0.4, fadeOut: duskFull - duskIn, curve: 'power' });
  add({ snd: 'dusk', bed: true, at: duskIn, from: 7.5, len: bedEnd - duskIn, lufs: -35, tame: 12, fadeIn: duskFull - duskIn, fadeOut: 2.6, curve: 'power' });

  // ---- 2 neighborPass: she crosses the square, left to right.
  // x = lerp(-2.9, 0.5, ease.out(w)), w = local / (dur - 0.15); walkPose puts a
  // foot down every 0.62 m (phase (x + 2.9) / 0.62 * PI at PI/2 + k*PI).
  {
    const b = B.neighborPass, D = 3.4, stride = 0.62, span = b.dur - 0.15;
    const hits = [3, 4, 5, 6, 7];
    for (let k = 0; stride * (k + 0.5) < D; k++) {
      const w = unOut(stride * (k + 0.5) / D);
      add({ snd: 'steps', hit: hits[k % hits.length], at: b.start + w * span, peak: -23 - (k % 2) * 1.5, pan: -0.45 + 0.12 * k, fadeOut: 0.06 });
    }
    // feet coming together as she stops
    add({ snd: 'steps', hit: 8, at: b.start + 0.9 * span, peak: -29, pan: 0.15, fadeOut: 0.06 });
  }

  // ---- 3 sparrowLamb: the sparrow sings for local 0..1.9 (beak open), and the
  // lamb answers Clay's "...everyone loves the lamb." in the pause after it.
  {
    const b = B.sparrowLamb;
    add({ snd: 'sparrow', at: b.start + 0.05, from: 5.1, len: 1.95, lufs: -27, fadeIn: 0.02, fadeOut: 0.25, pan: 0.35 });
    const line = S.lines.find((l) => l.beat === b.index);
    add({ snd: 'lamb', at: line.end + 0.08, from: 5.75, len: 0.62, lufs: -25, fadeIn: 0.01, fadeOut: 0.12, pan: 0.2 });
  }

  // ---- 4 clayClose: Clay's hand settles over his crack (cover: local 0.9..1.5)
  add({ snd: 'touch', at: B.clayClose.start + 1.32, from: 4.52, len: 0.6, peak: -28, fadeIn: 0.02, fadeOut: 0.2 });

  // ---- 7 thumbprint: Jesus' fingertip reaches the print (local 0.25..0.8)
  add({ snd: 'touch', at: B.thumbprint.start + 0.74, from: 0.24, len: 0.4, peak: -29, fadeIn: 0.01, fadeOut: 0.15 });

  // ---- 11 neighborSits: two steps in, then she sits down heavily.
  // x = lerp(-1.95, -0.64, ease.out(local / 0.75)), a foot every 0.55 m; she
  // turns and sits over local 0.7..1.2 and lands at about 1.15.
  {
    const b = B.neighborSits, D = 1.31, stride = 0.55;
    for (let k = 0; stride * (k + 0.5) < D; k++) {
      const w = unOut(stride * (k + 0.5) / D);
      add({ snd: 'steps', hit: 12 + k, at: b.start + 0.75 * w, peak: -21 - 2 * k, pan: -0.3, fadeOut: 0.06 });
    }
    add({ snd: 'steps', hit: 15, at: b.start + 0.6, peak: -30, pan: -0.3, fadeOut: 0.05 }); // last scuff as she turns
    // the sound's thump is 0.41 s in: land it on local 1.15
    add({ snd: 'sit', at: b.start + 1.15 - 0.41, from: 5.4, len: 1.1, peak: -21, fadeIn: 0.05, fadeOut: 0.25, pan: -0.3 });
  }

  // ---- 12 clayGlow: Clay lowers his hand (local 0.35..1.1) and the crack lights
  // up (glow: clayGlow + 0.75 .. + 1.9). The swell peaks (about 2 s into the
  // sound) as the glow reaches full, which falls in Clay's pause after "Me... too.";
  // its slow fade-in keeps it under his words.
  {
    const b = B.clayGlow;
    add({ snd: 'touch', at: b.start + 0.35, from: 1.2, len: 0.35, peak: -32, fadeIn: 0.05, fadeOut: 0.15 });
    add({ snd: 'glow', at: b.start + 1.9 - 2.0, from: 0, len: 6.5, lufs: -30, fadeIn: 1.7, fadeOut: 2.5, curve: 'slow' });
  }

  // ---- 14 glowFaces: the sparrow flies down to the wall (local 0.15..1.0) and
  // the lamb trots in (w = seg(local, 0.6, 2.3), a foot down at w*9 = PI/2 + k*PI).
  {
    const b = B.glowFaces;
    add({ snd: 'wings', at: b.start + 0.15 - 0.55, from: 0, len: 1.9, peak: -24, fadeIn: 0.05, fadeOut: 0.3, pan: 0.3 });
    for (let k = 0; (Math.PI / 2 + k * Math.PI) / 9 < 0.95; k++) {
      const w = (Math.PI / 2 + k * Math.PI) / 9, at = b.start + 0.6 + 1.7 * w;
      add({ snd: 'touch', at, from: 3.74, len: 0.14, peak: -31 - k, fadeOut: 0.05, pan: 0.25 });
      add({ snd: 'touch', at: at + 0.09, from: 6.54, len: 0.12, peak: -33 - k, fadeOut: 0.05, pan: 0.25 });
    }
  }

  // ---- 16 final: Jesus' hand comes to rest on Clay's shoulder (local 0.6..1.6)
  add({ snd: 'touch', at: B.final.start + 1.45, from: 7.72, len: 0.6, peak: -29, fadeIn: 0.03, fadeOut: 0.25 });

  return out.sort((p, q) => p.at - q.at);
}
