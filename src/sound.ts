// Small procedural sound effects via the native Web Audio API — no external
// audio assets to source/license, and it sidesteps asking the browser to
// decode files that don't exist yet.

let ctx: AudioContext | null = null;

export function getCtx(): AudioContext {
  if (!ctx) ctx = new AudioContext();
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function beep(freq: number, duration: number, type: OscillatorType, volume: number, freqEnd?: number) {
  try {
    const audio = getCtx();
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audio.currentTime);
    if (freqEnd !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), audio.currentTime + duration);
    }
    gain.gain.setValueAtTime(volume, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + duration);
    osc.connect(gain).connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + duration);
  } catch {
    // Audio can fail to init in some embedded/sandboxed contexts; sound is
    // a nice-to-have, never worth crashing the game over.
  }
}

export function playPop(golden = false) {
  beep(golden ? 700 : 900, 0.09, "square", 0.06, golden ? 1600 : 1400);
  if (golden) setTimeout(() => beep(1046, 0.25, "triangle", 0.07, 1568), 90);
}

/** One musical note (the hopscotch squares). */
export function playNote(freq: number) {
  beep(freq, 0.35, "triangle", 0.1);
}

export function playSwing() {
  beep(500, 0.08, "square", 0.05, 250);
}

export function playPickaxe() {
  beep(900, 0.06, "square", 0.06, 600);
  beep(140, 0.12, "triangle", 0.08, 90);
}

export function playBuild() {
  beep(330, 0.12, "square", 0.06);
  setTimeout(() => beep(440, 0.12, "square", 0.06), 120);
  setTimeout(() => beep(660, 0.25, "square", 0.06), 240);
}

/** One whistled note that slides from one pitch to another, with a soft start and end. */
function whistleNote(start: number, end: number, at: number, length: number, volume: number) {
  const audio = getCtx();
  const t = audio.currentTime + at;
  const osc = audio.createOscillator();
  const wobble = audio.createOscillator();
  const wobbleGain = audio.createGain();
  const gain = audio.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(start, t);
  osc.frequency.linearRampToValueAtTime(end, t + length);
  // A little warble, like a real whistle.
  wobble.frequency.value = 7;
  wobbleGain.gain.value = 18;
  wobble.connect(wobbleGain).connect(osc.frequency);
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(volume, t + 0.04);
  gain.gain.setValueAtTime(volume, t + length - 0.08);
  gain.gain.linearRampToValueAtTime(0, t + length);
  osc.connect(gain).connect(audio.destination);
  osc.start(t);
  wobble.start(t);
  osc.stop(t + length + 0.02);
  wobble.stop(t + length + 0.02);
}

/** A two-note "wheet-whoo" whistle, like calling a horse. Clear, but not loud. */
export function playWhistle() {
  try {
    whistleNote(900, 1500, 0, 0.32, 0.11);
    whistleNote(1500, 1050, 0.38, 0.45, 0.11);
  } catch {
    // No sound available: the whistle just isn't heard.
  }
}

export function playHit() {
  beep(180, 0.1, "sawtooth", 0.08, 80);
}

export function playEnemyDeath() {
  beep(220, 0.25, "sawtooth", 0.09, 40);
}

export function playPlayerHurt() {
  beep(140, 0.18, "square", 0.09, 60);
}

export function playHeal() {
  beep(500, 0.12, "sine", 0.07, 750);
}

export function playDoorOpen() {
  beep(150, 0.18, "triangle", 0.06, 220);
}

export function playChestOpen() {
  beep(500, 0.12, "sine", 0.08);
  setTimeout(() => beep(750, 0.18, "sine", 0.08), 90);
}

export function playQuestComplete() {
  beep(520, 0.1, "sine", 0.08);
  setTimeout(() => beep(660, 0.1, "sine", 0.08), 110);
  setTimeout(() => beep(880, 0.2, "sine", 0.08), 220);
}

export function playDeath() {
  beep(200, 0.5, "sawtooth", 0.1, 50);
}

export function playChargeReady() {
  beep(880, 0.08, "sine", 0.07);
  setTimeout(() => beep(1320, 0.14, "sine", 0.07), 70);
}

export function playSpin() {
  beep(260, 0.3, "sawtooth", 0.07, 900);
  setTimeout(() => beep(700, 0.18, "square", 0.04, 300), 120);
}

/** Thunder: a crack, then a long low rumble. Farther away (bigger distance, 0 to 1) is quieter and softer. */
export function playThunder(distance = 0.5) {
  try {
    const audio = getCtx();
    const len = 3.2;
    const buf = audio.createBuffer(1, Math.floor(audio.sampleRate * len), audio.sampleRate);
    const d = buf.getChannelData(0);
    // Brown-ish noise: deep and rumbly.
    let last = 0;
    for (let i = 0; i < d.length; i++) {
      last = (last + 0.04 * (Math.random() * 2 - 1)) / 1.04;
      d[i] = last * 3.5;
    }
    const src = audio.createBufferSource();
    src.buffer = buf;
    const filter = audio.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 900 - distance * 600;
    const gain = audio.createGain();
    const t = audio.currentTime;
    const vol = 0.5 * (1 - distance * 0.6);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.04);
    gain.gain.exponentialRampToValueAtTime(vol * 0.35, t + 0.6);
    gain.gain.linearRampToValueAtTime(vol * 0.5, t + 1.1);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + len);
    src.connect(filter).connect(gain).connect(audio.destination);
    src.start(t);
    src.stop(t + len);
  } catch {
    // No sound here: the storm still flashes.
  }
}
