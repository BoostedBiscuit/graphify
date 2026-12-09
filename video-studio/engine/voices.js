// ElevenLabs voices for the recurring cast.
// The API key is never stored here: the environment's network proxy adds it
// to requests for api.elevenlabs.io.
//
// House rules for dialogue (from the user):
//  - Pauses: only Jesus pauses. His lines get pause marks in the spoken text
//    (commas, ellipses (…) or line breaks). Everyone else reads plain sentences.
//    Each script line has `text` (the caption) and optionally `say` (what the
//    voice reads, if different); `say` falls back to `text`.
//  - Stability: higher keeps a voice calm and steady; lower adds emotion but can
//    sound less consistent. Jesus stays high. Clay runs lower because their lines
//    swing from sad to happy. A line can override it with `stability`.

export const TTS = { model: 'eleven_multilingual_v2', format: 'mp3_44100_128' };

const base = { similarity_boost: 0.8, style: 0, use_speaker_boost: true };

export const VOICES = {
  // Jesus: voice chosen by the user. At its default settings it speaks fast
  // (about 3.6 words/s in our test), so it is slowed down and kept steady to
  // sound calm, deep and measured (about 2.7 words/s, pitch around 84 Hz).
  JESUS: { id: 'dt1IPZLz9sUleSHMaPp9', settings: { ...base, stability: 0.75, speed: 0.8 } },
  // Clay: chosen by the user from the samples (ElevenLabs premade voice, which I
  // believe is "Chris"). Lower stability for a more emotional read.
  CLAY: { id: 'iP95p4xoKVk53GoZ742B', settings: { ...base, stability: 0.45, speed: 0.95 } },
  // Neighbor: chosen by the user from the samples (premade voice, which I believe
  // is "Laura").
  NEIGHBOR: { id: 'FGY2WhTYpPnrIDTdsKH5', settings: { ...base, stability: 0.55, speed: 0.95 } },
};
