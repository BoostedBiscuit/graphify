// "JUST CLAY" — episode 1 script (story: story.md in this folder).
// `text` is the caption. `say` is what the voice reads, if different.
// Jesus's lines carry pause marks (commas, ellipses, line breaks), in the user's
// own wording. Clay's spoken lines are also the user's wording: frustrated and
// raised at first (v3 emotion cues in brackets), then soft, then hopeful.
// The Neighbor's spoken line is the user's wording too.

export const script = {
  title: 'Just Clay',
  fps: 30,
  seed: 7,
  cast: {
    CLAY: { label: 'Clay', color: '#b9b5ae' },
    JESUS: { label: 'Jesus', color: '#e6d180' },
    NEIGHBOR: { label: 'Neighbor', color: '#8fa9d8' },
  },
  hook: { text: '"Jesus, why am I\njust grey clay...\nwith a crack?"', sub: 'turn the sound on', untilBeat: 1 },
  follow: { atBeat: 12, offset: 0.35, dur: 4.0, text: 'Follow for more' },
  // KJV (public domain in most countries), wording checked against a KJV text.
  verse: { text: 'But we have this treasure in earthen vessels, that the excellency of the power may be of God, and not of us.', ref: '2 Corinthians 4:7 KJV' },
  // Measured, unhurried conversation (the user found the reference video's
  // quarter-second turn-taking too fast). Silence between lines:
  //   same speaker continuing   tail + preLine           = 0.6 s
  //   the other one answering   tail + preLine + turnGap = 0.9 s
  //   Jesus answering Clay's hurt (beats 5, 10, 13) and the twist (11): set by `pre`.
  // The verse card stays up for 10 s (0.35 fade in + 9.4 hold + 0.25 fade out)
  // so there is room for the worship music the user will add.
  rhythm: { tail: 0.25, preLine: 0.35, turnGap: 0.3, verseHold: 9.4 },
  beats: [
    { shot: 'two', lines: [{ who: 'CLAY', text: 'Jesus, look at them.', say: '[frustrated] Jesus... look at them!' }] },
    { shot: 'neighborPass', pre: 0.6, lines: [{ who: 'CLAY', text: 'She has it all together.', say: '[frustrated] She has it all together!' }] },
    { shot: 'sparrowLamb', pre: 0.6, lines: [{ who: 'CLAY', text: 'He can sing. And everyone loves the lamb.', say: '[frustrated] He can sing... A-and Everyone loves the lamb!' }] },
    { shot: 'clayClose', pre: 0.6, lines: [{ who: 'CLAY', text: "And I'm just grey clay with a... crack.", say: "[angry] And I'm just A-a grey clay with a... crack!" }] },
    { shot: 'jesusClose', pre: 0.9, lines: [{ who: 'JESUS', text: "I didn't make you to be them.", say: "I didn't make you to be them" }] },
    { shot: 'overShoulder', lines: [{ who: 'JESUS', text: "And you're only seeing their outside.", say: "And you're only seeing… their outside." }] },
    { shot: 'thumbprint', lines: [{ who: 'JESUS', text: "See this? That's My thumbprint.", say: "See this?\nThat's My thumbprint." }] },
    { shot: 'jesusLow', lines: [{ who: 'JESUS', text: 'I shaped you with My own hands. On purpose.', say: 'I shaped you  with My own hands.\nOn... purpose' }], tail: 0.2 },
    { shot: 'clayDoubt', lines: [{ who: 'CLAY', text: 'Then why the crack, Jesus?', say: '[shouting] Then why the crack Jesus?!' }] },
    { shot: 'jesusNod', pre: 0.85, lines: [{ who: 'JESUS', text: 'Look again.', say: 'Look again' }], minDur: 1.9 },
    { shot: 'neighborSits', pre: 1.0, lines: [{ who: 'NEIGHBOR', text: "Some days I feel like... I'm falling apart.", say: "Some days I feel like... I-i'm falling apart." }] },
    { shot: 'clayGlow', lines: [{ who: 'CLAY', text: 'Me... too.', say: '[softly] [sighs] Me... too.' }], minDur: 2.2 },
    { shot: 'jesusWarm', pre: 0.85, lines: [{ who: 'JESUS', text: "That's what the crack is for.", say: "That's what the crack… is for." }] },
    { shot: 'glowFaces', lines: [{ who: 'JESUS', text: 'The light was always Mine. And the crack just lets her see it.', say: 'The light was always Mine... And the crack… just lets her see it.' }] },
    { shot: 'clayFinal', lines: [{ who: 'CLAY', text: "Then I'll stop hiding it.", say: "[hopeful] Then... I'll stop hiding it." }] },
    { shot: 'final', lines: [{ who: 'JESUS', text: "You were never just clay. You're Mine.", say: "You were never  just clay.  You're...\nMine." }] },
  ],
};
