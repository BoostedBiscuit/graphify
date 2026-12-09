# "Just Clay" — episode 1 story (draft for review)

**Status:** approved; voices recorded; picture built (`episode.js`, village set in `engine/sets/village.js`).

**In one sentence:** Clay looks at everyone else and feels plain and cracked.
Jesus shows them they were shaped on purpose. When the "perfect" neighbor admits she is struggling too,
the crack turns out to be exactly what lets Clay's light reach her.

**Message:** Don't measure yourself against how other people look on the outside. You were made on purpose,
and God works through the cracked places, not only the shiny ones.

## Cast
- **CLAY** (main character, grey). Name to be decided; it is never spoken, so any name works.
- **JESUS** (advisor).
- **NEIGHBOR** (woman in the blue coat, scarf and glasses). One line.
- **SPARROW** and **LAMB**. No lines; they appear only in the background.

## Setting
A small low-poly village square with cobbles, a low stone wall, one lamppost and a couple of house fronts.
It starts in warm late-afternoon light and slowly turns to dusk, so the glow from Clay's crack shows up at the end.

## Hook (on screen for the first two shots)
> "Jesus, why am I
> just grey clay...
> with a crack?"
>
> *turn the sound on*

## Beats

Lines marked **(new)** were added in this version. Jesus now has 8 lines (he had 3).

| # | Shot | What we see | Line |
|---|------|-------------|------|
| 1 | Two-shot | Clay and Jesus sit on the low wall at the edge of the square. Clay is watching the others. | **CLAY:** "Jesus, look at them." |
| 2 | Neighbor passes | The Neighbor walks by with a crisp coat, satchel and scarf, looking confident. | **CLAY** (voice-over): "She has it all together." |
| 3 | Sparrow & Lamb | The Sparrow sings on the lamppost. The Neighbor stops to pat the Lamb's head and it leans in happily. | **CLAY** (voice-over): "He can sing. Everyone loves the lamb." |
| 4 | Clay close-up | Clay looks down and covers the crack on the chest with one hand. *Sad.* | **CLAY:** "And I'm just grey clay... with a crack." |
| 5 | Jesus close-up | Jesus turns to Clay, gentle and unhurried. A short pause before he speaks. | **JESUS:** "I didn't make you to be them." |
| 6 | Over Jesus's shoulder | Jesus and Clay from behind, looking out at the busy square. | **JESUS (new):** "And you're only seeing their outside." |
| 7 | Thumbprint insert | Jesus's finger rests on the fingerprint pressed into Clay's upper arm (already part of Clay's design). | **JESUS:** "See this? That's My thumbprint." |
| 8 | Low angle on Jesus | Jesus looks at Clay with quiet pride. | **JESUS (new):** "I shaped you with My own hands. On purpose." |
| 9 | Clay, unsure | Clay's hand is still over the crack. *Worried.* | **CLAY (new):** "Then why the crack, Jesus?" |
| 10 | Jesus nods | Jesus nods toward the square, with a small smile. Short beat. | **JESUS (new):** "Look again." |
| 11 | The twist | The light turns to dusk. The Neighbor sits down heavily on the wall next to them, takes off her glasses and rubs her eyes. | **NEIGHBOR:** "Some days I feel like I'm falling apart." |
| 12 | Clay's glow | Clay looks at her, then slowly lowers the hand from the crack. The crack starts to glow warm gold and lights her face. | **CLAY:** "Me... too." |
| 13 | Jesus, warm | Jesus smiles, watching the glow. | **JESUS:** "That's what the crack is for." |
| 14 | Faces in the glow | The Neighbor looks up and smiles a little. The Sparrow hops down beside Clay and the Lamb settles at Clay's feet. | **JESUS (new):** "The light was always Mine. And the crack just lets her see it." |
| 15 | Clay close-up | Clay sits up straighter, hand down, glow steady. *Happy.* | **CLAY:** "Then I'll stop hiding it." |
| 16 | Final wide | Dusk. They all sit together on the wall in the glow. Jesus puts a hand on Clay's shoulder. The verse card fades in. | **JESUS (new):** "You were never just clay. You're Mine." |

How the new lines fit together:
- "Look again" (10) answers Clay's opening line "Jesus, look at them" (1).
- "You're only seeing their outside" (6) sets up the twist.
- "You were never just clay" (16) pays off the title and the opening question.

## Closing verse card
> "But we have this treasure in earthen vessels, that the excellency of the power may be of God, and not of us."
> — 2 Corinthians 4:7 KJV

The KJV was chosen by the user. The wording was checked against a public KJV text. The card stays on screen for
about 10 seconds so there is room for the worship music added afterwards.

## Runtime and voices
The runtime is measured from the recorded voices, not estimated (see `script.js` and `tools/tts.mjs`).

Voices (ElevenLabs, settings in `engine/voices.js`):
- **Jesus:** the user's chosen voice, used as-is (no custom settings).
- **Clay:** sample 1, on the v3 model with emotion cues (frustrated and raised at first, then soft, then hopeful), normal speed.
- **Neighbor:** sample 3, used as-is.

The user wrote the pause marks in every character's lines. Total runtime is about 61 s, including the 10 s
verse card. The music is added by the user afterwards, so the video has no music bed.

## Sound effects
The user asked for sound effects. They come from the Epidemic Sound catalog through the Higgsfield
connector, the user's choice, because the ElevenLabs key here only has permission for voices.
`sfx.js` lists each sound with its catalog id, which piece of it plays and when. `tools/sfx.mjs` mixes
the sounds under the dialogue. The sound files themselves stay in `out/just-clay/sfx/` and are not
committed. Higgsfield's terms say every new video, and every new version of a mix delivered to the
user, needs fresh downloads.

- **Ambience:** afternoon birds and a light wind. These crossfade into evening crickets as the sky
  turns to dusk. Both are turned down while anyone speaks, and both fade out before the verse card,
  so the worship music starts clean.
- **Spot effects:** each one is timed from the animation.
  - the Neighbor's footsteps on the cobbles, and her heavy sit;
  - the sparrow's song, its wings when it flies to the wall, and the lamb's hooves;
  - the lamb's baa after "...everyone loves the lamb.";
  - soft clay touches when Clay covers his crack, when Jesus touches the thumbprint and when Jesus's
    hand rests on Clay's shoulder;
  - a gentle angelic swell as the crack lights up, peaking in Clay's pause after "Me... too."
- **Levels:** the dialogue stays at -16 LUFS. The effects together measure about -34 LUFS.

## Notes and things to decide
1. **Clay's name.** It is still a placeholder. No line uses it, so this doesn't block anything.
2. **Bible translation (decided: KJV).** The KJV is public domain in most countries. As far as I know, it is
   still under Crown rights in the UK.
3. **Jesus's lines are written dialogue, not scripture quotes.** The ideas behind them come from:
   - the potter and clay image in Isaiah 64:8;
   - "through him all things were made" in John 1:3 and Colossians 1:16, which is why Jesus can say "My thumbprint";
   - strength shown in weakness, in 2 Corinthians 4:7 and 12:9.
4. **Beat 13, "That's what the crack is for."** On its own, some viewers might hear this as "God cracked you on purpose."
   The new line right after it ("The light was always Mine...") makes clear that the light is God's, which helps.
   If you'd still prefer to avoid it, a softer option is: **"I can shine through that crack."**
5. **The crack-and-light idea** is also common in songs and sayings. The lines here are our own wording.
   If you want to stay further away from familiar phrasing, the main thing to avoid is the line
   "that's how the light gets in."
6. **Voices (decided).** Jesus uses the user's chosen voice, Clay uses sample 1 and the Neighbor uses sample 3.
7. **Music (added by the user).** The worship music is added afterwards. The verse card stays up for about
   10 seconds, and the video ships with dialogue and sound effects only.
8. **Sound effects licence.** These are Epidemic Sound effects downloaded through Higgsfield. Check
   Higgsfield's terms for what they allow on the platforms where the video is posted.
