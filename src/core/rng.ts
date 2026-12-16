// Small seeded random generator so the world lays out the same way every time.

function hashSeed(seed: string): number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return h >>> 0;
}

export class Rng {
  private state: number;

  constructor(seed: string) {
    this.state = hashSeed(seed) || 1;
  }

  /** Uniform float in [0, 1). */
  frac(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Integer in [min, max], both inclusive. */
  between(min: number, max: number): number {
    return min + Math.floor(this.frac() * (max - min + 1));
  }

  float(min: number, max: number): number {
    return min + this.frac() * (max - min);
  }

  pick<T>(items: readonly T[]): T {
    return items[Math.floor(this.frac() * items.length)];
  }
}

export const randomBetween = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1));
export const randomFloat = (min: number, max: number) => min + Math.random() * (max - min);
export const randomPick = <T,>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)];
export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
export const distance = (ax: number, az: number, bx: number, bz: number) => Math.hypot(ax - bx, az - bz);
