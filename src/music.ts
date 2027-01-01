// Greenmeadow's music: made up live, note by note, so it never repeats exactly.
// Four moods: a cheerful day tune, a soft night tune, a fast fight tune, and the concert band.
// N turns it on and off (remembered in this browser).

import { getCtx } from "./sound";

export type Mood = "day" | "night" | "fight" | "concert";

const KEY = "greenmeadowMusic";

// Notes as MIDI numbers (60 = middle C).
const hz = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

interface MoodInfo {
  bpm: number;
  /** Chords, as the notes in each one (low to high). */
  chords: number[][];
  /** The notes the tune may use. */
  scale: number[];
  lead: OscillatorType;
  drums: boolean;
  /** How often a melody step is a rest (0 to 1). */
  rest: number;
  volume: number;
}

const MOODS: Record<Mood, MoodInfo> = {
  // C  G  Am  F: bright and sunny.
  day: {
    bpm: 96,
    chords: [[48, 55, 60, 64], [43, 55, 59, 62], [45, 57, 60, 64], [41, 57, 60, 65]],
    scale: [72, 74, 76, 79, 81, 84, 86, 88],
    lead: "triangle",
    drums: false,
    rest: 0.3,
    volume: 1,
  },
  // Am  F  C  Em: slow, dreamy and a bit mysterious.
  night: {
    bpm: 70,
    chords: [[45, 57, 60, 64], [41, 57, 60, 65], [48, 55, 60, 64], [40, 55, 59, 64]],
    scale: [69, 72, 74, 76, 79, 81, 84],
    lead: "sine",
    drums: false,
    rest: 0.45,
    volume: 0.8,
  },
  // Am  F  G  E: fast, with drums.
  fight: {
    bpm: 138,
    chords: [[45, 57, 60, 64], [41, 57, 60, 65], [43, 55, 59, 62], [40, 56, 59, 64]],
    scale: [69, 71, 72, 74, 76, 77, 79, 81],
    lead: "square",
    drums: true,
    rest: 0.15,
    volume: 0.75,
  },
  // C  Am  F  G: the band at the concert, a happy dance tune with drums.
  concert: {
    bpm: 120,
    chords: [[48, 55, 60, 64], [45, 57, 60, 64], [41, 57, 60, 65], [43, 55, 59, 62]],
    scale: [72, 74, 76, 79, 81, 84, 86, 88],
    lead: "sawtooth",
    drums: true,
    rest: 0.2,
    volume: 1,
  },
};

let on = localStorage.getItem(KEY) !== "off";
let mood: Mood = "day";
let master: GainNode | null = null;
let timer: number | undefined;
let nextStep = 0;
let step = 0;
let melodyAt = 3;
let noise: AudioBuffer | null = null;

function out(): GainNode {
  const audio = getCtx();
  if (!master) {
    master = audio.createGain();
    master.gain.value = 0;
    master.connect(audio.destination);
  }
  return master;
}

function tone(freq: number, at: number, length: number, type: OscillatorType, volume: number, attack = 0.02) {
  const audio = getCtx();
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.linearRampToValueAtTime(volume, at + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.connect(gain).connect(out());
  osc.start(at);
  osc.stop(at + length + 0.05);
}

function drum(at: number, kind: "kick" | "hat" | "snare") {
  const audio = getCtx();
  if (kind === "kick") {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.frequency.setValueAtTime(130, at);
    osc.frequency.exponentialRampToValueAtTime(40, at + 0.15);
    gain.gain.setValueAtTime(0.5, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.18);
    osc.connect(gain).connect(out());
    osc.start(at);
    osc.stop(at + 0.2);
    return;
  }
  if (!noise) {
    noise = audio.createBuffer(1, audio.sampleRate * 0.3, audio.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const src = audio.createBufferSource();
  src.buffer = noise;
  const filter = audio.createBiquadFilter();
  filter.type = kind === "hat" ? "highpass" : "bandpass";
  filter.frequency.value = kind === "hat" ? 7000 : 1800;
  const gain = audio.createGain();
  const len = kind === "hat" ? 0.04 : 0.14;
  gain.gain.setValueAtTime(kind === "hat" ? 0.12 : 0.25, at);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + len);
  src.connect(filter).connect(gain).connect(out());
  src.start(at);
  src.stop(at + len + 0.02);
}

/** Plan one eighth-note step of music. */
function playStep(at: number) {
  const m = MOODS[mood];
  const eighth = 60 / m.bpm / 2;
  const bar = Math.floor(step / 8);
  const inBar = step % 8;
  const chord = m.chords[bar % m.chords.length];
  const v = m.volume;

  // Bass on the beat, a soft chord pad at the start of each bar.
  if (inBar === 0) {
    tone(hz(chord[0]), at, eighth * 7.5, "sine", 0.22 * v, 0.05);
    for (const n of chord.slice(1)) tone(hz(n), at, eighth * 8, "sine", 0.045 * v, 0.25);
  } else if (inBar === 4 || (m.drums && inBar % 2 === 0)) {
    tone(hz(chord[0] + (inBar === 4 ? 7 : 12)), at, eighth * 1.8, "sine", 0.14 * v, 0.02);
  }

  // Sparkly broken chord up high (the day and night tunes).
  if (!m.drums && (inBar === 2 || inBar === 6)) tone(hz(chord[(inBar / 2) % 4] + 24), at, eighth * 2, "sine", 0.025 * v, 0.01);

  // The tune: wanders up and down, landing on notes of the chord.
  if (Math.random() > m.rest) {
    const chordTones = m.scale.filter((n) => chord.some((c) => (n - c) % 12 === 0));
    const target = inBar === 0 && chordTones.length ? m.scale.indexOf(chordTones[Math.floor(Math.random() * chordTones.length)]) : -1;
    melodyAt = target >= 0 ? target : Math.max(0, Math.min(m.scale.length - 1, melodyAt + [-2, -1, -1, 1, 1, 2][Math.floor(Math.random() * 6)]));
    const long = inBar % 4 === 3 || Math.random() < 0.2;
    tone(hz(m.scale[melodyAt]), at, eighth * (long ? 2.4 : 1.2), m.lead, (m.lead === "square" || m.lead === "sawtooth" ? 0.03 : 0.07) * v, 0.015);
  }

  if (m.drums) {
    if (inBar === 0 || inBar === 3 || inBar === 5) drum(at, "kick");
    if (inBar === 2 || inBar === 6) drum(at, "snare");
    drum(at, "hat");
  }
  step++;
  nextStep = at + eighth;
}

function tick() {
  if (!on || !master) return;
  const audio = getCtx();
  if (nextStep < audio.currentTime) nextStep = audio.currentTime + 0.05;
  while (nextStep < audio.currentTime + 0.25) playStep(nextStep);
}

/** Start the music (it only begins after you press a key or tap, because browsers need that). */
export function startMusic() {
  if (timer !== undefined) return;
  const begin = () => {
    window.removeEventListener("keydown", begin, true);
    window.removeEventListener("pointerdown", begin, true);
    try {
      const g = out();
      g.gain.setTargetAtTime(on ? 0.55 : 0, getCtx().currentTime, 0.8);
      timer = window.setInterval(tick, 80);
    } catch {
      // No audio here: the game is fine without music.
    }
  };
  window.addEventListener("keydown", begin, true);
  window.addEventListener("pointerdown", begin, true);
}

/** Change the mood. The new tune starts at the next bar so it doesn't jump mid-phrase. */
export function setMusicMood(next: Mood) {
  if (next === mood) return;
  mood = next;
  step = Math.ceil(step / 8) * 8;
}

/** N: music on or off. Returns whether it's on now. */
export function toggleMusic(): boolean {
  on = !on;
  localStorage.setItem(KEY, on ? "on" : "off");
  if (master) master.gain.setTargetAtTime(on ? 0.55 : 0, getCtx().currentTime, 0.3);
  return on;
}

export function musicOn(): boolean {
  return on;
}
