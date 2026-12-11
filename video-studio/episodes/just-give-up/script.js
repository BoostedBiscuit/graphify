// "JUST GIVE UP" — episode 3 script (story: story.md in this folder).
// `text` is the caption. `say` is what the voice reads, if different.
// The user asked me to add the expressions and pause marks and will edit them
// afterwards. Same conventions as episode 2, all three voices on v3:
//   - an emotion cue in square brackets at the start of a line;
//   - ellipses (...) and line breaks (\n) for pauses, a double space for a
//     small breath.
// The user asked for slower pacing than the first draft: the wordless moments
// (the kite crashing, Clay alone in the grass, Jesus sitting down, the run) are
// made with `pre` (picture before a line), and `minDur` holds a shot after
// its line.

export const script = {
  title: 'Just Give Up',
  fps: 30,
  seed: 13,
  cast: {
    CLAY: { label: 'Clay', color: '#b9b5ae' },
    JESUS: { label: 'Jesus', color: '#e6d180' },
    NEIGHBOR: { label: 'Neighbor', color: '#8fa9d8' },
  },
  // Jesus on v3, as in episode 2 (pauses inside His lines capped at 0.6 s).
  voices: { JESUS: { model: 'eleven_v3', settings: { stability: 0.5, similarity_boost: 0.8 }, maxPause: 0.6 } },
  hook: { text: '"Jesus, I\'ll never\nget it right."', sub: 'turn the sound on', untilBeat: 1 },
  follow: { atBeat: 20, offset: 0.35, dur: 4.0, text: 'Follow for more' },
  // KJV (public domain in most countries). The user is asked to check the wording.
  // On the last (wordless) shot: `at` seconds after it starts.
  verse: { text: 'Though he fall, he shall not be utterly cast down: for the LORD upholdeth him with his hand.', ref: 'Psalm 37:24 KJV', at: 2.0, hold: 9.0 },
  // The quote the user picked, after the verse.
  quote: { text: "You don't have to be good at it. *Just don't let go* of Him.", hold: 6.0 },
  rhythm: { tail: 0.25, preLine: 0.35, turnGap: 0.3, outro: 1.2 },
  beats: [
    // The windy hilltop above the farm: the Neighbor gives Clay the kite she made.
    { shot: 'hilltop', pre: 0.8, lines: [{ who: 'NEIGHBOR', text: 'Here, I made this for you! The wind is perfect today!', say: '[cheerful] Here, I made this for you!  The wind is perfect today!' }] },
    { shot: 'clayKite', lines: [{ who: 'CLAY', text: 'My very own kite?', say: '[gasps] My very own... kite?' }], minDur: 2.4 },
    { shot: 'nbShows', lines: [{ who: 'NEIGHBOR', text: 'Run into the wind, and let the string out slowly.', say: '[warmly] Run into the wind...  and let the string out slowly.' }] },
    { shot: 'clayReady', lines: [{ who: 'CLAY', text: 'Watch this, Jesus!', say: '[excited] Watch this, Jesus!' }] },
    { shot: 'jesusWatching', pre: 0.5, lines: [{ who: 'JESUS', text: "I'm watching.", say: "[chuckles] I'm watching." }], minDur: 2.0 },
    // Three tries, each with its own moment: the kite crashes before each line.
    { shot: 'try1', pre: 2.8, lines: [{ who: 'CLAY', text: 'That was... just practice.', say: '[embarrassed] That was...  just practice.' }] },
    { shot: 'nbEncourage', lines: [{ who: 'NEIGHBOR', text: 'Good start! Let out a little more string.', say: '[encouraging] Good start!  Let out a little more string.' }] },
    { shot: 'try2', pre: 3.0, lines: [{ who: 'CLAY', text: 'Sparrow makes flying look so easy.', say: '[sighs] Sparrow makes flying look... so easy.' }] },
    { shot: 'clayAgain', lines: [{ who: 'CLAY', text: 'Okay. One more time.', say: '[determined] Okay...  One more time.' }] },
    { shot: 'try3', pre: 2.8, lines: [{ who: 'CLAY', text: "That's it. I quit!", say: "[frustrated] That's it!  I quit!" }] },
    { shot: 'nbSurprised', lines: [{ who: 'NEIGHBOR', text: "Already? You've only tried three times!", say: "[surprised] Already?  You've only tried three times!" }] },
    // The low point: Clay alone in the grass, then Jesus sits down beside Clay.
    { shot: 'clayAlone', pre: 2.6, lines: [{ who: 'CLAY', text: "I'll never get it right. I'm just no good at this.", say: "[sadly] I'll never...  get it right.\nI'm just...  no good at this." }] },
    { shot: 'jesusSits', pre: 3.0, lines: [{ who: 'JESUS', text: 'How many times did you fall when you were learning to walk?', say: '[gently] How many times did you fall...  when you were learning to walk?' }] },
    { shot: 'clayLot', pre: 0.6, lines: [{ who: 'CLAY', text: 'A lot?', say: '[quietly] A lot?' }] },
    { shot: 'jesusNever', pre: 0.7, lines: [{ who: 'JESUS', text: 'And I never once thought you should quit.', say: '[warmly] And I never once...\nthought you should quit.' }], minDur: 3.4 },
    { shot: 'claySaw', lines: [{ who: 'CLAY', text: 'But everyone saw me fall.', say: '[softly] But everyone saw me fall.' }] },
    { shot: 'jesusBrave', pre: 0.7, lines: [{ who: 'JESUS', text: "They saw you try. That's the brave part.", say: "[gently] They saw you try.\nThat's the brave part." }], minDur: 3.0 },
    { shot: 'twoShot', lines: [{ who: 'CLAY', text: 'But what if it falls again?', say: '[worried] But what if...  it falls again?' }] },
    { shot: 'jesusHand', pre: 0.6, lines: [{ who: 'JESUS', text: "Then we'll pick it up again. Together.", say: "[warmly] Then we'll pick it up again...  Together." }] },
    // Jesus frees the kite from the bush; they run together and it flies.
    { shot: 'bush', pre: 2.8, lines: [{ who: 'JESUS', text: "Come on. This time, I'll run with you.", say: "[cheerful] Come on!  This time...  I'll run with you." }] },
    { shot: 'run', pre: 3.2, lines: [{ who: 'CLAY', text: "It's going up! It's really flying!", say: "[excited] It's going up!  It's... really flying!" }] },
    { shot: 'cheer', lines: [{ who: 'NEIGHBOR', text: 'You did it! Look at you go!', say: '[laughs] You did it!  Look at you go!' }], minDur: 3.4 },
    { shot: 'clayString', lines: [{ who: 'CLAY', text: "I'm still not very good at this.", say: "[laughs] I'm still...  not very good at this." }] },
    { shot: 'jesusKite', pre: 0.7, lines: [{ who: 'JESUS', text: "You don't have to be good at it. Just don't let go.", say: "[warmly] You don't have to be good at it...\nJust don't let go." }] },
    { shot: 'clayOfString', lines: [{ who: 'CLAY', text: 'Of the string?', say: '[curious] Of the string?' }] },
    { shot: 'final', pre: 0.8, lines: [{ who: 'JESUS', text: "Of Me. I'll never let go of you.", say: "[softly] Of Me.\nI'll never let go of you." }], tail: 1.2 },
    // Straight on from the last line: the camera follows the string up to the
    // kite in the sky, where the verse and then the quote card appear.
    { shot: 'sky', dur: 4 },
  ],
};
