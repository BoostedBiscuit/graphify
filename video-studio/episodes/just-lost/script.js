// "JUST LOST" — episode 2 script (story: story.md in this folder).
// `text` is the caption. `say` is what the voice reads, if different.
// For this episode the user asked me to place the pause marks, then edited them
// (lines 3, 6, 9, 12, 18). The user marked this dialogue final. Same conventions as episode 1:
//   - Jesus: commas, ellipses (...) and line breaks (\n) for pauses; a double
//     space for a small breath. In this episode He is on v3 (the user asked for
//     more expression), so some lines open with an emotion cue in brackets.
//   - Clay (v3): an emotion cue in square brackets at the start, then pauses.
//   - Neighbor (v3, expressive, the user's pick): an emotion cue, then pauses.
// The silent search in the field is made with `pre` (picture before a line)
// and `minDur` (hold a shot after its line).
//
// REVISION 2 (the user's notes): the flock sleeps in a barn; the Neighbor counts
// nine ordinary (four-legged) lambs and the little one, our upright Lamb, is the
// one missing. Lines 1, 2 and 5 are DRAFTS waiting for the user's approval, so
// they are not recorded yet. The video runs exactly 2:00 (`length`): after the
// last line comes a wordless ending (the flock settling in the barn, the night
// sky) for the user's worship song, with the verse and then a quote card.

export const script = {
  title: 'Just Lost',
  fps: 30,
  seed: 11,
  cast: {
    CLAY: { label: 'Clay', color: '#b9b5ae' },
    JESUS: { label: 'Jesus', color: '#e6d180' },
    NEIGHBOR: { label: 'Neighbor', color: '#8fa9d8' },
  },
  // Jesus on the expressive v3 model for this episode, kept steadier than Clay
  // (0.5 is v3's "natural" setting). His episode 1 lines used the default model.
  // v3 honours His pause marks strongly (silences up to 1.4 s), so pauses inside
  // His lines are capped at 0.6 s when the takes are trimmed.
  voices: { JESUS: { model: 'eleven_v3', settings: { stability: 0.5, similarity_boost: 0.8 }, maxPause: 0.6 } },
  length: 120,
  hook: { text: '"Jesus, it\'s just\none lamb..."', sub: 'turn the sound on', untilBeat: 1 },
  follow: { atBeat: 14, offset: 0.35, dur: 4.0, text: 'Follow for more' },
  // KJV (public domain in most countries). The user is asked to check the wording.
  // On the last (wordless) shot: `at` seconds after it starts.
  verse: { text: 'For the Son of man is come to seek and to save that which was lost.', ref: 'Luke 19:10 KJV', at: 2.0, hold: 9.0 },
  // One of the episode's quote pictures (quotes.js), after the verse.
  quote: { text: 'One is never *just one* to Him.', hold: 6.0 },
  // Same measured rhythm as episode 1.
  rhythm: { tail: 0.25, preLine: 0.35, turnGap: 0.3, outro: 1.2 },
  beats: [
    // The farmyard at dusk: the Neighbor counts the flock in the barn. (DRAFT lines)
    { shot: 'count', pre: 0.6, lines: [{ who: 'NEIGHBOR', text: 'Seven... eight... nine...', say: '[softly] Seven... eight... nine...' }] },
    { shot: 'nine', lines: [{ who: 'NEIGHBOR', text: 'Nine? The little one was right here a minute ago.', say: '[worried] Nine?  The little one was right here... a minute ago.' }] },
    { shot: 'jesusLantern', pre: 0.7, lines: [{ who: 'JESUS', text: "Stay together. I'm going to find the little one.", say: "Stay together. I'm going to find  the little one." }] },
    { shot: 'clayWorried', lines: [{ who: 'CLAY', text: "But Jesus, it's getting dark.", say: "[worried] But Jesus... it's getting dark." }] },
    { shot: 'clayGroup', lines: [{ who: 'CLAY', text: "It's just one lamb. The other nine are still here.", say: "[worried] It's just one lamb!  The other nine are still here." }] },
    { shot: 'jesusClose', pre: 0.9, lines: [{ who: 'JESUS', text: 'One is never just one to Me.', say: '[warmly] One is never  just one... to Me.' }] },
    // Jesus walks out into the field; Clay hesitates, then runs after Him.
    { shot: 'gate', pre: 1.0, lines: [{ who: 'CLAY', text: "Wait! I'm coming with You.", say: "[shouting] Wait!  I'm coming with You!" }] },
    // The night field: the silent search.
    { shot: 'fieldNight', pre: 1.3, lines: [{ who: 'JESUS', text: 'Little one! Where are you?', say: '[calling out] Little one!\nWhere are you?' }], tail: 0.6 },
    { shot: 'thorns', pre: 0.9, lines: [{ who: 'CLAY', text: 'There! In the thorns!', say: '[excited] [happy] There!  In the thorns!' }] },
    { shot: 'jesusKneels', pre: 0.7, lines: [{ who: 'JESUS', text: "Easy now. I've got you.", say: "[gently] Easy now...\nI've got you." }], minDur: 2.8 },
    { shot: 'clayPuzzled', lines: [{ who: 'CLAY', text: "Aren't You upset that it wandered off?", say: "[curious] Aren't You upset... that it wandered off?" }] },
    { shot: 'carry', pre: 0.85, lines: [{ who: 'JESUS', text: "No. I'm just glad I found the little one.", say: "[chuckles] No.\nI'm just glad I found the little one." }], minDur: 3.6 },
    // Walking home toward the village lights.
    { shot: 'walkHome', pre: 0.8, lines: [{ who: 'CLAY', text: 'Jesus, would You have come looking for me too?', say: '[softly] Jesus...  would You have come looking for me too?' }] },
    { shot: 'jesusDown', pre: 1.0, lines: [{ who: 'JESUS', text: 'I already did.', say: '[softly] I already did.' }], minDur: 2.0 },
    { shot: 'clayStops', lines: [{ who: 'CLAY', text: 'Even when I wander off?', say: '[softly] Even when... I wander off?' }] },
    { shot: 'twoShotWalk', pre: 0.85, lines: [{ who: 'JESUS', text: 'Especially then.', say: 'Especially then.' }], minDur: 1.8 },
    // Back at the barn: the Lamb runs home to the Neighbor and the flock.
    { shot: 'home', pre: 0.9, lines: [{ who: 'JESUS', text: 'You never have to find your way back alone.', say: 'You never have to find your way back...\nalone.' }], minDur: 5.2 },
    { shot: 'final', lines: [{ who: 'JESUS', text: "Just call My name. And I'll be there.", say: "[warmly] Just call My name...\nAnd I'll be there." }], tail: 1.2 },
    // The wordless ending (for the worship song): the flock settles for the
    // night, then the barn under the stars, with the verse and the quote.
    // 'settle' stretches so the whole video is exactly `length` seconds.
    { shot: 'settle', dur: 10, stretch: true },
    { shot: 'goodnight', dur: 8 },
    { shot: 'stars', dur: 9 },
    { shot: 'sky', dur: 4 },
  ],
};
