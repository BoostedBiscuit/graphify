// ElevenLabs voices for the recurring cast.
// The API key is never stored here: the environment's network proxy adds it
// to requests for api.elevenlabs.io.

export const TTS = { model: 'eleven_multilingual_v2', format: 'mp3_44100_128' };

export const VOICES = {
  // Jesus: voice chosen by the user. At its default settings it speaks fast
  // (about 3.6 words/s in our test), so it is slowed down and steadied here to
  // sound calm, deep and measured (about 2.7 words/s, pitch around 84 Hz).
  JESUS: {
    id: 'dt1IPZLz9sUleSHMaPp9',
    settings: { stability: 0.75, similarity_boost: 0.8, style: 0, use_speaker_boost: true, speed: 0.8 },
  },
  // CLAY and NEIGHBOR: not chosen yet (samples in out/voices/auditions).
};
