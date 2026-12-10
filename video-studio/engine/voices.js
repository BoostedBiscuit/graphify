// ElevenLabs voices for the recurring cast.
// The API key is never stored here: the environment's network proxy adds it
// to requests for api.elevenlabs.io.
//
// House rules for dialogue (from the user):
//  - Pauses: Jesus's lines get pause marks in the spoken text (commas,
//    ellipses (…) or line breaks). Clay's and the Neighbor's pause marks are placed by the user
//    (in episode 2 the user asked me to place them, then edited them).
//    Each script line has `text` (the caption) and optionally `say` (what the
//    voice reads, if different); `say` falls back to `text`.
//  - Stability: higher keeps a voice calm and steady; lower adds emotion but can
//    sound less consistent. Jesus stays high. Clay runs lower because their lines
//    swing from sad to happy. A line can override it with `stability`.

// Default model; a voice can set its own `model`.
export const TTS = { model: 'eleven_multilingual_v2', format: 'mp3_44100_128' };

const base = { similarity_boost: 0.8, style: 0, use_speaker_boost: true };

export const VOICES = {
  // Jesus: voice chosen by the user, used exactly as it is: no voice_settings
  // are sent, so ElevenLabs uses the voice's own saved settings and speed. (Our
  // earlier slower, steadier settings made it sound too deep and dramatic.)
  // His pauses come from the user's punctuation.
  JESUS: { id: 'dt1IPZLz9sUleSHMaPp9' },
  // Clay: chosen by the user from the samples (ElevenLabs premade voice, which I
  // believe is "Chris"). Uses the expressive v3 model so he can sound frustrated
  // and raised like an excitable lead (the user liked that), with emotion cues in
  // square brackets at the start of a line, e.g. "[frustrated] ...". Normal speed.
  // His pauses are written into his lines by the user. (The tool still supports
  // `tempo` and `maxPause` per voice; Clay uses neither.)
  CLAY: { id: 'iP95p4xoKVk53GoZ742B', model: 'eleven_v3', settings: { stability: 0.0, similarity_boost: 0.8 } },
  // Neighbor: chosen by the user from the samples (premade voice, which I believe
  // is "Laura"). Episode 1 used it as-is on the default model; from episode 2 the
  // user found that too artificial and chose the expressive v3 take (like Clay),
  // with emotion cues in square brackets.
  NEIGHBOR: { id: 'FGY2WhTYpPnrIDTdsKH5', model: 'eleven_v3', settings: { stability: 0.0, similarity_boost: 0.8 } },
};
