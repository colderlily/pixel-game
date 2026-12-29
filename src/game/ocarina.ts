import { getCtx } from "../sound";

// The ocarina: a little clay flute. Tap notes to play your own tunes,
// or play one of the two magic songs to turn night into morning (or day into night).

/** Each note has a letter key you press to play it (while the ocarina is out). */
export const OCARINA_NOTES: Array<{ name: string; key: string; code: string; freq: number; color: string }> = [
  { name: "Do", key: "Z", code: "KeyZ", freq: 523.25, color: "#ff6a6a" },
  { name: "Re", key: "X", code: "KeyX", freq: 587.33, color: "#ffa64a" },
  { name: "Mi", key: "C", code: "KeyC", freq: 659.25, color: "#ffe04a" },
  { name: "So", key: "V", code: "KeyV", freq: 783.99, color: "#6ad86a" },
  { name: "La", key: "B", code: "KeyB", freq: 880.0, color: "#5ab0ff" },
  { name: "Do+", key: "N", code: "KeyN", freq: 1046.5, color: "#b07aff" },
];

/** One soft, breathy ocarina note. */
export function playOcarinaNote(freq: number, at = 0, length = 0.38) {
  const ctx = getCtx();
  const t = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(freq, t);
  // A gentle wobble, like breath through clay.
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 5.5;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = freq * 0.006;
  lfo.connect(lfoGain).connect(osc.frequency);
  const over = ctx.createOscillator();
  over.type = "triangle";
  over.frequency.setValueAtTime(freq * 2, t);
  const overGain = ctx.createGain();
  overGain.gain.value = 0.12;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.16, t + 0.04);
  gain.gain.setValueAtTime(0.16, t + length * 0.7);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(gain);
  over.connect(overGain).connect(gain);
  gain.connect(ctx.destination);
  for (const o of [osc, over, lfo]) {
    o.start(t);
    o.stop(t + length + 0.05);
  }
}

/** The two magic songs, as note numbers (0 = Do ... 5 = high Do). Made up just for Greenmeadow. */
export const MORNING_SONG = [0, 2, 3, 5, 4, 5];
export const NIGHT_SONG = [5, 3, 4, 2, 1, 0];

/** Play a whole song; returns how long it takes (ms). */
export function playOcarinaSong(notes: number[]): number {
  const step = 0.34;
  notes.forEach((n, i) => playOcarinaNote(OCARINA_NOTES[n].freq, i * step, i === notes.length - 1 ? 0.9 : 0.36));
  return (notes.length - 1) * step * 1000 + 900;
}
