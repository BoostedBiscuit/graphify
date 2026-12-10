// "JUST LOST" — episode 2 script (story: story.md in this folder).
// `text` is the caption. `say` is what the voice reads, if different.
// For this episode the user asked me to place the pause marks (they may adjust
// a few afterwards). Same conventions as episode 1:
//   - Jesus: commas, ellipses (...) and line breaks (\n) for pauses; a double
//     space for a small breath. No emotion tags (his voice is not on v3).
//   - Clay (v3): an emotion cue in square brackets at the start, then pauses.
//   - Neighbor: plain punctuation.
// The silent search in the field is made with `pre` (picture before a line)
// and `minDur` (hold a shot after its line).

export const script = {
  title: 'Just Lost',
  fps: 30,
  seed: 11,
  cast: {
    CLAY: { label: 'Clay', color: '#b9b5ae' },
    JESUS: { label: 'Jesus', color: '#e6d180' },
    NEIGHBOR: { label: 'Neighbor', color: '#8fa9d8' },
  },
  hook: { text: '"Jesus, it\'s just\none lamb..."', sub: 'turn the sound on', untilBeat: 1 },
  follow: { atBeat: 14, offset: 0.35, dur: 4.0, text: 'Follow for more' },
  // KJV (public domain in most countries). The user is asked to check the wording.
  verse: { text: 'For the Son of man is come to seek and to save that which was lost.', ref: 'Luke 19:10 KJV' },
  // Same measured rhythm as episode 1.
  rhythm: { tail: 0.25, preLine: 0.35, turnGap: 0.3, verseHold: 9.4 },
  beats: [
    // The square at dusk.
    { shot: 'squareDusk', lines: [{ who: 'NEIGHBOR', text: 'Has anyone seen the lamb?', say: 'Has anyone seen the lamb?' }] },
    { shot: 'emptySpot', lines: [{ who: 'NEIGHBOR', text: 'It was right here a minute ago.', say: 'It was right here... a minute ago.' }] },
    { shot: 'jesusLantern', pre: 0.7, lines: [{ who: 'JESUS', text: "Stay together. I'm going to find the little one.", say: "Stay together.\nI'm going to find  the little one." }] },
    { shot: 'clayWorried', lines: [{ who: 'CLAY', text: "But Jesus, it's getting dark.", say: "[worried] But Jesus... it's getting dark." }] },
    { shot: 'clayGroup', lines: [{ who: 'CLAY', text: "It's just one lamb. We're all still here.", say: "[worried] It's just one lamb!  We're all still here." }] },
    { shot: 'jesusClose', pre: 0.9, lines: [{ who: 'JESUS', text: 'One is never just one to Me.', say: 'One is never  just one...\nto Me.' }] },
    // Jesus walks out into the field; Clay hesitates, then runs after Him.
    { shot: 'gate', pre: 1.0, lines: [{ who: 'CLAY', text: "Wait! I'm coming with You.", say: "[shouting] Wait!  I'm coming with You!" }] },
    // The night field: the silent search.
    { shot: 'fieldNight', pre: 1.3, lines: [{ who: 'JESUS', text: 'Little one! Where are you?', say: 'Little one!\nWhere are you?' }], tail: 0.6 },
    { shot: 'thorns', pre: 0.9, lines: [{ who: 'CLAY', text: 'There! In the thorns!', say: '[excited] There!  In the thorns!' }] },
    { shot: 'jesusKneels', pre: 0.7, lines: [{ who: 'JESUS', text: "Easy now. I've got you.", say: "Easy now...\nI've got you." }], minDur: 2.8 },
    { shot: 'clayPuzzled', lines: [{ who: 'CLAY', text: "Aren't You upset that it wandered off?", say: "[curious] Aren't You upset... that it wandered off?" }] },
    { shot: 'shoulders', pre: 0.85, lines: [{ who: 'JESUS', text: "No. I'm just glad I found the little one.", say: "No.\nI'm just glad... I found the little one." }], minDur: 3.6 },
    // Walking home toward the village lights.
    { shot: 'walkHome', pre: 0.8, lines: [{ who: 'CLAY', text: 'Jesus, would You have come looking for me too?', say: '[softly] Jesus...  would You have come looking for me too?' }] },
    { shot: 'jesusDown', pre: 1.0, lines: [{ who: 'JESUS', text: 'I already did.', say: 'I already did.' }], minDur: 2.0 },
    { shot: 'clayStops', lines: [{ who: 'CLAY', text: 'Even when I wander off?', say: '[softly] Even when... I wander off?' }] },
    { shot: 'twoShotWalk', pre: 0.85, lines: [{ who: 'JESUS', text: 'Especially then.', say: 'Especially then.' }], minDur: 1.8 },
    // Back in the square: the lesson.
    { shot: 'square', pre: 0.9, lines: [{ who: 'JESUS', text: 'You never have to find your way back alone.', say: 'You never have to find your way back...\nalone.' }] },
    { shot: 'final', lines: [{ who: 'JESUS', text: "Just call My name. I'm already coming.", say: "Just call My name...\nI'm already coming." }] },
  ],
};
