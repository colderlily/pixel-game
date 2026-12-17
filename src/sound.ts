// Small procedural sound effects via the native Web Audio API — no external
// audio assets to source/license, and it sidesteps asking the browser to
// decode files that don't exist yet.

let ctx: AudioContext | null = null;

function getCtx(): AudioContext {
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

/** A two-note whistle, like calling a horse. */
export function playWhistle() {
  beep(1100, 0.18, "sine", 0.07, 1500);
  setTimeout(() => beep(1500, 0.28, "sine", 0.07, 1250), 200);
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
