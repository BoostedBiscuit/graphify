// "JUST CLAY" — episode 1 script (story: story.md in this folder).
// `text` is the caption. `say` is what the voice reads: the same words with
// pauses written in as commas, ellipses (…) and line breaks (see engine/voices.js).
// Jesus's spoken lines are the user's own wording.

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
  // Wording to be checked against the chosen translation before release.
  verse: { text: 'But we have this treasure in jars of clay to show that this all-surpassing power is from God and not from us.', ref: '2 Corinthians 4:7' },
  beats: [
    { shot: 'two', lines: [{ who: 'CLAY', text: 'Jesus, look at them.', say: 'Jesus… look at them.' }] },
    { shot: 'neighborPass', lines: [{ who: 'CLAY', text: 'She has it all together.', say: 'She has it all together…' }] },
    { shot: 'sparrowLamb', lines: [{ who: 'CLAY', text: 'He can sing. Everyone loves the lamb.', say: 'He can sing.\nEveryone loves the lamb.' }] },
    { shot: 'clayClose', lines: [{ who: 'CLAY', text: "And I'm just grey clay... with a crack.", say: "And I'm just… grey clay…\nwith a crack.", stability: 0.4 }] },
    { shot: 'jesusClose', pre: 0.45, lines: [{ who: 'JESUS', text: "I didn't make you to be them.", say: "I didn't make you to be them" }] },
    { shot: 'overShoulder', lines: [{ who: 'JESUS', text: "And you're only seeing their outside.", say: "And you're only seeing… their outside." }] },
    { shot: 'thumbprint', lines: [{ who: 'JESUS', text: "See this? That's My thumbprint.", say: "See this?\nThat's My thumbprint." }] },
    { shot: 'jesusLow', lines: [{ who: 'JESUS', text: 'I shaped you with My own hands. On purpose.', say: 'I shaped you  with My own hands.\nOn purpose' }], tail: 0.2 },
    { shot: 'clayDoubt', lines: [{ who: 'CLAY', text: 'Then why the crack?', say: 'Then… why the crack?' }] },
    { shot: 'jesusNod', lines: [{ who: 'JESUS', text: 'Look again.', say: 'Look again' }], minDur: 1.9 },
    { shot: 'neighborSits', pre: 0.6, lines: [{ who: 'NEIGHBOR', text: "Some days I feel like I'm falling apart.", say: "Some days… I feel like I'm falling apart." }] },
    { shot: 'clayGlow', lines: [{ who: 'CLAY', text: '...Me too.', say: '…Me too.', stability: 0.4 }], minDur: 2.2 },
    { shot: 'jesusWarm', lines: [{ who: 'JESUS', text: "That's what the crack is for.", say: "That's what the crack… is for." }] },
    { shot: 'glowFaces', lines: [{ who: 'JESUS', text: 'The light was always Mine. And the crack just lets her see it.', say: 'The light was always Mine. And the crack… just lets her see it.' }] },
    { shot: 'clayFinal', lines: [{ who: 'CLAY', text: "Then I'll stop hiding it.", say: "Then I'll stop… hiding it." }] },
    { shot: 'final', lines: [{ who: 'JESUS', text: "You were never just clay. You're Mine.", say: "You were never  just clay.  You're... Mine." }] },
  ],
};
