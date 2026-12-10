// Shared (Node + browser) scheduling logic.
// Turns an episode script + measured voice-line durations into an exact
// timeline of beats (shots), caption lines and overlay windows.
//
// Rhythm constants were measured from the reference video:
//   - first line starts ~0.4s in
//   - a cut lands on the end of a line, the next line starts ~0.2s after the cut
//   - lines inside the same shot are separated by ~0.2-0.3s of silence
//   - the verse card fades in ~0.7s after the last line, holds ~2.6s,
//     and the picture runs ~0.5s past the verse fade-out.

export const RHYTHM = {
  leadIn: 0.4,        // first line start
  preLine: 0.2,       // silence between a cut and the first line of a shot
  lineGap: 0.25,      // silence between two lines in the same shot
  tail: 0.05,         // picture after the last line of a shot, before the cut
  turnGap: 0,         // extra silence when a different character speaks next
  verseDelay: 0.7,
  verseFadeIn: 0.35,
  verseHold: 2.6,
  verseFadeOut: 0.25,
  // optional quote card after the verse (script.quote)
  quoteDelay: 0.3,
  quoteFadeIn: 0.4,
  quoteHold: 4.4,
  quoteFadeOut: 0.3,
  outro: 0.55,
};

// Rough speech duration estimate, used only when no audio has been generated yet.
export function estimateDuration(text) {
  const words = text.trim().split(/\s+/).length;
  const pauses = (text.match(/[,.!?;:—]|\.\.\./g) || []).length;
  return Math.max(0.8, words / 2.9 + pauses * 0.12 + 0.2);
}

export function lineId(beatIndex, lineIndex) {
  return `b${String(beatIndex).padStart(2, '0')}l${lineIndex}`;
}

/**
 * @param {object} script  episode script (see episodes/*\/episode.js)
 * @param {object} timing  optional { lines: { [id]: { dur, env } } } from tools/tts.mjs
 */
export function schedule(script, timing = {}) {
  // script.length (seconds): the beat marked `stretch: true` (a beat without
  // lines) is lengthened or shortened so the whole video lasts exactly that long.
  const first = schedulePass(script, timing, 0);
  if (!script.length) return first;
  const s = schedulePass(script, timing, script.length - first.total);
  if (Math.abs(s.total - script.length) < 1e-6) { s.total = script.length; s.beats.at(-1).end = script.length; s.beats.at(-1).dur = script.length - s.beats.at(-1).start; }
  return s;
}

function schedulePass(script, timing, extra) {
  const R = { ...RHYTHM, ...(script.rhythm || {}) };
  const known = (timing && timing.lines) || {};
  const beats = [];
  const lines = [];
  let t = 0;

  script.beats.forEach((beat, bi) => {
    const start = t;
    const prevWho = lines.length ? lines.at(-1).who : null;
    const turn = prevWho && beat.lines?.length && beat.lines[0].who !== prevWho ? R.turnGap : 0;
    const pre = beat.pre ?? (bi === 0 ? R.leadIn : R.preLine + turn);
    let cursor = start + pre;
    const beatLines = beat.lines || [];
    beatLines.forEach((ln, li) => {
      const id = lineId(bi, li);
      const dur = known[id]?.dur ?? estimateDuration(ln.text);
      lines.push({
        id, beat: bi, who: ln.who, text: ln.text,
        start: cursor, end: cursor + dur, dur,
        env: known[id]?.env || null, envRate: known[id]?.envRate || 30,
      });
      cursor += dur + (ln.gap ?? R.lineGap);
    });
    let end;
    if (beatLines.length) {
      end = cursor - (beatLines.at(-1).gap ?? R.lineGap) + (beat.tail ?? R.tail);
    } else {
      end = start + Math.max(0.5, (beat.dur ?? 1.5) + (beat.stretch ? extra : 0));
    }
    if (beat.minDur) end = Math.max(end, start + beat.minDur);
    beats.push({ ...beat, index: bi, start, end, dur: end - start });
    t = end;
  });

  // Verse card rides on top of the final beat, which is extended to hold it.
  let verse = null;
  if (script.verse) {
    const last = beats.at(-1);
    const lastLineEnd = lines.length ? lines.at(-1).end : last.start;
    // verse.at: seconds after the last beat starts (a wordless closing shot); else after the last line
    const vIn = script.verse.at !== undefined ? last.start + script.verse.at : lastLineEnd + R.verseDelay;
    const vOut = vIn + R.verseFadeIn + (script.verse.hold ?? R.verseHold);
    verse = { ...script.verse, in: vIn, fadeIn: R.verseFadeIn, out: vOut, fadeOut: R.verseFadeOut };
    const end = vOut + R.verseFadeOut + R.outro;
    last.end = Math.max(last.end, end);
    last.dur = last.end - last.start;
    t = last.end;
  }

  // Quote card: follows the verse (or the last line), on the same final beat.
  let quote = null;
  if (script.quote) {
    const last = beats.at(-1);
    const after = verse ? verse.out + verse.fadeOut + R.quoteDelay : (lines.length ? lines.at(-1).end : last.start) + R.verseDelay;
    const qOut = after + R.quoteFadeIn + (script.quote.hold ?? R.quoteHold);
    quote = { ...script.quote, in: after, fadeIn: R.quoteFadeIn, out: qOut, fadeOut: R.quoteFadeOut };
    last.end = Math.max(last.end, qOut + R.quoteFadeOut + R.outro);
    last.dur = last.end - last.start;
    t = last.end;
  }

  // Hook title: visible from 0 until the end of beat `hook.untilBeat`.
  let hook = null;
  if (script.hook) {
    const ub = Math.min(script.hook.untilBeat ?? 1, beats.length - 1);
    hook = { ...script.hook, in: 0, out: beats[ub].end };
  }

  // "Follow for more" call to action, anchored to a beat start.
  let follow = null;
  if (script.follow) {
    const fb = beats[Math.min(script.follow.atBeat, beats.length - 1)];
    const at = fb.start + (script.follow.offset ?? 0.3);
    follow = { ...script.follow, in: at, out: at + (script.follow.dur ?? 4.0) };
  }

  return { beats, lines, verse, quote, hook, follow, total: t };
}

export function beatAt(sched, t) {
  for (const b of sched.beats) if (t >= b.start && t < b.end) return b;
  return sched.beats.at(-1);
}

export function lineAt(sched, t) {
  for (const l of sched.lines) if (t >= l.start && t < l.end) return l;
  return null;
}

// 0..1 mouth/talk energy for a speaker at time t (from the measured voice envelope).
export function talkEnergy(sched, who, t) {
  const l = lineAt(sched, t);
  if (!l || l.who !== who) return 0;
  if (!l.env) {
    // synthetic syllable rhythm when no audio envelope is available
    const k = (t - l.start) * 7.5;
    return 0.5 + 0.5 * Math.abs(Math.sin(k * Math.PI)) * (0.6 + 0.4 * Math.sin(k * 1.7));
  }
  const i = Math.floor((t - l.start) * l.envRate);
  return l.env[Math.max(0, Math.min(l.env.length - 1, i))] || 0;
}
